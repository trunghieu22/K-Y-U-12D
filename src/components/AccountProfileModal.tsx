import React, { useCallback, useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  canvasToHighQualityBlob,
  isValidImageFile,
  resolveMediaUrl,
} from '../utils/mediaStorage';
import { SmartImg } from './SmartImg';

export interface AccountProfileSavePayload {
  displayName: string;
  avatarBlob: Blob | null;
  resetAvatar: boolean;
}

interface AccountProfileModalProps {
  open: boolean;
  mode: 'onboarding' | 'manage';
  user: User | null;
  currentName: string;
  currentAvatarUrl: string;
  saving: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
  onSaveProfile: (payload: AccountProfileSavePayload) => Promise<void>;
  onSignOut: () => void;
}

const DEFAULT_STAGE_SIZE = 240;
const OUTPUT_SIZE = 1024;

export function AccountProfileModal({
  open,
  mode,
  user,
  currentName,
  currentAvatarUrl,
  saving,
  onClose,
  onToast,
  onSaveProfile,
  onSignOut,
}: AccountProfileModalProps) {
  const [nameInput, setNameInput] = useState('');
  const [errMsg, setErrMsg] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [avatarBlob, setAvatarBlob] = useState<Blob | null>(null);
  const [resetAvatar, setResetAvatar] = useState(false);

  // Interactive cropper state
  const [cropping, setCropping] = useState(false);
  const [cropSrc, setCropSrc] = useState('');
  const [natSize, setNatSize] = useState<{ w: number; h: number }>({ w: 0, h: 0 });
  const [stageSize, setStageSize] = useState(DEFAULT_STAGE_SIZE);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [applyingCrop, setApplyingCrop] = useState(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const previewBlobUrlRef = useRef<string | null>(null);
  const sourceBlobUrlRef = useRef<string | null>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const revokePreviewBlob = useCallback(() => {
    if (previewBlobUrlRef.current) {
      URL.revokeObjectURL(previewBlobUrlRef.current);
      previewBlobUrlRef.current = null;
    }
  }, []);

  const revokeSourceBlob = useCallback(() => {
    if (sourceBlobUrlRef.current) {
      URL.revokeObjectURL(sourceBlobUrlRef.current);
      sourceBlobUrlRef.current = null;
    }
  }, []);

  useEffect(() => {
    revokePreviewBlob();
    revokeSourceBlob();
    if (!open || !user) {
      setCropping(false);
      setCropSrc('');
      return;
    }
    const fallback = currentName || user.displayName || (user.email ? user.email.split('@')[0] : '');
    setNameInput(fallback.slice(0, 60));
    setErrMsg('');
    setPreviewUrl(currentAvatarUrl || user.photoURL || '');
    setAvatarBlob(null);
    setResetAvatar(false);
    setCropping(false);
    setCropSrc('');
    setNatSize({ w: 0, h: 0 });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setTimeout(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    }, 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, user?.uid, revokePreviewBlob, revokeSourceBlob]);

  useEffect(() => {
    return () => {
      revokePreviewBlob();
      revokeSourceBlob();
    };
  }, [revokePreviewBlob, revokeSourceBlob]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !applyingCrop) {
        if (cropping) setCropping(false);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, saving, applyingCrop, cropping, onClose]);

  useEffect(() => {
    if (!cropping || !stageRef.current) return;
    const measure = () => {
      if (stageRef.current) {
        const w = stageRef.current.clientWidth;
        if (w > 0) setStageSize(w);
      }
    };
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [cropping]);

  const clampOffset = useCallback(
    (nx: number, ny: number, z: number, nw = natSize.w, nh = natSize.h, sz = stageSize) => {
      if (!nw || !nh || !sz) return { x: 0, y: 0 };
      const baseScale = Math.max(sz / nw, sz / nh);
      const dispW = nw * baseScale * z;
      const dispH = nh * baseScale * z;
      const maxX = Math.max(0, (dispW - sz) / 2);
      const maxY = Math.max(0, (dispH - sz) / 2);
      return {
        x: Math.max(-maxX, Math.min(maxX, nx)),
        y: Math.max(-maxY, Math.min(maxY, ny)),
      };
    },
    [natSize.w, natSize.h, stageSize],
  );

  const openCropperWithUrl = useCallback(
    async (rawUrl: string) => {
      try {
        const url = await resolveMediaUrl(rawUrl);
        if (!url) {
          onToast('Không tìm thấy ảnh để cắt', 'warn');
          return;
        }
        const img = new Image();
        if (/^https?:\/\//i.test(url) && !url.startsWith(window.location.origin)) {
          img.crossOrigin = 'anonymous';
        }
        img.onload = () => {
          if (!img.naturalWidth || !img.naturalHeight) {
            onToast('Không đọc được kích thước ảnh', 'warn');
            return;
          }
          cropImgRef.current = img;
          setNatSize({ w: img.naturalWidth, h: img.naturalHeight });
          setCropSrc(url);
          setZoom(1);
          setOffset({ x: 0, y: 0 });
          setCropping(true);
        };
        img.onerror = () => {
          onToast('Không đọc được ảnh — vui lòng chọn ảnh mới từ máy', 'warn');
        };
        img.src = url;
      } catch {
        onToast('Không thể tải ảnh để cắt', 'warn');
      }
    },
    [onToast],
  );

  const handlePickAvatar = (file: File | undefined) => {
    if (!file) return;
    if (!isValidImageFile(file)) {
      onToast('Vui lòng chọn tệp ảnh JPG/PNG/WebP dưới 50MB.', 'warn');
      return;
    }
    const nextSourceUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      if (!img.naturalWidth || !img.naturalHeight) {
        URL.revokeObjectURL(nextSourceUrl);
        onToast('Không đọc được ảnh', 'warn');
        return;
      }
      revokeSourceBlob();
      sourceBlobUrlRef.current = nextSourceUrl;
      cropImgRef.current = img;
      setNatSize({ w: img.naturalWidth, h: img.naturalHeight });
      setCropSrc(nextSourceUrl);
      setZoom(1);
      setOffset({ x: 0, y: 0 });
      setCropping(true);
    };
    img.onerror = () => {
      URL.revokeObjectURL(nextSourceUrl);
      onToast('Không đọc được ảnh — thử JPG/PNG nhé', 'warn');
    };
    img.src = nextSourceUrl;
  };

  const handleZoomChange = useCallback(
    (nextZoomRaw: number) => {
      const nextZoom = Math.max(1, Math.min(3, Number(nextZoomRaw.toFixed(2))));
      const ratio = zoom > 0 ? nextZoom / zoom : 1;
      setZoom(nextZoom);
      setOffset((prev) => clampOffset(prev.x * ratio, prev.y * ratio, nextZoom));
    },
    [zoom, clampOffset],
  );

  const wheelZoomRef = useRef(handleZoomChange);
  const zoomValRef = useRef(zoom);
  wheelZoomRef.current = handleZoomChange;
  zoomValRef.current = zoom;

  useEffect(() => {
    const el = stageRef.current;
    if (!cropping || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY < 0 ? 0.12 : -0.12;
      wheelZoomRef.current(zoomValRef.current + delta);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [cropping]);

  const handleApplyCrop = async () => {
    const img = cropImgRef.current;
    if (!img || !natSize.w || !natSize.h || applyingCrop) return;
    setApplyingCrop(true);
    try {
      const baseScale = Math.max(stageSize / natSize.w, stageSize / natSize.h);
      const scale = baseScale * zoom;
      const dispW = natSize.w * scale;
      const dispH = natSize.h * scale;
      const left = stageSize / 2 - dispW / 2 + offset.x;
      const top = stageSize / 2 - dispH / 2 + offset.y;

      const srcSize = stageSize / scale;
      const srcX = Math.max(0, Math.min(natSize.w - srcSize, (0 - left) / scale));
      const srcY = Math.max(0, Math.min(natSize.h - srcSize, (0 - top) / scale));

      const cv = document.createElement('canvas');
      cv.width = OUTPUT_SIZE;
      cv.height = OUTPUT_SIZE;
      const ctx = cv.getContext('2d');
      if (!ctx) throw new Error('canvas');
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, OUTPUT_SIZE, OUTPUT_SIZE);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, srcX, srcY, srcSize, srcSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

      const croppedBlob = await canvasToHighQualityBlob(cv, 0.94, 'image/jpeg');

      revokePreviewBlob();
      const nextPreviewUrl = URL.createObjectURL(croppedBlob);
      previewBlobUrlRef.current = nextPreviewUrl;
      setAvatarBlob(croppedBlob);
      setResetAvatar(false);
      setPreviewUrl(nextPreviewUrl);
      setCropping(false);
    } catch {
      onToast('Không thể cắt ảnh lúc này, thử lại nhé', 'err');
    } finally {
      setApplyingCrop(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameInput.trim();
    if (!cleaned) {
      setErrMsg('Vui lòng nhập tên hiển thị cho tài khoản của bạn.');
      inputRef.current?.focus();
      return;
    }
    setErrMsg('');
    void onSaveProfile({
      displayName: cleaned.slice(0, 60),
      avatarBlob,
      resetAvatar,
    });
  };

  const hasCustomAvatar = Boolean(!resetAvatar && (avatarBlob || currentAvatarUrl));
  const baseScale = natSize.w && natSize.h ? Math.max(stageSize / natSize.w, stageSize / natSize.h) : 1;
  const dispW = natSize.w * baseScale * zoom;
  const dispH = natSize.h * baseScale * zoom;
  const imgLeft = stageSize / 2 - dispW / 2 + offset.x;
  const imgTop = stageSize / 2 - dispH / 2 + offset.y;

  return (
    <>
      <div
        id="profileModal"
        className={open ? 'open' : ''}
        role="dialog"
        aria-modal="true"
        aria-label={
          cropping
            ? 'Cắt ảnh đại diện tài khoản'
            : mode === 'onboarding'
              ? 'Thiết lập tài khoản'
              : 'Tài khoản của bạn'
        }
        onClick={(e) => {
          if (e.target === e.currentTarget && !saving && !applyingCrop) {
            if (cropping) setCropping(false);
            else onClose();
          }
        }}
      >
        <div className="auth-panel">
          <div className="up-head">
            <h3>
              {cropping
                ? 'Cắt ảnh đại diện ✂'
                : mode === 'onboarding'
                  ? 'Thiết lập tài khoản ✦'
                  : 'Tài khoản của bạn ✎'}
            </h3>
            <button
              className="modal-close"
              type="button"
              aria-label="Đóng"
              disabled={saving || applyingCrop}
              onClick={() => {
                if (cropping) setCropping(false);
                else onClose();
              }}
            >
              ✕
            </button>
          </div>

          {cropping ? (
            <div className="crop-wrap">
              <div
                ref={stageRef}
                className="crop-stage"
                onPointerDown={(e) => {
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  dragRef.current = {
                    pointerId: e.pointerId,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: offset.x,
                    origY: offset.y,
                  };
                }}
                onPointerMove={(e) => {
                  const d = dragRef.current;
                  if (!d || d.pointerId !== e.pointerId) return;
                  const dx = e.clientX - d.startX;
                  const dy = e.clientY - d.startY;
                  setOffset(clampOffset(d.origX + dx, d.origY + dy, zoom));
                }}
                onPointerUp={(e) => {
                  if (dragRef.current?.pointerId === e.pointerId) {
                    dragRef.current = null;
                  }
                }}
                onPointerCancel={() => {
                  dragRef.current = null;
                }}
              >
                {cropSrc && (
                  <SmartImg
                    className="crop-img"
                    src={cropSrc}
                    alt="Khung cắt ảnh đại diện"
                    draggable={false}
                    style={{
                      width: `${dispW}px`,
                      height: `${dispH}px`,
                      left: `${imgLeft}px`,
                      top: `${imgTop}px`,
                    }}
                  />
                )}
                <div className="crop-mask" aria-hidden="true">
                  <div className="crop-circle" />
                </div>
              </div>

              <div className="crop-zoom">
                <button
                  type="button"
                  className="crop-zbtn"
                  aria-label="Thu nhỏ"
                  onClick={() => handleZoomChange(zoom - 0.15)}
                >
                  −
                </button>
                <input
                  type="range"
                  min={1}
                  max={3}
                  step={0.02}
                  aria-label="Thu phóng ảnh"
                  value={zoom}
                  onChange={(e) => handleZoomChange(parseFloat(e.target.value))}
                />
                <button
                  type="button"
                  className="crop-zbtn"
                  aria-label="Phóng to"
                  onClick={() => handleZoomChange(zoom + 0.15)}
                >
                  +
                </button>
                <span className="crop-zval">{zoom.toFixed(1)}×</span>
              </div>

              <p className="crop-hint">
                Kéo ảnh để căn giữa · Kéo thanh trượt để phóng to hoặc thu nhỏ
              </p>

              <div className="med-foot" style={{ width: '100%', justifyContent: 'space-between' }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={applyingCrop}
                  onClick={() => fileRef.current?.click()}
                >
                  Chọn ảnh khác
                </button>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    disabled={applyingCrop}
                    onClick={() => setCropping(false)}
                  >
                    Hủy
                  </button>
                  <button
                    type="button"
                    className="btn btn-red btn-sm"
                    disabled={applyingCrop}
                    onClick={() => void handleApplyCrop()}
                  >
                    {applyingCrop ? 'Đang cắt…' : 'Cắt & dùng ảnh'}
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              {user && (
                <div className="profile-user-card">
                  {previewUrl ? (
                    <SmartImg
                      src={previewUrl}
                      alt=""
                      className="profile-user-av"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="profile-user-av profile-user-av-fallback">
                      {(nameInput.trim() || user.email || '12D').slice(0, 1).toUpperCase()}
                    </span>
                  )}
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div className="profile-user-label">Đã liên kết Gmail</div>
                    <div className="profile-user-email">{user.email}</div>
                  </div>
                </div>
              )}

              <div className="med-avwrap" style={{ marginBottom: 14 }}>
                {previewUrl ? (
                  <SmartImg
                    className="med-av"
                    src={previewUrl}
                    alt="Ảnh đại diện tài khoản"
                    referrerPolicy="no-referrer"
                    style={{ width: 68, height: 68 }}
                  />
                ) : (
                  <span
                    className="med-av profile-user-av-fallback"
                    style={{ width: 68, height: 68, fontSize: 22 }}
                  >
                    {(nameInput.trim() || user?.email || '12D').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="med-avbtns">
                  <div className="med-avrow">
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={saving}
                      onClick={() => fileRef.current?.click()}
                    >
                      Đổi ảnh đại diện
                    </button>
                    {hasCustomAvatar && (
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        disabled={saving}
                        onClick={() => {
                          const targetUrl =
                            sourceBlobUrlRef.current ||
                            previewBlobUrlRef.current ||
                            currentAvatarUrl;
                          if (targetUrl) void openCropperWithUrl(targetUrl);
                        }}
                      >
                        Cắt lại
                      </button>
                    )}
                  </div>
                  {hasCustomAvatar && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={saving}
                      onClick={() => {
                        revokePreviewBlob();
                        revokeSourceBlob();
                        setAvatarBlob(null);
                        setResetAvatar(true);
                        setPreviewUrl(user?.photoURL || '');
                      }}
                    >
                      Dùng ảnh mặc định Gmail
                    </button>
                  )}
                </div>
              </div>

              <p style={{ color: 'var(--ink2)', fontSize: 13.5, marginBottom: 14, lineHeight: 1.55 }}>
                {mode === 'onboarding'
                  ? 'Đặt tên hiển thị và chọn ảnh đại diện riêng cho tài khoản của bạn để cả lớp dễ nhận ra khi đóng góp ảnh và lưu bút.'
                  : 'Bạn có thể đổi tên hiển thị hoặc thay ảnh đại diện cho tài khoản bất kỳ lúc nào.'}
              </p>

              <form onSubmit={handleSubmit}>
                <div className="fld">
                  <label htmlFor="profileNameIn">Tên tài khoản của bạn</label>
                  <input
                    ref={inputRef}
                    id="profileNameIn"
                    maxLength={60}
                    placeholder="VD: Minh Anh · 12D"
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      if (errMsg) setErrMsg('');
                    }}
                  />
                  {errMsg ? (
                    <div style={{ fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>{errMsg}</div>
                  ) : null}
                </div>

                <div
                  className="med-foot"
                  style={{ justifyContent: mode === 'manage' ? 'space-between' : 'flex-end' }}
                >
                  {mode === 'manage' && (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm tl-del-btn"
                      disabled={saving}
                      onClick={onSignOut}
                    >
                      Đăng xuất
                    </button>
                  )}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      disabled={saving}
                      onClick={onClose}
                    >
                      {mode === 'onboarding' ? 'Để sau' : 'Đóng'}
                    </button>
                    <button
                      id="profileSaveBtn"
                      type="submit"
                      className="btn btn-red btn-sm"
                      disabled={saving}
                    >
                      {saving
                        ? 'Đang lưu…'
                        : mode === 'onboarding'
                          ? 'Lưu & tiếp tục'
                          : 'Lưu thay đổi'}
                    </button>
                  </div>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(e) => {
          handlePickAvatar(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </>
  );
}
