import React, { useEffect, useRef, useState } from 'react';
import {
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  deleteMediaAsset,
  isValidImageFile,
  saveMediaAsset,
} from '../utils/mediaStorage';
import { processHeroImageFile } from '../utils/soundAndEffects';
import { SmartImg } from './SmartImg';

export interface HeroPhotoRecord {
  id: string;
  url: string;
  w: number;
  h: number;
  order: number;
  ts: number;
  authorUid: string;
}

interface HeroManagerModalProps {
  open: boolean;
  currentUserUid: string;
  heroPhotos: HeroPhotoRecord[];
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
}

export function HeroManagerModal({
  open,
  currentUserUid,
  heroPhotos,
  onClose,
  onToast,
}: HeroManagerModalProps) {
  const [uploading, setUploading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [clearingAll, setClearingAll] = useState(false);
  const fileInRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !uploading && !clearingAll) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, uploading, clearingAll, onClose]);

  const handleUploadFiles = async (fl: FileList | null) => {
    if (!fl || !fl.length || !currentUserUid || uploading) return;
    const valid = Array.from(fl)
      .filter((f) => isValidImageFile(f))
      .slice(0, 20);
    if (!valid.length) {
      onToast('Vui lòng chọn tệp ảnh JPG, PNG hoặc WebP hợp lệ.', 'warn');
      return;
    }

    setUploading(true);
    let added = 0;
    const baseOrder = heroPhotos.length
      ? Math.max(...heroPhotos.map((p) => p.order)) + 1
      : 0;
    try {
      for (let i = 0; i < valid.length; i++) {
        const file = valid[i];
        const { blob, w, h } = await processHeroImageFile(file);
        const docId = `hero-${Date.now()}-${i}-${Math.random().toString(36).slice(2, 6)}`;
        const mediaUrl = await saveMediaAsset({
          id: docId,
          kind: 'hero',
          ownerUid: currentUserUid,
          blob,
          w,
          h,
        });
        await setDoc(doc(db, 'heroPhotos', docId), {
          id: docId,
          url: mediaUrl,
          w,
          h,
          order: baseOrder + i,
          ts: Date.now(),
          isPublic: true,
          authorUid: currentUserUid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        added++;
      }
      if (added > 0) {
        onToast(
          `Đã cập nhật ${added} ảnh chất lượng cao cho Trang 1 (Trang 1 chỉ chạy ảnh admin đã chọn) ✓`,
          'ok',
        );
      }
    } catch {
      onToast('Không thể tải ảnh Trang 1 lên lúc này.', 'err');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteOne = async (item: HeroPhotoRecord) => {
    if (busyId || clearingAll) return;
    setBusyId(item.id);
    try {
      await deleteDoc(doc(db, 'heroPhotos', item.id));
      void deleteMediaAsset(item.url);
      onToast('Đã gỡ ảnh khỏi Trang 1.', 'info');
    } catch {
      onToast('Không thể xóa ảnh này.', 'err');
    } finally {
      setBusyId(null);
    }
  };

  const handleRestoreDefaults = async () => {
    if (!heroPhotos.length || clearingAll || uploading) return;
    setClearingAll(true);
    try {
      const batch = writeBatch(db);
      heroPhotos.forEach((p) => {
        batch.delete(doc(db, 'heroPhotos', p.id));
      });
      await batch.commit();
      heroPhotos.forEach((p) => {
        void deleteMediaAsset(p.url);
      });
      onToast('Đã khôi phục bộ ảnh mặc định cho Trang 1 ✓', 'ok');
    } catch {
      onToast('Không thể khôi phục bộ ảnh mặc định lúc này.', 'err');
    } finally {
      setClearingAll(false);
    }
  };

  return (
    <>
      <div
        id="heroManagerModal"
        className={open ? 'open' : ''}
        role="dialog"
        aria-modal="true"
        aria-label="Quản lý ảnh bìa Trang 1 (Admin)"
        onClick={(e) => {
          if (e.target === e.currentTarget && !uploading && !clearingAll) onClose();
        }}
      >
        <div className="up-panel">
          <div className="up-head">
            <h3>Đổi ảnh bìa Trang 1 (Admin)</h3>
            <button
              type="button"
              className="modal-close"
              aria-label="Đóng"
              onClick={onClose}
            >
              ✕
            </button>
          </div>

          <p className="hero-mgr-desc">
            {heroPhotos.length > 0
              ? `Trang 1 hiện đang chạy độc quyền ${heroPhotos.length} ảnh do Admin thiết lập (mỗi 10 giây tự chuyển hoặc bấm mũi tên).`
              : 'Trang 1 đang chạy bộ ảnh lớp mặc định độ nét cao. Khi Admin tải ảnh lên đây, Trang 1 sẽ chỉ chuyển đổi giữa các ảnh Admin đã chọn.'}
          </p>

          <div className="hero-mgr-actions">
            <button
              type="button"
              className="btn btn-red btn-sm"
              disabled={uploading || clearingAll}
              onClick={() => fileInRef.current?.click()}
            >
              {uploading ? (
                <>
                  <span className="spin" /> Đang tải ảnh nét cao…
                </>
              ) : (
                '+ Thêm ảnh bìa Trang 1'
              )}
            </button>

            {heroPhotos.length > 0 && (
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                disabled={uploading || clearingAll}
                onClick={() => void handleRestoreDefaults()}
              >
                {clearingAll ? 'Đang khôi phục…' : 'Quay về ảnh mặc định'}
              </button>
            )}
          </div>

          <div className="hero-mgr-grid">
            {heroPhotos.length === 0 ? (
              <div className="hero-mgr-empty">
                Chưa có ảnh riêng nào — hãy chọn một hoặc nhiều ảnh tập thể sắc nét để thay thế bộ
                ảnh Trang 1.
              </div>
            ) : (
              heroPhotos.map((p, idx) => (
                <div key={p.id} className="hero-mgr-item">
                  <SmartImg src={p.url} alt={`Ảnh bìa ${idx + 1}`} />
                  <span className="hero-mgr-badge">
                    #{idx + 1} · {p.w}×{p.h}
                  </span>
                  <button
                    type="button"
                    className="st-x"
                    aria-label={`Xóa ảnh bìa ${idx + 1}`}
                    disabled={busyId === p.id || clearingAll}
                    onClick={() => void handleDeleteOne(p)}
                  >
                    {busyId === p.id ? '…' : '✕'}
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <input
        ref={fileInRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          void handleUploadFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );
}
