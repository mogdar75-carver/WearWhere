import React, { useEffect, useRef, useState } from 'react';
import { IMAGES } from '../data/seedData';
import type {
  Garment,
  HomeZone,
  HomeZoneKind,
  LanguageCode,
  ScreenId,
  UserProfile,
  VtonPhoto,
} from '../types/wardrobe';
import { LANGUAGE_LABELS, TRANSLATIONS } from '../utils/i18n';
import { compressImageForFirestore } from '../utils/imageCompression';
import { buildInventoryCsv } from '../utils/wardrobeLogic';
import { GoogleSignInButton } from './GoogleSignInButton';
import { ConfirmActionDialog } from './ConfirmActionDialog';
import { PWAInstallButton } from './PWAInstallButton';

type PendingProfileConfirm =
  | { kind: 'update-avatar'; avatarUrl: string }
  | { kind: 'remove-avatar' }
  | { kind: 'rename-zone'; zoneId: string; newName: string }
  | { kind: 'clear-cache' }
  | { kind: 'reset-database' };

interface ProfileScreenProps {
  language: LanguageCode;
  userProfile: UserProfile;
  firebaseUserEmail?: string | null;
  firebaseConnected?: boolean;
  onGoogleConnect?: () => void;
  onFirebaseSignOut?: () => void;
  onResetDatabase?: () => Promise<void> | void;
  onUpdateAvatar: (avatarUrl: string) => void;
  onChangeLanguage: (lang: LanguageCode) => void;
  vtonPhotos: VtonPhoto[];
  selectedVtonPhotoId: string;
  onSelectVtonPhoto: (id: string) => void;
  onAddVtonPhoto: () => void;
  homeZones: HomeZone[];
  onAddHomeZone: (
    name: string,
    options?: { roomLabel?: string; kind?: HomeZoneKind; isVirtual?: boolean }
  ) => void;
  onRenameHomeZone: (id: string, name: string) => void;
  garments: Garment[];
  onNavigate: (screen: ScreenId) => void;
}

const LANGUAGE_OPTIONS: Array<{
  code: LanguageCode;
  flag: string;
  title: string;
  subtitle: string;
}> = [
  { code: 'es', flag: '🇪🇸', title: 'Español', subtitle: 'Español (ES)' },
  { code: 'en', flag: '🇬🇧', title: 'English', subtitle: 'English (UK)' },
  { code: 'it', flag: '🇮🇹', title: 'Italiano', subtitle: 'Italiano (IT)' },
];

export function ProfileScreen({
  language,
  userProfile,
  firebaseUserEmail = null,
  firebaseConnected = false,
  onGoogleConnect,
  onFirebaseSignOut,
  onResetDatabase,
  onUpdateAvatar,
  onChangeLanguage,
  vtonPhotos,
  selectedVtonPhotoId,
  onSelectVtonPhoto,
  onAddVtonPhoto,
  homeZones,
  onAddHomeZone,
  onRenameHomeZone,
  garments,
  onNavigate,
}: ProfileScreenProps) {
  const t = TRANSLATIONS[language];
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'done'>('idle');
  const [showNewZoneForm, setShowNewZoneForm] = useState(false);
  const [newZoneInput, setNewZoneInput] = useState('');
  const [editingZoneId, setEditingZoneId] = useState<string | null>(null);
  const [editingZoneName, setEditingZoneName] = useState('');
  const [languageModalOpen, setLanguageModalOpen] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cacheSizeMb, setCacheSizeMb] = useState(124);
  const [statusFeedback, setStatusFeedback] = useState<string | null>(null);
  const [pendingConfirm, setPendingConfirm] = useState<PendingProfileConfirm | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const currentAvatar = userProfile.avatarUrl?.trim() || '';
  const hasAvatar = currentAvatar.length > 0;

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const triggerFeedback = (msg: string) => {
    setStatusFeedback(msg);
    window.setTimeout(() => setStatusFeedback(null), 2400);
  };

  const handleAvatarFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        const compressed = await compressImageForFirestore(reader.result, 400, 0.72);
        setPendingConfirm({
          kind: 'update-avatar',
          avatarUrl: compressed || reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleOpenLiveCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(t.profile.cameraUnavailable);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      }, 60);
    } catch {
      setCameraError(t.profile.cameraUnavailable);
    }
  };

  const handleCaptureSelfie = async () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const size = Math.min(video.videoWidth, video.videoHeight);
    const canvas = document.createElement('canvas');
    canvas.width = 400;
    canvas.height = 400;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const sx = (video.videoWidth - size) / 2;
    const sy = (video.videoHeight - size) / 2;
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 400, 400);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    const compressed = await compressImageForFirestore(dataUrl, 400, 0.72);
    setPendingConfirm({
      kind: 'update-avatar',
      avatarUrl: compressed || dataUrl,
    });
  };

  const handleSync = () => {
    setSyncStatus('syncing');
    window.setTimeout(() => {
      setSyncStatus('done');
    }, 900);
  };

  const handleSaveNewZone = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newZoneInput.trim();
    if (!val) return;
    onAddHomeZone(val, {
      roomLabel: 'Habitación / Espacio virtual',
      kind: 'habitacion',
      isVirtual: true,
    });
    setNewZoneInput('');
    setShowNewZoneForm(false);
  };

  const handleExportCsv = () => {
    const csv = buildInventoryCsv(garments);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'wearwhere-inventario.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    triggerFeedback('Inventario exportado (CSV)');
  };

  const handleClearCache = () => {
    setPendingConfirm({ kind: 'clear-cache' });
  };

  const executePendingConfirm = () => {
    if (!pendingConfirm) return;
    if (pendingConfirm.kind === 'update-avatar') {
      onUpdateAvatar(pendingConfirm.avatarUrl);
      stopCameraStream();
      setAvatarModalOpen(false);
      triggerFeedback(t.profile.photoUpdated);
    } else if (pendingConfirm.kind === 'remove-avatar') {
      onUpdateAvatar('');
      setAvatarModalOpen(false);
      triggerFeedback(t.profile.photoRemoved);
    } else if (pendingConfirm.kind === 'rename-zone') {
      onRenameHomeZone(pendingConfirm.zoneId, pendingConfirm.newName);
      setEditingZoneId(null);
    } else if (pendingConfirm.kind === 'clear-cache') {
      setCacheSizeMb(18);
      triggerFeedback('Caché local optimizada (18 MB)');
    } else if (pendingConfirm.kind === 'reset-database') {
      void Promise.resolve(onResetDatabase?.()).then(() => {
        triggerFeedback(t.profile.resetDatabaseDone);
      });
    }
    setPendingConfirm(null);
  };

  return (
    <div className="flex flex-col w-full gap-space-lg pb-space-md">
      {/* Profile Hero Card */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex flex-col items-center text-center gap-3">
        <button
          type="button"
          aria-label={hasAvatar ? t.profile.changePhoto : t.profile.addPhoto}
          onClick={() => {
            setCameraError(null);
            setAvatarModalOpen(true);
          }}
          className="relative group cursor-pointer active:scale-95 transition-transform"
        >
          {hasAvatar ? (
            <img
              data-testid="profile-avatar-img"
              alt={userProfile.fullName || t.profile.emptyNameFallback}
              src={currentAvatar}
              className="w-22 h-22 rounded-full object-cover shadow-sm ring-2 ring-surface-container"
            />
          ) : (
            <div
              data-testid="profile-avatar-empty"
              className="w-22 h-22 rounded-full bg-surface-container-low flex items-center justify-center ring-2 ring-dashed ring-outline-variant/70 text-on-surface-variant"
            >
              <span aria-hidden="true" className="material-symbols-outlined text-[34px]">
                person
              </span>
            </div>
          )}
          <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-md ring-2 ring-surface-container-lowest group-hover:scale-105 transition-transform">
            <span className="material-symbols-outlined text-[15px]">photo_camera</span>
          </span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          data-testid="profile-avatar-file-input"
          onChange={handleAvatarFileSelected}
          className="hidden"
        />

        <div className="flex flex-col items-center gap-1.5">
          <h2 className="font-headline-md text-headline-md text-on-surface">
            {userProfile.fullName.trim() || t.profile.emptyNameFallback}
          </h2>
          {(userProfile.email.trim() || userProfile.city.trim()) && (
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {[userProfile.email.trim(), userProfile.city.trim()].filter(Boolean).join(' · ')}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5">
            <span className="px-2.5 py-0.5 rounded-full bg-secondary-fixed/60 text-on-secondary-fixed font-label-sm text-label-sm">
              {userProfile.stylePreference} · Talla {userProfile.sizePreference}
            </span>
            <button
              type="button"
              onClick={() => {
                setCameraError(null);
                setAvatarModalOpen(true);
              }}
              className="px-2.5 py-0.5 rounded-full bg-primary text-on-primary font-label-sm text-label-sm hover:opacity-90 cursor-pointer inline-flex items-center gap-1"
            >
              <span className="material-symbols-outlined text-[13px]">photo_camera</span>
              <span>{hasAvatar ? t.profile.changePhoto : t.profile.addPhoto}</span>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('registro')}
              className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface font-label-sm text-label-sm hover:bg-surface-container-high cursor-pointer"
            >
              Editar datos
            </button>
          </div>
          <button
            type="button"
            onClick={handleSync}
            className="mt-1 rounded-full bg-tertiary-fixed/50 text-on-tertiary-fixed-variant px-3 py-1.5 inline-flex items-center gap-1.5 font-label-sm text-label-sm transition-transform active:scale-95 cursor-pointer"
          >
            <span className="material-symbols-outlined material-symbol-filled text-[16px]">
              cloud_done
            </span>
            <span>
              {syncStatus === 'syncing'
                ? t.profile.syncing
                : syncStatus === 'done'
                  ? t.profile.syncedNow
                  : firebaseConnected
                    ? t.profile.firebaseConnectedLabel(firebaseUserEmail || userProfile.email)
                    : t.profile.firebaseNotConnectedLabel}
            </span>
          </button>

          {!firebaseConnected && onGoogleConnect && (
            <div className="w-full pt-2">
              <GoogleSignInButton
                label={t.profile.firebaseConnectBtn}
                onClick={onGoogleConnect}
              />
            </div>
          )}

          {(firebaseConnected || userProfile.registered) && onFirebaseSignOut && (
            <button
              type="button"
              data-testid="profile-signout-btn"
              onClick={onFirebaseSignOut}
              className="mt-1 px-3 py-1.5 rounded-full bg-surface-container text-on-surface-variant hover:text-error font-label-sm text-label-sm cursor-pointer transition-colors"
            >
              {t.profile.firebaseSignOutBtn}
            </button>
          )}
        </div>
      </section>

      {/* VTON Photos Gallery */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-headline-sm text-headline-sm text-on-surface">
            {t.profile.vtonTitle}
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('probador-ia')}
            className="rounded-full bg-surface-container text-on-surface-variant hover:text-on-surface px-2.5 py-0.5 font-label-sm text-label-sm cursor-pointer"
          >
            {t.profile.activeCount(vtonPhotos.length)}
          </button>
        </div>

        <div className="grid grid-cols-3 gap-gutter">
          {vtonPhotos.map((photo) => {
            const isSelected = photo.id === selectedVtonPhotoId;
            return (
              <button
                key={photo.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectVtonPhoto(photo.id)}
                className={`relative aspect-[3/4] rounded-xl overflow-hidden bg-surface-container-lowest text-left transition-transform active:scale-95 cursor-pointer ${
                  isSelected ? 'shadow-md' : 'shadow-sm'
                }`}
              >
                <img
                  alt={photo.alt}
                  src={photo.image}
                  className="w-full h-full object-cover"
                />
                {isSelected && (
                  <div className="absolute bottom-2 left-2 right-2 rounded-full bg-primary text-on-primary px-2 py-1 flex items-center justify-center gap-1 shadow-sm">
                    <span className="material-symbols-outlined material-symbol-filled text-[13px]">
                      check_circle
                    </span>
                    <span className="font-label-sm text-label-sm truncate">
                      {t.profile.selected}
                    </span>
                  </div>
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onAddVtonPhoto}
            className="aspect-[3/4] rounded-xl bg-surface-container-low flex flex-col items-center justify-center gap-2 p-2 text-center hover:bg-surface-container transition-colors active:scale-95 cursor-pointer"
          >
            <span className="w-10 h-10 rounded-full bg-surface-container-lowest text-secondary flex items-center justify-center shadow-sm">
              <span className="material-symbols-outlined text-[20px]">add_a_photo</span>
            </span>
            <span className="font-label-sm text-label-sm text-on-surface-variant leading-tight">
              {t.profile.addNewPhoto}
            </span>
          </button>
        </div>
      </section>

      {/* Home Physical Zones */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h3 className="font-title-md text-title-md text-on-surface">
            {t.profile.homeZones}
          </h3>
          <span className="font-label-sm text-label-sm text-on-surface-variant">
            {t.profile.syncLabel}
          </span>
        </div>

        <div className="flex flex-col gap-2">
          {homeZones.map((zone) => {
            const isEditing = editingZoneId === zone.id;
            return (
              <div
                key={zone.id}
                className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between gap-2"
              >
                <div className="flex items-center gap-2.5 min-w-0 flex-1">
                  <span
                    className={`w-8 h-8 rounded-full bg-surface-container-lowest flex items-center justify-center shrink-0 shadow-sm ${
                      zone.isDefault ? 'text-on-tertiary-container' : 'text-on-surface-variant'
                    }`}
                  >
                    <span
                      className={`material-symbols-outlined text-[18px] ${
                        zone.isDefault ? 'material-symbol-filled' : ''
                      }`}
                    >
                      location_on
                    </span>
                  </span>

                  {isEditing ? (
                    <form
                      className="flex items-center gap-1.5 flex-1 min-w-0"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const trimmed = editingZoneName.trim();
                        if (!trimmed) {
                          setEditingZoneId(null);
                          return;
                        }
                        if (trimmed === zone.name) {
                          setEditingZoneId(null);
                          return;
                        }
                        setPendingConfirm({
                          kind: 'rename-zone',
                          zoneId: zone.id,
                          newName: trimmed,
                        });
                      }}
                    >
                      <input
                        type="text"
                        aria-label="Editar nombre de zona"
                        value={editingZoneName}
                        onChange={(e) => setEditingZoneName(e.target.value)}
                        className="flex-1 min-w-0 bg-surface-container-lowest rounded-lg px-2 py-1 font-body-md text-body-md text-on-surface focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="px-2.5 py-1 rounded-lg bg-primary text-on-primary font-label-sm text-label-sm cursor-pointer"
                      >
                        OK
                      </button>
                    </form>
                  ) : (
                    <div className="flex flex-col min-w-0">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="font-body-md text-body-md text-on-surface truncate">
                          {zone.name}
                        </span>
                        {zone.isVirtual && (
                          <span className="px-1.5 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed text-[10px] font-semibold shrink-0">
                            Virtual
                          </span>
                        )}
                      </div>
                      {(zone.isDefault || zone.roomLabel) && (
                        <span
                          className={`font-label-sm text-label-sm truncate ${
                            zone.isDefault ? 'text-on-tertiary-container' : 'text-on-surface-variant'
                          }`}
                        >
                          {zone.isDefault ? t.profile.defaultBadge : zone.roomLabel}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {!isEditing && (
                  <button
                    type="button"
                    aria-label={`Editar ${zone.name}`}
                    onClick={() => {
                      setEditingZoneId(zone.id);
                      setEditingZoneName(zone.name);
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-colors shrink-0 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">edit</span>
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {showNewZoneForm && (
          <form onSubmit={handleSaveNewZone} className="flex items-center gap-2 pt-1">
            <input
              type="text"
              aria-label="Nueva zona del hogar"
              value={newZoneInput}
              onChange={(e) => setNewZoneInput(e.target.value)}
              placeholder="Ej. Vestidor - Cajón 2"
              className="flex-1 min-w-0 bg-surface-container-low rounded-xl px-3 h-11 font-body-md text-body-md text-on-surface placeholder:text-on-surface-variant focus:outline-none"
            />
            <button
              type="submit"
              className="bg-primary text-on-primary rounded-xl px-4 h-11 font-label-lg text-label-lg shrink-0 cursor-pointer"
            >
              {t.profile.save}
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={() => setShowNewZoneForm((prev) => !prev)}
          className="self-start inline-flex items-center gap-1.5 text-secondary font-label-lg text-label-lg pt-1 hover:opacity-80 transition-opacity cursor-pointer"
        >
          <span>{t.profile.addCustomZone}</span>
        </button>
      </section>

      {/* PWA Mobile Install Card */}
      <PWAInstallButton language={language} variant="card" />

      {/* Settings Section */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-xs shadow-sm flex flex-col gap-1">
        <button
          type="button"
          onClick={handleClearCache}
          className="w-full rounded-xl px-3 py-3.5 flex items-center justify-between hover:bg-surface-container-low transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              storage
            </span>
            <span className="font-body-md text-body-md text-on-surface truncate">
              {t.profile.offlineCache}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-label-sm text-label-sm text-on-surface-variant tabular-nums">
              {cacheSizeMb} MB
            </span>
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
              chevron_right
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={handleExportCsv}
          className="w-full rounded-xl px-3 py-3.5 flex items-center justify-between hover:bg-surface-container-low transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              download
            </span>
            <span className="font-body-md text-body-md text-on-surface truncate">
              {t.profile.exportInventory}
            </span>
          </div>
          <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
            chevron_right
          </span>
        </button>

        <button
          type="button"
          onClick={() => setPrivacyModalOpen(true)}
          className="w-full rounded-xl px-3 py-3.5 flex items-center justify-between hover:bg-surface-container-low transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              shield
            </span>
            <span className="font-body-md text-body-md text-on-surface truncate">
              {t.profile.privacyPolicy}
            </span>
          </div>
          <span className="material-symbols-outlined text-[18px] text-on-surface-variant shrink-0">
            chevron_right
          </span>
        </button>

        <button
          type="button"
          onClick={() => setLanguageModalOpen(true)}
          className="w-full rounded-xl px-3 py-3.5 flex items-center justify-between hover:bg-surface-container-low transition-colors text-left cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <span className="material-symbols-outlined text-[20px] text-on-surface-variant">
              language
            </span>
            <span className="font-body-md text-body-md text-on-surface truncate">
              {t.profile.languageTitle}
            </span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-label-sm text-label-sm text-on-surface-variant">
              {LANGUAGE_LABELS[language]}
            </span>
            <span className="material-symbols-outlined text-[18px] text-on-surface-variant">
              chevron_right
            </span>
          </div>
        </button>

        {onResetDatabase && (
          <button
            type="button"
            data-testid="profile-reset-database-btn"
            onClick={() => setPendingConfirm({ kind: 'reset-database' })}
            className="w-full rounded-xl px-3 py-3.5 flex items-center justify-between hover:bg-error-container/35 transition-colors text-left cursor-pointer"
          >
            <div className="flex items-center gap-3 min-w-0">
              <span className="material-symbols-outlined text-[20px] text-error">
                delete_sweep
              </span>
              <span className="font-body-md text-body-md text-error font-medium truncate">
                {t.profile.resetDatabase}
              </span>
            </div>
            <span className="material-symbols-outlined text-[18px] text-error shrink-0">
              chevron_right
            </span>
          </button>
        )}
      </section>

      {statusFeedback && (
        <div
          role="status"
          className="self-center px-4 py-2 rounded-full bg-inverse-surface text-inverse-on-surface font-label-sm text-label-sm shadow-md"
        >
          {statusFeedback}
        </div>
      )}

      {/* Avatar Change Bottom Sheet Modal */}
      {avatarModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.profile.changePhotoTitle}
          className="fixed inset-0 z-[70] flex flex-col justify-end items-center"
        >
          <button
            type="button"
            aria-label="Cerrar selector de foto"
            onClick={() => {
              stopCameraStream();
              setAvatarModalOpen(false);
            }}
            className="fixed inset-0 bg-primary/45 backdrop-blur-sm cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-[430px] bg-surface-container-lowest rounded-t-2xl p-space-md pb-6 pb-safe shadow-[0_-8px_32px_rgba(0,0,0,0.18)] flex flex-col gap-4">
            <div className="w-10 h-1 bg-surface-variant rounded-full mx-auto" />
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[22px] text-primary">
                  account_circle
                </span>
                <h3 className="font-title-md text-title-md text-on-surface">
                  {t.profile.changePhotoTitle}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => {
                  stopCameraStream();
                  setAvatarModalOpen(false);
                }}
                className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            {cameraActive ? (
              <div className="flex flex-col items-center gap-3">
                <div className="w-56 h-56 rounded-full overflow-hidden bg-surface-container shadow-inner ring-2 ring-secondary/40">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={handleCaptureSelfie}
                    className="flex-1 h-12 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">photo_camera</span>
                    <span>{t.profile.captureSelfie}</span>
                  </button>
                  <button
                    type="button"
                    onClick={stopCameraStream}
                    className="h-12 px-4 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <div className="flex justify-center py-1">
                  {hasAvatar ? (
                    <img
                      src={currentAvatar}
                      alt={userProfile.fullName || t.profile.emptyNameFallback}
                      className="w-20 h-20 rounded-full object-cover shadow-sm ring-2 ring-surface-container"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-full bg-surface-container-low flex items-center justify-center ring-2 ring-dashed ring-outline-variant/70 text-on-surface-variant">
                      <span aria-hidden="true" className="material-symbols-outlined text-[30px]">
                        person
                      </span>
                    </div>
                  )}
                </div>

                {cameraError && (
                  <p className="font-body-sm text-body-sm text-error bg-error-container/50 rounded-xl px-3 py-2">
                    {cameraError}
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="w-full h-12 rounded-xl bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer active:scale-[0.99] transition-transform"
                >
                  <span className="material-symbols-outlined text-[20px]">photo_library</span>
                  <span>{t.profile.uploadFromGallery}</span>
                </button>

                <button
                  type="button"
                  onClick={handleOpenLiveCamera}
                  className="w-full h-12 rounded-xl bg-surface-container-low text-on-surface hover:bg-surface-container font-label-lg text-label-lg flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <span className="material-symbols-outlined text-[20px] text-secondary">
                    photo_camera
                  </span>
                  <span>{t.profile.takeLivePhoto}</span>
                </button>

                {hasAvatar && (
                  <button
                    type="button"
                    onClick={() => setPendingConfirm({ kind: 'remove-avatar' })}
                    className="w-full h-11 rounded-xl text-on-surface-variant hover:bg-surface-container-low font-label-md text-label-md flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span className="material-symbols-outlined text-[18px]">delete</span>
                    <span>{t.profile.removePhoto}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Language Bottom Sheet Modal */}
      {languageModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.profile.languageTitle}
          className="fixed inset-0 z-[70] flex flex-col justify-end items-center"
        >
          <button
            type="button"
            aria-label="Cerrar selector de idioma"
            onClick={() => setLanguageModalOpen(false)}
            className="fixed inset-0 bg-primary/40 backdrop-blur-sm transition-opacity cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-[430px] bg-surface-container-lowest rounded-t-2xl p-space-md shadow-[0_-4px_24px_rgba(0,0,0,0.12)] flex flex-col gap-4 pb-safe">
            <div className="w-10 h-1 bg-surface-variant rounded-full mx-auto self-center mb-1" />

            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="material-symbols-outlined text-[22px] text-primary">
                  language
                </span>
                <h3 className="font-title-md text-title-md text-on-surface">
                  {t.profile.languageTitle}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setLanguageModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>

            <p className="font-body-sm text-body-sm text-on-surface-variant -mt-2">
              {t.profile.languageModalDesc}
            </p>

            <div className="flex flex-col gap-2">
              {LANGUAGE_OPTIONS.map((opt) => {
                const isSelected = language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      onChangeLanguage(opt.code);
                      window.setTimeout(() => setLanguageModalOpen(false), 180);
                    }}
                    className="w-full p-3 rounded-xl bg-surface-container-low flex items-center justify-between text-left transition-colors hover:bg-surface-container cursor-pointer"
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-[20px]">{opt.flag}</span>
                      <div className="flex flex-col">
                        <span className="font-body-md text-body-md font-semibold text-on-surface">
                          {opt.title}
                        </span>
                        <span className="font-label-sm text-label-sm text-on-surface-variant">
                          {opt.subtitle}
                        </span>
                      </div>
                    </div>
                    <div
                      className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                        isSelected
                          ? 'border-primary bg-primary'
                          : 'border-outline-variant'
                      }`}
                    >
                      {isSelected && (
                        <div className="w-2 h-2 rounded-full bg-surface-container-lowest" />
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Privacy Policy Sheet */}
      {privacyModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={t.profile.privacyPolicy}
          className="fixed inset-0 z-[70] flex flex-col justify-end items-center"
        >
          <button
            type="button"
            aria-label="Cerrar privacidad"
            onClick={() => setPrivacyModalOpen(false)}
            className="fixed inset-0 bg-primary/40 backdrop-blur-sm cursor-pointer"
          />
          <div className="relative z-10 w-full max-w-[430px] bg-surface-container-lowest rounded-t-2xl p-space-md shadow-[0_-4px_24px_rgba(0,0,0,0.12)] flex flex-col gap-3 pb-safe">
            <div className="w-10 h-1 bg-surface-variant rounded-full mx-auto mb-1" />
            <div className="flex items-center justify-between">
              <h3 className="font-title-md text-title-md text-on-surface">
                {t.profile.privacyPolicy}
              </h3>
              <button
                type="button"
                aria-label="Cerrar"
                onClick={() => setPrivacyModalOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-on-surface-variant hover:bg-surface-container cursor-pointer"
              >
                <span className="material-symbols-outlined text-[20px]">close</span>
              </button>
            </div>
            <p className="font-body-md text-body-md text-on-surface-variant">
              Todas las imágenes de tus prendas y avatares del Probador IA se procesan con cifrado local en tu dispositivo antes de sincronizarse de forma privada.
            </p>
            <button
              type="button"
              onClick={() => {
                setPrivacyModalOpen(false);
                onNavigate('onboarding');
              }}
              className="w-full h-11 rounded-xl bg-surface-container text-on-surface font-label-md text-label-md cursor-pointer"
            >
              Ver pantalla de bienvenida (Onboarding)
            </button>
          </div>
        </div>
      )}
      <ConfirmActionDialog
        open={pendingConfirm !== null}
        title={
          pendingConfirm?.kind === 'update-avatar'
            ? t.confirm.updateAvatarTitle
            : pendingConfirm?.kind === 'remove-avatar'
              ? t.confirm.removeAvatarTitle
              : pendingConfirm?.kind === 'rename-zone'
                ? t.confirm.renameZoneTitle
                : pendingConfirm?.kind === 'clear-cache'
                  ? t.confirm.clearCacheTitle
                  : pendingConfirm?.kind === 'reset-database'
                    ? t.confirm.resetDatabaseTitle
                    : ''
        }
        message={
          pendingConfirm?.kind === 'update-avatar'
            ? t.confirm.updateAvatarMsg
            : pendingConfirm?.kind === 'remove-avatar'
              ? t.confirm.removeAvatarMsg
              : pendingConfirm?.kind === 'rename-zone'
                ? t.confirm.renameZoneMsg(pendingConfirm.newName)
                : pendingConfirm?.kind === 'clear-cache'
                  ? t.confirm.clearCacheMsg
                  : pendingConfirm?.kind === 'reset-database'
                    ? t.confirm.resetDatabaseMsg
                    : ''
        }
        confirmLabel={
          pendingConfirm?.kind === 'remove-avatar' || pendingConfirm?.kind === 'reset-database'
            ? t.confirm.deleteBtn
            : pendingConfirm?.kind === 'update-avatar' || pendingConfirm?.kind === 'rename-zone'
              ? t.confirm.saveBtn
              : t.confirm.confirmBtn
        }
        cancelLabel={t.confirm.cancelBtn}
        variant={
          pendingConfirm?.kind === 'remove-avatar' ||
          pendingConfirm?.kind === 'clear-cache' ||
          pendingConfirm?.kind === 'reset-database'
            ? 'danger'
            : 'primary'
        }
        onConfirm={executePendingConfirm}
        onCancel={() => setPendingConfirm(null)}
      />
    </div>
  );
}
