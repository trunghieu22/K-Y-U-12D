import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, updateProfile, User } from 'firebase/auth';
import {
  arrayRemove,
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  AccountProfileModal,
  AccountProfileSavePayload,
} from './components/AccountProfileModal';
import { AuthPromptModal } from './components/AuthPromptModal';
import {
  ClassShowcaseItem,
  ClassShowcaseViewer,
} from './components/ClassShowcaseModal';
import { HeroManagerModal, HeroPhotoRecord } from './components/HeroManagerModal';
import { LightboxModal } from './components/LightboxModal';
import { MemberEditModal } from './components/MemberEditModal';
import { MemberGalleryModal } from './components/MemberGalleryModal';
import { MusicConfig, MusicPlayerWidget } from './components/MusicPlayerWidget';
import { PostEditModal, PostEditTarget } from './components/PostEditModal';
import { SmartImg } from './components/SmartImg';
import {
  TimelineEditModal,
  TimelineModalTarget,
  TimelineSaveValues,
} from './components/TimelineEditModal';
import { StagedPhoto, UploadModal } from './components/UploadModal';
import { YearbookHighlightsSlideshow } from './components/YearbookHighlightsSlideshow';
import {
  DRIVE_ALL_PHOTOS,
  DRIVE_GROUP_PHOTOS,
  DrivePhotoEntry,
} from './data/driveGallery';
import {
  ALBUMS,
  AlbumName,
  DEFAULT_MEMBERS,
  HEART_PATH,
  LetterItem,
  MemberItem,
  NOTE_COLOR_PRESETS,
  NoteColor,
  NoteItem,
  PhotoItem,
  SceneKey,
  SCENES,
  SEED_LETTERS,
  SEED_NOTES,
  SEED_PHOTOS,
  TIMELINE_ITEMS,
  TimelineItem,
  TimelineVariant,
} from './data/yearbookData';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './firebase';
import {
  deleteMediaAsset,
  evictCachedMediaUrl,
  resolveMediaUrl,
  saveMediaAsset,
} from './utils/mediaStorage';
import {
  cdText,
  fmtD,
  fmtT,
  launchConfetti,
  mulberry,
  norm,
  pad,
  prefersReducedMotion,
  processImageFile,
  relTime,
  setAmbient,
  setSoundEnabled,
  sfx,
} from './utils/soundAndEffects';

const HERO_DEFAULT_PHOTOS: DrivePhotoEntry[] = [
  {
    id: 'hero-default-1',
    folder: 'f1',
    src: '/assets/aistudio/CTT08087_2137fcb4.jpg',
    w: 1600,
    h: 1067,
  },
  {
    id: 'hero-default-2',
    folder: 'f1',
    src: '/assets/aistudio/image_a83b5c72.jpg',
    w: 1428,
    h: 952,
  },
  {
    id: 'hero-default-3',
    folder: 'f1',
    src: '/assets/aistudio/image_318fc7f7.jpg',
    w: 1428,
    h: 952,
  },
];

const DEFAULT_MUSIC_CONFIG: MusicConfig = {
  youtubeUrl: '',
  videoId: '',
  title: '',
  enabled: false,
};

const PREFS_KEY = 'kyeu12d-prefs-v1';
const ADMIN_EMAILS = new Set(['hieunt220209@gmail.com', 'khanhhuyenn16209@gmail.com']);
const GRAD_TS = new Date('2027-05-31T07:00:00+07:00').getTime();
const SUMMARY_UNLOCK_TS = new Date('2027-05-01T00:00:00+07:00').getTime();
const SEED_NOTE_IDS = new Set(SEED_NOTES.map((n) => n.id));
const SEED_LETTER_IDS = new Set(SEED_LETTERS.map((l) => l.id));
const TOTAL_MEMBER_SLOTS = 37;
const DEFAULT_MEMBER_ORDER: number[] = [
  36,
  ...Array.from({ length: 36 }, (_, i) => i),
];

function normalizeMemberOrder(raw: unknown): number[] {
  if (!Array.isArray(raw) || raw.length !== TOTAL_MEMBER_SLOTS) {
    return DEFAULT_MEMBER_ORDER;
  }
  const seen = new Set<number>();
  const out: number[] = [];
  for (const item of raw) {
    if (
      typeof item !== 'number' ||
      !Number.isInteger(item) ||
      item < 0 ||
      item >= TOTAL_MEMBER_SLOTS ||
      seen.has(item)
    ) {
      return DEFAULT_MEMBER_ORDER;
    }
    seen.add(item);
    out.push(item);
  }
  return out.length === TOTAL_MEMBER_SLOTS ? out : DEFAULT_MEMBER_ORDER;
}

function isDarkHex(hex: string): boolean {
  const m = /^#([0-9a-fA-F]{6})$/.exec(hex);
  if (!m) return false;
  const n = parseInt(m[1], 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255 < 0.54;
}

type SortMode = 'new' | 'old' | 'love';

interface Prefs {
  sound: boolean;
  sort: SortMode;
  dense: boolean;
  studio: boolean;
}

interface ToastRecord {
  id: string;
  msg: string;
  tone: 'ok' | 'warn' | 'err' | 'info';
  action?: string;
  onAction?: () => void;
  onExpire?: () => void;
  timer: number;
}

interface RemotePhotoDoc {
  id: string;
  url: string;
  w: number;
  h: number;
  cap: string;
  album: AlbumName;
  loc: string;
  ts: number;
  tags: string[];
  lovesCount: number;
  seed: boolean;
  seedScene: string;
  seedNum: number;
  isHidden: boolean;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
}

interface RemoteMemberDoc {
  memberIndex: number;
  name: string;
  nick: string;
  role: string;
  roleColor?: string;
  quote: string;
  st?: string;
  avatarUrl: string;
  updatedBy?: string;
}

interface RemoteNoteDoc {
  id: string;
  who: string;
  msg: string;
  color: NoteColor;
  lovesCount: number;
  ts: number;
  authorUid: string;
}

interface RemoteLetterDoc {
  id: string;
  who: string;
  msg: string;
  openAt: number;
  opened: boolean;
  authorUid: string;
}

interface RemoteTimelineDoc {
  id: string;
  date: string;
  sortTs: number;
  year: string;
  season: string;
  title: string;
  desc: string;
  variant: TimelineVariant;
  seed: boolean;
  isHidden: boolean;
  authorUid: string;
}

const PHOTO_FALLBACK_SRC =
  'data:image/svg+xml;charset=utf-8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600" viewBox="0 0 800 600"><rect width="800" height="600" fill="#D6E8F2"/><rect x="280" y="210" width="240" height="160" rx="18" fill="none" stroke="#4E6089" stroke-width="6"/><circle cx="350" cy="265" r="18" fill="#4E6089"/><path d="M295 350l65-65 48 48 34-34 63 51" fill="none" stroke="#4E6089" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  );

function pickRandomDistinct(
  pool: DrivePhotoEntry[],
  count: number,
  excludeIds?: Set<string>,
): DrivePhotoEntry[] {
  if (!pool.length) return [];
  const filtered = excludeIds?.size
    ? pool.filter((item) => !excludeIds.has(item.id))
    : [];
  const source = filtered.length >= count ? [...filtered] : [...pool];
  for (let i = source.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = source[i];
    source[i] = source[j];
    source[j] = tmp;
  }
  return source.slice(0, Math.min(count, source.length));
}

function driveHighResUrl(entry: DrivePhotoEntry): string {
  return entry.id && !entry.id.startsWith('hero-')
    ? `https://lh3.googleusercontent.com/d/${entry.id}=w2400`
    : entry.src;
}

async function preloadImage(src: string): Promise<boolean> {
  let target = src;
  try {
    target = await resolveMediaUrl(src);
  } catch {
    return false;
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.referrerPolicy = 'no-referrer';
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = target;
  });
}

const GALLERY_PAGE_SIZE = 12;

function loadPrefs(): Prefs {
  const def: Prefs = { sound: true, sort: 'new', dense: false, studio: true };
  try {
    const raw = localStorage.getItem(PREFS_KEY);
    if (!raw) return def;
    return { ...def, ...JSON.parse(raw) };
  } catch {
    return def;
  }
}

export default function App() {
  const [prefs, setPrefs] = useState<Prefs>(loadPrefs);
  const [user, setUser] = useState<User | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authActionLabel, setAuthActionLabel] = useState<string>('');
  const [authLoading, setAuthLoading] = useState(false);
  const [customDisplayName, setCustomDisplayName] = useState('');
  const [customAvatarUrl, setCustomAvatarUrl] = useState('');
  const [userProfileExists, setUserProfileExists] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileModalMode, setProfileModalMode] = useState<'onboarding' | 'manage'>('onboarding');
  const [savingProfile, setSavingProfile] = useState(false);
  const pendingAuthActionRef = useRef<((u: User) => void) | null>(null);
  const promptedOnboardingUidRef = useRef<string | null>(null);

  // Remote Firestore Collections
  const [remotePhotos, setRemotePhotos] = useState<Record<string, RemotePhotoDoc>>({});
  const [remoteMembers, setRemoteMembers] = useState<Record<number, RemoteMemberDoc>>({});
  const [memberOrder, setMemberOrder] = useState<number[]>(DEFAULT_MEMBER_ORDER);
  const [remoteNotes, setRemoteNotes] = useState<Record<string, RemoteNoteDoc>>({});
  const [remoteLetters, setRemoteLetters] = useState<Record<string, RemoteLetterDoc>>({});
  const [remoteTimeline, setRemoteTimeline] = useState<Record<string, RemoteTimelineDoc>>({});
  const [remoteHeroPhotos, setRemoteHeroPhotos] = useState<HeroPhotoRecord[]>([]);
  const [musicConfig, setMusicConfig] = useState<MusicConfig>(DEFAULT_MUSIC_CONFIG);
  const [ytMusicPlaying, setYtMusicPlaying] = useState(false);

  // User Likes
  const [likedPhotoIds, setLikedPhotoIds] = useState<Set<string>>(new Set());
  const [likedNoteIds, setLikedNoteIds] = useState<Set<string>>(new Set());
  const [userLikesExists, setUserLikesExists] = useState(false);

  // Pending deletions (for 6s Undo toast)
  const [pendingHiddenPhotoIds, setPendingHiddenPhotoIds] = useState<Set<string>>(new Set());
  const pendingHiddenPhotoSetRef = useRef<Set<string>>(new Set());
  pendingHiddenPhotoSetRef.current = pendingHiddenPhotoIds;
  const inFlightSeedRef = useRef<Map<string, Promise<void>>>(new Map());
  const [pendingDeletedNoteIds, setPendingDeletedNoteIds] = useState<Set<string>>(new Set());
  const [pendingDeletedLetterIds, setPendingDeletedLetterIds] = useState<Set<string>>(new Set());
  const [pendingHiddenTimelineIds, setPendingHiddenTimelineIds] = useState<Set<string>>(new Set());

  // Dynamic Drive Galleries (Hero, Trang 2, Phòng trưng bày)
  const [heroHistory, setHeroHistory] = useState<DrivePhotoEntry[]>(() =>
    pickRandomDistinct(HERO_DEFAULT_PHOTOS, 1),
  );
  const [heroPos, setHeroPos] = useState(0);
  const [heroCycleVersion, setHeroCycleVersion] = useState(0);
  const heroNavLockRef = useRef(false);
  const [heroManagerOpen, setHeroManagerOpen] = useState(false);

  const [trang2Photos, setTrang2Photos] = useState<DrivePhotoEntry[]>(() =>
    pickRandomDistinct(DRIVE_GROUP_PHOTOS, 3),
  );
  const [galleryPage, setGalleryPage] = useState(1);
  const galleryViewportRef = useRef<HTMLDivElement | null>(null);
  const galleryPagesTrackRef = useRef<HTMLDivElement | null>(null);

  const [brokenAvatarIds, setBrokenAvatarIds] = useState<Set<string>>(new Set());
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Set<string>>(new Set());
  const [photoRetryMap, setPhotoRetryMap] = useState<Record<string, number>>({});

  useEffect(() => {
    const handleOnline = () => {
      setBrokenAvatarIds(new Set());
      setBrokenPhotoIds(new Set());
      setPhotoRetryMap({});
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, []);

  // UI & Filter state
  const [searchInput, setSearchInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [activeAlbum, setActiveAlbum] = useState<string>('all');
  const [flippedMembers, setFlippedMembers] = useState<Set<number>>(new Set());
  const [holdingMemberIdx, setHoldingMemberIdx] = useState<number | null>(null);
  const [memberGalleryIndex, setMemberGalleryIndex] = useState<number | null>(null);
  const memberHoldTimerRef = useRef<number | null>(null);
  const memberHoldOriginRef = useRef<{ x: number; y: number; idx: number } | null>(null);
  const suppressMemberFlipClickRef = useRef<number | null>(null);
  const [editingMemberIndex, setEditingMemberIndex] = useState<number | null>(null);
  const [savingMember, setSavingMember] = useState(false);
  const [reorderMembersMode, setReorderMembersMode] = useState(false);
  const [selectedMoveMemberIdx, setSelectedMoveMemberIdx] = useState<number | null>(null);
  const [dragMemberIdx, setDragMemberIdx] = useState<number | null>(null);
  const [dragOverMemberIdx, setDragOverMemberIdx] = useState<number | null>(null);
  const [savingMemberOrder, setSavingMemberOrder] = useState(false);
  const [editingTimelineTarget, setEditingTimelineTarget] = useState<TimelineModalTarget>(null);
  const [savingTimeline, setSavingTimeline] = useState(false);
  const [editingPostTarget, setEditingPostTarget] = useState<PostEditTarget>(null);
  const [savingPostEdit, setSavingPostEdit] = useState(false);

  // Modals & Playback
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadProcessing, setUploadProcessing] = useState(false);
  const [scViewerItems, setScViewerItems] = useState<ClassShowcaseItem[]>([]);
  const [scViewerOpen, setScViewerOpen] = useState(false);
  const [scViewerIndex, setScViewerIndex] = useState(0);
  const [lbOpen, setLbOpen] = useState(false);
  const [lbInitialShowLikers, setLbInitialShowLikers] = useState(false);
  const [lbIds, setLbIds] = useState<string[]>([]);
  const [lbIndex, setLbIndex] = useState(0);
  const [playing, setPlaying] = useState(false);

  // Nav & Scroll
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeNavSec, setActiveNavSec] = useState('hero');
  const [navScrolled, setNavScrolled] = useState(false);
  const [showToTop, setShowToTop] = useState(false);
  const [scrollPct, setScrollPct] = useState(0);
  const [tlPct, setTlPct] = useState(0);
  const [tlYear, setTlYear] = useState('2026');
  const [tlSeason, setTlSeason] = useState('khai giảng năm cuối');

  // Guestbook & Time Capsule forms
  const [noteWho, setNoteWho] = useState('');
  const [noteMsg, setNoteMsg] = useState('');
  const [noteColor, setNoteColor] = useState<NoteColor>('#FFE3A3');
  const [shakeNoteField, setShakeNoteField] = useState<'who' | 'msg' | null>(null);

  const [capWho, setCapWho] = useState('');
  const [capMsg, setCapMsg] = useState('');
  const [capWhen, setCapWhen] = useState('157788000000');
  const [shakeCapField, setShakeCapField] = useState<'who' | 'msg' | null>(null);

  // Live 1s Clock
  const [now, setNow] = useState(() => Date.now());
  const prevReadyLettersRef = useRef<Set<string>>(new Set());
  const firstClockCheckRef = useRef(true);

  // Toasts
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const toastsRef = useRef<ToastRecord[]>([]);
  toastsRef.current = toasts;

  const tlRef = useRef<HTMLDivElement>(null);
  const noteNameRef = useRef<HTMLInputElement>(null);
  const noteMsgRef = useRef<HTMLTextAreaElement>(null);
  const capNameRef = useRef<HTMLInputElement>(null);
  const capMsgRef = useRef<HTMLTextAreaElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const rm = prefersReducedMotion();
  const isUserAdmin = useCallback(
    (u: User | null) =>
      Boolean(u?.email && ADMIN_EMAILS.has(u.email.trim().toLowerCase())),
    [],
  );
  const isAdmin = isUserAdmin(user);
  const accountDisplayName = useMemo(() => {
    const fallback =
      customDisplayName ||
      user?.displayName ||
      (user?.email ? user.email.split('@')[0] : '') ||
      'Thành viên 12D';
    return fallback.slice(0, 60);
  }, [customDisplayName, user]);
  const accountAvatarUrl = useMemo(
    () => customAvatarUrl || user?.photoURL || '',
    [customAvatarUrl, user],
  );

  // Save prefs
  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
    setSoundEnabled(prefs.sound);
  }, [prefs]);

  // Dismiss toast helper
  const dismissToast = useCallback((id: string, actioned: boolean) => {
    const rec = toastsRef.current.find((t) => t.id === id);
    if (!rec) return;
    window.clearTimeout(rec.timer);
    if (actioned && rec.onAction) rec.onAction();
    if (!actioned && rec.onExpire) rec.onExpire();
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback(
    (
      msg: string,
      optOrTone:
        | 'ok'
        | 'warn'
        | 'err'
        | 'info'
        | {
            tone?: 'ok' | 'warn' | 'err' | 'info';
            action?: string;
            onAction?: () => void;
            onExpire?: () => void;
            dur?: number;
          } = {},
    ) => {
      const opt = typeof optOrTone === 'string' ? { tone: optOrTone } : optOrTone;
      if (toastsRef.current.length >= 3) {
        dismissToast(toastsRef.current[0].id, false);
      }
      const id = `t_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      const timer = window.setTimeout(() => dismissToast(id, false), opt.dur || 5200);
      setToasts((prev) => [
        ...prev,
        {
          id,
          msg,
          tone: opt.tone || 'ok',
          action: opt.action,
          onAction: opt.onAction,
          onExpire: opt.onExpire,
          timer,
        },
      ]);
    },
    [dismissToast],
  );

  const handleToast = useCallback(
    (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => {
      showToast(msg, { tone });
    },
    [showToast],
  );

  // Firebase Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        try {
          const snap = await getDoc(doc(db, 'userLikes', u.uid));
          if (snap.exists()) {
            const data = snap.data() as { photoIds?: string[]; noteIds?: string[] };
            setLikedPhotoIds(new Set(Array.isArray(data.photoIds) ? data.photoIds : []));
            setLikedNoteIds(new Set(Array.isArray(data.noteIds) ? data.noteIds : []));
            setUserLikesExists(true);
          } else {
            setLikedPhotoIds(new Set());
            setLikedNoteIds(new Set());
            setUserLikesExists(false);
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.GET, `userLikes/${u.uid}`);
          } catch {
            // logged cleanly
          }
        }

        try {
          const profileSnap = await getDoc(doc(db, 'userProfiles', u.uid));
          if (profileSnap.exists()) {
            const pData = profileSnap.data() as { displayName?: string; avatarUrl?: string };
            const savedName =
              typeof pData.displayName === 'string' ? pData.displayName.trim().slice(0, 60) : '';
            const savedAvatar =
              typeof pData.avatarUrl === 'string' ? pData.avatarUrl.trim().slice(0, 512) : '';
            setCustomDisplayName(savedName);
            setCustomAvatarUrl(savedAvatar);
            setUserProfileExists(true);
            if (savedName) {
              setNoteWho((prev) => prev || savedName);
              setCapWho((prev) => prev || savedName);
            }
          } else {
            setCustomDisplayName('');
            setCustomAvatarUrl('');
            setUserProfileExists(false);
            const fallbackName = (u.displayName || (u.email ? u.email.split('@')[0] : ''))
              .trim()
              .slice(0, 60);
            if (fallbackName) {
              setNoteWho((prev) => prev || fallbackName);
              setCapWho((prev) => prev || fallbackName);
            }
            if (promptedOnboardingUidRef.current !== u.uid) {
              promptedOnboardingUidRef.current = u.uid;
              setProfileModalMode('onboarding');
              setProfileModalOpen(true);
            }
          }
        } catch (err) {
          try {
            handleFirestoreError(err, OperationType.GET, `userProfiles/${u.uid}`);
          } catch {
            // logged cleanly
          }
        }
      } else {
        setLikedPhotoIds(new Set());
        setLikedNoteIds(new Set());
        setUserLikesExists(false);
        setCustomDisplayName('');
        setCustomAvatarUrl('');
        setUserProfileExists(false);
        setProfileModalOpen(false);
        setReorderMembersMode(false);
        setSelectedMoveMemberIdx(null);
        setDragMemberIdx(null);
        setDragOverMemberIdx(null);
        setNoteWho('');
        setCapWho('');
        promptedOnboardingUidRef.current = null;
      }
    });
    return () => unsub();
  }, []);

  // Firestore Public Subscriptions (works for everyone without login!)
  useEffect(() => {
    const qPhotos = query(
      collection(db, 'photos'),
      where('isPublic', '==', true),
      limit(500),
    );
    const unsubPhotos = onSnapshot(
      qPhotos,
      (snap) => {
        const next: Record<string, RemotePhotoDoc> = {};
        snap.forEach((d) => {
          const v = d.data() as RemotePhotoDoc;
          next[d.id] = { ...v, id: d.id };
        });
        setRemotePhotos(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'photos');
        } catch {
          showToast('Không thể đồng bộ album ảnh từ máy chủ.', 'err');
        }
      },
    );

    const qMembers = query(
      collection(db, 'members'),
      where('isPublic', '==', true),
      limit(100),
    );
    const unsubMembers = onSnapshot(
      qMembers,
      (snap) => {
        const next: Record<number, RemoteMemberDoc> = {};
        snap.forEach((d) => {
          const v = d.data() as RemoteMemberDoc;
          if (typeof v.memberIndex === 'number') {
            next[v.memberIndex] = v;
          }
        });
        setRemoteMembers(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'members');
        } catch {
          showToast('Không thể đồng bộ danh sách thành viên.', 'err');
        }
      },
    );

    const qNotes = query(
      collection(db, 'notes'),
      where('isPublic', '==', true),
      limit(100),
    );
    const unsubNotes = onSnapshot(
      qNotes,
      (snap) => {
        const next: Record<string, RemoteNoteDoc> = {};
        snap.forEach((d) => {
          const v = d.data() as RemoteNoteDoc;
          next[d.id] = { ...v, id: d.id };
        });
        setRemoteNotes(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'notes');
        } catch {
          showToast('Không thể đồng bộ lưu bút.', 'err');
        }
      },
    );

    const qLetters = query(
      collection(db, 'letters'),
      where('isPublic', '==', true),
      limit(100),
    );
    const unsubLetters = onSnapshot(
      qLetters,
      (snap) => {
        const next: Record<string, RemoteLetterDoc> = {};
        snap.forEach((d) => {
          const v = d.data() as RemoteLetterDoc;
          next[d.id] = { ...v, id: d.id };
        });
        setRemoteLetters(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'letters');
        } catch {
          showToast('Không thể đồng bộ hộp thư thời gian.', 'err');
        }
      },
    );

    const qTimeline = query(
      collection(db, 'timeline'),
      where('isPublic', '==', true),
      limit(100),
    );
    const unsubTimeline = onSnapshot(
      qTimeline,
      (snap) => {
        const next: Record<string, RemoteTimelineDoc> = {};
        snap.forEach((d) => {
          const v = d.data() as RemoteTimelineDoc;
          next[d.id] = { ...v, id: d.id };
        });
        setRemoteTimeline(next);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'timeline');
        } catch {
          showToast('Không thể đồng bộ chuyến tàu thanh xuân.', 'err');
        }
      },
    );

    const unsubMemberLayout = onSnapshot(
      doc(db, 'memberLayout', 'order'),
      (snap) => {
        if (snap.exists()) {
          setMemberOrder(normalizeMemberOrder(snap.data()?.order));
        } else {
          setMemberOrder(DEFAULT_MEMBER_ORDER);
        }
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.GET, 'memberLayout/order');
        } catch {
          // Keep default ordering if layout doc cannot be read
        }
      },
    );

    const qHeroPhotos = query(
      collection(db, 'heroPhotos'),
      where('isPublic', '==', true),
      limit(100),
    );
    const unsubHeroPhotos = onSnapshot(
      qHeroPhotos,
      (snap) => {
        const list: HeroPhotoRecord[] = [];
        snap.forEach((d) => {
          const v = d.data() as Partial<HeroPhotoRecord>;
          if (typeof v.url === 'string' && v.url) {
            list.push({
              id: v.id || d.id,
              url: v.url,
              w: typeof v.w === 'number' ? v.w : 1600,
              h: typeof v.h === 'number' ? v.h : 1067,
              order: typeof v.order === 'number' ? v.order : 0,
              ts: typeof v.ts === 'number' ? v.ts : 0,
              authorUid: typeof v.authorUid === 'string' ? v.authorUid : '',
            });
          }
        });
        list.sort((a, b) => a.order - b.order || a.ts - b.ts);
        setRemoteHeroPhotos(list);
      },
      () => {
        // Keep crisp default hero photos on read error
      },
    );

    const unsubMusic = onSnapshot(
      doc(db, 'siteSettings', 'music'),
      (snap) => {
        if (snap.exists()) {
          const v = snap.data() as Partial<MusicConfig>;
          setMusicConfig({
            youtubeUrl: typeof v.youtubeUrl === 'string' ? v.youtubeUrl : '',
            videoId: typeof v.videoId === 'string' ? v.videoId : '',
            title: typeof v.title === 'string' ? v.title : 'Nhạc nền lớp 12D',
            enabled: Boolean(v.enabled && v.videoId),
          });
        } else {
          setMusicConfig(DEFAULT_MUSIC_CONFIG);
        }
      },
      () => {
        // Ignore if music settings not created yet
      },
    );

    return () => {
      unsubPhotos();
      unsubMembers();
      unsubNotes();
      unsubLetters();
      unsubTimeline();
      unsubMemberLayout();
      unsubHeroPhotos();
      unsubMusic();
    };
  }, [showToast]);

  const activeHeroPool = useMemo<DrivePhotoEntry[]>(() => {
    if (remoteHeroPhotos.length > 0) {
      return remoteHeroPhotos.map((p) => ({
        id: p.id,
        folder: 'f1' as const,
        src: p.url,
        w: p.w,
        h: p.h,
      }));
    }
    return HERO_DEFAULT_PHOTOS;
  }, [remoteHeroPhotos]);

  const activeHeroPoolKey = useMemo(
    () => activeHeroPool.map((p) => `${p.id}:${p.src}`).join('|'),
    [activeHeroPool],
  );
  const activeHeroPoolRef = useRef(activeHeroPool);
  activeHeroPoolRef.current = activeHeroPool;

  useEffect(() => {
    const pool = activeHeroPoolRef.current;
    if (!pool.length) return;
    setHeroHistory([pool[0]]);
    setHeroPos(0);
  }, [activeHeroPoolKey]);

  const heroPhoto = heroHistory[heroPos] || activeHeroPool[0] || HERO_DEFAULT_PHOTOS[0];
  const heroHistoryRef = useRef(heroHistory);
  const heroPosRef = useRef(heroPos);
  heroHistoryRef.current = heroHistory;
  heroPosRef.current = heroPos;
  const trang2PhotosRef = useRef(trang2Photos);
  trang2PhotosRef.current = trang2Photos;

  const advanceHeroRandom = useCallback(async () => {
    const pool = activeHeroPoolRef.current;
    if (heroNavLockRef.current || !pool.length) return;
    if (pool.length === 1) {
      setHeroHistory([pool[0]]);
      setHeroPos(0);
      return;
    }
    heroNavLockRef.current = true;
    try {
      const current = heroHistoryRef.current[heroPosRef.current];
      const exclude = current ? new Set([current.id]) : undefined;
      const [candidate] = pickRandomDistinct(pool, 1, exclude);
      if (!candidate) return;
      await preloadImage(candidate.src);
      setHeroHistory((prev) => {
        const sliced = prev.slice(Math.max(0, heroPosRef.current - 28), heroPosRef.current + 1);
        const nextList = [...sliced, candidate];
        setHeroPos(nextList.length - 1);
        return nextList;
      });
    } finally {
      heroNavLockRef.current = false;
    }
  }, []);

  const handleHeroNav = useCallback(
    async (dir: -1 | 1) => {
      const pool = activeHeroPoolRef.current;
      if (!pool.length) return;
      sfx.whoosh();
      setHeroCycleVersion((v) => v + 1);
      if (dir < 0) {
        if (heroPosRef.current > 0) {
          setHeroPos((p) => Math.max(0, p - 1));
          return;
        }
        const current = heroHistoryRef.current[0];
        const exclude = current ? new Set([current.id]) : undefined;
        const [candidate] = pickRandomDistinct(pool, 1, exclude);
        if (!candidate) return;
        await preloadImage(candidate.src);
        setHeroHistory((prev) => [candidate, ...prev.slice(0, 30)]);
        setHeroPos(0);
        return;
      }
      if (heroPosRef.current + 1 < heroHistoryRef.current.length) {
        setHeroPos((p) => p + 1);
        return;
      }
      await advanceHeroRandom();
    },
    [advanceHeroRandom],
  );

  // Auto-randomize Hero every 10s
  useEffect(() => {
    const t = window.setInterval(() => {
      void advanceHeroRandom();
    }, 10000);
    return () => window.clearInterval(t);
  }, [advanceHeroRandom, heroCycleVersion, activeHeroPoolKey]);

  // Auto-randomize Trang 2 (3 group photos) every 10s
  useEffect(() => {
    const t = window.setInterval(async () => {
      const exclude = new Set(trang2PhotosRef.current.map((p) => p.id));
      const next = pickRandomDistinct(DRIVE_GROUP_PHOTOS, 3, exclude);
      if (!next.length) return;
      await Promise.all(next.map((p) => preloadImage(p.src)));
      setTrang2Photos(next);
    }, 10000);
    return () => window.clearInterval(t);
  }, []);

  const totalGalleryPages = Math.max(1, Math.ceil(DRIVE_ALL_PHOTOS.length / GALLERY_PAGE_SIZE));
  const safeGalleryPage = Math.min(Math.max(1, galleryPage), totalGalleryPages);
  const galleryPageStartIndex = (safeGalleryPage - 1) * GALLERY_PAGE_SIZE;
  const galleryPagePhotos = useMemo(
    () => DRIVE_ALL_PHOTOS.slice(galleryPageStartIndex, galleryPageStartIndex + GALLERY_PAGE_SIZE),
    [galleryPageStartIndex],
  );

  const allGalleryPageNumbers = useMemo(
    () => Array.from({ length: totalGalleryPages }, (_, i) => i + 1),
    [totalGalleryPages],
  );

  const handleSelectGalleryPage = useCallback(
    (nextPage: number, playSfx = true) => {
      const clamped = Math.min(Math.max(1, nextPage), totalGalleryPages);
      if (clamped === safeGalleryPage) return;
      setGalleryPage(clamped);
      if (playSfx) sfx.pop();
      if (galleryViewportRef.current) {
        galleryViewportRef.current.scrollTo({ top: 0, behavior: 'smooth' });
      }
      const track = galleryPagesTrackRef.current;
      if (track) {
        const targetBtn = track.querySelector<HTMLElement>(`[data-page="${clamped}"]`);
        if (targetBtn) {
          const targetLeft =
            targetBtn.offsetLeft - track.clientWidth / 2 + targetBtn.offsetWidth / 2;
          track.scrollTo({ left: Math.max(0, targetLeft), behavior: 'smooth' });
        }
      }
    },
    [safeGalleryPage, totalGalleryPages],
  );

  const openShowcaseGalleryViewer = useCallback(
    (entries: DrivePhotoEntry[], startIdx: number) => {
      const items: ClassShowcaseItem[] = entries.map((e) => ({
        id: e.id,
        url: e.src,
        fallbackUrl: driveHighResUrl(e),
        w: e.w,
        h: e.h,
        seed: true,
      }));
      setScViewerItems(items);
      setScViewerIndex(startIdx);
      setScViewerOpen(true);
      sfx.shutter();
    },
    [],
  );

  // Derived Collections (Merged Seed + Firestore)
  const allPhotos = useMemo<PhotoItem[]>(() => {
    const map = new Map<string, PhotoItem>();
    for (const s of SEED_PHOTOS) {
      const sc = SCENES[s.sc](s.sd);
      map.set(s.id, {
        id: s.id,
        src: sc.src,
        url: '',
        w: sc.w,
        h: sc.h,
        cap: s.cap,
        album: s.album,
        loc: s.loc,
        ts: s.ts,
        tags: s.tags,
        baseLoves: s.loves,
        lovesCount: 0,
        seed: true,
        seedScene: s.sc,
        seedNum: s.sd,
        isHidden: false,
        authorUid: 'seed',
        authorName: 'Tập thể 12D',
        inFirestore: false,
      });
    }
    Object.values(remotePhotos).forEach((rp) => {
      const existing = map.get(rp.id);
      if (existing) {
        map.set(rp.id, {
          ...existing,
          cap: typeof rp.cap === 'string' ? rp.cap : existing.cap,
          lovesCount: rp.lovesCount ?? 0,
          isHidden: Boolean(rp.isHidden),
          authorUid: rp.authorUid || existing.authorUid,
          authorName: rp.authorName || existing.authorName,
          inFirestore: true,
        });
      } else {
        const validScene = (rp.seed && SCENES[rp.seedScene as SceneKey])
          ? SCENES[rp.seedScene as SceneKey](rp.seedNum || 1)
          : null;
        map.set(rp.id, {
          id: rp.id,
          src: validScene ? validScene.src : rp.url,
          url: rp.url || '',
          w: rp.w || 1200,
          h: rp.h || 900,
          cap: typeof rp.cap === 'string' ? rp.cap : '',
          album: rp.album,
          loc: rp.loc || 'Hậu trường',
          ts: rp.ts || Date.now(),
          tags: Array.isArray(rp.tags) && rp.tags.length ? rp.tags : ['hậu trường'],
          baseLoves: 0,
          lovesCount: rp.lovesCount ?? 0,
          seed: Boolean(rp.seed),
          seedScene: rp.seedScene || '',
          seedNum: rp.seedNum || 0,
          isHidden: Boolean(rp.isHidden),
          authorUid: rp.authorUid || '',
          authorName:
            user && rp.authorUid === user.uid && customDisplayName
              ? customDisplayName
              : rp.authorName || 'Thành viên 12D',
          authorAvatar:
            user && rp.authorUid === user.uid
              ? accountAvatarUrl
              : rp.authorAvatar || '',
          inFirestore: true,
        });
      }
    });
    return Array.from(map.values()).filter(
      (p) => !p.isHidden && !pendingHiddenPhotoIds.has(p.id),
    );
  }, [remotePhotos, pendingHiddenPhotoIds, user, customDisplayName, accountAvatarUrl]);

  const photoById = useMemo(() => {
    const m = new Map<string, PhotoItem>();
    allPhotos.forEach((p) => m.set(p.id, p));
    return m;
  }, [allPhotos]);

  const totalPhotoLoves = useCallback(
    (p: PhotoItem) => p.baseLoves + p.lovesCount,
    [],
  );

  const visiblePhotos = useMemo(() => {
    const nq = norm(searchQuery.trim());
    let list = [...allPhotos];
    if (activeAlbum !== 'all') {
      list = list.filter((p) => p.album === activeAlbum);
    }
    if (nq) {
      list = list.filter((p) =>
        norm(`${p.cap} ${p.album} ${p.tags.join(' ')} ${!p.seed ? p.authorName : ''}`).includes(nq),
      );
    }
    if (prefs.sort === 'old') {
      list.sort((a, b) => a.ts - b.ts);
    } else if (prefs.sort === 'love') {
      list.sort((a, b) => totalPhotoLoves(b) - totalPhotoLoves(a));
    } else {
      list.sort((a, b) => b.ts - a.ts);
    }
    return list;
  }, [allPhotos, activeAlbum, searchQuery, prefs.sort, totalPhotoLoves]);

  const albumCounts = useMemo(() => {
    const c: Record<string, number> = {};
    allPhotos.forEach((p) => {
      c[p.album] = (c[p.album] || 0) + 1;
    });
    return c;
  }, [allPhotos]);

  const members = useMemo<MemberItem[]>(() => {
    return DEFAULT_MEMBERS.map((m, idx) => {
      const rmInfo = remoteMembers[idx];
      if (!rmInfo) {
        return {
          index: idx,
          n: '',
          k: '',
          r: '',
          c: m.c,
          q: '',
          st: '',
          a: m.a,
          avatarUrl: '',
          inFirestore: false,
        };
      }
      return {
        index: idx,
        n: typeof rmInfo.name === 'string' ? rmInfo.name : '',
        k: typeof rmInfo.nick === 'string' ? rmInfo.nick : '',
        r: typeof rmInfo.role === 'string' ? rmInfo.role : '',
        c:
          typeof rmInfo.roleColor === 'string' && /^#[0-9a-fA-F]{6}$/.test(rmInfo.roleColor)
            ? rmInfo.roleColor
            : m.c,
        q: typeof rmInfo.quote === 'string' ? rmInfo.quote : '',
        st: typeof rmInfo.st === 'string' ? rmInfo.st : '',
        a: m.a,
        avatarUrl: rmInfo.avatarUrl || '',
        inFirestore: true,
        updatedBy: typeof rmInfo.updatedBy === 'string' ? rmInfo.updatedBy : '',
      };
    });
  }, [remoteMembers]);

  const canModifyPhotoForUser = useCallback(
    (u: User | null, photo: PhotoItem) =>
      Boolean(u && (isUserAdmin(u) || (!photo.seed && photo.authorUid === u.uid))),
    [isUserAdmin],
  );

  const ownedMemberByCurrentUser = useMemo(
    () =>
      user
        ? members.find((m) => m.inFirestore && m.updatedBy === user.uid) || null
        : null,
    [members, user],
  );

  const orderedMembers = useMemo(
    () =>
      normalizeMemberOrder(memberOrder)
        .map((idx) => members[idx])
        .filter((m): m is MemberItem => Boolean(m)),
    [memberOrder, members],
  );

  const canModifyMemberForUser = useCallback(
    (u: User | null, member: MemberItem) => {
      if (!u) return false;
      if (isUserAdmin(u)) return true;
      if (member.inFirestore) {
        return Boolean(member.updatedBy && member.updatedBy === u.uid);
      }
      return !members.some(
        (other) =>
          other.inFirestore &&
          other.updatedBy === u.uid &&
          other.index !== member.index,
      );
    },
    [isUserAdmin, members],
  );

  const canModifyTimelineForUser = useCallback(
    (u: User | null, _item?: TimelineItem) => Boolean(u && isUserAdmin(u)),
    [isUserAdmin],
  );

  const allNotes = useMemo<NoteItem[]>(() => {
    return Object.values(remoteNotes)
      .filter((rn) => !SEED_NOTE_IDS.has(rn.id) && !pendingDeletedNoteIds.has(rn.id))
      .map((rn) => ({
        id: rn.id,
        who: rn.who,
        msg: rn.msg,
        c: rn.color,
        ts: rn.ts || Date.now(),
        baseLoves: 0,
        lovesCount: rn.lovesCount ?? 0,
        authorUid: rn.authorUid,
        seed: false,
        inFirestore: true,
      }))
      .sort((a, b) => b.ts - a.ts);
  }, [remoteNotes, pendingDeletedNoteIds]);

  const allLetters = useMemo<LetterItem[]>(() => {
    return Object.values(remoteLetters)
      .filter((rl) => !SEED_LETTER_IDS.has(rl.id) && !pendingDeletedLetterIds.has(rl.id))
      .map((rl) => ({
        id: rl.id,
        who: rl.who,
        msg: rl.msg,
        openAt: rl.openAt,
        opened: Boolean(rl.opened),
        authorUid: rl.authorUid,
        seed: false,
      }))
      .sort((a, b) => a.openAt - b.openAt);
  }, [remoteLetters, pendingDeletedLetterIds]);

  const timelineItems = useMemo<TimelineItem[]>(() => {
    const map = new Map<string, TimelineItem>();
    for (const s of TIMELINE_ITEMS) {
      map.set(s.id, s);
    }
    Object.values(remoteTimeline).forEach((rt) => {
      const existing = map.get(rt.id);
      if (existing) {
        map.set(rt.id, {
          ...existing,
          date: rt.date || existing.date,
          sortTs: rt.sortTs || existing.sortTs,
          year: rt.year || existing.year,
          season: rt.season || existing.season,
          title: rt.title || existing.title,
          desc: rt.desc || existing.desc,
          variant: rt.variant ?? existing.variant ?? '',
          isHidden: Boolean(rt.isHidden),
          authorUid: rt.authorUid || existing.authorUid,
          inFirestore: true,
        });
      } else {
        map.set(rt.id, {
          id: rt.id,
          date: rt.date,
          sortTs: rt.sortTs || Date.now(),
          year: rt.year || '2026',
          season: rt.season || 'thanh xuân 12D',
          title: rt.title,
          desc: rt.desc,
          variant: rt.variant || '',
          seed: Boolean(rt.seed),
          isHidden: Boolean(rt.isHidden),
          authorUid: rt.authorUid || '',
          inFirestore: true,
        });
      }
    });
    return Array.from(map.values())
      .filter((item) => !item.isHidden && !pendingHiddenTimelineIds.has(item.id))
      .sort((a, b) => a.sortTs - b.sortTs);
  }, [remoteTimeline, pendingHiddenTimelineIds]);

  // Auth Gate helper
  const requireAuth = useCallback(
    (label: string, action: (u: User) => void) => {
      if (user) {
        action(user);
        return;
      }
      pendingAuthActionRef.current = action;
      setAuthActionLabel(label);
      setAuthModalOpen(true);
    },
    [user],
  );

  const flushPendingAuthAction = useCallback((u: User | null) => {
    const pending = pendingAuthActionRef.current;
    pendingAuthActionRef.current = null;
    if (pending && u) {
      pending(u);
    }
  }, []);

  const handleGoogleSignIn = async () => {
    if (authLoading) return;
    setAuthLoading(true);
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      setAuthModalOpen(false);
      let hasProfile = false;
      let savedName = '';
      try {
        const profileSnap = await getDoc(doc(db, 'userProfiles', cred.user.uid));
        if (profileSnap.exists()) {
          hasProfile = true;
          const pData = profileSnap.data() as { displayName?: string; avatarUrl?: string };
          savedName =
            typeof pData.displayName === 'string' ? pData.displayName.trim().slice(0, 60) : '';
          const savedAvatar =
            typeof pData.avatarUrl === 'string' ? pData.avatarUrl.trim().slice(0, 512) : '';
          setCustomDisplayName(savedName);
          setCustomAvatarUrl(savedAvatar);
          setUserProfileExists(true);
        }
      } catch {
        // Ignore profile lookup error and fall back gracefully
      }

      if (hasProfile) {
        showToast(
          `Chào ${savedName || cred.user.displayName || 'bạn'} đã vào sổ kỷ yếu 12D ✓`,
        );
        flushPendingAuthAction(cred.user);
      } else {
        promptedOnboardingUidRef.current = cred.user.uid;
        setProfileModalMode('onboarding');
        setProfileModalOpen(true);
        showToast(
          `Chào ${cred.user.displayName || 'bạn'}! Đặt tên hiển thị cho tài khoản của bạn nhé.`,
          'info',
        );
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        showToast('Bạn đã đóng cửa sổ đăng nhập.', 'info');
      } else if (code === 'auth/popup-blocked') {
        showToast('Trình duyệt đang chặn cửa sổ đăng nhập — vui lòng cho phép popup nhé.', 'warn');
      } else {
        showToast('Không thể đăng nhập lúc này, thử lại sau nhé.', 'err');
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveAccountProfile = async ({
    displayName,
    avatarBlob,
    resetAvatar,
  }: AccountProfileSavePayload) => {
    if (!user || savingProfile) return;
    const cleaned = displayName.trim().slice(0, 60);
    if (!cleaned) return;
    const prevAutoName = customDisplayName || user.displayName || '';
    setSavingProfile(true);
    try {
      let nextAvatarUrl = customAvatarUrl;
      const previousAvatarUrl = customAvatarUrl;
      if (avatarBlob) {
        const assetId = `uav-${user.uid.slice(0, 20)}-${Date.now()}`;
        nextAvatarUrl = await saveMediaAsset({
          id: assetId,
          kind: 'user_avatar',
          ownerUid: user.uid,
          blob: avatarBlob,
          w: 1024,
          h: 1024,
        });
        if (previousAvatarUrl && previousAvatarUrl !== nextAvatarUrl) {
          void deleteMediaAsset(previousAvatarUrl);
        }
      } else if (resetAvatar) {
        if (previousAvatarUrl) {
          void deleteMediaAsset(previousAvatarUrl);
        }
        nextAvatarUrl = '';
      }

      const profileRef = doc(db, 'userProfiles', user.uid);
      let exists = userProfileExists;
      if (!exists) {
        const check = await getDoc(profileRef);
        exists = check.exists();
      }
      if (exists) {
        await updateDoc(profileRef, {
          displayName: cleaned,
          avatarUrl: nextAvatarUrl,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(profileRef, {
          userId: user.uid,
          displayName: cleaned,
          avatarUrl: nextAvatarUrl,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await updateProfile(user, { displayName: cleaned }).catch(() => {});

      const rawEffectiveAvatar = nextAvatarUrl || user.photoURL || '';
      const nextEffectiveAvatar = rawEffectiveAvatar.length <= 512 ? rawEffectiveAvatar : '';
      const authoredPhotos = allPhotos.filter(
        (p) =>
          !p.seed &&
          p.inFirestore &&
          p.authorUid === user.uid &&
          (p.authorName !== cleaned || (p.authorAvatar || '') !== nextEffectiveAvatar),
      );
      if (authoredPhotos.length > 0) {
        try {
          const photoBatch = writeBatch(db);
          authoredPhotos.forEach((p) => {
            photoBatch.update(doc(db, 'photos', p.id), {
              authorName: cleaned,
              authorAvatar: nextEffectiveAvatar,
              updatedAt: serverTimestamp(),
            });
          });
          await photoBatch.commit();
        } catch {
          // Non-fatal if photo author metadata sync fails
        }
      }
      setCustomDisplayName(cleaned);
      setCustomAvatarUrl(nextAvatarUrl);
      setUserProfileExists(true);
      setNoteWho((prev) => (!prev || prev === prevAutoName ? cleaned : prev));
      setCapWho((prev) => (!prev || prev === prevAutoName ? cleaned : prev));
      setProfileModalOpen(false);
      showToast(
        avatarBlob
          ? `Đã cập nhật tên và ảnh đại diện cho «${cleaned}» ✓`
          : `Đã cập nhật tài khoản «${cleaned}» ✓`,
      );
      if (profileModalMode === 'onboarding') {
        flushPendingAuthAction(user);
      }
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.WRITE, `userProfiles/${user.uid}`);
      } catch {
        showToast('Không thể lưu thông tin tài khoản lúc này.', 'err');
      }
    } finally {
      setSavingProfile(false);
    }
  };

  const handleProfileModalClose = () => {
    if (savingProfile) return;
    setProfileModalOpen(false);
    if (profileModalMode === 'onboarding') {
      flushPendingAuthAction(user);
    }
  };

  const handleSignOut = async () => {
    try {
      setProfileModalOpen(false);
      setCustomDisplayName('');
      setCustomAvatarUrl('');
      setUserProfileExists(false);
      setReorderMembersMode(false);
      setSelectedMoveMemberIdx(null);
      setDragMemberIdx(null);
      setDragOverMemberIdx(null);
      promptedOnboardingUidRef.current = null;
      await signOut(auth);
      showToast('Đã đăng xuất khỏi tài khoản.', 'info');
    } catch {
      showToast('Không thể đăng xuất lúc này.', 'err');
    }
  };

  // Search debounce
  useEffect(() => {
    const t = window.setTimeout(() => setSearchQuery(searchInput), 140);
    return () => window.clearTimeout(t);
  }, [searchInput]);

  // Scroll lock when any modal is open
  useEffect(() => {
    const locked =
      lbOpen ||
      uploadOpen ||
      scViewerOpen ||
      heroManagerOpen ||
      memberGalleryIndex !== null ||
      editingMemberIndex !== null ||
      editingTimelineTarget !== null ||
      editingPostTarget !== null ||
      authModalOpen ||
      profileModalOpen;
    document.body.style.overflow = locked ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [
    lbOpen,
    uploadOpen,
    scViewerOpen,
    heroManagerOpen,
    memberGalleryIndex,
    editingMemberIndex,
    editingTimelineTarget,
    editingPostTarget,
    authModalOpen,
    profileModalOpen,
  ]);

  // Live 1-second clock + letter readiness chime
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  useEffect(() => {
    const readyNow = new Set<string>();
    let newlyReady = false;
    allLetters.forEach((l) => {
      if (!l.opened && now >= l.openAt) {
        readyNow.add(l.id);
        if (!prevReadyLettersRef.current.has(l.id) && !firstClockCheckRef.current) {
          newlyReady = true;
        }
      }
    });
    prevReadyLettersRef.current = readyNow;
    if (firstClockCheckRef.current) {
      firstClockCheckRef.current = false;
    } else if (newlyReady) {
      sfx.chime();
      showToast('Có lá thư thời gian vừa đến ngày mở khóa 💌', { tone: 'info' });
    }
  }, [now, allLetters, showToast]);

  // Scroll listeners (progress, navbar, toTop, timeline bar)
  useEffect(() => {
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = window.scrollY;
        const H = document.documentElement.scrollHeight - window.innerHeight;
        setScrollPct(H > 0 ? (y / H) * 100 : 0);
        setNavScrolled(y > 40);
        setShowToTop(y > 600);
        if (tlRef.current) {
          const r = tlRef.current.getBoundingClientRect();
          const p = Math.max(0, Math.min(1, (window.innerHeight * 0.6 - r.top) / r.height));
          setTlPct(p * 100);
        }
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Observers (.rv reveals, nav spy, timeline rail year)
  useEffect(() => {
    const revealVisible = () => {
      const vh = window.innerHeight || 800;
      document.querySelectorAll<HTMLElement>('.rv:not(.in)').forEach((el) => {
        const rect = el.getBoundingClientRect();
        if (rect.top <= vh + 140) {
          el.classList.add('in');
        }
      });
    };

    if (!('IntersectionObserver' in window)) {
      document.querySelectorAll('.rv').forEach((el) => el.classList.add('in'));
      return;
    }
    const io = new IntersectionObserver(
      (es) => {
        es.forEach((x) => {
          if (x.isIntersecting) {
            x.target.classList.add('in');
            io.unobserve(x.target);
          }
        });
      },
      { threshold: 0.01, rootMargin: '160px 0px' },
    );
    const observeNewReveals = () => {
      document.querySelectorAll('.rv:not(.in)').forEach((el) => io.observe(el));
      revealVisible();
    };

    observeNewReveals();
    const safetyTimer = window.setTimeout(revealVisible, 500);
    window.addEventListener('scroll', revealVisible, { passive: true });
    const mo =
      typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            observeNewReveals();
          })
        : null;
    mo?.observe(document.body, { childList: true, subtree: true });

    const spy = new IntersectionObserver(
      (es) => {
        es.forEach((x) => {
          if (x.isIntersecting) {
            const id = x.target.id;
            if (id === 'trungbay') setActiveNavSec('hero');
            else if (id === 'phongtrungbay') setActiveNavSec('phongtrungbay');
            else if (id === 'tongket') setActiveNavSec('guituonglai');
            else setActiveNavSec(id);
          }
        });
      },
      { rootMargin: '-40% 0px -55%' },
    );
    [
      'hero',
      'trungbay',
      'phongtrungbay',
      'album',
      'thanhvien',
      'hanhtrinh',
      'luubut',
      'guituonglai',
      'tongket',
    ].forEach((id) => {
      const el = document.getElementById(id);
      if (el) spy.observe(el);
    });

    return () => {
      window.clearTimeout(safetyTimer);
      window.removeEventListener('scroll', revealVisible);
      mo?.disconnect();
      io.disconnect();
      spy.disconnect();
    };
  }, []);

  // Re-observe timeline items whenever list updates
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return;
    const ty = new IntersectionObserver(
      (es) => {
        es.forEach((x) => {
          if (x.isIntersecting) {
            const yr = (x.target as HTMLElement).dataset.year;
            const ss = (x.target as HTMLElement).dataset.season;
            if (yr) setTlYear(yr);
            if (ss) setTlSeason(ss);
          }
        });
      },
      { rootMargin: '-42% 0px -50%' },
    );
    document.querySelectorAll('.tl-item').forEach((el) => ty.observe(el));
    return () => ty.disconnect();
  }, [timelineItems]);

  // Lightbox slideshow timer & ambient sound
  const lbPhotos = useMemo(() => {
    return lbIds.map((id) => photoById.get(id)).filter((p): p is PhotoItem => Boolean(p));
  }, [lbIds, photoById]);

  useEffect(() => {
    if (!lbOpen && playing) {
      setPlaying(false);
    }
  }, [lbOpen, playing]);

  useEffect(() => {
    setAmbient(lbOpen && playing && prefs.sound && !ytMusicPlaying);
    return () => {
      if (!lbOpen) setAmbient(false);
    };
  }, [lbOpen, playing, prefs.sound, ytMusicPlaying]);

  useEffect(() => {
    if (!lbOpen || !playing || lbPhotos.length <= 1) return;
    const timer = window.setInterval(() => {
      sfx.whoosh();
      setLbIndex((i) => (i + 1) % lbPhotos.length);
    }, 4200);
    return () => window.clearInterval(timer);
  }, [lbOpen, playing, lbPhotos.length]);

  useEffect(() => {
    if (lbOpen && lbPhotos.length === 0) {
      setLbOpen(false);
      setPlaying(false);
    } else if (lbIndex >= lbPhotos.length && lbPhotos.length > 0) {
      setLbIndex(lbPhotos.length - 1);
    }
  }, [lbOpen, lbPhotos.length, lbIndex]);

  const openLightbox = useCallback(
    (photoId: string, listOverride?: PhotoItem[], autoPlay = false, showLikers = false) => {
      const order = (listOverride || visiblePhotos).map((p) => p.id);
      if (!order.includes(photoId)) order.unshift(photoId);
      setLbIds(order);
      setLbIndex(Math.max(0, order.indexOf(photoId)));
      setPlaying(autoPlay);
      setLbInitialShowLikers(showLikers);
      setLbOpen(true);
      sfx.shutter();
    },
    [visiblePhotos],
  );

  // Firestore helper: ensure seed photo doc exists before mutating
  const ensureSeedPhotoDoc = async (photo: PhotoItem, u: User) => {
    if (!photo.seed || photo.inFirestore) return;
    const key = `photos/${photo.id}`;
    const existingFlight = inFlightSeedRef.current.get(key);
    if (existingFlight) {
      await existingFlight;
      return;
    }
    const task = (async () => {
      const ref = doc(db, 'photos', photo.id);
      const snap = await getDoc(ref);
      if (snap.exists()) return;
      try {
        await setDoc(ref, {
          id: photo.id,
          url: '',
          w: photo.w,
          h: photo.h,
          cap: photo.cap.slice(0, 160),
          album: photo.album,
          loc: photo.loc.slice(0, 60),
          ts: photo.ts,
          tags: photo.tags.slice(0, 10),
          lovesCount: 0,
          seed: true,
          seedScene: photo.seedScene.slice(0, 40),
          seedNum: photo.seedNum,
          isHidden: false,
          isPublic: true,
          authorUid: u.uid,
          authorName: accountDisplayName,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const retrySnap = await getDoc(ref);
        if (!retrySnap.exists()) throw err;
      }
    })();
    inFlightSeedRef.current.set(key, task);
    try {
      await task;
    } finally {
      inFlightSeedRef.current.delete(key);
    }
  };

  // Firestore helper: ensure seed note doc exists before liking
  const ensureSeedNoteDoc = async (note: NoteItem, u: User) => {
    if (!note.seed || note.inFirestore) return;
    const key = `notes/${note.id}`;
    const existingFlight = inFlightSeedRef.current.get(key);
    if (existingFlight) {
      await existingFlight;
      return;
    }
    const task = (async () => {
      const ref = doc(db, 'notes', note.id);
      const snap = await getDoc(ref);
      if (snap.exists()) return;
      try {
        await setDoc(ref, {
          who: note.who.slice(0, 60),
          msg: note.msg.slice(0, 300),
          color: note.c,
          lovesCount: 0,
          ts: note.ts,
          isPublic: true,
          authorUid: u.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const retrySnap = await getDoc(ref);
        if (!retrySnap.exists()) throw err;
      }
    })();
    inFlightSeedRef.current.set(key, task);
    try {
      await task;
    } finally {
      inFlightSeedRef.current.delete(key);
    }
  };

  // Actions
  const handleTogglePhotoLove = (photoId: string) => {
    const photo = photoById.get(photoId);
    if (!photo) return;
    requireAuth('thả tim cho bức ảnh này', async (u) => {
      const currentlyLiked = likedPhotoIds.has(photoId);
      const nextLiked = !currentlyLiked;
      setLikedPhotoIds((prev) => {
        const s = new Set(prev);
        if (nextLiked) s.add(photoId);
        else s.delete(photoId);
        return s;
      });
      sfx.pop();
      try {
        await ensureSeedPhotoDoc(photo, u);
        const batch = writeBatch(db);
        const photoRef = doc(db, 'photos', photoId);
        const likeRef = doc(db, 'photos', photoId, 'likes', u.uid);
        const userLikesRef = doc(db, 'userLikes', u.uid);

        batch.update(photoRef, {
          lovesCount: increment(nextLiked ? 1 : -1),
          updatedAt: serverTimestamp(),
        });

        if (nextLiked) {
          batch.set(likeRef, {
            userId: u.uid,
            photoId,
            userName: accountDisplayName.slice(0, 60),
            userAvatar: accountAvatarUrl.slice(0, 512),
            createdAt: serverTimestamp(),
          });
        } else {
          batch.delete(likeRef);
        }

        let exists = userLikesExists;
        if (!exists) {
          const check = await getDoc(userLikesRef);
          exists = check.exists();
          if (exists) setUserLikesExists(true);
        }
        if (!exists) {
          batch.set(userLikesRef, {
            userId: u.uid,
            photoIds: nextLiked ? [photoId] : [],
            noteIds: Array.from(likedNoteIds),
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(userLikesRef, {
            photoIds: nextLiked ? arrayUnion(photoId) : arrayRemove(photoId),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setUserLikesExists(true);
      } catch (err) {
        // Revert optimistic update
        setLikedPhotoIds((prev) => {
          const s = new Set(prev);
          if (currentlyLiked) s.add(photoId);
          else s.delete(photoId);
          return s;
        });
        try {
          handleFirestoreError(err, OperationType.WRITE, `photos/${photoId}/likes/${u.uid}`);
        } catch {
          showToast('Không thể cập nhật lượt tim lúc này.', 'err');
        }
      }
    });
  };

  const handleSavePhotoEdit = async (
    photo: PhotoItem,
    nextCap: string,
    nextAlbum: AlbumName,
  ): Promise<boolean> => {
    const commitPhotoEdit = async (u: User): Promise<boolean> => {
      if (!canModifyPhotoForUser(u, photo)) {
        showToast('Bạn chỉ có thể chỉnh sửa ảnh do chính mình đăng.', 'warn');
        return false;
      }
      try {
        await ensureSeedPhotoDoc(photo, u);
        await updateDoc(doc(db, 'photos', photo.id), {
          cap: nextCap.slice(0, 160),
          album: nextAlbum,
          updatedAt: serverTimestamp(),
        });
        showToast('Đã cập nhật thông tin ảnh ✓');
        return true;
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.UPDATE, `photos/${photo.id}`);
        } catch {
          showToast('Không thể lưu thay đổi cho ảnh này.', 'err');
        }
        return false;
      }
    };

    if (!user) {
      requireAuth('sửa thông tin ảnh', (u) => {
        void commitPhotoEdit(u);
      });
      return false;
    }

    return commitPhotoEdit(user);
  };

  const handleDeletePhoto = (photo: PhotoItem) => {
    requireAuth('gỡ ảnh khỏi album chung', (u) => {
      if (!canModifyPhotoForUser(u, photo)) {
        showToast('Bạn không có quyền xóa ảnh của người khác.', 'warn');
        return;
      }
      const id = photo.id;
      if (pendingHiddenPhotoSetRef.current.has(id)) return;
      const nextPending = new Set(pendingHiddenPhotoSetRef.current);
      nextPending.add(id);
      pendingHiddenPhotoSetRef.current = nextPending;
      setPendingHiddenPhotoIds(nextPending);

      const photoLabel = photo.cap
        ? `«${photo.cap.slice(0, 34)}${photo.cap.length > 34 ? '…' : ''}»`
        : 'ảnh này';
      showToast(`Đã gỡ ${photoLabel}`, {
        tone: 'warn',
        action: 'Hoàn tác',
        dur: 6000,
        onAction() {
          setPendingHiddenPhotoIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
          showToast('Đã đưa ảnh trở lại album ✓');
        },
        async onExpire() {
          try {
            if (!photo.seed && (photo.authorUid === u.uid || isUserAdmin(u))) {
              await deleteDoc(doc(db, 'photos', id));
              void deleteMediaAsset(photo.url || photo.src);
            } else {
              await ensureSeedPhotoDoc(photo, u);
              await updateDoc(doc(db, 'photos', id), {
                isHidden: true,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (err) {
            setPendingHiddenPhotoIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
            try {
              handleFirestoreError(err, OperationType.UPDATE, `photos/${id}`);
            } catch {
              showToast('Không thể gỡ ảnh khỏi máy chủ.', 'err');
            }
          }
        },
      });
    });
  };

  const handleUploadBatch = async (
    batch: StagedPhoto[],
    album: AlbumName,
    loc: string,
  ) => {
    if (!user) {
      requireAuth('tải ảnh lên album chung', () => setUploadOpen(true));
      return;
    }
    setUploadProcessing(true);
    let ok = 0;
    let fail = 0;
    const authorName = accountDisplayName;

    for (const s of batch) {
      try {
        const { blob, w, h } = await processImageFile(s.file);
        const id = `u${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const mediaUrl = await saveMediaAsset({
          id,
          kind: 'photo',
          ownerUid: user.uid,
          blob,
          w,
          h,
        });
        const cap = s.cap.trim().slice(0, 160);

        await setDoc(doc(db, 'photos', id), {
          id,
          url: mediaUrl,
          w,
          h,
          cap,
          album,
          loc: loc.slice(0, 60),
          ts: Date.now(),
          tags: ['hậu trường', 'ảnh thật'],
          lovesCount: 0,
          seed: false,
          seedScene: '',
          seedNum: 0,
          isHidden: false,
          isPublic: true,
          authorUid: user.uid,
          authorName,
          authorAvatar: accountAvatarUrl.length <= 512 ? accountAvatarUrl : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        ok++;
      } catch (err) {
        fail++;
        console.error('Upload error:', err);
      }
    }

    setUploadProcessing(false);
    setUploadOpen(false);
    if (ok) {
      setPrefs((p) => ({ ...p, sort: 'new' }));
      setActiveAlbum('all');
      setSearchInput('');
      setSearchQuery('');
      sfx.chime();
      sfx.shutter();
      const el = document.getElementById('album');
      const r = el?.getBoundingClientRect();
      launchConfetti(
        window.innerWidth / 2,
        Math.max(120, Math.min(window.innerHeight * 0.4, (r?.top || 200) + 200)),
      );
      showToast(`Đã thêm ${ok} ảnh vào «${album}» cho cả lớp ✓`);
      el?.scrollIntoView({ behavior: rm ? 'auto' : 'smooth' });
    }
    if (fail) {
      showToast(
        `${fail} ảnh không đọc được hoặc lỗi mạng — thử JPG/PNG nhé`,
        { tone: 'err' },
      );
    }
  };

  const handleSaveMember = async (
    member: MemberItem,
    values: {
      name: string;
      nick: string;
      role: string;
      roleColor: string;
      quote: string;
      st: string;
    },
    avatarBlob: Blob | null,
    resetAvatar: boolean,
  ) => {
    if (!user) {
      requireAuth(
        member.n.trim() ? `sửa thông tin ${member.n}` : 'điền thông tin thành viên',
        () => {},
      );
      return;
    }
    if (member.inFirestore && !isUserAdmin(user) && member.updatedBy !== user.uid) {
      showToast(
        'Thẻ này thuộc về thành viên khác — chỉ chủ thẻ hoặc admin mới có thể chỉnh sửa.',
        'warn',
      );
      return;
    }
    if (!member.inFirestore && !isUserAdmin(user)) {
      const existingOwned = members.find(
        (other) =>
          other.inFirestore &&
          other.updatedBy === user.uid &&
          other.index !== member.index,
      );
      if (existingOwned) {
        showToast(
          'Mỗi người dùng chỉ sở hữu 1 thẻ ở mục Gương mặt — hãy sửa thẻ của bạn nhé.',
          'warn',
        );
        return;
      }
    }
    setSavingMember(true);
    try {
      const ref = doc(db, 'members', `m${member.index}`);
      if (!member.inFirestore) {
        const preSnap = await getDoc(ref);
        if (preSnap.exists()) {
          showToast(
            'Thẻ này vừa được thành viên khác chọn trước rồi — bạn hãy chọn thẻ trống khác nhé.',
            'warn',
          );
          setEditingMemberIndex(null);
          return;
        }
      }

      let nextAvatarUrl = resetAvatar ? '' : member.avatarUrl;
      const oldAvatarUrl = member.avatarUrl;
      if (avatarBlob) {
        const assetId = `mav-m${member.index}-${Date.now()}`;
        nextAvatarUrl = await saveMediaAsset({
          id: assetId,
          kind: 'avatar',
          ownerUid: user.uid,
          blob: avatarBlob,
          w: 1024,
          h: 1024,
        });
        if (oldAvatarUrl && oldAvatarUrl !== nextAvatarUrl) {
          void deleteMediaAsset(oldAvatarUrl);
        }
      } else if (resetAvatar && oldAvatarUrl) {
        void deleteMediaAsset(oldAvatarUrl);
      }

      const safeRoleColor = /^#[0-9a-fA-F]{6}$/.test(values.roleColor)
        ? values.roleColor
        : member.c;
      if (!member.inFirestore) {
        await runTransaction(db, async (tx) => {
          const snap = await tx.get(ref);
          if (snap.exists()) {
            throw new Error('ALREADY_CLAIMED');
          }
          tx.set(ref, {
            memberIndex: member.index,
            name: values.name,
            nick: values.nick,
            role: values.role,
            roleColor: safeRoleColor,
            quote: values.quote,
            st: values.st,
            avatarUrl: nextAvatarUrl,
            isPublic: true,
            updatedBy: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        });
      } else {
        await updateDoc(ref, {
          name: values.name,
          nick: values.nick,
          role: values.role,
          roleColor: safeRoleColor,
          quote: values.quote,
          st: values.st,
          avatarUrl: nextAvatarUrl,
          updatedBy:
            isUserAdmin(user) && member.updatedBy ? member.updatedBy : user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      setEditingMemberIndex(null);
      sfx.chime();
      showToast(
        values.name.trim()
          ? `Đã lưu thông tin ${values.name} ✓`
          : 'Đã lưu thông tin thành viên ✓',
      );
    } catch (err) {
      if (err instanceof Error && err.message === 'ALREADY_CLAIMED') {
        showToast(
          'Thẻ này vừa được thành viên khác chọn trước rồi — bạn hãy chọn thẻ trống khác nhé.',
          'warn',
        );
        setEditingMemberIndex(null);
        return;
      }
      try {
        handleFirestoreError(err, OperationType.WRITE, `members/m${member.index}`);
      } catch {
        showToast('Không thể lưu thông tin thành viên lúc này.', 'err');
      }
    } finally {
      setSavingMember(false);
    }
  };

  const handleDeleteMember = async (member: MemberItem) => {
    if (!user || !member.inFirestore) return;
    if (!isUserAdmin(user) && member.updatedBy !== user.uid) {
      showToast('Bạn không có quyền xóa thẻ thành viên của người khác.', 'warn');
      return;
    }
    setSavingMember(true);
    try {
      await deleteDoc(doc(db, 'members', `m${member.index}`));
      void deleteMediaAsset(member.avatarUrl);
      setEditingMemberIndex(null);
      showToast('Đã đặt lại thẻ thành viên ✓', 'info');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.DELETE, `members/m${member.index}`);
      } catch {
        showToast('Không thể xóa thẻ thành viên lúc này.', 'err');
      }
    } finally {
      setSavingMember(false);
    }
  };

  const saveMemberOrder = async (nextOrder: number[], toastMessage?: string) => {
    if (!user || !isUserAdmin(user)) {
      showToast('Chỉ quản trị viên mới có quyền sắp xếp vị trí các thẻ.', 'warn');
      return;
    }
    const normalized = normalizeMemberOrder(nextOrder);
    const prevOrder = memberOrder;
    setMemberOrder(normalized);
    setSavingMemberOrder(true);
    try {
      const ref = doc(db, 'memberLayout', 'order');
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          order: normalized,
          isPublic: true,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          order: normalized,
          updatedBy: user.uid,
          updatedAt: serverTimestamp(),
        });
      }
      sfx.whoosh();
      if (toastMessage) {
        showToast(toastMessage);
      }
    } catch (err) {
      setMemberOrder(prevOrder);
      try {
        handleFirestoreError(err, OperationType.WRITE, 'memberLayout/order');
      } catch {
        showToast('Không thể lưu thứ tự thẻ thành viên lúc này.', 'err');
      }
    } finally {
      setSavingMemberOrder(false);
    }
  };

  const moveMemberToPosition = (fromMemberIdx: number, toMemberIdx: number) => {
    setSelectedMoveMemberIdx(null);
    setDragMemberIdx(null);
    setDragOverMemberIdx(null);
    if (fromMemberIdx === toMemberIdx) {
      return;
    }
    const next = [...normalizeMemberOrder(memberOrder)];
    const fromPos = next.indexOf(fromMemberIdx);
    const toPos = next.indexOf(toMemberIdx);
    if (fromPos === -1 || toPos === -1) return;
    const tmp = next[toPos];
    next[toPos] = next[fromPos];
    next[fromPos] = tmp;
    void saveMemberOrder(next, 'Đã hoán đổi vị trí thẻ ✓');
  };

  const shiftMemberPosition = (memberIdx: number, delta: -1 | 1) => {
    const next = [...normalizeMemberOrder(memberOrder)];
    const pos = next.indexOf(memberIdx);
    const targetPos = pos + delta;
    if (pos === -1 || targetPos < 0 || targetPos >= next.length) return;
    const tmp = next[targetPos];
    next[targetPos] = next[pos];
    next[pos] = tmp;
    setSelectedMoveMemberIdx(null);
    setDragOverMemberIdx(null);
    void saveMemberOrder(next);
  };

  const moveMemberToLead = (memberIdx: number) => {
    const next = [...normalizeMemberOrder(memberOrder)];
    const pos = next.indexOf(memberIdx);
    if (pos <= 0) return;
    const tmp = next[0];
    next[0] = next[pos];
    next[pos] = tmp;
    setSelectedMoveMemberIdx(null);
    setDragOverMemberIdx(null);
    void saveMemberOrder(next, 'Đã đổi vị trí thẻ lên ô đầu trang ✓');
  };

  const resetMemberOrder = () => {
    setSelectedMoveMemberIdx(null);
    setDragMemberIdx(null);
    setDragOverMemberIdx(null);
    void saveMemberOrder(DEFAULT_MEMBER_ORDER, 'Đã khôi phục thứ tự mặc định ✓');
  };

  const ensureSeedTimelineDoc = async (item: TimelineItem, u: User) => {
    if (!item.seed || item.inFirestore) return;
    const key = `timeline/${item.id}`;
    const existingFlight = inFlightSeedRef.current.get(key);
    if (existingFlight) {
      await existingFlight;
      return;
    }
    const task = (async () => {
      const ref = doc(db, 'timeline', item.id);
      const snap = await getDoc(ref);
      if (snap.exists()) return;
      try {
        await setDoc(ref, {
          id: item.id,
          date: item.date.slice(0, 20),
          sortTs: item.sortTs,
          year: item.year.slice(0, 4),
          season: item.season.slice(0, 40),
          title: item.title.slice(0, 80),
          desc: item.desc.slice(0, 400),
          variant: item.variant || '',
          seed: true,
          isHidden: false,
          isPublic: true,
          authorUid: u.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        const retrySnap = await getDoc(ref);
        if (!retrySnap.exists()) throw err;
      }
    })();
    inFlightSeedRef.current.set(key, task);
    try {
      await task;
    } finally {
      inFlightSeedRef.current.delete(key);
    }
  };

  const handleSaveTimelineEntry = async (
    target: 'new' | TimelineItem,
    values: TimelineSaveValues,
  ) => {
    if (!user) {
      requireAuth('chỉnh sửa chuyến tàu thanh xuân', () => {});
      return;
    }
    if (!isUserAdmin(user)) {
      showToast('Chỉ quản trị viên mới có quyền thêm hoặc chỉnh sửa Chuyến tàu thanh xuân.', 'warn');
      return;
    }
    setSavingTimeline(true);
    try {
      if (target === 'new') {
        const id = `tl_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
        await setDoc(doc(db, 'timeline', id), {
          id,
          date: values.date,
          sortTs: values.sortTs,
          year: values.year,
          season: values.season,
          title: values.title,
          desc: values.desc,
          variant: values.variant,
          seed: false,
          isHidden: false,
          isPublic: true,
          authorUid: user.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setEditingTimelineTarget(null);
        sfx.chime();
        showToast(`Đã thêm cột mốc «${values.title}» ✓`);
      } else {
        await ensureSeedTimelineDoc(target, user);
        await updateDoc(doc(db, 'timeline', target.id), {
          date: values.date,
          sortTs: values.sortTs,
          year: values.year,
          season: values.season,
          title: values.title,
          desc: values.desc,
          variant: values.variant,
          updatedAt: serverTimestamp(),
        });
        setEditingTimelineTarget(null);
        sfx.chime();
        showToast(`Đã cập nhật cột mốc «${values.title}» ✓`);
      }
    } catch (err) {
      try {
        handleFirestoreError(
          err,
          OperationType.WRITE,
          target === 'new' ? 'timeline' : `timeline/${target.id}`,
        );
      } catch {
        showToast('Không thể lưu cột mốc lúc này.', 'err');
      }
    } finally {
      setSavingTimeline(false);
    }
  };

  const handleDeleteTimelineEntry = (entry: TimelineItem) => {
    requireAuth('xóa cột mốc khỏi chuyến tàu thanh xuân', (u) => {
      if (!isUserAdmin(u)) {
        showToast('Chỉ quản trị viên mới có quyền xóa cột mốc Chuyến tàu thanh xuân.', 'warn');
        return;
      }
      const id = entry.id;
      setEditingTimelineTarget(null);
      setPendingHiddenTimelineIds((prev) => new Set(prev).add(id));

      showToast(`Đã gỡ cột mốc «${entry.title.slice(0, 32)}${entry.title.length > 32 ? '…' : ''}»`, {
        tone: 'warn',
        action: 'Hoàn tác',
        dur: 5500,
        onAction() {
          setPendingHiddenTimelineIds((prev) => {
            const next = new Set(prev);
            next.delete(id);
            return next;
          });
          showToast('Đã khôi phục cột mốc ✓');
        },
        async onExpire() {
          try {
            if (!entry.seed && (entry.authorUid === u.uid || isUserAdmin(u))) {
              await deleteDoc(doc(db, 'timeline', id));
            } else {
              await ensureSeedTimelineDoc(entry, u);
              await updateDoc(doc(db, 'timeline', id), {
                isHidden: true,
                updatedAt: serverTimestamp(),
              });
            }
          } catch (err) {
            setPendingHiddenTimelineIds((prev) => {
              const next = new Set(prev);
              next.delete(id);
              return next;
            });
            try {
              handleFirestoreError(err, OperationType.UPDATE, `timeline/${id}`);
            } catch {
              showToast('Không thể gỡ cột mốc khỏi máy chủ.', 'err');
            }
          }
        },
      });
    });
  };

  const handleSubmitNote = (e: React.FormEvent) => {
    e.preventDefault();
    const who = noteWho.trim();
    const msg = noteMsg.trim();
    if (!who) {
      setShakeNoteField('who');
      noteNameRef.current?.focus();
      setTimeout(() => setShakeNoteField(null), 450);
      showToast('Đừng để trống tên hoặc lời nhắn nhé ✍', { tone: 'warn' });
      return;
    }
    if (!msg) {
      setShakeNoteField('msg');
      noteMsgRef.current?.focus();
      setTimeout(() => setShakeNoteField(null), 450);
      showToast('Đừng để trống tên hoặc lời nhắn nhé ✍', { tone: 'warn' });
      return;
    }

    const formRect = e.currentTarget.getBoundingClientRect();
    const safeColor = /^#[0-9a-fA-F]{6}$/.test(noteColor) ? noteColor.toUpperCase() : '#FFE3A3';
    requireAuth('ghim lời nhắn lên tường lưu bút', async (u) => {
      const id = `n${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'notes', id), {
          who: who.slice(0, 60),
          msg: msg.slice(0, 300),
          color: safeColor,
          lovesCount: 0,
          ts: Date.now(),
          isPublic: true,
          authorUid: u.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setNoteMsg('');
        sfx.pop();
        launchConfetti(formRect.left + formRect.width / 2, formRect.top + 80);
        showToast('Đã ghim lời nhắn lên tường lưu bút ✓');
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `notes/${id}`);
        } catch {
          showToast('Không thể ghim lời nhắn lúc này.', 'err');
        }
      }
    });
  };

  const handleToggleNoteLove = (note: NoteItem) => {
    requireAuth('thả tim lời nhắn lưu bút', async (u) => {
      const currentlyLiked = likedNoteIds.has(note.id);
      const nextLiked = !currentlyLiked;
      setLikedNoteIds((prev) => {
        const s = new Set(prev);
        if (nextLiked) s.add(note.id);
        else s.delete(note.id);
        return s;
      });
      sfx.pop();
      try {
        await ensureSeedNoteDoc(note, u);
        const batch = writeBatch(db);
        const noteRef = doc(db, 'notes', note.id);
        const likeRef = doc(db, 'notes', note.id, 'likes', u.uid);
        const userLikesRef = doc(db, 'userLikes', u.uid);

        batch.update(noteRef, {
          lovesCount: increment(nextLiked ? 1 : -1),
          updatedAt: serverTimestamp(),
        });
        if (nextLiked) {
          batch.set(likeRef, {
            userId: u.uid,
            noteId: note.id,
            createdAt: serverTimestamp(),
          });
        } else {
          batch.delete(likeRef);
        }

        let exists = userLikesExists;
        if (!exists) {
          const check = await getDoc(userLikesRef);
          exists = check.exists();
          if (exists) setUserLikesExists(true);
        }
        if (!exists) {
          batch.set(userLikesRef, {
            userId: u.uid,
            photoIds: Array.from(likedPhotoIds),
            noteIds: nextLiked ? [note.id] : [],
            updatedAt: serverTimestamp(),
          });
        } else {
          batch.update(userLikesRef, {
            noteIds: nextLiked ? arrayUnion(note.id) : arrayRemove(note.id),
            updatedAt: serverTimestamp(),
          });
        }
        await batch.commit();
        setUserLikesExists(true);
      } catch (err) {
        setLikedNoteIds((prev) => {
          const s = new Set(prev);
          if (currentlyLiked) s.add(note.id);
          else s.delete(note.id);
          return s;
        });
        try {
          handleFirestoreError(err, OperationType.WRITE, `notes/${note.id}/likes/${u.uid}`);
        } catch {
          showToast('Không thể cập nhật lượt tim.', 'err');
        }
      }
    });
  };

  const handleDeleteNote = (note: NoteItem) => {
    requireAuth('xóa lời nhắn lưu bút', async (u) => {
      if (note.seed || (!isUserAdmin(u) && note.authorUid !== u.uid)) {
        showToast('Bạn không có quyền xóa lời nhắn của người khác.', 'warn');
        return;
      }
      setPendingDeletedNoteIds((prev) => new Set(prev).add(note.id));
      try {
        await deleteDoc(doc(db, 'notes', note.id));
        showToast(
          note.authorUid === u.uid ? 'Đã xóa lời nhắn của bạn ✓' : 'Đã xóa lời nhắn khỏi tường ✓',
          'info',
        );
      } catch (err) {
        setPendingDeletedNoteIds((prev) => {
          const s = new Set(prev);
          s.delete(note.id);
          return s;
        });
        try {
          handleFirestoreError(err, OperationType.DELETE, `notes/${note.id}`);
        } catch {
          showToast('Không thể xóa lời nhắn.', 'err');
        }
      }
    });
  };

  const handleUpdateNote = async (
    note: NoteItem,
    values: { who: string; msg: string; color: string },
  ) => {
    if (!user || note.seed || (!isUserAdmin(user) && note.authorUid !== user.uid)) {
      showToast('Bạn không có quyền chỉnh sửa lời nhắn của người khác.', 'warn');
      return;
    }
    setSavingPostEdit(true);
    try {
      await updateDoc(doc(db, 'notes', note.id), {
        who: values.who,
        msg: values.msg,
        color: values.color,
        updatedAt: serverTimestamp(),
      });
      setEditingPostTarget(null);
      sfx.chime();
      showToast('Đã cập nhật lời lưu bút ✓');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `notes/${note.id}`);
      } catch {
        showToast('Không thể lưu chỉnh sửa lưu bút.', 'err');
      }
    } finally {
      setSavingPostEdit(false);
    }
  };

  const handleSubmitLetter = (e: React.FormEvent) => {
    e.preventDefault();
    const who = capWho.trim();
    const msg = capMsg.trim();
    if (!who) {
      setShakeCapField('who');
      capNameRef.current?.focus();
      setTimeout(() => setShakeCapField(null), 450);
      showToast('Thư cần có người gửi và đôi dòng nhé 💌', { tone: 'warn' });
      return;
    }
    if (!msg) {
      setShakeCapField('msg');
      capMsgRef.current?.focus();
      setTimeout(() => setShakeCapField(null), 450);
      showToast('Thư cần có người gửi và đôi dòng nhé 💌', { tone: 'warn' });
      return;
    }

    const wait = Number(capWhen);
    const formRect = e.currentTarget.getBoundingClientRect();
    requireAuth('niêm phong thư gửi tương lai', async (u) => {
      const id = `l${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      try {
        await setDoc(doc(db, 'letters', id), {
          who: who.slice(0, 60),
          msg: msg.slice(0, 800),
          openAt: Date.now() + wait,
          opened: false,
          isPublic: true,
          authorUid: u.uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        setCapMsg('');
        sfx.chime();
        launchConfetti(formRect.left + formRect.width / 2, formRect.top + 60);
        showToast(
          wait <= 60000
            ? 'Đã niêm phong! Thư sẽ mở sau 1 phút ⚡'
            : 'Đã niêm phong bằng sáp đỏ — hẹn ngày mở thư 🔏',
        );
      } catch (err) {
        try {
          handleFirestoreError(err, OperationType.CREATE, `letters/${id}`);
        } catch {
          showToast('Không thể niêm phong thư lúc này.', 'err');
        }
      }
    });
  };

  const handleOpenLetter = (letter: LetterItem) => {
    if (Date.now() < letter.openAt && !isAdmin) return;
    requireAuth('phá sáp mở thư thời gian', async () => {
      try {
        await updateDoc(doc(db, 'letters', letter.id), {
          opened: true,
          updatedAt: serverTimestamp(),
        });
        sfx.chime();
        sfx.shutter();
        const wall = document.getElementById('capWall')?.getBoundingClientRect();
        launchConfetti(
          (wall?.left || window.innerWidth / 2) + (wall?.width || 0) / 2,
          (wall?.top || 200) + 100,
        );
        showToast('Sáp đã vỡ — thư của quá khứ gửi cậu đây 💌');
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.includes('permission-denied')) {
          showToast('Đợi thêm vài giây cho đồng hồ máy chủ khớp ngày hẹn nhé ⏳', 'warn');
        } else {
          try {
            handleFirestoreError(err, OperationType.UPDATE, `letters/${letter.id}`);
          } catch {
            showToast('Không thể mở khóa lá thư lúc này.', 'err');
          }
        }
      }
    });
  };

  const handleDeleteLetter = (letter: LetterItem) => {
    requireAuth('xóa lá thư thời gian', async (u) => {
      if (letter.seed || (!isUserAdmin(u) && letter.authorUid !== u.uid)) {
        showToast('Bạn không có quyền xóa thư của người khác.', 'warn');
        return;
      }
      setPendingDeletedLetterIds((prev) => new Set(prev).add(letter.id));
      try {
        await deleteDoc(doc(db, 'letters', letter.id));
        showToast(
          letter.authorUid === u.uid ? 'Đã xóa lá thư của bạn ✓' : 'Đã xóa lá thư khỏi hộp thư ✓',
          'info',
        );
      } catch (err) {
        setPendingDeletedLetterIds((prev) => {
          const s = new Set(prev);
          s.delete(letter.id);
          return s;
        });
        try {
          handleFirestoreError(err, OperationType.DELETE, `letters/${letter.id}`);
        } catch {
          showToast('Không thể xóa lá thư.', 'err');
        }
      }
    });
  };

  const handleUpdateLetter = async (
    letter: LetterItem,
    values: { who: string; msg: string },
  ) => {
    if (
      !user ||
      letter.seed ||
      (!isUserAdmin(user) && (letter.authorUid !== user.uid || letter.opened))
    ) {
      showToast('Bạn không có quyền chỉnh sửa lá thư này.', 'warn');
      return;
    }
    setSavingPostEdit(true);
    try {
      await updateDoc(doc(db, 'letters', letter.id), {
        who: values.who,
        msg: values.msg,
        updatedAt: serverTimestamp(),
      });
      setEditingPostTarget(null);
      sfx.chime();
      showToast('Đã cập nhật thư thời gian ✓');
    } catch (err) {
      try {
        handleFirestoreError(err, OperationType.UPDATE, `letters/${letter.id}`);
      } catch {
        showToast('Không thể lưu chỉnh sửa lá thư.', 'err');
      }
    } finally {
      setSavingPostEdit(false);
    }
  };

  // Graduation Countdown Calculations
  const gradDiff = Math.max(0, GRAD_TS - now);
  const gradDays = Math.floor(gradDiff / 864e5);
  const gradH = Math.floor((gradDiff % 864e5) / 36e5);
  const gradM = Math.floor((gradDiff % 36e5) / 6e4);
  const gradS = Math.floor((gradDiff % 6e4) / 1e3);

  const totalPhotoCount = allPhotos.length;
  const realPhotoCount = allPhotos.filter((p) => !p.seed).length;

  const openUploadFlow = () => {
    setMobileMenuOpen(false);
    requireAuth('tải ảnh hậu trường lên album lớp', () => setUploadOpen(true));
  };

  return (
    <>
      <div className="grain" aria-hidden="true" />
      <div id="progress" style={{ width: `${scrollPct}%` }} aria-hidden="true" />

      {/* ═══ FIXED TOP-LEFT BRAND LOGO ═══ */}
      <a
        className="corner-site-logo"
        href="#hero"
        aria-label="Logo 12dreamers — Về đầu trang"
      >
        <img
          src="/assets/aistudio/871213242_1597462648266515_3555460365573219260_n_1e028823.png"
          alt="Logo 12dreamers"
        />
      </a>

      {/* ═══ FLOATING PILL NAVBAR ═══ */}
      <nav id="nav" className={navScrolled ? 'scrolled' : ''} aria-label="Điều hướng chính">
        <div className="nav-in">
          <a className="logo" href="#hero">
            <span className="logo-script">Lớp 12D</span>
            <span className="logo-years">2026 - 2027</span>
          </a>

          <div className="nav-links">
            {[
              ['hero', 'Trang chủ'],
              ['phongtrungbay', 'Phòng trưng bày'],
              ['album', 'Kho ảnh'],
              ['thanhvien', 'Gương mặt'],
              ['hanhtrinh', 'Chuyến tàu thanh xuân'],
              ['luubut', 'Trang giấy nhớ'],
              ['guituonglai', 'Gửi tương lai'],
            ].map(([id, label]) => (
              <a
                key={id}
                href={`#${id}`}
                data-sec={id}
                className={activeNavSec === id ? 'active' : ''}
              >
                {label}
              </a>
            ))}
          </div>

          <div className="nav-right">
            <span className="nav-divider" aria-hidden="true" />

            {user ? (
              <button
                type="button"
                className="nav-auth-pill nav-auth-signed"
                title={`Tài khoản: ${accountDisplayName} (${user.email || ''}) — bấm để đổi tên, ảnh đại diện hoặc đăng xuất`}
                onClick={() => {
                  setProfileModalMode('manage');
                  setProfileModalOpen(true);
                }}
              >
                {accountAvatarUrl && (
                  <SmartImg src={accountAvatarUrl} alt="" referrerPolicy="no-referrer" />
                )}
                <span className="auth-chip-name">{accountDisplayName}</span>
              </button>
            ) : (
              <button
                type="button"
                className="nav-auth-pill"
                onClick={() => {
                  pendingAuthActionRef.current = null;
                  setAuthActionLabel('chỉnh sửa kỷ yếu cùng cả lớp');
                  setAuthModalOpen(true);
                }}
              >
                Đăng nhập
              </button>
            )}

            <button
              id="menuBtn"
              type="button"
              className={mobileMenuOpen ? 'open' : ''}
              aria-label="Mở menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((v) => !v)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </div>
      </nav>

      <div id="mobileMenu" className={mobileMenuOpen ? 'open' : ''}>
        <a href="#hero" onClick={() => setMobileMenuOpen(false)}>Trang chủ</a>
        <a href="#trungbay" onClick={() => setMobileMenuOpen(false)}>Ảnh lớp 12D</a>
        <a href="#phongtrungbay" onClick={() => setMobileMenuOpen(false)}>Phòng trưng bày</a>
        <a href="#album" onClick={() => setMobileMenuOpen(false)}>Kho ảnh</a>
        <a href="#thanhvien" onClick={() => setMobileMenuOpen(false)}>Gương mặt</a>
        <a href="#hanhtrinh" onClick={() => setMobileMenuOpen(false)}>Chuyến tàu thanh xuân</a>
        <a href="#luubut" onClick={() => setMobileMenuOpen(false)}>Trang giấy nhớ</a>
        <a href="#guituonglai" onClick={() => setMobileMenuOpen(false)}>Gửi tương lai</a>
        <a href="#tongket" onClick={() => setMobileMenuOpen(false)}>Tổng kết năm học</a>
        <div className="mobile-menu-actions">
          <button
            type="button"
            className="btn btn-red btn-sm js-upload"
            style={{ flex: 1 }}
            onClick={openUploadFlow}
          >
            Tải ảnh lên
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm mobile-menu-auth"
            onClick={() => {
              setMobileMenuOpen(false);
              if (user) {
                setProfileModalMode('manage');
                setProfileModalOpen(true);
              } else {
                pendingAuthActionRef.current = null;
                setAuthActionLabel('chỉnh sửa kỷ yếu cùng cả lớp');
                setAuthModalOpen(true);
              }
            }}
          >
            {user ? accountDisplayName : 'Đăng nhập'}
          </button>
          <button
            type="button"
            className={`btn btn-ghost btn-sm ${prefs.sound ? '' : 'off'}`}
            onClick={() => {
              const next = !prefs.sound;
              setPrefs((p) => ({ ...p, sound: next }));
              setSoundEnabled(next);
              if (next) sfx.pop();
            }}
          >
            {prefs.sound ? 'Âm: Bật' : 'Âm: Tắt'}
          </button>
        </div>
      </div>

      <main>
        {/* ═══ FULL-RATIO OPENING HERO (SCOPED STICKY TITLE + ARROWS) ═══ */}
        <section id="hero">
          <SmartImg
            className="hero-blur-bg"
            src={heroPhoto.src}
            fallbackSrc={HERO_DEFAULT_PHOTOS[0].src}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
          />

          <div className="hero-sharp-wrap">
            <SmartImg
              key={`hero:${heroPhoto.id}:${heroPhoto.src}`}
              className="hero-bg"
              src={heroPhoto.src}
              fallbackSrc={HERO_DEFAULT_PHOTOS[0].src}
              alt="Ảnh tập thể lớp 12D tại trường THPT Quang Hà niên khóa 2026 - 2027"
              width={heroPhoto.w}
              height={heroPhoto.h}
              style={{ aspectRatio: `${heroPhoto.w} / ${heroPhoto.h}` }}
              decoding="async"
              fetchPriority="high"
              referrerPolicy="no-referrer"
            />
            <div className="hero-scrim" aria-hidden="true" />

            <button
              type="button"
              className="hero-arrow prev"
              aria-label="Ảnh bìa trước"
              onClick={() => void handleHeroNav(-1)}
            >
              ‹
            </button>
            <button
              type="button"
              className="hero-arrow next"
              aria-label="Ảnh bìa tiếp theo"
              onClick={() => void handleHeroNav(1)}
            >
              ›
            </button>
          </div>

          <div className="hero-sticky-overlay">
            <div className="hero-content">
              <p className="hero-kicker">THPT QUANG HÀ · 2026 — 2027</p>
              <h1 className="hero-title-script">Lớp 12D</h1>
              <p className="hero-quote">
                “Tuổi học trò qua rồi, nhưng mối tình ấy thì chưa bao giờ cũ.”
                <br />
                Mỗi trang kỷ yếu là một mùa hè không tan.
              </p>
            </div>
          </div>

          <a
            href="#trungbay"
            className="hero-scroll-cue"
            aria-label="Cuộn xuống xem trưng bày ảnh lớp"
          >
            <span>SCROLL TO EXPLORE</span>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14" />
              <path d="m19 12-7 7-7-7" />
            </svg>
          </a>

          {isAdmin && (
            <button
              type="button"
              className="hero-admin-edit-btn"
              onClick={() => setHeroManagerOpen(true)}
            >
              ⚙ Đổi ảnh trang 1
              {remoteHeroPhotos.length > 0 ? ` (${remoteHeroPhotos.length})` : ''}
            </button>
          )}
        </section>

        {/* ═══ TRANG 2: 3 TẤM ẢNH LỚP NGẪU NHIÊN KHÔNG CAPTION ═══ */}
        <section id="trungbay" className="sec showcase-sec">
          <div className="wrap">
            <div className="showcase-header rv">
              <span className="showcase-kicker">KỶ YẾU LỚP 12D · 2026 - 2027</span>
              <h2 className="showcase-title">We Made These Memories</h2>
              <p className="showcase-sub">
                Lớp 12D · THPT Quang Hà — 3 tấm ảnh lớp, từng khoảnh khắc nho nhỏ ghép lại thành một
                mùa cuối cấp. Cuộn xuống từ từ — từng trang kỷ yếu đang đợi ở phía dưới.
              </p>
            </div>

            <div className="showcase-mosaic">
              {trang2Photos.slice(0, 3).map((entry, idx) => (
                <article
                  key={`t2-${idx}`}
                  className={`sc-tile ${idx === 0 ? 'sc-tile-lead' : 'sc-tile-side'} rv`}
                  style={{ '--d': `${idx * 0.08}s` } as React.CSSProperties}
                >
                  <div
                    className="sc-tile-media"
                    role="button"
                    tabIndex={0}
                    aria-label="Mở ảnh lớp toàn màn hình"
                    onClick={() => openShowcaseGalleryViewer(trang2Photos, idx)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        openShowcaseGalleryViewer(trang2Photos, idx);
                      }
                    }}
                  >
                    <SmartImg
                      src={entry.src}
                      fallbackSrc={driveHighResUrl(entry)}
                      alt="Ảnh tập thể lớp 12D · THPT Quang Hà"
                      loading="eager"
                      width={entry.w}
                      height={entry.h}
                      referrerPolicy="no-referrer"
                    />
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* ═══ TRANG 3: PHÒNG TRƯNG BÀY (CÓ THANH KÉO + DẢI SỐ PHÂN TRANG) ═══ */}
        <section id="phongtrungbay" className="sec gallery-room-sec">
          <div className="wrap">
            <div className="gallery-room-header rv">
              <span className="gallery-room-kicker">Gallery</span>
              <h2 className="gallery-room-title">Phòng trưng bày</h2>
              <p className="gallery-room-sub">
                Lưu giữ trọn bộ {DRIVE_ALL_PHOTOS.length} khoảnh khắc lớp 12D — kéo thanh cuộn để xem
                ảnh trong trang, bấm vào ảnh để phóng to hoặc chọn số trang bên dưới.
              </p>
            </div>

            <div ref={galleryViewportRef} className="gallery-room-viewport">
              <div className="gallery-room-grid">
                {galleryPagePhotos.map((item, idx) => {
                  const globalIdx = galleryPageStartIndex + idx;
                  return (
                    <div
                      key={item.id}
                      className="gr-tile rv in"
                      role="button"
                      tabIndex={0}
                      aria-label={`Mở lớn ảnh ${globalIdx + 1}`}
                      onClick={() => openShowcaseGalleryViewer(DRIVE_ALL_PHOTOS, globalIdx)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          openShowcaseGalleryViewer(DRIVE_ALL_PHOTOS, globalIdx);
                        }
                      }}
                    >
                      <SmartImg
                        src={item.src}
                        fallbackSrc={driveHighResUrl(item)}
                        alt="Khoảnh khắc lớp 12D · THPT Quang Hà"
                        loading="eager"
                        width={item.w}
                        height={item.h}
                        referrerPolicy="no-referrer"
                        style={item.w <= item.h ? { objectPosition: 'center 22%' } : undefined}
                      />
                      <span className="gr-expand-btn" aria-hidden="true">
                        ⤢
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <nav className="gallery-pagination-wrap" aria-label="Phân trang phòng trưng bày">
              <div className="gallery-pagination-bar">
                <button
                  type="button"
                  className="gr-page-btn gr-page-nav"
                  aria-label="Trang trước"
                  disabled={safeGalleryPage <= 1}
                  onClick={() => handleSelectGalleryPage(safeGalleryPage - 1)}
                >
                  ‹
                </button>

                <div
                  ref={galleryPagesTrackRef}
                  className="gr-pages-track"
                  onWheel={(e) => {
                    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
                      e.currentTarget.scrollLeft += e.deltaY;
                    }
                  }}
                >
                  {allGalleryPageNumbers.map((pageNum) => (
                    <button
                      key={pageNum}
                      type="button"
                      data-page={pageNum}
                      className={`gr-page-btn ${pageNum === safeGalleryPage ? 'active' : ''}`}
                      aria-label={`Trang ${pageNum}`}
                      aria-current={pageNum === safeGalleryPage ? 'page' : undefined}
                      onClick={() => handleSelectGalleryPage(pageNum)}
                    >
                      {pageNum}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  className="gr-page-btn gr-page-nav"
                  aria-label="Trang tiếp theo"
                  disabled={safeGalleryPage >= totalGalleryPages}
                  onClick={() => handleSelectGalleryPage(safeGalleryPage + 1)}
                >
                  ›
                </button>
              </div>

              <div className="gallery-page-slider-row">
                <span className="gr-slider-bound">1</span>
                <input
                  type="range"
                  className="gr-page-range"
                  min={1}
                  max={totalGalleryPages}
                  value={safeGalleryPage}
                  aria-label="Thanh trượt chọn trang ảnh phòng trưng bày"
                  onChange={(e) => handleSelectGalleryPage(Number(e.target.value), false)}
                />
                <span className="gr-slider-bound">{totalGalleryPages}</span>
                <span className="gr-page-indicator">
                  Trang <b>{safeGalleryPage}</b> / {totalGalleryPages}
                </span>
              </div>
            </nav>
          </div>
        </section>

        {/* ═══ SECTION 01: ALBUM ═══ */}
        <section id="album" className="sec">
          <div className="wrap">
            <div className="sec-head rv">
              <span className="sec-kick">01 · Kho ảnh</span>
              <h2>
                Album <em>cuộn phim</em> của lớp
              </h2>
              <p>
                Mỗi khung hình là một lát cắt thanh xuân. Bấm vào ảnh để phóng to, thả tim, sửa
                chú thích — hoặc bật «Trình chiếu» để xem cả bộ như một buổi chiếu phim.
              </p>
            </div>

            {prefs.studio && (
              <div id="studioNote" className="rv">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                  <circle cx="12" cy="13" r="3.5" />
                </svg>
                <p>
                  <b>File chính thức từ studio sẽ về trong vài ngày tới.</b> Các khung «phác họa»
                  đang giữ chỗ sẵn — lớp mình tải ảnh hậu trường lên trước cho nóng nhé!
                </p>
                <button type="button" className="btn btn-red btn-sm js-upload" onClick={openUploadFlow}>
                  Tải ảnh ngay
                </button>
                <button
                  id="studioX"
                  type="button"
                  aria-label="Ẩn thông báo"
                  onClick={() => setPrefs((p) => ({ ...p, studio: false }))}
                >
                  ✕
                </button>
              </div>
            )}

            <div className="toolbar rv">
              <div className="tool-row">
                <div className="search">
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                  >
                    <circle cx="11" cy="11" r="7" />
                    <path d="m21 21-4-4" />
                  </svg>
                  <input
                    ref={searchInputRef}
                    id="q"
                    type="search"
                    placeholder="Tìm ảnh… (gõ không dấu cũng được: «ao dai»)"
                    aria-label="Tìm ảnh"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                  />
                  <button
                    id="qClr"
                    type="button"
                    className={searchInput ? 'show' : ''}
                    aria-label="Xóa tìm kiếm"
                    onClick={() => {
                      setSearchInput('');
                      setSearchQuery('');
                      searchInputRef.current?.focus();
                    }}
                  >
                    ✕
                  </button>
                </div>

                <select
                  id="sortSel"
                  className="sort"
                  aria-label="Sắp xếp"
                  value={prefs.sort}
                  onChange={(e) =>
                    setPrefs((p) => ({ ...p, sort: e.target.value as SortMode }))
                  }
                >
                  <option value="new">Mới nhất trước</option>
                  <option value="old">Cũ nhất trước</option>
                  <option value="love">Nhiều tim nhất</option>
                </select>

                <div className="seg" role="group" aria-label="Mật độ lưới ảnh">
                  <button
                    id="segC"
                    type="button"
                    aria-pressed={!prefs.dense}
                    title="Lưới thưa"
                    onClick={() => setPrefs((p) => ({ ...p, dense: false }))}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="8" height="8" rx="1.5" />
                      <rect x="13" y="3" width="8" height="8" rx="1.5" />
                      <rect x="3" y="13" width="8" height="8" rx="1.5" />
                      <rect x="13" y="13" width="8" height="8" rx="1.5" />
                    </svg>
                  </button>
                  <button
                    id="segD"
                    type="button"
                    aria-pressed={prefs.dense}
                    title="Lưới dày"
                    onClick={() => setPrefs((p) => ({ ...p, dense: true }))}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <rect x="3" y="3" width="5" height="5" rx="1" />
                      <rect x="10" y="3" width="5" height="5" rx="1" />
                      <rect x="17" y="3" width="4" height="5" rx="1" />
                      <rect x="3" y="10" width="5" height="5" rx="1" />
                      <rect x="10" y="10" width="5" height="5" rx="1" />
                      <rect x="17" y="10" width="4" height="5" rx="1" />
                      <rect x="3" y="17" width="5" height="4" rx="1" />
                      <rect x="10" y="17" width="5" height="4" rx="1" />
                      <rect x="17" y="17" width="4" height="4" rx="1" />
                    </svg>
                  </button>
                </div>

                <button
                  id="slideBtn"
                  type="button"
                  className="btn btn-sun btn-sm"
                  onClick={() => {
                    if (!visiblePhotos.length) {
                      showToast('Album đang trống — tải ảnh lên trước đã nhé!', { tone: 'warn' });
                      return;
                    }
                    openLightbox(visiblePhotos[0].id, visiblePhotos, true);
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="currentColor">
                    <path d="M7 4.5v15l13-7.5z" />
                  </svg>
                  Trình chiếu
                </button>

                <button
                  id="soundBtn"
                  type="button"
                  className={prefs.sound ? '' : 'off'}
                  aria-pressed={prefs.sound}
                  title="Bật / tắt toàn bộ âm thanh"
                  onClick={() => {
                    const next = !prefs.sound;
                    setPrefs((p) => ({ ...p, sound: next }));
                    if (next) {
                      setSoundEnabled(true);
                      sfx.pop();
                    } else {
                      setSoundEnabled(false);
                    }
                  }}
                >
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M11 5 6 9H2v6h4l5 4z" />
                    <path d="M15.5 8.5a5 5 0 0 1 0 7" />
                  </svg>
                  <span>Âm</span>
                  <span className="dot" aria-hidden="true" />
                </button>

                <button type="button" className="btn btn-red btn-sm js-upload" onClick={openUploadFlow}>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  >
                    <path d="M12 16V4m0 0 4 4m-4-4L8 8" />
                    <path d="M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3" />
                  </svg>
                  Tải ảnh
                </button>
              </div>

              <div className="chips" id="chips" role="group" aria-label="Lọc theo buổi chụp">
                <button
                  type="button"
                  className={`chip ${activeAlbum === 'all' ? 'active' : ''}`}
                  aria-pressed={activeAlbum === 'all'}
                  onClick={() => {
                    setActiveAlbum('all');
                    sfx.pop();
                  }}
                >
                  <span className="cdot" style={{ '--c': '#1A2F63' } as React.CSSProperties} />
                  Tất cả<small>{totalPhotoCount}</small>
                </button>
                {(Object.keys(ALBUMS) as AlbumName[]).map((a) => (
                  <button
                    key={a}
                    type="button"
                    className={`chip ${activeAlbum === a ? 'active' : ''}`}
                    aria-pressed={activeAlbum === a}
                    onClick={() => {
                      setActiveAlbum(a);
                      sfx.pop();
                    }}
                  >
                    <span className="cdot" style={{ '--c': ALBUMS[a] } as React.CSSProperties} />
                    {a}
                    <small>{albumCounts[a] || 0}</small>
                  </button>
                ))}
              </div>
            </div>

            <div className="album-meta">
              <span id="albumCount">
                <b>{visiblePhotos.length}</b> / {totalPhotoCount} khung hình · {realPhotoCount} ảnh thật đã tải lên
              </span>
              <span className="hand" style={{ fontSize: 17, color: 'var(--amber2)' }}>
                ảnh thật của lớp mình sẽ thay dần các khung phác họa ✍
              </span>
            </div>

            <div id="grid" className={prefs.dense ? 'dense' : ''} aria-live="polite">
              {visiblePhotos.map((p, i) => {
                const loved = likedPhotoIds.has(p.id);
                const canSeeLikers = Boolean(
                  !p.seed && user && (p.authorUid === user.uid || isAdmin),
                );
                const tilt = ((mulberry(i * 7 + 3)() * 2 - 1) * 1.1).toFixed(2);
                const delay = Math.min(i * 45, 420);
                const isBroken = !p.seed && brokenPhotoIds.has(p.id);
                const attempt = photoRetryMap[p.id] || 0;
                return (
                  <article
                    key={p.id}
                    className="ph-card"
                    style={
                      {
                        '--tilt': `${tilt}deg`,
                        '--d': `${delay}ms`,
                      } as React.CSSProperties
                    }
                    data-id={p.id}
                  >
                    {p.seed ? (
                      <span className="badge">phác họa</span>
                    ) : (
                      <span className="badge new ph-time-badge" title={fmtT(p.ts)}>
                        {relTime(p.ts, now)}
                      </span>
                    )}

                    <button
                      type="button"
                      className="ph-open"
                      aria-label={
                        isBroken
                          ? 'Thử tải lại ảnh bị lỗi'
                          : p.cap
                            ? `Mở ảnh: ${p.cap}`
                            : 'Mở ảnh kỷ yếu'
                      }
                      onClick={() => {
                        if (isBroken) {
                          evictCachedMediaUrl(p.src);
                          setBrokenPhotoIds((prev) => {
                            const next = new Set(prev);
                            next.delete(p.id);
                            return next;
                          });
                          setPhotoRetryMap((prev) => ({ ...prev, [p.id]: attempt + 1 }));
                        } else {
                          openLightbox(p.id);
                        }
                      }}
                    >
                      <div className="ph-media">
                        {!p.seed && p.authorName ? (
                          <div
                            className="ph-post-author has-new"
                            title={`Đăng bởi ${p.authorName}`}
                          >
                            {p.authorAvatar && !brokenAvatarIds.has(p.id) ? (
                              <SmartImg
                                src={p.authorAvatar}
                                alt=""
                                className="ph-post-author-av"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenAvatarIds((prev) => new Set(prev).add(p.id))
                                }
                              />
                            ) : (
                              <span className="ph-post-author-av ph-post-author-fallback">
                                {p.authorName.trim().slice(0, 1).toUpperCase()}
                              </span>
                            )}
                            <span className="ph-post-author-name">{p.authorName}</span>
                          </div>
                        ) : null}
                        {!isBroken ? (
                          <SmartImg
                            key={`${p.id}:${p.src}:${attempt}`}
                            className="ph-img"
                            src={p.src}
                            fallbackSrc={p.seed ? PHOTO_FALLBACK_SRC : undefined}
                            alt={p.cap || 'Ảnh kỷ yếu 12D'}
                            width={p.w}
                            height={p.h}
                            style={{ aspectRatio: `${p.w}/${p.h}` }}
                            loading="eager"
                            decoding="async"
                            referrerPolicy="no-referrer"
                            onError={() => {
                              if (!p.seed) {
                                setBrokenPhotoIds((prev) => new Set(prev).add(p.id));
                              }
                            }}
                          />
                        ) : (
                          <div
                            className="ph-img-retry"
                            style={{ aspectRatio: `${p.w}/${p.h}` }}
                          >
                            <span>Không tải được ảnh</span>
                            <b>Bấm để tải lại ↻</b>
                          </div>
                        )}
                      </div>
                      {p.cap ? <div className="ph-cap">{p.cap}</div> : null}
                      <div className={`ph-meta ${!p.cap ? 'no-cap' : ''}`}>
                        <span
                          className="cdot"
                          style={{ '--c': ALBUMS[p.album] || '#999' } as React.CSSProperties}
                        />
                        <span className="alb">{p.album}</span>
                      </div>
                    </button>

                    <div className="ph-card-acts">
                      {!p.seed && (
                        <button
                          type="button"
                          className="ph-likers-btn ph-cmt-btn"
                          title="Xem & viết bình luận"
                          aria-label="Bình luận ảnh này"
                          onClick={() => openLightbox(p.id)}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                          </svg>
                          <span>Bình luận</span>
                        </button>
                      )}
                      {canSeeLikers && (
                        <button
                          type="button"
                          className="ph-likers-btn"
                          title="Xem người đã thích ảnh của bạn"
                          aria-label="Xem người đã thích ảnh này"
                          onClick={() => openLightbox(p.id, visiblePhotos, false, true)}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                            <circle cx="9" cy="7" r="4" />
                            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                          </svg>
                          <span>Người thích</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className={`ph-heart ${loved ? 'loved' : ''}`}
                        aria-pressed={loved}
                        aria-label="Thả tim"
                        onClick={(e) => {
                          const btn = e.currentTarget;
                          btn.classList.remove('pop');
                          void btn.offsetWidth;
                          btn.classList.add('pop');
                          handleTogglePhotoLove(p.id);
                        }}
                      >
                        <svg viewBox="0 0 24 24">
                          <path d={HEART_PATH} />
                        </svg>
                        <span>{totalPhotoLoves(p)}</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            <div id="empty" className={visiblePhotos.length === 0 ? 'show' : ''}>
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                <circle cx="12" cy="13" r="3.5" />
                <path d="m4 4 16 16" />
              </svg>
              <h3>Chưa có khung hình nào khớp</h3>
              <p>Thử từ khóa khác, bỏ bớt bộ lọc — hoặc tải ảnh mới lên cho album.</p>
              <button
                id="emptyReset"
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => {
                  setActiveAlbum('all');
                  setSearchInput('');
                  setSearchQuery('');
                }}
              >
                Xóa bộ lọc
              </button>
              <button
                type="button"
                className="btn btn-red btn-sm js-upload"
                style={{ marginLeft: 8 }}
                onClick={openUploadFlow}
              >
                Tải ảnh lên
              </button>
            </div>
          </div>
        </section>

        {/* ═══ SECTION 02: MEMBERS (37 FLIP CARDS) ═══ */}
        <section id="thanhvien" className="sec">
          <div className="wrap">
            <div className="sec-head rv">
              <span className="sec-kick">02 · Gương mặt</span>
              <h2>
                Những <em>trang kỷ yếu</em> biết lật
              </h2>
              <p>
                Mỗi đứa một thẻ riêng, người đầu tiên điền sẽ là chủ thẻ đó và chỉ chủ thẻ hoặc
                admin mới có thể chỉnh sửa hay xóa. Bấm vào thẻ để lật ra sau đọc câu nói để đời.
              </p>
              {isAdmin && (
                <div className="tl-head-actions">
                  <button
                    type="button"
                    className={`btn btn-sm ${reorderMembersMode ? 'btn-red' : 'btn-ghost'}`}
                    onClick={() => {
                      setReorderMembersMode((v) => !v);
                      setSelectedMoveMemberIdx(null);
                      setDragMemberIdx(null);
                      setDragOverMemberIdx(null);
                    }}
                  >
                    {reorderMembersMode ? '✓ Xong sắp xếp' : '⇅ Sắp xếp vị trí thẻ'}
                  </button>
                  {reorderMembersMode && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={savingMemberOrder}
                      onClick={resetMemberOrder}
                    >
                      Đặt lại mặc định
                    </button>
                  )}
                </div>
              )}
              {isAdmin && reorderMembersMode && (
                <p className="m-reorder-banner">
                  Kéo thả thẻ này lên thẻ kia, bấm nút mũi tên trên thẻ, hoặc bấm chọn 2 thẻ để đổi
                  vị trí cho nhau (vị trí #1 là ô nổi bật đầu trang).
                </p>
              )}
            </div>

            <div id="mGrid">
              {orderedMembers.map((m, displayIdx) => {
                const flipped = flippedMembers.has(m.index);
                const isLeadSlot = displayIdx === 0;
                const isFirstPos = displayIdx === 0;
                const isLastPos = displayIdx === orderedMembers.length - 1;
                const isOwnCard = Boolean(user && m.inFirestore && m.updatedBy === user.uid);
                const hasTextInfo = Boolean(
                  m.n.trim() || m.k.trim() || m.r.trim() || m.q.trim() || m.st.trim(),
                );
                const canShowMemberEdit =
                  !(isAdmin && reorderMembersMode) &&
                  (m.inFirestore
                    ? Boolean(user && (isAdmin || m.updatedBy === user.uid))
                    : !user || isAdmin || !ownedMemberByCurrentUser);
                const isReorderActive = isAdmin && reorderMembersMode;
                const isSelectedForMove = isReorderActive && selectedMoveMemberIdx === m.index;
                const isDraggingCard = isReorderActive && dragMemberIdx === m.index;
                const isDropTarget =
                  isReorderActive &&
                  dragMemberIdx !== null &&
                  dragMemberIdx !== m.index &&
                  dragOverMemberIdx === m.index;

                const cancelHold = () => {
                  if (memberHoldTimerRef.current !== null) {
                    window.clearTimeout(memberHoldTimerRef.current);
                    memberHoldTimerRef.current = null;
                  }
                  memberHoldOriginRef.current = null;
                  setHoldingMemberIdx((prev) => (prev === m.index ? null : prev));
                };

                const startHold = (e: React.PointerEvent<HTMLElement>) => {
                  if (isReorderActive || !flipped) return;
                  if (e.pointerType === 'mouse' && e.button !== 0) return;
                  cancelHold();
                  memberHoldOriginRef.current = {
                    x: e.clientX,
                    y: e.clientY,
                    idx: m.index,
                  };
                  setHoldingMemberIdx(m.index);
                  memberHoldTimerRef.current = window.setTimeout(() => {
                    memberHoldTimerRef.current = null;
                    memberHoldOriginRef.current = null;
                    suppressMemberFlipClickRef.current = m.index;
                    setHoldingMemberIdx(null);
                    sfx.pop();
                    setMemberGalleryIndex(m.index);
                  }, 480);
                };

                const moveHold = (e: React.PointerEvent<HTMLElement>) => {
                  const orig = memberHoldOriginRef.current;
                  if (!orig || orig.idx !== m.index) return;
                  if (Math.hypot(e.clientX - orig.x, e.clientY - orig.y) > 10) {
                    cancelHold();
                  }
                };

                const handleCardClick = () => {
                  if (suppressMemberFlipClickRef.current === m.index) {
                    suppressMemberFlipClickRef.current = null;
                    return;
                  }
                  if (isReorderActive) {
                    if (selectedMoveMemberIdx === null) {
                      setSelectedMoveMemberIdx(m.index);
                    } else if (selectedMoveMemberIdx === m.index) {
                      setSelectedMoveMemberIdx(null);
                    } else {
                      moveMemberToPosition(selectedMoveMemberIdx, m.index);
                    }
                    return;
                  }
                  setFlippedMembers((prev) => {
                    const next = new Set(prev);
                    if (next.has(m.index)) next.delete(m.index);
                    else next.add(m.index);
                    return next;
                  });
                  sfx.whoosh();
                };

                const cardFaces = (
                  <>
                    <span className="m-face m-front">
                      {m.avatarUrl && !brokenAvatarIds.has(`m-${m.index}:${m.avatarUrl}`) ? (
                        <SmartImg
                          key={`m-av-${m.index}:${m.avatarUrl}`}
                          src={m.avatarUrl}
                          alt={m.n.trim() ? `Chân dung ${m.n}` : 'Ảnh đại diện'}
                          draggable={false}
                          style={{ objectFit: 'cover' }}
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenAvatarIds((prev) =>
                              new Set(prev).add(`m-${m.index}:${m.avatarUrl}`),
                            )
                          }
                        />
                      ) : (
                        <span className="m-av-empty" aria-hidden="true">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                            <circle cx="12" cy="8" r="4" />
                            <path d="M5 20a7 7 0 0 1 14 0" />
                          </svg>
                        </span>
                      )}
                      {hasTextInfo ? (
                        <>
                          {m.n.trim() ? <span className="m-name">{m.n}</span> : null}
                          {m.k.trim() ? <span className="m-nick">{m.k}</span> : null}
                          {m.r.trim() ? (
                            <span className="m-role" style={{ '--c': m.c } as React.CSSProperties}>
                              {m.r}
                            </span>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <span className="m-name m-placeholder">Tên</span>
                          <span className="m-nick m-placeholder">Biệt danh</span>
                          <span className="m-role m-role-placeholder">vai trò trong lớp</span>
                        </>
                      )}
                      <span className="m-hint">
                        {isReorderActive
                          ? isSelectedForMove
                            ? 'đang chọn — bấm thẻ khác để đổi chỗ'
                            : selectedMoveMemberIdx !== null
                              ? 'bấm để đổi vị trí với thẻ đã chọn'
                              : 'kéo thả hoặc bấm chọn 2 thẻ để đổi chỗ'
                          : isOwnCard
                            ? 'thẻ của bạn · bấm để lật ↻'
                            : 'bấm để lật trang ↻'}
                      </span>
                    </span>
                    <span className="m-face m-back">
                      {m.q.trim() ? <span className="q">«{m.q}»</span> : null}
                      {m.k.trim() ? <span className="who">— {m.k}</span> : null}
                      {m.st.trim() ? <span className="st">{m.st}</span> : null}
                      <button
                        type="button"
                        className="m-back-open-btn"
                        onPointerDown={(e) => e.stopPropagation()}
                        onClick={(e) => {
                          e.stopPropagation();
                          cancelHold();
                          sfx.pop();
                          setMemberGalleryIndex(m.index);
                        }}
                      >
                        📸 Mở trang ảnh cá nhân
                      </button>
                      <span className="m-back-hold-hint">
                        {holdingMemberIdx === m.index
                          ? 'Đang mở trang cá nhân…'
                          : 'Hoặc giữ chuột trái để mở'}
                      </span>
                    </span>
                  </>
                );

                return (
                  <div
                    key={m.index}
                    className={`member rv in ${isLeadSlot ? 'member-lead' : ''} ${flipped && !isReorderActive ? 'flipped' : ''} ${holdingMemberIdx === m.index ? 'holding' : ''} ${isOwnCard ? 'is-owned' : ''} ${isReorderActive ? 'reordering' : ''} ${isSelectedForMove ? 'reorder-selected' : ''} ${isDraggingCard ? 'reorder-dragging' : ''} ${isDropTarget ? 'reorder-drop-target' : ''}`}
                    style={{ '--d': `${(displayIdx % 4) * 0.07}s` } as React.CSSProperties}
                    draggable={isReorderActive}
                    onDragStart={(e) => {
                      if (!isReorderActive) return;
                      setDragMemberIdx(m.index);
                      setDragOverMemberIdx(m.index);
                      e.dataTransfer.effectAllowed = 'move';
                      e.dataTransfer.setData('text/plain', String(m.index));
                    }}
                    onDragEnter={(e) => {
                      if (!isReorderActive) return;
                      e.preventDefault();
                      setDragOverMemberIdx(m.index);
                    }}
                    onDragOver={(e) => {
                      if (!isReorderActive) return;
                      e.preventDefault();
                      e.dataTransfer.dropEffect = 'move';
                      if (dragOverMemberIdx !== m.index) {
                        setDragOverMemberIdx(m.index);
                      }
                    }}
                    onDrop={(e) => {
                      if (!isReorderActive) return;
                      e.preventDefault();
                      const raw = e.dataTransfer.getData('text/plain');
                      const fromIdx =
                        dragMemberIdx !== null ? dragMemberIdx : Number.parseInt(raw, 10);
                      if (!Number.isNaN(fromIdx)) {
                        moveMemberToPosition(fromIdx, m.index);
                      } else {
                        setDragMemberIdx(null);
                        setDragOverMemberIdx(null);
                      }
                    }}
                    onDragEnd={() => {
                      setDragMemberIdx(null);
                      setDragOverMemberIdx(null);
                    }}
                  >
                    {isReorderActive && (
                      <div
                        className="m-reorder-bar"
                        onClick={(e) => e.stopPropagation()}
                        onMouseDown={(e) => e.stopPropagation()}
                      >
                        <span className="m-pos-badge">#{displayIdx + 1}</span>
                        <div className="m-reorder-btns">
                          <button
                            type="button"
                            className="m-mv-btn"
                            title="Đổi chỗ với thẻ bên trái"
                            aria-label="Đổi chỗ với thẻ bên trái"
                            disabled={savingMemberOrder || isFirstPos}
                            onClick={() => shiftMemberPosition(m.index, -1)}
                          >
                            ←
                          </button>
                          <button
                            type="button"
                            className="m-mv-btn"
                            title="Đổi chỗ lên vị trí đầu trang"
                            aria-label="Đổi chỗ lên vị trí đầu trang"
                            disabled={savingMemberOrder || isFirstPos}
                            onClick={() => moveMemberToLead(m.index)}
                          >
                            ↑ Đầu
                          </button>
                          <button
                            type="button"
                            className="m-mv-btn"
                            title="Đổi chỗ với thẻ bên phải"
                            aria-label="Đổi chỗ với thẻ bên phải"
                            disabled={savingMemberOrder || isLastPos}
                            onClick={() => shiftMemberPosition(m.index, 1)}
                          >
                            →
                          </button>
                        </div>
                      </div>
                    )}

                    {canShowMemberEdit && (
                      <button
                        type="button"
                        className="med-btn"
                        aria-label={
                          m.n.trim()
                            ? `Sửa thông tin ${m.n}`
                            : `Điền thông tin thẻ ${displayIdx + 1}`
                        }
                        title={m.n.trim() ? 'Sửa thông tin' : 'Điền thông tin'}
                        onClick={(e) => {
                          e.stopPropagation();
                          requireAuth(
                            m.n.trim() ? `sửa thông tin ${m.n}` : 'điền thông tin thành viên',
                            (u) => {
                              if (m.inFirestore) {
                                if (!isUserAdmin(u) && m.updatedBy !== u.uid) {
                                  showToast(
                                    'Thẻ này thuộc về thành viên khác — chỉ chủ thẻ hoặc admin mới có thể chỉnh sửa.',
                                    'warn',
                                  );
                                  return;
                                }
                              } else if (!isUserAdmin(u)) {
                                const existingOwned = members.find(
                                  (other) =>
                                    other.inFirestore &&
                                    other.updatedBy === u.uid &&
                                    other.index !== m.index,
                                );
                                if (existingOwned) {
                                  showToast(
                                    'Mỗi người dùng chỉ sở hữu 1 thẻ ở mục Gương mặt — hãy sửa thẻ của bạn nhé.',
                                    'warn',
                                  );
                                  return;
                                }
                              }
                              setEditingMemberIndex(m.index);
                            },
                          );
                        }}
                      >
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                        </svg>
                      </button>
                    )}

                    {isReorderActive ? (
                      <div
                        role="button"
                        tabIndex={0}
                        className="m-flip"
                        aria-label={
                          isSelectedForMove
                            ? `Bỏ chọn di chuyển thẻ ${m.n.trim() || `#${displayIdx + 1}`}`
                            : selectedMoveMemberIdx !== null
                              ? `Đổi chỗ với thẻ #${displayIdx + 1}`
                              : `Chọn thẻ ${m.n.trim() || `#${displayIdx + 1}`} để đổi vị trí`
                        }
                        onClick={handleCardClick}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardClick();
                          }
                        }}
                      >
                        {cardFaces}
                      </div>
                    ) : (
                      <div
                        role="button"
                        tabIndex={0}
                        className="m-flip"
                        aria-pressed={flipped}
                        aria-label={
                          m.n.trim()
                            ? `Lật trang kỷ yếu của ${m.n}`
                            : `Lật thẻ thành viên ${displayIdx + 1}`
                        }
                        onPointerDown={startHold}
                        onPointerMove={moveHold}
                        onPointerUp={cancelHold}
                        onPointerLeave={cancelHold}
                        onPointerCancel={cancelHold}
                        onClick={handleCardClick}
                        onKeyDown={(e) => {
                          if (e.target !== e.currentTarget) return;
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardClick();
                          }
                        }}
                      >
                        {cardFaces}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* ═══ SECTION 03: TIMELINE ═══ */}
        <section id="hanhtrinh" className="sec">
          <div className="wrap">
            <div className="sec-head rv">
              <span className="sec-kick">03 · CHUYẾN TÀU THANH XUÂN</span>
              <h2>
                Hành trình <em>thanh xuân</em>
              </h2>
              <p>
                Kéo tới đâu, thời gian trôi tới đó — từ ngày khai giảng 05.09.2026 đến ga cuối trưởng thành.
              </p>
              {isAdmin && (
                <div className="tl-head-actions">
                  <button
                    id="tlAddBtn"
                    type="button"
                    className="btn btn-red btn-sm"
                    onClick={() =>
                      requireAuth('thêm cột mốc vào chuyến tàu thanh xuân', (u) => {
                        if (!isUserAdmin(u)) {
                          showToast(
                            'Chỉ quản trị viên mới có quyền thêm cột mốc Chuyến tàu thanh xuân.',
                            'warn',
                          );
                          return;
                        }
                        setEditingTimelineTarget('new');
                      })
                    }
                  >
                    + Thêm cột mốc
                  </button>
                </div>
              )}
            </div>

            <div className="tl-grid">
              <div className="tl-rail rv">
                <div id="tlYear">{tlYear}</div>
                <div id="tlSeason">{tlSeason}</div>
                <p>Con tàu 12D chạy từ sân ga tháng Chín, và chưa từng muốn đến bến.</p>
              </div>

              <div id="tl" ref={tlRef}>
                <div id="tlProg" style={{ height: `${tlPct}%` }} aria-hidden="true" />
                {timelineItems.map((item) => {
                  const canEditTl = canModifyTimelineForUser(user, item);
                  return (
                    <article
                      key={item.id}
                      className={`tl-item rv in ${item.variant || ''}`}
                      data-year={item.year}
                      data-season={item.season}
                    >
                      {canEditTl && (
                        <button
                          type="button"
                          className="tl-edit-btn"
                          aria-label={`Chỉnh sửa cột mốc ${item.title}`}
                          title="Chỉnh sửa cột mốc"
                          onClick={() =>
                            requireAuth(`chỉnh sửa cột mốc «${item.title}»`, (u) => {
                              if (!isUserAdmin(u)) {
                                showToast(
                                  'Chỉ quản trị viên mới có quyền sửa cột mốc Chuyến tàu thanh xuân.',
                                  'warn',
                                );
                                return;
                              }
                              setEditingTimelineTarget(item);
                            })
                          }
                        >
                          <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          >
                            <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
                          </svg>
                        </button>
                      )}
                    <span className="tl-date">{item.date}</span>
                    <span className="tl-year-b">{item.year}</span>
                    <h3>{item.title}</h3>
                    {item.variant === 'future' ? (
                      <p>
                        {item.desc} Còn{' '}
                        <b id="tlFutureDays" style={{ color: 'var(--violet)' }}>
                          {gradDiff > 0 ? gradDays.toLocaleString('vi-VN') : '0'}
                        </b>{' '}
                        ngày — đủ để nói hết những lời chưa kịp nói.
                      </p>
                    ) : (
                      <p>{item.desc}</p>
                    )}
                  </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ═══ SECTION 04 & 05: GUESTBOOK & TIME CAPSULE ═══ */}
        <section id="luubut" className="sec">
          <div className="wrap">
            <div className="sec-head rv">
              <span className="sec-kick">04 · Trang giấy nhớ</span>
              <h2>
                Lưu bút <em>không bao giờ đầy</em>
              </h2>
              <p>
                Như quyển lưu bút giấy ngày xưa — viết gì cũng được, miễn là thật lòng.{' '}
                <b id="noteTotal" style={{ color: 'var(--red2)' }}>
                  {allNotes.length}
                </b>{' '}
                lời nhắn đã được ghim lên tường.
              </p>
            </div>

            <div className="note-grid">
              <form id="noteForm" className="paper-form rv" noValidate onSubmit={handleSubmitNote}>
                <h3>Viết một dòng cho lớp</h3>
                <p className="hint">nét chữ nết người, đừng ngại ✍</p>
                <div className="fld">
                  <label htmlFor="nName">Tên của bạn</label>
                  <input
                    ref={noteNameRef}
                    id="nName"
                    maxLength={60}
                    placeholder="VD: Bảo «gấu» 12D"
                    autoComplete="name"
                    className={shakeNoteField === 'who' ? 'shake' : ''}
                    value={noteWho}
                    onChange={(e) => setNoteWho(e.target.value)}
                  />
                </div>
                <div className="fld">
                  <label htmlFor="nMsg">Lời nhắn</label>
                  <textarea
                    ref={noteMsgRef}
                    id="nMsg"
                    maxLength={240}
                    placeholder="Mai này họp lớp, nhớ đừng đứa nào vắng mặt…"
                    className={shakeNoteField === 'msg' ? 'shake' : ''}
                    value={noteMsg}
                    onChange={(e) => setNoteMsg(e.target.value)}
                  />
                  <div className="cnt">
                    <span id="nCount">{noteMsg.length}</span>/240
                  </div>
                </div>
                <div className="fld">
                  <label>Màu giấy</label>
                  <div className="swatches">
                    {NOTE_COLOR_PRESETS.map(([col, cid, title]) => (
                      <React.Fragment key={cid}>
                        <input
                          type="radio"
                          name="ncol"
                          id={cid}
                          value={col}
                          checked={noteColor.toUpperCase() === col}
                          onChange={() => setNoteColor(col)}
                        />
                        <label
                          htmlFor={cid}
                          className="swatch-item"
                          style={{ '--c': col } as React.CSSProperties}
                          title={title}
                        />
                      </React.Fragment>
                    ))}
                    <label
                      className={`swatch-custom ${!NOTE_COLOR_PRESETS.some(([col]) => col === noteColor.toUpperCase()) ? 'active' : ''}`}
                      title="Chọn màu giấy khác"
                    >
                      <input
                        type="color"
                        aria-label="Chọn màu giấy tùy ý"
                        value={/^#[0-9a-fA-F]{6}$/.test(noteColor) ? noteColor : '#FFE3A3'}
                        onChange={(e) => setNoteColor(e.target.value.toUpperCase())}
                      />
                    </label>
                  </div>
                  <div className="paper-preview-row">
                    <span
                      className="paper-preview-chip"
                      style={{ background: noteColor }}
                      aria-hidden="true"
                    />
                    <span>
                      Màu đã chọn:{' '}
                      <b>
                        {NOTE_COLOR_PRESETS.find(([col]) => col === noteColor.toUpperCase())?.[2] ||
                          `Màu tùy chọn (${noteColor.toUpperCase()})`}
                      </b>
                    </span>
                  </div>
                </div>
                <button type="submit" className="btn btn-red" style={{ width: '100%' }}>
                  Ghim lên tường ✦
                </button>
              </form>

              <div
                id="noteWall"
                className={allNotes.length === 0 ? 'is-empty' : ''}
                aria-live="polite"
              >
                {allNotes.length === 0 ? (
                  <div className="wall-empty">
                    <h4>Tường lưu bút đang chờ dòng chữ đầu tiên</h4>
                    <p>
                      Chọn màu giấy bạn thích ở bên trái và ghim lời nhắn gửi lại cho cả lớp 12D
                      nhé.
                    </p>
                  </div>
                ) : (
                  allNotes.map((n, i) => {
                    const mine = Boolean(user && n.authorUid === user.uid);
                    const canEdit = Boolean(user && !n.seed && (mine || isAdmin));
                    const canDelete = Boolean(user && !n.seed && (mine || isAdmin));
                    const loved = likedNoteIds.has(n.id);
                    const darkNote = isDarkHex(n.c);
                    const tilt = ((mulberry(i * 13 + 5)() * 2 - 1) * 2.4).toFixed(2);
                    return (
                      <div
                        key={n.id}
                        className={`note ${darkNote ? 'note-dark' : ''}`}
                        style={{ '--nc': n.c, '--r': `${tilt}deg` } as React.CSSProperties}
                        data-nid={n.id}
                      >
                        <div className="msg">{n.msg}</div>
                        <div className="note-foot">
                          <span className="who">{n.who}</span>
                          {mine && <span className="mine-tag">bạn</span>}
                          <span className="tm">{relTime(n.ts)}</span>
                          <span className="sp" />
                          <button
                            type="button"
                            className={`nbtn ${loved ? 'loved' : ''}`}
                            aria-pressed={loved}
                            aria-label="Thả tim lời nhắn"
                            onClick={(e) => {
                              const btn = e.currentTarget;
                              btn.classList.remove('pop');
                              void btn.offsetWidth;
                              btn.classList.add('pop');
                              handleToggleNoteLove(n);
                            }}
                          >
                            <svg viewBox="0 0 24 24">
                              <path d={HEART_PATH} />
                            </svg>
                            {n.baseLoves + n.lovesCount}
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              className="nbtn edit"
                              aria-label="Sửa lời nhắn"
                              title="Sửa lời nhắn"
                              onClick={() => setEditingPostTarget({ kind: 'note', item: n })}
                            >
                              ✎
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              className="nbtn del"
                              aria-label={mine ? 'Xóa lời nhắn của bạn' : 'Xóa lời nhắn'}
                              title="Xóa lời nhắn"
                              onClick={() => handleDeleteNote(n)}
                            >
                              ✕
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            <div id="guituonglai" className="cap-block">
              <div className="sec-head rv">
                <span className="sec-kick">05 · Gửi tương lai</span>
                <h2>
                  Hộp thư <em>thời gian</em>
                </h2>
                <p>
                  Viết một lá thư gửi chính mình nhiều năm sau, niêm phong lại — web sẽ giữ và chỉ
                  cho mở đúng ngày hẹn. Lý do để 12D quay lại đây vào năm 2036. 💌
                </p>
              </div>

              <div className="cap-grid">
                <form id="capForm" className="paper-form rv" noValidate onSubmit={handleSubmitLetter}>
                  <h3>Viết thư gửi tương lai</h3>
                  <p className="hint">tương lai của cậu đang chờ đọc 📮</p>
                  <div className="fld">
                    <label htmlFor="cName">Người gửi</label>
                    <input
                      ref={capNameRef}
                      id="cName"
                      maxLength={60}
                      placeholder="VD: Minh Anh 18 tuổi"
                      className={shakeCapField === 'who' ? 'shake' : ''}
                      value={capWho}
                      onChange={(e) => setCapWho(e.target.value)}
                    />
                  </div>
                  <div className="fld">
                    <label htmlFor="cMsg">Thư gửi tôi của sau này</label>
                    <textarea
                      ref={capMsgRef}
                      id="cMsg"
                      maxLength={600}
                      placeholder="Này tôi ơi, cậu đã đi được đến đâu rồi?…"
                      className={shakeCapField === 'msg' ? 'shake' : ''}
                      value={capMsg}
                      onChange={(e) => setCapMsg(e.target.value)}
                    />
                  </div>
                  <div className="fld">
                    <label htmlFor="cWhen">Ngày được mở</label>
                    <select id="cWhen" value={capWhen} onChange={(e) => setCapWhen(e.target.value)}>
                      <option value="60000">1 phút nữa — để thử ngay ⚡</option>
                      <option value="31557600000">1 năm nữa · 2027</option>
                      <option value="157788000000">5 năm nữa · 2031</option>
                      <option value="315576000000">10 năm nữa · 2036</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-red" style={{ width: '100%' }}>
                    Niêm phong bằng sáp đỏ 🔏
                  </button>
                </form>

                <div id="capWall" aria-live="polite">
                  {allLetters.length === 0 ? (
                    <div className="wall-empty">
                      <h4>Hộp thư thời gian đang trống</h4>
                      <p>
                        Hãy viết lá thư đầu tiên gửi chính mình hoặc tập thể 12D trong tương lai.
                      </p>
                    </div>
                  ) : (
                    allLetters.map((l) => {
                      const ready = now >= l.openAt;
                      const mine = Boolean(user && !l.seed && l.authorUid === user.uid);
                      const canEdit = Boolean(user && !l.seed && (isAdmin || (mine && !l.opened)));
                      const canDelete = Boolean(user && !l.seed && (mine || isAdmin));

                      if (l.opened) {
                        return (
                          <div key={l.id} className="letter opened" data-lid={l.id}>
                            <h4>💌 Thư của {l.who}</h4>
                            <div className="open-at">đã mở khóa</div>
                            <div className="msg">{l.msg}</div>
                            <div className="sig">— {l.who}</div>
                            {(canEdit || canDelete) && (
                              <div className="letter-actions">
                                {canEdit && (
                                  <button
                                    type="button"
                                    className="ledit"
                                    onClick={() => setEditingPostTarget({ kind: 'letter', item: l })}
                                  >
                                    sửa thư
                                  </button>
                                )}
                                {canDelete && (
                                  <button
                                    type="button"
                                    className="ldel"
                                    onClick={() => handleDeleteLetter(l)}
                                  >
                                    xóa thư
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      }

                      return (
                        <div key={l.id} className={`letter ${ready ? 'ready' : ''}`} data-lid={l.id}>
                          <div className="seal">12D</div>
                          <svg
                            className="env"
                            viewBox="0 0 48 48"
                            fill="none"
                            stroke={ready ? '#C97F12' : '#8656E8'}
                            strokeWidth="2.5"
                          >
                            <rect x="5" y="10" width="38" height="28" rx="4" />
                            <path d="M5 14l19 14 19-14" />
                          </svg>
                          <h4>Thư của {l.who}</h4>
                          <div className="open-at">niêm phong · mở vào {fmtD(l.openAt)}</div>
                          <div className="cd" data-cd={l.openAt}>
                            {ready ? 'Đã đến ngày hẹn!' : cdText(l.openAt, now)}
                          </div>
                          {ready ? (
                            <button
                              type="button"
                              className="btn btn-sun btn-sm"
                              style={{ marginTop: 12 }}
                              onClick={() => handleOpenLetter(l)}
                            >
                              Phá sáp, mở thư ✦
                            </button>
                          ) : (
                            <p style={{ fontSize: 12, color: 'var(--ink2)', marginTop: 10 }}>
                              Web sẽ giữ kín cho tới đúng ngày hẹn 🔏
                            </p>
                          )}
                          {(canEdit || canDelete) && (
                            <div className="letter-actions">
                              {canEdit && (
                                <button
                                  type="button"
                                  className="ledit"
                                  onClick={() => setEditingPostTarget({ kind: 'letter', item: l })}
                                >
                                  sửa thư
                                </button>
                              )}
                              {canDelete && (
                                <button
                                  type="button"
                                  className="ldel"
                                  onClick={() => handleDeleteLetter(l)}
                                >
                                  xóa thư
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ═══ SECTION 06: END-OF-YEAR HIGHLIGHTS SLIDESHOW ═══ */}
        <YearbookHighlightsSlideshow
          allPhotos={allPhotos}
          drivePhotos={DRIVE_GROUP_PHOTOS}
          members={members}
          timelineItems={timelineItems}
          allNotes={allNotes}
          allLetters={allLetters}
          now={now}
          unlockAt={SUMMARY_UNLOCK_TS}
          isAdmin={isAdmin}
          onOpenPhoto={(id) => openLightbox(id)}
          onOpenDrivePhoto={(idx) => openShowcaseGalleryViewer(DRIVE_GROUP_PHOTOS, idx)}
        />
      </main>

      {/* ═══ FOOTER ═══ */}
      <footer>
        <div className="perf" aria-hidden="true" />
        <div className="wrap">
          <div className="foot-grid">
            <div>
              <div className="foot-brand">12D · Kỷ yếu</div>
              <p className="foot-motto">
                «Một lần là mãi mãi — thanh xuân tụi mình có bằng chứng hẳn hoi.»
              </p>
              <p className="foot-note" id="fStats">
                Đang giữ {totalPhotoCount} khung hình · {allNotes.length} lời lưu bút ·{' '}
                {allLetters.length} lá thư thời gian.
              </p>
            </div>

            <div>
              <h4>Đi nhanh</h4>
              <ul>
                <li><a href="#phongtrungbay">Phòng trưng bày</a></li>
                <li><a href="#album">Album cuộn phim</a></li>
                <li><a href="#thanhvien">37 gương mặt</a></li>
                <li><a href="#hanhtrinh">Chuyến tàu thanh xuân</a></li>
                <li><a href="#luubut">Trang giấy nhớ &amp; Gửi tương lai</a></li>
                <li><a href="#tongket">Tổng kết năm học</a></li>
              </ul>
            </div>

            <div>
              <h4>Đếm ngược bế giảng · 31.05.2027</h4>
              <div className="cd-blocks">
                <div className="cd-b"><b id="fD">{gradDiff > 0 ? gradDays : 0}</b><span>ngày</span></div>
                <div className="cd-b"><b id="fH">{gradDiff > 0 ? pad(gradH) : '00'}</b><span>giờ</span></div>
                <div className="cd-b"><b id="fM">{gradDiff > 0 ? pad(gradM) : '00'}</b><span>phút</span></div>
                <div className="cd-b"><b id="fS">{gradDiff > 0 ? pad(gradS) : '00'}</b><span>giây</span></div>
              </div>
              <p className="foot-note">
                Ảnh &amp; lưu bút được đồng bộ công khai cho cả lớp 12D cùng xem và đóng góp. Liên hệ
                ban kỷ yếu:{' '}
                <a href="mailto:kyeu12d@truong.edu.vn" style={{ color: 'var(--amber)' }}>
                  kyeu12d@truong.edu.vn
                </a>
              </p>
            </div>
          </div>

          <div className="foot-bar">
            <span>© 2026 Tập thể 12D — giữ như giữ thanh xuân.</span>
            <a href="#hero">Về đầu trang ↑</a>
          </div>
        </div>
      </footer>

      <button
        id="toTop"
        type="button"
        className={showToTop ? 'show' : ''}
        aria-label="Về đầu trang"
        onClick={() => window.scrollTo({ top: 0, behavior: rm ? 'auto' : 'smooth' })}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 19V5m0 0-6 6m6-6 6 6" />
        </svg>
      </button>

      {/* ═══ MODALS ═══ */}
      <LightboxModal
        open={lbOpen}
        photos={lbPhotos}
        index={lbIndex}
        playing={playing}
        currentUserUid={user?.uid || ''}
        currentUserName={accountDisplayName}
        currentUserAvatar={accountAvatarUrl}
        isAdmin={isAdmin}
        initialShowLikers={lbInitialShowLikers}
        isLoved={(id) => likedPhotoIds.has(id)}
        canModify={(p) => canModifyPhotoForUser(user, p)}
        totalLoves={totalPhotoLoves}
        onClose={() => {
          setPlaying(false);
          setLbInitialShowLikers(false);
          setLbOpen(false);
        }}
        onNav={(dir) => {
          if (!lbPhotos.length) return;
          sfx.whoosh();
          setLbIndex((i) => (i + dir + lbPhotos.length) % lbPhotos.length);
        }}
        onTogglePlay={() => setPlaying((p) => !p)}
        onToggleLove={handleTogglePhotoLove}
        onSavePhotoEdit={handleSavePhotoEdit}
        onDelete={handleDeletePhoto}
        onDownload={(m) => showToast(m, { tone: 'info' })}
        onRequireSignIn={(lbl) => requireAuth(lbl, () => {})}
        onToast={handleToast}
      />

      <UploadModal
        open={uploadOpen}
        processing={uploadProcessing}
        onClose={() => setUploadOpen(false)}
        onToast={handleToast}
        onSubmitBatch={handleUploadBatch}
      />

      <ClassShowcaseViewer
        items={scViewerItems}
        index={scViewerIndex}
        open={scViewerOpen}
        onClose={() => setScViewerOpen(false)}
        onNav={(dir) => {
          if (!scViewerItems.length) return;
          sfx.whoosh();
          setScViewerIndex((i) => (i + dir + scViewerItems.length) % scViewerItems.length);
        }}
      />

      <MemberGalleryModal
        member={memberGalleryIndex !== null ? members[memberGalleryIndex] || null : null}
        currentUserUid={user?.uid || ''}
        isAdmin={isAdmin}
        onClose={() => setMemberGalleryIndex(null)}
        onClaimOrEditCard={(idx) => {
          requireAuth('nhận thẻ thành viên để đăng ảnh cá nhân', () => {
            setEditingMemberIndex(idx);
          });
        }}
        onOpenZoomViewer={(items, startIdx) => {
          setScViewerItems(items);
          setScViewerIndex(startIdx);
          setScViewerOpen(true);
          sfx.shutter();
        }}
        onToast={handleToast}
      />

      <HeroManagerModal
        open={heroManagerOpen}
        currentUserUid={user?.uid || ''}
        heroPhotos={remoteHeroPhotos}
        onClose={() => setHeroManagerOpen(false)}
        onToast={handleToast}
      />

      <MusicPlayerWidget
        config={musicConfig}
        globalSoundOn={prefs.sound}
        isAdmin={isAdmin}
        currentUserUid={user?.uid || ''}
        onPlayingStateChange={setYtMusicPlaying}
        onToast={handleToast}
      />

      <MemberEditModal
        member={editingMemberIndex !== null ? members[editingMemberIndex] || null : null}
        saving={savingMember}
        canDelete={Boolean(
          editingMemberIndex !== null &&
            members[editingMemberIndex]?.inFirestore &&
            canModifyMemberForUser(user, members[editingMemberIndex]),
        )}
        onClose={() => setEditingMemberIndex(null)}
        onToast={handleToast}
        onSave={handleSaveMember}
        onDelete={handleDeleteMember}
      />

      <TimelineEditModal
        target={editingTimelineTarget}
        saving={savingTimeline}
        canDelete={Boolean(
          editingTimelineTarget &&
            editingTimelineTarget !== 'new' &&
            canModifyTimelineForUser(user, editingTimelineTarget),
        )}
        onClose={() => setEditingTimelineTarget(null)}
        onToast={handleToast}
        onSave={handleSaveTimelineEntry}
        onDelete={handleDeleteTimelineEntry}
      />

      <PostEditModal
        target={editingPostTarget}
        saving={savingPostEdit}
        isAdmin={isAdmin}
        onClose={() => setEditingPostTarget(null)}
        onToast={handleToast}
        onSaveNote={handleUpdateNote}
        onSaveLetter={handleUpdateLetter}
      />

      <AuthPromptModal
        open={authModalOpen}
        loading={authLoading}
        actionLabel={authActionLabel}
        onClose={() => {
          pendingAuthActionRef.current = null;
          setAuthModalOpen(false);
        }}
        onSignIn={() => void handleGoogleSignIn()}
      />

      <AccountProfileModal
        open={profileModalOpen}
        mode={profileModalMode}
        user={user}
        currentName={customDisplayName}
        currentAvatarUrl={customAvatarUrl}
        saving={savingProfile}
        onClose={handleProfileModalClose}
        onToast={handleToast}
        onSaveProfile={handleSaveAccountProfile}
        onSignOut={() => void handleSignOut()}
      />

      {/* ═══ TOASTS & CONFETTI ═══ */}
      <div id="toasts" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.tone}`}>
            <span className="tmsg">{t.msg}</span>
            {t.action && (
              <button type="button" className="tact" onClick={() => dismissToast(t.id, true)}>
                {t.action}
              </button>
            )}
            <button
              type="button"
              className="tx"
              aria-label="Đóng"
              onClick={() => dismissToast(t.id, false)}
            >
              ✕
            </button>
          </div>
        ))}
      </div>
      <div id="confetti" aria-hidden="true" />
    </>
  );
}
