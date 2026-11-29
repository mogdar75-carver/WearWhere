import assert from 'node:assert/strict';
import fs from 'node:fs';
import test from 'node:test';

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
  ];

  for (const matchBlock of expectedMatches) {
    assert.ok(rulesSource.includes(matchBlock), `Missing rule block: ${matchBlock}`);
  }
});

test('Red Team Audit: enforces Dirty Dozen security invariants in firestore.rules', () => {
  // 1 & 2. Auth + email_verified gate
  assert.ok(rulesSource.includes('request.auth != null'));
  assert.ok(rulesSource.includes('request.auth.token.email_verified == true'));

  // 3 & 4. Cross-tenant & PII isolation
  assert.ok(rulesSource.includes('request.auth.uid == userId'));
  assert.ok(rulesSource.includes('allow list: if false;'));

  // 5. ID Poisoning guard
  assert.ok(rulesSource.includes("id.matches('^[a-zA-Z0-9_\\\\-]+$')"));
  assert.ok(rulesSource.includes('isValidId(garmentId)'));
  assert.ok(rulesSource.includes('isValidId(recordId)'));
  assert.ok(rulesSource.includes('isValidId(zoneId)'));
  assert.ok(rulesSource.includes('isValidId(entryId)'));
  assert.ok(rulesSource.includes('isValidId(tripId)'));

  // 6. Shadow update & Ghost fields blocked via hasOnly + affectedKeys
  assert.ok(rulesSource.includes('data.keys().hasOnly('));
  assert.ok(rulesSource.includes('affectedKeys().hasOnly('));

  // 7. Volumetric image/string bounds synchronized with firebase-blueprint.json
  const maxImageLen = blueprint.entities.Garment.properties.image.maxLength;
  assert.equal(maxImageLen, 240000);
  assert.ok(rulesSource.includes(`data.image.size() <= ${maxImageLen}`));
  assert.ok(rulesSource.includes(`data.avatarUrl.size() <= ${maxImageLen}`));

  // 8 & 9 & 10. Temporal integrity & immortal fields
  assert.ok(rulesSource.includes('incoming().createdAt == request.time'));
  assert.ok(rulesSource.includes('incoming().updatedAt == request.time'));
  assert.ok(rulesSource.includes('incoming().createdAt == existing().createdAt'));
  assert.ok(rulesSource.includes('incoming().uid == existing().uid'));

  // 11. Bounded arrays & list query enforcement without get()
  assert.ok(rulesSource.includes('data.garmentNames.size() <= 30'));
  assert.ok(rulesSource.includes('data.items.size() <= 100'));
  assert.ok(rulesSource.includes('allow list: if isOwner(userId) && resource.data.uid == request.auth.uid;'));

  // 12. Terminal disposal immutability
  assert.match(rulesSource, /match \/disposedGarments\/\{recordId\}[\s\S]*allow update: if false;/);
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



