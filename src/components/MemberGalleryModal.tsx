import React, { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { MemberItem } from '../data/yearbookData';
import { db } from '../firebase';
import {
  deleteMediaAsset,
  evictCachedMediaUrl,
  isValidImageFile,
  saveMediaAsset,
} from '../utils/mediaStorage';
import { processImageFile, relTime } from '../utils/soundAndEffects';
import { ClassShowcaseItem } from './ClassShowcaseModal';
import { SmartImg } from './SmartImg';

export interface MemberPersonalPhoto {
  id: string;
  memberId: string;
  url: string;
  w: number;
  h: number;
  cap: string;
  ts: number;
  authorUid: string;
}

interface MemberGalleryModalProps {
  member: MemberItem | null;
  currentUserUid: string;
  isAdmin: boolean;
  onClose: () => void;
  onClaimOrEditCard: (memberIndex: number) => void;
  onOpenZoomViewer: (items: ClassShowcaseItem[], startIndex: number) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
}

export function MemberGalleryModal({
  member,
  currentUserUid,
  isAdmin,
  onClose,
  onClaimOrEditCard,
  onOpenZoomViewer,
  onToast,
}: MemberGalleryModalProps) {
  const [photos, setPhotos] = useState<MemberPersonalPhoto[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [captionInput, setCaptionInput] = useState('');
  const [brokenIds, setBrokenIds] = useState<Set<string>>(new Set());
  const [brokenProfileAvatar, setBrokenProfileAvatar] = useState(false);
  const [retryMap, setRetryMap] = useState<Record<string, number>>({});
  const fileInRef = useRef<HTMLInputElement>(null);
  const onToastRef = useRef(onToast);
  onToastRef.current = onToast;

  const memberIndex = member?.index ?? -1;
  const memberId = memberIndex >= 0 ? `m${memberIndex}` : '';
  const isClaimed = Boolean(member?.inFirestore);
  const canManagePhotos = Boolean(
    member &&
      currentUserUid &&
      (isAdmin || (member.inFirestore && member.updatedBy === currentUserUid)),
  );

  useEffect(() => {
    setBrokenProfileAvatar(false);
  }, [memberIndex, member?.avatarUrl]);

  useEffect(() => {
    if (memberIndex < 0) return;
    const handleOnline = () => {
      setBrokenIds(new Set());
      setBrokenProfileAvatar(false);
      setRetryMap({});
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [memberIndex]);

  useEffect(() => {
    if (memberIndex < 0) {
      setPhotos([]);
      setLoadError(false);
      setCaptionInput('');
      setBrokenIds(new Set());
      setRetryMap({});
      return;
    }
    setLoading(true);
    setLoadError(false);
    setBrokenIds(new Set());
    const q = query(
      collection(db, 'members', `m${memberIndex}`, 'photos'),
      where('isPublic', '==', true),
      limit(250),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: MemberPersonalPhoto[] = [];
        snap.forEach((d) => {
          const v = d.data() as Partial<MemberPersonalPhoto>;
          if (typeof v.url === 'string' && v.url) {
            list.push({
              id: v.id || d.id,
              memberId: v.memberId || `m${memberIndex}`,
              url: v.url,
              w: typeof v.w === 'number' && v.w > 0 ? v.w : 1200,
              h: typeof v.h === 'number' && v.h > 0 ? v.h : 900,
              cap: typeof v.cap === 'string' ? v.cap : '',
              ts: typeof v.ts === 'number' ? v.ts : 0,
              authorUid: typeof v.authorUid === 'string' ? v.authorUid : '',
            });
          }
        });
        list.sort((a, b) => b.ts - a.ts);
        setPhotos(list);
        setLoadError(false);
        setLoading(false);
      },
      () => {
        setLoadError(true);
        setLoading(false);
        onToastRef.current('Không thể tải album ảnh cá nhân lúc này.', 'err');
      },
    );
    return () => unsub();
  }, [memberIndex]);

  useEffect(() => {
    if (!member) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [member, uploading, onClose]);

  const handleFilesSelected = async (fl: FileList | null) => {
    if (!fl || !fl.length || !member || !currentUserUid || uploading) return;
    if (!isClaimed && !isAdmin) {
      onToastRef.current('Cần nhận thẻ Gương mặt trước khi tải ảnh cá nhân lên.', 'warn');
      return;
    }
    const validFiles = Array.from(fl)
      .filter((f) => isValidImageFile(f))
      .slice(0, 20);
    if (!validFiles.length) {
      onToastRef.current('Vui lòng chọn tệp ảnh hợp lệ (JPG, PNG, WebP, tối đa 50MB).', 'warn');
      return;
    }

    setUploading(true);
    let uploadedCount = 0;
    const sharedCap = captionInput.trim().slice(0, 160);
    try {
      for (const file of validFiles) {
        const { blob, w, h } = await processImageFile(file);
        const docId = `mg-${memberId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
        const mediaUrl = await saveMediaAsset({
          id: docId,
          kind: 'member_gallery',
          ownerUid: currentUserUid,
          blob,
          w,
          h,
        });
        const ts = Date.now();
        await setDoc(doc(db, 'members', memberId, 'photos', docId), {
          id: docId,
          memberId,
          url: mediaUrl,
          w,
          h,
          cap: sharedCap,
          ts,
          isPublic: true,
          authorUid: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        uploadedCount++;
      }
      if (uploadedCount > 0) {
        setCaptionInput('');
        onToastRef.current(`Đã đăng ${uploadedCount} ảnh lên trang cá nhân ✓`, 'ok');
      }
    } catch {
      onToastRef.current(
        uploadedCount > 0
          ? `Đã tải ${uploadedCount} ảnh, một số ảnh còn lại gặp lỗi.`
          : 'Không thể tải ảnh cá nhân lên lúc này.',
        'err',
      );
    } finally {
      setUploading(false);
    }
  };

  const handleDeletePhoto = async (item: MemberPersonalPhoto) => {
    if (!member || deletingId) return;
    setDeletingId(item.id);
    try {
      await deleteDoc(doc(db, 'members', memberId, 'photos', item.id));
      void deleteMediaAsset(item.url);
      onToastRef.current('Đã xóa ảnh khỏi trang cá nhân.', 'info');
    } catch {
      onToastRef.current('Không thể xóa ảnh này.', 'err');
    } finally {
      setDeletingId(null);
    }
  };

  const openZoomAt = (idx: number) => {
    const viewerItems: ClassShowcaseItem[] = photos.map((p) => ({
      id: p.id,
      url: p.url,
      w: p.w,
      h: p.h,
      seed: false,
    }));
    onOpenZoomViewer(viewerItems, idx);
  };

  const displayName = member?.n.trim() || (member ? `Thành viên #${member.index + 1}` : '');
  const accentColor = member?.c || '#1D7FA3';

  return (
    <>
      <div
        id="memberGalleryModal"
        className={member ? 'open' : ''}
        role="dialog"
        aria-modal="true"
        aria-label={member ? `Trang cá nhân của ${displayName}` : 'Trang ảnh cá nhân'}
        onClick={(e) => {
          if (e.target === e.currentTarget && !uploading) onClose();
        }}
      >
        {member && (
          <div className="mg-panel" style={{ '--mc': accentColor } as React.CSSProperties}>
            <div className="mg-cover">
              <span className="mg-cover-tag">Trang ảnh cá nhân · Lớp 12D</span>
              <button
                type="button"
                className="modal-close mg-close-btn"
                aria-label="Đóng trang cá nhân"
                onClick={onClose}
              >
                ✕
              </button>
            </div>

            <div className="mg-head">
              <div className="mg-profile-row">
                {member.avatarUrl && !brokenProfileAvatar ? (
                  <SmartImg
                    src={member.avatarUrl}
                    alt={displayName}
                    className="mg-avatar"
                    referrerPolicy="no-referrer"
                    onError={() => setBrokenProfileAvatar(true)}
                  />
                ) : (
                  <span className="mg-avatar mg-avatar-fb" aria-hidden="true">
                    {displayName.slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="mg-profile-info">
                  <h3>{displayName}</h3>
                  <div className="mg-profile-sub">
                    {member.k.trim() ? <span className="mg-nick">{member.k}</span> : null}
                    {member.r.trim() ? (
                      <span className="m-role" style={{ '--c': member.c } as React.CSSProperties}>
                        {member.r}
                      </span>
                    ) : null}
                    <span className="mg-stat-chip">{photos.length} bài ảnh</span>
                  </div>
                  {member.q.trim() ? <p className="mg-quote">«{member.q}»</p> : null}
                  {member.st.trim() ? <p className="mg-status">{member.st}</p> : null}
                </div>
              </div>
            </div>

            {!isClaimed ? (
              <div className="mg-notice">
                <p>
                  Thẻ này chưa có chủ thẻ — nhận thẻ để biến góc này thành trang cá nhân đăng ảnh
                  riêng cho cả lớp cùng xem.
                </p>
                <button
                  type="button"
                  className="btn btn-red btn-sm"
                  onClick={() => {
                    const idx = member.index;
                    onClose();
                    onClaimOrEditCard(idx);
                  }}
                >
                  Nhận thẻ ngay ✎
                </button>
              </div>
            ) : canManagePhotos ? (
              <div className="mg-upload-bar">
                <input
                  type="text"
                  maxLength={160}
                  placeholder="Viết đôi dòng chú thích cho ảnh đăng lên trang cá nhân…"
                  aria-label="Chú thích ảnh cá nhân"
                  value={captionInput}
                  onChange={(e) => setCaptionInput(e.target.value)}
                />
                <button
                  type="button"
                  className="btn btn-red btn-sm"
                  disabled={uploading}
                  onClick={() => fileInRef.current?.click()}
                >
                  {uploading ? (
                    <>
                      <span className="spin" /> Đang đăng ảnh…
                    </>
                  ) : (
                    '+ Đăng ảnh cá nhân'
                  )}
                </button>
              </div>
            ) : (
              <p className="mg-viewer-note">
                Trang ảnh cá nhân công khai của {displayName} · Hiển thị nguyên tỉ lệ ảnh · Bấm vào
                từng ảnh để xem rõ & phóng to.
              </p>
            )}

            <div className="mg-body">
              {loading ? (
                <div className="mg-empty">Đang tải trang ảnh cá nhân…</div>
              ) : loadError ? (
                <div className="mg-empty">Không thể tải album ảnh cá nhân lúc này — thử mở lại nhé.</div>
              ) : photos.length === 0 ? (
                <div className="mg-empty">
                  {canManagePhotos
                    ? 'Trang cá nhân chưa có ảnh nào — bấm «+ Đăng ảnh cá nhân» để chia sẻ những bức ảnh riêng đúng tỉ lệ gốc cho mọi người vào xem.'
                    : `${displayName} chưa đăng thêm ảnh cá nhân nào lên trang này.`}
                </div>
              ) : (
                <div className="mg-grid">
                  {photos.map((item, idx) => {
                    const isBroken = brokenIds.has(item.id);
                    const attempt = retryMap[item.id] || 0;
                    return (
                      <article key={item.id} className="mg-card">
                        {item.ts > 0 && (
                          <span className="mg-time-badge">{relTime(item.ts)}</span>
                        )}
                        <button
                          type="button"
                          className="mg-card-open"
                          aria-label={
                            isBroken
                              ? 'Thử tải lại ảnh bị lỗi'
                              : item.cap
                                ? `Xem ảnh: ${item.cap}`
                                : `Xem ảnh cá nhân ${idx + 1}`
                          }
                          onClick={() => {
                            if (isBroken) {
                              evictCachedMediaUrl(item.url);
                              setBrokenIds((prev) => {
                                const next = new Set(prev);
                                next.delete(item.id);
                                return next;
                              });
                              setRetryMap((prev) => ({ ...prev, [item.id]: attempt + 1 }));
                            } else {
                              openZoomAt(idx);
                            }
                          }}
                        >
                          <div className="mg-media">
                            {!isBroken ? (
                              <SmartImg
                                key={`${item.id}:${item.url}:${attempt}`}
                                src={item.url}
                                alt={item.cap || `Ảnh cá nhân của ${displayName}`}
                                width={item.w}
                                height={item.h}
                                style={{ aspectRatio: `${item.w} / ${item.h}` }}
                                loading="eager"
                                decoding="async"
                                referrerPolicy="no-referrer"
                                onError={() =>
                                  setBrokenIds((prev) => new Set(prev).add(item.id))
                                }
                              />
                            ) : (
                              <div
                                className="mg-img-err"
                                style={{ aspectRatio: `${item.w} / ${item.h}` }}
                              >
                                <span>Không tải được ảnh</span>
                                <b>Bấm để tải lại ↻</b>
                              </div>
                            )}
                          </div>
                          {item.cap ? <div className="mg-card-cap">{item.cap}</div> : null}
                        </button>
                      {canManagePhotos && (
                        <button
                          type="button"
                          className="mg-del-btn"
                          title="Xóa ảnh này"
                          aria-label="Xóa ảnh cá nhân"
                          disabled={deletingId === item.id}
                          onClick={() => void handleDeletePhoto(item)}
                        >
                          {deletingId === item.id ? '…' : '✕'}
                        </button>
                      )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      <input
        ref={fileInRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void handleFilesSelected(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );
}
