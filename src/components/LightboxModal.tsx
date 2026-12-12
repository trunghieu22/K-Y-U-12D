import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { ALBUMS, ALBUM_LIST, AlbumName, HEART_PATH, PhotoItem } from '../data/yearbookData';
import { db } from '../firebase';
import { evictCachedMediaUrl, resolveMediaUrl } from '../utils/mediaStorage';
import { fmtT, norm, prefersReducedMotion, relTime } from '../utils/soundAndEffects';
import { SmartImg } from './SmartImg';

interface PhotoLikerRecord {
  uid: string;
  userName: string;
  userAvatar: string;
  likedAt: number;
}

interface PhotoCommentRecord {
  id: string;
  photoId: string;
  text: string;
  authorUid: string;
  authorName: string;
  authorAvatar: string;
  createdAtMs: number;
}

interface LightboxModalProps {
  open: boolean;
  photos: PhotoItem[];
  index: number;
  playing: boolean;
  currentUserUid?: string;
  currentUserName?: string;
  currentUserAvatar?: string;
  isAdmin?: boolean;
  initialShowLikers?: boolean;
  isLoved: (id: string) => boolean;
  canModify: (p: PhotoItem) => boolean;
  totalLoves: (p: PhotoItem) => number;
  onClose: () => void;
  onNav: (dir: number) => void;
  onTogglePlay: () => void;
  onToggleLove: (id: string) => void;
  onSavePhotoEdit: (photo: PhotoItem, nextCap: string, nextAlbum: AlbumName) => Promise<boolean>;
  onDelete: (photo: PhotoItem) => void;
  onDownload: (msg: string) => void;
  onRequireSignIn?: (actionLabel: string) => void;
  onToast?: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function LightboxModal({
  open,
  photos,
  index,
  playing,
  currentUserUid = '',
  currentUserName = 'Thành viên 12D',
  currentUserAvatar = '',
  isAdmin = false,
  initialShowLikers = false,
  isLoved,
  canModify,
  totalLoves,
  onClose,
  onNav,
  onTogglePlay,
  onToggleLove,
  onSavePhotoEdit,
  onDelete,
  onDownload,
  onRequireSignIn,
  onToast,
}: LightboxModalProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const [editing, setEditing] = useState(false);
  const [editVal, setEditVal] = useState('');
  const [editAlbum, setEditAlbum] = useState<AlbumName>('Kỷ yếu');
  const [savingCap, setSavingCap] = useState(false);
  const [progActive, setProgActive] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [imgRetryNonce, setImgRetryNonce] = useState(0);
  const [brokenAuthorAv, setBrokenAuthorAv] = useState(false);

  // Author/Admin likers drawer state
  const [showLikers, setShowLikers] = useState(false);
  const [likersLoading, setLikersLoading] = useState(false);
  const [likersError, setLikersError] = useState('');
  const [likers, setLikers] = useState<PhotoLikerRecord[]>([]);
  const [brokenLikerAvs, setBrokenLikerAvs] = useState<Set<string>>(new Set());

  // Photo comments state (for user-uploaded photos in Kho ảnh)
  const [comments, setComments] = useState<PhotoCommentRecord[]>([]);
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentsError, setCommentsError] = useState(false);
  const [commentInput, setCommentInput] = useState('');
  const [sendingComment, setSendingComment] = useState(false);
  const [deletingCommentId, setDeletingCommentId] = useState<string | null>(null);
  const [brokenCommentAvs, setBrokenCommentAvs] = useState<Set<string>>(new Set());

  const editInputRef = useRef<HTMLInputElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const stageRef = useRef<HTMLElement>(null);
  const heartBtnRef = useRef<HTMLButtonElement>(null);

  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{ dist: number; startScale: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const suppressClickRef = useRef(false);

  const photo = photos[index] || null;
  const rm = prefersReducedMotion();
  const modifiable = photo ? canModify(photo) : false;
  const canViewLikers = Boolean(
    photo && !photo.seed && currentUserUid && (photo.authorUid === currentUserUid || isAdmin),
  );
  const supportsComments = Boolean(photo && !photo.seed);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setDragging(false);
    dragRef.current = null;
    pinchRef.current = null;
    pointersRef.current.clear();
  }, []);

  const clampOffset = useCallback((nx: number, ny: number, nextScale: number) => {
    if (nextScale <= 1) return { x: 0, y: 0 };
    const img = imgRef.current;
    const fig = stageRef.current;
    const bw = img ? img.clientWidth : fig ? fig.clientWidth : 700;
    const bh = img ? img.clientHeight : fig ? fig.clientHeight : 500;
    const maxX = Math.max(0, (bw * nextScale - bw) / 2 + 36);
    const maxY = Math.max(0, (bh * nextScale - bh) / 2 + 36);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextRaw: number, centerOffset?: { dx: number; dy: number }) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextRaw.toFixed(2))));
      setScale((prev) => {
        if (next <= 1) {
          setOffset({ x: 0, y: 0 });
          return 1;
        }
        const ratio = prev > 0 ? next / prev : 1;
        setOffset((cur) => {
          if (centerOffset) {
            const nx = cur.x * ratio - centerOffset.dx * (ratio - 1);
            const ny = cur.y * ratio - centerOffset.dy * (ratio - 1);
            return clampOffset(nx, ny, next);
          }
          return clampOffset(cur.x * ratio, cur.y * ratio, next);
        });
        return next;
      });
    },
    [clampOffset],
  );

  const applyZoomRef = useRef(applyZoom);
  const scaleRef = useRef(scale);
  applyZoomRef.current = applyZoom;
  scaleRef.current = scale;

  useEffect(() => {
    const el = stageRef.current;
    if (!open || !el || playing) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const step = e.deltaY < 0 ? 0.25 : -0.25;
      applyZoomRef.current(scaleRef.current + step, { dx, dy });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open, photo?.id, playing]);

  useEffect(() => {
    if (open) {
      resetZoom();
      setEditing(false);
      setImgError(false);
      setImgRetryNonce(0);
      setBrokenAuthorAv(false);
      setShowLikers(Boolean(initialShowLikers && canViewLikers));
      setLikers([]);
      setLikersError('');
      setCommentInput('');
      setTimeout(() => closeBtnRef.current?.focus(), 0);
    } else {
      setShowLikers(false);
      resetZoom();
    }
  }, [open, photo?.id, photo?.src, initialShowLikers, canViewLikers, resetZoom]);

  // Real-time comments listener for user-uploaded photos (visible to all users)
  useEffect(() => {
    if (!open || !photo || photo.seed) {
      setComments([]);
      setCommentsError(false);
      setCommentsLoading(false);
      return;
    }
    setCommentsLoading(true);
    setCommentsError(false);
    const qComments = query(
      collection(db, 'photos', photo.id, 'comments'),
      where('isPublic', '==', true),
      limit(100),
    );
    const unsub = onSnapshot(
      qComments,
      (snap) => {
        const rows: PhotoCommentRecord[] = [];
        snap.forEach((d) => {
          const v = d.data() as {
            id?: string;
            photoId?: string;
            text?: string;
            authorUid?: string;
            authorName?: string;
            authorAvatar?: string;
            createdAt?: { toMillis?: () => number };
          };
          rows.push({
            id: v.id || d.id,
            photoId: v.photoId || photo.id,
            text: typeof v.text === 'string' ? v.text : '',
            authorUid: typeof v.authorUid === 'string' ? v.authorUid : '',
            authorName:
              typeof v.authorName === 'string' && v.authorName.trim()
                ? v.authorName.trim()
                : 'Thành viên 12D',
            authorAvatar: typeof v.authorAvatar === 'string' ? v.authorAvatar : '',
            createdAtMs:
              typeof v.createdAt?.toMillis === 'function' ? v.createdAt.toMillis() : Date.now(),
          });
        });
        rows.sort((a, b) => a.createdAtMs - b.createdAtMs);
        setComments(rows);
        setCommentsError(false);
        setBrokenCommentAvs(new Set());
        setCommentsLoading(false);
      },
      () => {
        setCommentsError(true);
        setCommentsLoading(false);
      },
    );
    return () => unsub();
  }, [open, photo?.id, photo?.seed]);

  useEffect(() => {
    if (!open || !showLikers || !photo || !canViewLikers) return;
    let cancelled = false;
    setLikersLoading(true);
    setLikersError('');

    const loadLikers = async () => {
      try {
        const snap = await getDocs(query(collection(db, 'photos', photo.id, 'likes'), limit(100)));
        if (cancelled) return;
        const rows: PhotoLikerRecord[] = [];
        snap.forEach((docSnap) => {
          const data = docSnap.data() as {
            userId?: string;
            userName?: string;
            userAvatar?: string;
            createdAt?: { toMillis?: () => number };
          };
          const likedAt =
            typeof data.createdAt?.toMillis === 'function' ? data.createdAt.toMillis() : 0;
          rows.push({
            uid: data.userId || docSnap.id,
            userName:
              typeof data.userName === 'string' && data.userName.trim()
                ? data.userName.trim()
                : 'Thành viên 12D',
            userAvatar: typeof data.userAvatar === 'string' ? data.userAvatar : '',
            likedAt,
          });
        });
        rows.sort((a, b) => b.likedAt - a.likedAt);
        setLikers(rows);
        setBrokenLikerAvs(new Set());
      } catch {
        if (!cancelled) {
          setLikersError('Không thể tải danh sách người thích lúc này.');
        }
      } finally {
        if (!cancelled) {
          setLikersLoading(false);
        }
      }
    };

    void loadLikers();
    return () => {
      cancelled = true;
    };
  }, [open, showLikers, photo?.id, photo?.lovesCount, canViewLikers]);

  useEffect(() => {
    if (!open || !playing) {
      setProgActive(false);
      return;
    }
    resetZoom();
    setProgActive(false);
    const id = requestAnimationFrame(() => {
      requestAnimationFrame(() => setProgActive(true));
    });
    return () => cancelAnimationFrame(id);
  }, [open, playing, index, photo?.id, resetZoom]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = ((e.target as HTMLElement)?.tagName || '').toLowerCase();
      const typing = tag === 'input' || tag === 'textarea' || tag === 'select';
      if (e.key === 'Escape') {
        if (editing) {
          setEditing(false);
        } else if (showLikers) {
          setShowLikers(false);
        } else if (scaleRef.current > 1) {
          resetZoom();
        } else {
          onClose();
        }
        return;
      }
      if (!typing) {
        if (e.key === 'ArrowLeft') onNav(-1);
        else if (e.key === 'ArrowRight') onNav(1);
        else if (e.key === ' ') {
          e.preventDefault();
          onTogglePlay();
        } else if (e.key === '+' || e.key === '=') {
          applyZoomRef.current(scaleRef.current + 0.35);
        } else if (e.key === '-' || e.key === '_') {
          applyZoomRef.current(scaleRef.current - 0.35);
        } else if (e.key === '0') {
          resetZoom();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, editing, showLikers, onClose, onNav, onTogglePlay, resetZoom]);

  const startEdit = () => {
    if (!photo || !canModify(photo)) return;
    setEditVal(photo.cap);
    setEditAlbum(photo.album);
    setEditing(true);
    setTimeout(() => editInputRef.current?.focus(), 0);
  };

  const commitEdit = async () => {
    if (!photo || savingCap || !canModify(photo)) return;
    const v = editVal.trim().slice(0, 160);
    setSavingCap(true);
    const ok = await onSavePhotoEdit(photo, v, editAlbum);
    setSavingCap(false);
    if (ok) {
      setEditing(false);
    }
  };

  const handleImgClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (playing || suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (scale > 1.05) {
      resetZoom();
      return;
    }
    const fig = stageRef.current;
    if (fig) {
      const r = fig.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      applyZoom(2, { dx, dy });
    } else {
      applyZoom(2);
    }
  };

  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!photo || photo.seed || sendingComment) return;
    if (!currentUserUid) {
      onRequireSignIn?.('bình luận về bức ảnh này');
      return;
    }
    const text = commentInput.trim().slice(0, 400);
    if (!text) return;

    setSendingComment(true);
    try {
      const commentId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
      await setDoc(doc(db, 'photos', photo.id, 'comments', commentId), {
        id: commentId,
        photoId: photo.id,
        text,
        isPublic: true,
        authorUid: currentUserUid,
        authorName: (currentUserName || 'Thành viên 12D').slice(0, 60),
        authorAvatar:
          currentUserAvatar && currentUserAvatar.length <= 512 ? currentUserAvatar : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      setCommentInput('');
    } catch {
      onToast?.('Không thể gửi bình luận lúc này — thử lại sau nhé.', 'err');
    } finally {
      setSendingComment(false);
    }
  };

  const handleDeleteComment = async (c: PhotoCommentRecord) => {
    if (!photo || deletingCommentId) return;
    setDeletingCommentId(c.id);
    try {
      await deleteDoc(doc(db, 'photos', photo.id, 'comments', c.id));
    } catch {
      onToast?.('Không thể xóa bình luận này.', 'err');
    } finally {
      setDeletingCommentId(null);
    }
  };

  const handleDownload = async () => {
    if (!photo) return;
    try {
      const resolvedUrl = await resolveMediaUrl(photo.src);
      const a = document.createElement('a');
      a.href = resolvedUrl || photo.src;
      const slug = norm(photo.cap).replace(/[^a-z0-9]+/g, '-').slice(0, 40) || 'khung-hinh';
      a.download = `12D-${slug}.${photo.seed ? 'svg' : 'webp'}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      onDownload('Đã tải khung hình về máy ✓');
    } catch {
      onToast?.('Không thể tải ảnh về máy lúc này.', 'err');
    }
  };

  const loved = photo ? isLoved(photo.id) : false;

  return (
    <div
      id="lb"
      className={open ? 'open' : ''}
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh kỷ yếu"
      onClick={(e) => {
        const target = e.target as HTMLElement;
        if (target.id === 'lb' || target.classList.contains('lb-stage')) {
          onClose();
        }
      }}
    >
      <div className="lb-top">
        <span id="lbCount">{photos.length ? `${index + 1} / ${photos.length}` : '0 / 0'}</span>
        <span
          id="lbChip"
          style={{ '--c': (photo && ALBUMS[photo.album]) || '#999' } as React.CSSProperties}
        >
          <span className="cdot" />
          <span id="lbChipT">{photo?.album || ''}</span>
        </span>

        {!playing && photo && !imgError && (
          <div className="lb-zoom-bar" role="toolbar" aria-label="Điều khiển phóng to thu nhỏ">
            <button
              type="button"
              className="vz-btn"
              aria-label="Thu nhỏ"
              disabled={scale <= MIN_ZOOM}
              onClick={() => applyZoom(scale - 0.4)}
            >
              −
            </button>
            <button
              type="button"
              className="vz-readout"
              title="Bấm để đặt lại 100%"
              onClick={resetZoom}
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              className="vz-btn"
              aria-label="Phóng to"
              disabled={scale >= MAX_ZOOM}
              onClick={() => applyZoom(scale + 0.4)}
            >
              +
            </button>
          </div>
        )}

        <button
          ref={closeBtnRef}
          id="lbClose"
          type="button"
          aria-label="Đóng (Esc)"
          onClick={onClose}
        >
          ✕
        </button>
      </div>

      <div className="lb-stage">
        <button
          className="lb-nav"
          id="lbPrev"
          type="button"
          aria-label="Ảnh trước (←)"
          onClick={() => onNav(-1)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>

        <figure
          ref={stageRef}
          id="lbFig"
          className={`${scale > 1 ? 'is-zoomed' : ''} ${dragging ? 'is-dragging' : ''}`}
          onPointerDown={(e) => {
            if (playing) return;
            pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            if (pointersRef.current.size === 2) {
              const pts = Array.from(pointersRef.current.values());
              const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
              pinchRef.current = { dist, startScale: scale };
              dragRef.current = null;
              return;
            }
            if (scale <= 1) return;
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setDragging(true);
            dragRef.current = {
              pointerId: e.pointerId,
              startX: e.clientX,
              startY: e.clientY,
              origX: offset.x,
              origY: offset.y,
              moved: false,
            };
          }}
          onPointerMove={(e) => {
            if (pointersRef.current.has(e.pointerId)) {
              pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
            }
            if (pointersRef.current.size === 2 && pinchRef.current) {
              const pts = Array.from(pointersRef.current.values());
              const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
              if (pinchRef.current.dist > 10) {
                applyZoom((pinchRef.current.startScale * dist) / pinchRef.current.dist);
              }
              return;
            }
            const d = dragRef.current;
            if (!d || d.pointerId !== e.pointerId) return;
            const dx = e.clientX - d.startX;
            const dy = e.clientY - d.startY;
            if (Math.hypot(dx, dy) > 4) d.moved = true;
            setOffset(clampOffset(d.origX + dx, d.origY + dy, scale));
          }}
          onPointerUp={(e) => {
            pointersRef.current.delete(e.pointerId);
            if (pointersRef.current.size < 2) pinchRef.current = null;
            if (dragRef.current?.pointerId === e.pointerId) {
              if (dragRef.current.moved) suppressClickRef.current = true;
              dragRef.current = null;
              setDragging(false);
            }
          }}
          onPointerCancel={(e) => {
            pointersRef.current.delete(e.pointerId);
            pinchRef.current = null;
            dragRef.current = null;
            setDragging(false);
          }}
        >
          <div
            id="lbProg"
            style={{
              width: progActive ? '100%' : '0%',
              transition: progActive ? 'width 4.2s linear' : 'none',
            }}
          />
          {photo && !imgError && (
            <SmartImg
              key={`${photo.id}:${photo.src}:${imgRetryNonce}`}
              ref={imgRef}
              id="lbImg"
              src={photo.src}
              alt={photo.cap || 'Ảnh kỷ yếu 12D'}
              draggable={false}
              referrerPolicy="no-referrer"
              className={`${scale > 1 ? 'zoomed' : ''} ${playing && !rm ? 'kb' : ''}`}
              style={
                playing
                  ? undefined
                  : {
                      transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                    }
              }
              onClick={handleImgClick}
              onError={() => setImgError(true)}
            />
          )}
          {photo && imgError && (
            <div className="lb-img-fallback">
              <p>Không thể hiển thị ảnh này ngay lúc này.</p>
              <button
                type="button"
                className="btn btn-red btn-sm lb-retry-btn"
                onClick={() => {
                  evictCachedMediaUrl(photo.src);
                  setImgError(false);
                  setImgRetryNonce((n) => n + 1);
                }}
              >
                Thử tải lại ảnh ↻
              </button>
            </div>
          )}
        </figure>

        <button
          className="lb-nav"
          id="lbNext"
          type="button"
          aria-label="Ảnh sau (→)"
          onClick={() => onNav(1)}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <path d="M9 6l6 6-6 6" />
          </svg>
        </button>
      </div>

      <div className="lb-bottom">
        <div id="lbEditRow" className={editing && modifiable ? 'show' : ''}>
          <input
            ref={editInputRef}
            id="lbEditIn"
            maxLength={160}
            aria-label="Sửa chú thích"
            value={editVal}
            onChange={(e) => setEditVal(e.target.value)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter') void commitEdit();
              if (e.key === 'Escape') setEditing(false);
            }}
          />
          <select
            id="lbEditAlb"
            aria-label="Chọn album"
            value={editAlbum}
            onChange={(e) => setEditAlbum(e.target.value as AlbumName)}
          >
            {ALBUM_LIST.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <button id="lbEditOk" type="button" disabled={savingCap} onClick={() => void commitEdit()}>
            {savingCap ? 'Đang lưu…' : 'Lưu ✓'}
          </button>
          <button id="lbEditNo" type="button" onClick={() => setEditing(false)}>
            Hủy
          </button>
        </div>

        {photo?.cap ? <div id="lbCap">{photo.cap}</div> : null}
        {photo && !photo.seed && photo.authorName ? (
          <div id="lbMeta">
            {photo.authorAvatar && !brokenAuthorAv ? (
              <SmartImg
                src={photo.authorAvatar}
                alt=""
                className="lb-author-av"
                referrerPolicy="no-referrer"
                onError={() => setBrokenAuthorAv(true)}
              />
            ) : (
              <span className="lb-author-av lb-author-fallback">
                {photo.authorName.trim().slice(0, 1).toUpperCase()}
              </span>
            )}
            <span>
              Đăng bởi {photo.authorName} · {fmtT(photo.ts)}
            </span>
          </div>
        ) : null}

        {canViewLikers && showLikers && photo && (
          <div className="lb-likers-box" role="region" aria-label="Danh sách người đã thích ảnh">
            <div className="lb-likers-head">
              <b>Người đã thích ảnh ({likersLoading ? totalLoves(photo) : likers.length})</b>
              <button
                type="button"
                className="lb-likers-close"
                aria-label="Thu gọn danh sách người thích"
                onClick={() => setShowLikers(false)}
              >
                ✕
              </button>
            </div>
            {likersLoading ? (
              <div className="lb-likers-empty">Đang tải danh sách lượt thích…</div>
            ) : likersError ? (
              <div className="lb-likers-empty">{likersError}</div>
            ) : likers.length === 0 ? (
              <div className="lb-likers-empty">
                Chưa có ai thả tim cho bức ảnh này — hãy là người đầu tiên nhé.
              </div>
            ) : (
              <ul className="lb-likers-list">
                {likers.map((l) => (
                  <li key={l.uid} className="lb-liker-item">
                    {l.userAvatar && !brokenLikerAvs.has(l.uid) ? (
                      <SmartImg
                        src={l.userAvatar}
                        alt=""
                        className="lb-liker-av"
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenLikerAvs((prev) => new Set(prev).add(l.uid))
                        }
                      />
                    ) : (
                      <span className="lb-liker-av lb-liker-av-fb">
                        {l.userName.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="lb-liker-name">{l.userName}</span>
                    {l.likedAt > 0 && (
                      <span className="lb-liker-time">{relTime(l.likedAt)}</span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <div className="lb-actions" style={{ marginTop: 10 }}>
          <button
            ref={heartBtnRef}
            type="button"
            className={`lba ${loved ? 'loved' : ''}`}
            id="lbHeart"
            onClick={() => {
              if (!photo) return;
              onToggleLove(photo.id);
              if (heartBtnRef.current) {
                heartBtnRef.current.classList.remove('pop');
                void heartBtnRef.current.offsetWidth;
                heartBtnRef.current.classList.add('pop');
              }
            }}
          >
            <svg viewBox="0 0 24 24">
              <path d={HEART_PATH} />
            </svg>
            <span id="lbHeartN">{photo ? totalLoves(photo) : 0}</span>
          </button>

          {canViewLikers && photo && (
            <button
              type="button"
              className={`lba ${showLikers ? 'playing' : ''}`}
              id="lbLikersBtn"
              aria-expanded={showLikers}
              onClick={() => setShowLikers((v) => !v)}
            >
              <svg viewBox="0 0 24 24">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span>Người thích ({totalLoves(photo)})</span>
            </button>
          )}

          <button
            type="button"
            className={`lba ${playing ? 'playing' : ''}`}
            id="lbPlay"
            onClick={onTogglePlay}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" stroke="none">
              {playing ? <path d="M6 4h4v16H6zM14 4h4v16h-4z" /> : <path d="M7 4.5v15l13-7.5z" />}
            </svg>
            <span id="lbPlayT">{playing ? 'Tạm dừng' : 'Trình chiếu'}</span>
          </button>

          {modifiable && (
            <button type="button" className="lba" id="lbEdit" onClick={startEdit}>
              <svg viewBox="0 0 24 24">
                <path d="M17 3a2.8 2.8 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5z" />
              </svg>
              Sửa ảnh
            </button>
          )}

          <button type="button" className="lba" id="lbDown" onClick={() => void handleDownload()}>
            <svg viewBox="0 0 24 24">
              <path d="M12 4v12m0 0 4-4m-4 4-4-4" />
              <path d="M4 19h16" />
            </svg>
            Tải về
          </button>

          {modifiable && (
            <button
              type="button"
              className="lba danger"
              id="lbDel"
              onClick={() => {
                if (photo) onDelete(photo);
              }}
            >
              <svg viewBox="0 0 24 24">
                <path d="M3 6h18M8 6V4h8v2m1 0-1 14H8L7 6" />
              </svg>
              Gỡ ảnh
            </button>
          )}
        </div>

        {supportsComments && photo && (
          <section className="lb-comments-box" aria-label="Bình luận ảnh">
            <div className="lb-comments-head">
              <b>Bình luận ({comments.length})</b>
              {!currentUserUid && (
                <button
                  type="button"
                  className="lb-cmt-login-link"
                  onClick={() => onRequireSignIn?.('bình luận về bức ảnh này')}
                >
                  Đăng nhập để bình luận
                </button>
              )}
            </div>

            {commentsLoading ? (
              <div className="lb-comments-empty">Đang tải bình luận…</div>
            ) : commentsError ? (
              <div className="lb-comments-empty">
                Không thể tải bình luận lúc này — thử mở lại sau nhé.
              </div>
            ) : comments.length === 0 ? (
              <div className="lb-comments-empty">
                Chưa có bình luận nào — để lại vài dòng kỷ niệm cho bức ảnh này nhé.
              </div>
            ) : (
              <ul className="lb-comments-list">
                {comments.map((c) => {
                  const canDelete = Boolean(
                    currentUserUid && (photo.authorUid === currentUserUid || isAdmin),
                  );
                  return (
                    <li key={c.id} className="lb-comment-item">
                      {c.authorAvatar && !brokenCommentAvs.has(c.id) ? (
                        <SmartImg
                          src={c.authorAvatar}
                          alt=""
                          className="lb-comment-av"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setBrokenCommentAvs((prev) => new Set(prev).add(c.id))
                          }
                        />
                      ) : (
                        <span className="lb-comment-av lb-comment-av-fb">
                          {c.authorName.slice(0, 1).toUpperCase()}
                        </span>
                      )}
                      <div className="lb-comment-body">
                        <div className="lb-comment-meta">
                          <span className="lb-comment-name">{c.authorName}</span>
                          <span className="lb-comment-time">{relTime(c.createdAtMs)}</span>
                          {canDelete && (
                            <button
                              type="button"
                              className="lb-comment-del"
                              disabled={deletingCommentId === c.id}
                              onClick={() => void handleDeleteComment(c)}
                            >
                              {deletingCommentId === c.id ? 'Đang xóa…' : 'Xóa'}
                            </button>
                          )}
                        </div>
                        <p className="lb-comment-text">{c.text}</p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}

            <form className="lb-comment-form" onSubmit={(e) => void handleSendComment(e)}>
              <input
                type="text"
                maxLength={400}
                placeholder={
                  currentUserUid
                    ? 'Viết bình luận cho bức ảnh này…'
                    : 'Đăng nhập bằng Gmail để viết bình luận…'
                }
                aria-label="Nội dung bình luận"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onKeyDown={(e) => e.stopPropagation()}
              />
              <button
                type="submit"
                disabled={sendingComment || (Boolean(currentUserUid) && !commentInput.trim())}
                onClick={(e) => {
                  if (!currentUserUid) {
                    e.preventDefault();
                    onRequireSignIn?.('bình luận về bức ảnh này');
                  }
                }}
              >
                {sendingComment ? 'Đang gửi…' : currentUserUid ? 'Gửi' : 'Đăng nhập'}
              </button>
            </form>
          </section>
        )}

        <div className="lb-hint">
          ← → chuyển ảnh · lăn chuột hoặc bấm ảnh để zoom · kéo để di chuyển khi zoom · Esc đóng
        </div>
      </div>
    </div>
  );
}
