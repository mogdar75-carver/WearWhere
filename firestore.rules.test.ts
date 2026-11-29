import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';

const rulesSource = fs.readFileSync('firestore.rules', 'utf8');
const blueprint = JSON.parse(fs.readFileSync('firebase-blueprint.json', 'utf8'));

test('firestore.rules covers every collection defined in firebase-blueprint.json', () => {
  assert.ok(rulesSource.includes("rules_version = '2';"));
  assert.ok(rulesSource.includes('match /{document=**} {\n      allow read, write: if false;'));

  const expectedMatches = [
    'match /users/{userId}',
    'match /private/profile',
    'match /garments/{garmentId}',
    'match /disposedGarments/{recordId}',
    'match /homeZones/{zoneId}',
    'match /calendarOutfits/{entryId}',
    'match /trips/{tripId}',
    'match /savedLooks/{lookId}',
    'match /vtonPhotos/{photoId}',
    'match /outfits/{outfitId}',
    'match /locations/{locationId}',
    'match /usage_history/{historyId}',
  ];

  for (const matchBlock of expectedMatches) {
    assert.ok(rulesSource.includes(matchBlock), `Missing rule block: ${matchBlock}`);
  }
});

test('Red Team Audit: enforces Dirty Dozen and top-level multi-tenant security invariants in firestore.rules', () => {
  // 1 & 2. Auth + email_verified gate
  assert.ok(rulesSource.includes('request.auth != null'));
  assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));

  // 3 & 4. Cross-tenant & PII isolation + top-level userId ownership
  assert.ok(rulesSource.includes('request.auth.uid == userId'));
  assert.ok(rulesSource.includes('allow list: if false;'));
  assert.ok(rulesSource.includes('request.resource.data.userId == request.auth.uid'));
  assert.ok(rulesSource.includes('request.resource.data.userId == resource.data.userId'));
  assert.ok(rulesSource.includes('resource.data.userId == request.auth.uid'));

  // 5. ID Poisoning guard
  assert.ok(rulesSource.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rulesSource.includes('isValidId(garmentId)'));
  assert.ok(rulesSource.includes('isValidId(recordId)'));
  assert.ok(rulesSource.includes('isValidId(zoneId)'));
  assert.ok(rulesSource.includes('isValidId(entryId)'));
  assert.ok(rulesSource.includes('isValidId(tripId)'));
  assert.ok(rulesSource.includes('isValidId(outfitId)'));
  assert.ok(rulesSource.includes('isValidId(locationId)'));
  assert.ok(rulesSource.includes('isValidId(historyId)'));

  // 6. Shadow update & Ghost fields blocked via hasOnly + affectedKeys
  assert.ok(rulesSource.includes('data.keys().hasOnly('));
  assert.ok(rulesSource.includes('affectedKeys().hasOnly('));

  // 7. Field validation for top-level garments (name <= 100, category, status enum)
  assert.ok(rulesSource.includes('data.name.size() <= 100'));
  assert.ok(
    rulesSource.includes("status in ['available', 'laundry', 'dry_clean', 'stored']")
  );
  assert.ok(
    rulesSource.includes(
      "category in ['Tops', 'Inferiores', 'Vestidos', 'Abrigos', 'Calzado', 'Accesorios']"
    )
  );

  // 8. Volumetric image/string bounds synchronized with firebase-blueprint.json
  const maxImageLen = blueprint.entities.Garment.properties.image.maxLength;
  assert.equal(maxImageLen, 240000);
  assert.ok(rulesSource.includes(`data.image.size() <= ${maxImageLen}`));
  assert.ok(rulesSource.includes(`data.avatarUrl.size() <= ${maxImageLen}`));

  // 9 & 10. Temporal integrity & immortal fields
  assert.ok(rulesSource.includes('incoming().createdAt == request.time'));
  assert.ok(rulesSource.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesSource.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesSource.includes('incoming().uid == existing().uid'));

  // 11. Bounded arrays & list query enforcement without get()
  assert.ok(rulesSource.includes('data.garmentNames.size() <= 30'));
  assert.ok(rulesSource.includes('data.items.size() <= 100'));
  assert.ok(rulesSource.includes('allow list: if isOwner(userId) && resource.data.uid == request.auth.uid;'));

  // 12. Terminal disposal & usage_history immutability
  assert.match(rulesSource, /match \/disposedGarments\/\{recordId\}[\s\S]*allow update: if false;/);
  assert.match(rulesSource, /match \/usage_history\/\{historyId\}[\s\S]*allow update: if false;/);
});

test('Query Enforcer contract: all subcollection list queries include where(uid == safeUid)', () => {
  const syncSource = fs.readFileSync('src/services/firestoreSync.ts', 'utf8');
  const subcollections = [
    'garments',
    'disposedGarments',
    'homeZones',
    'calendarOutfits',
    'trips',
    'savedLooks',
    'vtonPhotos',
  ];

  for (const col of subcollections) {
    const expectedQuery = `query(collection(db, 'users', safeUid, '${col}'), where('uid', '==', safeUid))`;
    assert.ok(
      syncSource.includes(expectedQuery),
      `Expected ${col} list query to filter by uid so firestore.rules allow list succeeds: ${expectedQuery}`
    );
  }
});

test('Pagination hook contract: usePaginatedGarments enforces cursor pagination with userId filter', () => {
  const hookSource = fs.readFileSync('src/hooks/usePaginatedGarments.ts', 'utf8');
  assert.ok(hookSource.includes("where('userId', '==', safeUserId)"));
  assert.ok(hookSource.includes("orderBy('createdAt', 'desc')"));
  assert.ok(hookSource.includes('limit(safePageSize)'));
  assert.ok(hookSource.includes('startAfter(cursor)'));
});

test('savedLooks rules enforce bounded items and hardened update allowlist', () => {
  assert.ok(rulesSource.includes('data.items.size() <= 10'));
  assert.match(
    rulesSource,
    /match \/savedLooks\/\{lookId\}[\s\S]*allow update:[\s\S]*isValidSavedLook\(incoming\(\)\)[\s\S]*'title', 'occasion', 'harmonyScore', 'savedAt', 'items', 'updatedAt'/
  );
});

test('usage confirmation rules allow calendar usageStatus, trip usageReviewStatus, and computed garment uses updates', () => {
  assert.ok(rulesSource.includes("data.usageStatus in ['pending', 'confirmed', 'declined']"));
  assert.ok(rulesSource.includes("data.usageReviewStatus in ['pending', 'confirmed', 'dismissed']"));
  assert.ok(rulesSource.includes("affectedKeys().hasOnly(['uses', 'updatedAt'])"));
  assert.ok(rulesSource.includes("affectedKeys().hasOnly(['usageStatus', 'updatedAt'])"));
  assert.ok(rulesSource.includes("affectedKeys().hasOnly(['items', 'usageReviewStatus', 'updatedAt'])"));
});

// Live Firestore Emulator Security Rules Unit Tests (@firebase/rules-unit-testing)
// Run automatically when FIRESTORE_EMULATOR_HOST is configured (e.g. firebase emulators:exec)
const emulatorHost = process.env.FIRESTORE_EMULATOR_HOST;

test(
  'Firestore Emulator (@firebase/rules-unit-testing): strict multi-tenant isolation & ownership immutability',
  { skip: !emulatorHost },
  async () => {
    const [host, portRaw] = (emulatorHost ?? '127.0.0.1:8080').split(':');
    const port = Number(portRaw) || 8080;

    let testEnv: RulesTestEnvironment | null = null;
    try {
      testEnv = await initializeTestEnvironment({
        projectId: 'wearwhere-rules-unit-test',
        firestore: {
          host,
          port,
          rules: rulesSource,
        },
      });

      const userADb = testEnv
        .authenticatedContext('user_alpha', { email_verified: true })
        .firestore();
      const userBDb = testEnv
        .authenticatedContext('user_beta', { email_verified: true })
        .firestore();
      const unauthDb = testEnv.unauthenticatedContext().firestore();

      const validGarmentPayload = {
        userId: 'user_alpha',
        name: 'Trench Gabardina',
        brand: '',
        fabric: '',
        category: 'Abrigos',
        status: 'available',
        location: 'Armario Principal',
        price: 0,
        uses: 0,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      // 1. Unauthenticated read & write must FAIL
      await assertFails(setDoc(doc(unauthDb, 'garments', 'g-unauth'), validGarmentPayload));
      await assertFails(getDoc(doc(unauthDb, 'garments', 'g-alpha-1')));

      // 2. Authenticated User A can create, read, and update their own garment
      await assertSucceeds(setDoc(doc(userADb, 'garments', 'g-alpha-1'), validGarmentPayload));
      await assertSucceeds(getDoc(doc(userADb, 'garments', 'g-alpha-1')));
      await assertSucceeds(
        updateDoc(doc(userADb, 'garments', 'g-alpha-1'), {
          status: 'laundry',
          updatedAt: serverTimestamp(),
        })
      );

      // 3. Authenticated User B CANNOT read, modify, or delete User A's garment
      await assertFails(getDoc(doc(userBDb, 'garments', 'g-alpha-1')));
      await assertFails(
        updateDoc(doc(userBDb, 'garments', 'g-alpha-1'), {
          status: 'stored',
          updatedAt: serverTimestamp(),
        })
      );
      await assertFails(deleteDoc(doc(userBDb, 'garments', 'g-alpha-1')));

      // 4. Authenticated User A CANNOT tamper with userId on update to hijack/reassign ownership
      await assertFails(
        updateDoc(doc(userADb, 'garments', 'g-alpha-1'), {
          userId: 'user_beta',
          updatedAt: serverTimestamp(),
        })
      );

      // 5. Invalid status or oversized name (> 100 chars) must FAIL
      await assertFails(
        setDoc(doc(userADb, 'garments', 'g-alpha-bad-status'), {
          ...validGarmentPayload,
          status: 'stolen',
        })
      );
      await assertFails(
        setDoc(doc(userADb, 'garments', 'g-alpha-long-name'), {
          ...validGarmentPayload,
          name: 'A'.repeat(101),
        })
      );

      // 6. Authenticated User A can delete their own garment (completing full CRUD)
      await assertSucceeds(deleteDoc(doc(userADb, 'garments', 'g-alpha-1')));
    } finally {
      if (testEnv) {
        await testEnv.cleanup();
      }
    }
  }
);
