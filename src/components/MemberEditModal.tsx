import React, { useCallback, useEffect, useRef, useState } from 'react';
import { MemberItem } from '../data/yearbookData';
import {
  canvasToHighQualityBlob,
  isValidImageFile,
  resolveMediaUrl,
} from '../utils/mediaStorage';
import { SmartImg } from './SmartImg';

interface MemberEditModalProps {
  member: MemberItem | null;
  saving: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
  onSave: (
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
  ) => Promise<void>;
  onDelete?: (member: MemberItem) => Promise<void>;
}

const DEFAULT_STAGE_SIZE = 240;
const OUTPUT_SIZE = 1024;
const ROLE_COLOR_PRESETS = [
  '#C97F12',
  '#C0271B',
  '#D6408B',
  '#8656E8',
  '#5B3BB8',
  '#1D7FA3',
  '#1D6FB8',
  '#0F6B6B',
  '#3B6E30',
  '#4A3B6B',
];

export function MemberEditModal({
  member,
  saving,
  canDelete = false,
  onClose,
  onToast,
  onSave,
  onDelete,
}: MemberEditModalProps) {
  const [name, setName] = useState('');
  const [nick, setNick] = useState('');
  const [role, setRole] = useState('');
  const [roleColor, setRoleColor] = useState('#1D7FA3');
  const [quote, setQuote] = useState('');
  const [st, setSt] = useState('');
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

  const fileRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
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
    if (!member) {
      setCropping(false);
      setCropSrc('');
      return;
    }
    setName(member.n);
    setNick(member.k);
    setRole(member.r);
    setRoleColor(/^#[0-9a-fA-F]{6}$/.test(member.c) ? member.c : '#1D7FA3');
    setQuote(member.q);
    setSt(member.st);
    setPreviewUrl(member.avatarUrl || '');
    setAvatarBlob(null);
    setResetAvatar(false);
    setCropping(false);
    setCropSrc('');
    setNatSize({ w: 0, h: 0 });
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setTimeout(() => nameRef.current?.focus(), 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [member?.index, revokePreviewBlob, revokeSourceBlob]);

  useEffect(() => {
    return () => {
      revokePreviewBlob();
      revokeSourceBlob();
    };
  }, [revokePreviewBlob, revokeSourceBlob]);

  useEffect(() => {
    if (!member) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !applyingCrop) {
        if (cropping) {
          setCropping(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [member, saving, applyingCrop, cropping, onClose]);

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

  const hasCustomAvatar = Boolean(
    !resetAvatar && (avatarBlob || (member && member.avatarUrl)),
  );

  // Compute displayed image metrics inside crop stage
  const baseScale = natSize.w && natSize.h ? Math.max(stageSize / natSize.w, stageSize / natSize.h) : 1;
  const dispW = natSize.w * baseScale * zoom;
  const dispH = natSize.h * baseScale * zoom;
  const imgLeft = stageSize / 2 - dispW / 2 + offset.x;
  const imgTop = stageSize / 2 - dispH / 2 + offset.y;

  return (
    <>
      <div
        id="medit"
        className={member ? 'open' : ''}
        role="dialog"
        aria-modal="true"
        aria-label={cropping ? 'Cắt ảnh đại diện' : 'Sửa thông tin thành viên'}
        onClick={(e) => {
          if (e.target === e.currentTarget && !saving && !applyingCrop) {
            if (cropping) setCropping(false);
            else onClose();
          }
        }}
      >
        <div className="med-panel">
          <div className="up-head">
            <h3>{cropping ? 'Cắt ảnh đại diện ✂' : 'Sửa thông tin ✎'}</h3>
            <button
              id="medClose"
              className="modal-close"
              type="button"
              aria-label="Đóng"
              onClick={() => {
                if (saving || applyingCrop) return;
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
                Kéo ảnh để căn giữa khuôn mặt · Kéo thanh trượt để phóng to hoặc thu nhỏ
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
                    id="cropApplyBtn"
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
              <div className="med-avwrap">
                {previewUrl ? (
                  <SmartImg id="medAv" className="med-av" src={previewUrl} alt="Ảnh đại diện" />
                ) : (
                  <span className="m-av-empty med-av-empty" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                      <circle cx="12" cy="8" r="4" />
                      <path d="M5 20a7 7 0 0 1 14 0" />
                    </svg>
                  </span>
                )}
                <div className="med-avbtns">
                  <div className="med-avrow">
                    <button
                      id="medPick"
                      type="button"
                      className="btn btn-ghost btn-sm"
                      onClick={() => fileRef.current?.click()}
                    >
                      Chọn ảnh mới
                    </button>
                    {hasCustomAvatar && (
                      <button
                        id="medCropAgain"
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => {
                          const targetUrl =
                            sourceBlobUrlRef.current ||
                            previewBlobUrlRef.current ||
                            member?.avatarUrl ||
                            '';
                          if (targetUrl) void openCropperWithUrl(targetUrl);
                        }}
                      >
                        Cắt lại
                      </button>
                    )}
                  </div>
                  <button
                    id="medReset"
                    type="button"
                    className="btn btn-ghost btn-sm"
                    hidden={!hasCustomAvatar}
                    onClick={() => {
                      if (!member) return;
                      revokePreviewBlob();
                      revokeSourceBlob();
                      setAvatarBlob(null);
                      setResetAvatar(true);
                      setPreviewUrl('');
                    }}
                  >
                    Xóa ảnh
                  </button>
                </div>
              </div>

              <div className="fld">
                <label htmlFor="medName">Tên</label>
                <input
                  ref={nameRef}
                  id="medName"
                  maxLength={60}
                  placeholder="Nhập tên thành viên…"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
              </div>
              <div className="fld">
                <label htmlFor="medNick">Biệt danh</label>
                <input
                  id="medNick"
                  maxLength={60}
                  placeholder="Để trống nếu không muốn hiển thị"
                  value={nick}
                  onChange={(e) => setNick(e.target.value)}
                />
              </div>
              <div className="fld">
                <label htmlFor="medRole">Vai trò trong lớp</label>
                <input
                  id="medRole"
                  maxLength={50}
                  placeholder="Để trống nếu không muốn hiển thị"
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                />
                <div className="role-color-box">
                  <div className="role-swatches" role="group" aria-label="Chọn màu vai trò trong lớp">
                    {ROLE_COLOR_PRESETS.map((hex) => {
                      const active = roleColor.toUpperCase() === hex.toUpperCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          className={`role-swatch ${active ? 'active' : ''}`}
                          style={{ background: hex }}
                          aria-label={`Màu ${hex}`}
                          aria-pressed={active}
                          onClick={() => setRoleColor(hex)}
                        />
                      );
                    })}
                    <label
                      className={`role-swatch role-swatch-custom ${
                        !ROLE_COLOR_PRESETS.some((p) => p.toUpperCase() === roleColor.toUpperCase())
                          ? 'active'
                          : ''
                      }`}
                      title="Chọn màu tùy chỉnh"
                    >
                      <input
                        type="color"
                        aria-label="Chọn màu tùy chỉnh cho vai trò"
                        value={roleColor}
                        onChange={(e) => setRoleColor(e.target.value.toUpperCase())}
                      />
                    </label>
                  </div>
                  <div className="role-preview-row">
                    <span>Xem trước:</span>
                    <span className="m-role" style={{ '--c': roleColor } as React.CSSProperties}>
                      {role.trim() || 'vai trò trong lớp'}
                    </span>
                  </div>
                </div>
              </div>
              <div className="fld">
                <label htmlFor="medQuote">Câu nói để đời (mặt sau)</label>
                <textarea
                  id="medQuote"
                  maxLength={200}
                  rows={2}
                  placeholder="Để trống nếu không muốn hiển thị ở mặt sau"
                  value={quote}
                  onChange={(e) => setQuote(e.target.value)}
                />
              </div>
              <div className="fld">
                <label htmlFor="medSt">Dấu ấn / Ghi chú ngắn (mặt sau)</label>
                <input
                  id="medSt"
                  maxLength={120}
                  placeholder="Để trống nếu không muốn hiển thị ở mặt sau"
                  value={st}
                  onChange={(e) => setSt(e.target.value)}
                />
              </div>

              <div
                className="med-foot"
                style={{
                  justifyContent:
                    member?.inFirestore && canDelete && onDelete ? 'space-between' : 'flex-end',
                }}
              >
                {member?.inFirestore && canDelete && onDelete && (
                  <button
                    id="medDelete"
                    type="button"
                    className="btn btn-ghost tl-del-btn"
                    disabled={saving}
                    onClick={() => void onDelete(member)}
                  >
                    Xóa thẻ
                  </button>
                )}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    id="medCancel"
                    type="button"
                    className="btn btn-ghost"
                    disabled={saving}
                    onClick={onClose}
                  >
                    Bỏ qua
                  </button>
                  <button
                    id="medSave"
                    type="button"
                    className="btn btn-red"
                    disabled={saving}
                    onClick={() => {
                      if (!member) return;
                      void onSave(
                        member,
                        {
                          name: name.trim().slice(0, 60),
                          nick: nick.trim().slice(0, 60),
                          role: role.trim().slice(0, 50),
                          roleColor,
                          quote: quote.trim().slice(0, 200),
                          st: st.trim().slice(0, 120),
                        },
                        avatarBlob,
                        resetAvatar,
                      );
                    }}
                  >
                    {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
                  </button>
                </div>
              </div>
            </>
          )}
        </div>
      </div>

      <input
        ref={fileRef}
        type="file"
        id="medFile"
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
