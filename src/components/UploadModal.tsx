import React, { useEffect, useRef, useState } from 'react';
import { ALBUM_LIST, AlbumName } from '../data/yearbookData';
import { isValidImageFile } from '../utils/mediaStorage';

export interface StagedPhoto {
  file: File;
  url: string;
  cap: string;
}

interface UploadModalProps {
  open: boolean;
  processing: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
  onSubmitBatch: (
    staged: StagedPhoto[],
    album: AlbumName,
    loc: string,
  ) => Promise<void>;
}

export function UploadModal({
  open,
  processing,
  onClose,
  onToast,
  onSubmitBatch,
}: UploadModalProps) {
  const [staged, setStaged] = useState<StagedPhoto[]>([]);
  const [album, setAlbum] = useState<AlbumName>('20/10');
  const [dragOver, setDragOver] = useState(false);

  const fileInRef = useRef<HTMLInputElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const stagedRef = useRef<StagedPhoto[]>([]);
  stagedRef.current = staged;

  useEffect(() => {
    if (open) {
      setTimeout(() => dropRef.current?.focus(), 0);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      stagedRef.current.forEach((s) => URL.revokeObjectURL(s.url));
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !processing) {
        handleClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const handleClose = () => {
    if (processing) return;
    staged.forEach((s) => URL.revokeObjectURL(s.url));
    setStaged([]);
    onClose();
  };

  const addFiles = (fl: FileList | null) => {
    if (!fl) return;
    let skipped = 0;
    const next = [...staged];
    Array.from(fl).forEach((f) => {
      if (next.length >= 30) {
        skipped++;
        return;
      }
      if (!isValidImageFile(f)) {
        skipped++;
        return;
      }
      next.push({ file: f, url: URL.createObjectURL(f), cap: '' });
    });
    if (skipped) {
      onToast(
        `Bỏ qua ${skipped} tệp (không phải ảnh, quá 50MB hoặc vượt 30 ảnh/lần)`,
        'warn',
      );
    }
    setStaged(next);
  };

  const removeStaged = (idx: number) => {
    const item = staged[idx];
    if (item) URL.revokeObjectURL(item.url);
    setStaged(staged.filter((_, i) => i !== idx));
  };

  const handleSubmit = async () => {
    if (!staged.length || processing) return;
    const batch = [...staged];
    await onSubmitBatch(batch, album, 'Hậu trường');
    batch.forEach((s) => URL.revokeObjectURL(s.url));
    setStaged([]);
  };

  return (
    <>
      <div
        id="up"
        className={open ? 'open' : ''}
        role="dialog"
        aria-modal="true"
        aria-label="Tải ảnh lên album"
        onClick={(e) => {
          if (e.target === e.currentTarget) handleClose();
        }}
      >
        <div className="up-panel">
          <div className="up-head">
            <h3>Thêm ảnh vào album 📷</h3>
            <button
              id="upClose"
              className="modal-close"
              type="button"
              aria-label="Đóng"
              onClick={handleClose}
            >
              ✕
            </button>
          </div>

          <div
            ref={dropRef}
            id="drop"
            className={dragOver ? 'dragover' : ''}
            tabIndex={0}
            role="button"
            aria-label="Chọn hoặc kéo thả ảnh"
            onClick={() => fileInRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInRef.current?.click();
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              setDragOver(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              addFiles(e.dataTransfer.files);
            }}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
              <circle cx="12" cy="13" r="3.5" />
              <path d="M12 10.5v5m-2.5-2.5h5" />
            </svg>
            <b>Kéo thả ảnh vào đây</b>
            <p>hoặc bấm để chọn từ máy — JPG · PNG · WebP · tối đa 30 ảnh mỗi lần</p>
          </div>

          <div id="stageWrap" className={staged.length ? 'show' : ''}>
            <div id="stage">
              {staged.map((s, i) => (
                <div className="st-item" key={s.url}>
                  <img src={s.url} alt={`Ảnh chờ tải lên ${i + 1}`} />
                  <input
                    maxLength={160}
                    placeholder="chú thích (không bắt buộc)…"
                    aria-label={`Chú thích ảnh ${i + 1}`}
                    value={s.cap}
                    onChange={(e) => {
                      const val = e.target.value;
                      setStaged((prev) =>
                        prev.map((item, idx) => (idx === i ? { ...item, cap: val } : item)),
                      );
                    }}
                  />
                  <button
                    type="button"
                    className="st-x"
                    aria-label="Bỏ ảnh này"
                    onClick={() => removeStaged(i)}
                  >
                    ✕
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="up-foot">
            <div className="fld">
              <label htmlFor="upAlbum">Cho vào buổi chụp</label>
              <select
                id="upAlbum"
                value={album}
                onChange={(e) => setAlbum(e.target.value as AlbumName)}
              >
                {ALBUM_LIST.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
            <span id="upN">
              {staged.length ? `${staged.length} ảnh sẵn sàng` : 'Chưa chọn ảnh nào'}
            </span>
            <button
              id="upGo"
              type="button"
              className="btn btn-red"
              disabled={!staged.length || processing}
              onClick={() => void handleSubmit()}
            >
              {processing ? (
                <>
                  <span className="spin" /> Đang xử lý…
                </>
              ) : (
                `Thêm ${staged.length || ''} ảnh vào album`
              )}
            </button>
          </div>
        </div>
      </div>

      <input
        ref={fileInRef}
        type="file"
        id="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          addFiles(e.target.files);
          e.target.value = '';
        }}
      />
    </>
  );
}
