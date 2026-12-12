import React, { useEffect, useRef, useState } from 'react';
import {
  LetterItem,
  NOTE_COLOR_PRESETS,
  NoteItem,
} from '../data/yearbookData';

export type PostEditTarget =
  | { kind: 'note'; item: NoteItem }
  | { kind: 'letter'; item: LetterItem }
  | null;

interface PostEditModalProps {
  target: PostEditTarget;
  saving: boolean;
  isAdmin: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
  onSaveNote: (
    note: NoteItem,
    values: { who: string; msg: string; color: string },
  ) => Promise<void>;
  onSaveLetter: (
    letter: LetterItem,
    values: { who: string; msg: string },
  ) => Promise<void>;
}

export function PostEditModal({
  target,
  saving,
  isAdmin,
  onClose,
  onToast,
  onSaveNote,
  onSaveLetter,
}: PostEditModalProps) {
  const [who, setWho] = useState('');
  const [msg, setMsg] = useState('');
  const [color, setColor] = useState('#FFE3A3');
  const whoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!target) return;
    setWho(target.item.who);
    setMsg(target.item.msg);
    if (target.kind === 'note') {
      setColor(
        /^#[0-9a-fA-F]{6}$/.test(target.item.c) ? target.item.c.toUpperCase() : '#FFE3A3',
      );
    }
    setTimeout(() => whoRef.current?.focus(), 0);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, saving, onClose]);

  const isNote = target?.kind === 'note';
  const maxMsgLen = isNote ? 240 : 600;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!target || saving) return;
    const cleanWho = who.trim().slice(0, 60);
    const cleanMsg = msg.trim().slice(0, isNote ? 300 : 800);
    if (!cleanWho) {
      onToast(isNote ? 'Đừng để trống tên người viết nhé ✍' : 'Đừng để trống người gửi nhé 💌', 'warn');
      whoRef.current?.focus();
      return;
    }
    if (!cleanMsg) {
      onToast('Nội dung không được để trống nhé ✍', 'warn');
      return;
    }
    if (target.kind === 'note') {
      const safeColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color.toUpperCase() : '#FFE3A3';
      void onSaveNote(target.item, { who: cleanWho, msg: cleanMsg, color: safeColor });
    } else {
      void onSaveLetter(target.item, { who: cleanWho, msg: cleanMsg });
    }
  };

  return (
    <div
      id="postEdit"
      className={target ? 'open' : ''}
      role="dialog"
      aria-modal="true"
      aria-label={isNote ? 'Chỉnh sửa lời lưu bút' : 'Chỉnh sửa thư thời gian'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <form className="med-panel" noValidate onSubmit={handleSubmit}>
        <div className="up-head">
          <h3>
            {isNote ? 'Sửa lời lưu bút ✎' : 'Sửa thư thời gian ✎'}
          </h3>
          <button
            className="modal-close"
            type="button"
            aria-label="Đóng"
            onClick={() => {
              if (!saving) onClose();
            }}
          >
            ✕
          </button>
        </div>

        {isAdmin && (
          <p className="post-edit-admin-hint">
            Đang chỉnh sửa bằng quyền quản trị viên.
          </p>
        )}

        <div className="fld">
          <label htmlFor="peWho">{isNote ? 'Tên người viết' : 'Người gửi'}</label>
          <input
            ref={whoRef}
            id="peWho"
            maxLength={60}
            value={who}
            onChange={(e) => setWho(e.target.value)}
          />
        </div>

        <div className="fld">
          <label htmlFor="peMsg">{isNote ? 'Lời nhắn' : 'Nội dung thư'}</label>
          <textarea
            id="peMsg"
            rows={isNote ? 4 : 5}
            maxLength={maxMsgLen}
            value={msg}
            onChange={(e) => setMsg(e.target.value)}
          />
          <div className="cnt">
            {msg.length}/{maxMsgLen}
          </div>
        </div>

        {isNote && (
          <div className="fld">
            <label>Màu giấy</label>
            <div className="swatches">
              {NOTE_COLOR_PRESETS.map(([col, cid, title]) => {
                const inputId = `pe_${cid}`;
                return (
                  <React.Fragment key={inputId}>
                    <input
                      type="radio"
                      name="pe_ncol"
                      id={inputId}
                      value={col}
                      checked={color.toUpperCase() === col}
                      onChange={() => setColor(col)}
                    />
                    <label
                      htmlFor={inputId}
                      className="swatch-item"
                      style={{ '--c': col } as React.CSSProperties}
                      title={title}
                    />
                  </React.Fragment>
                );
              })}
              <label
                className={`swatch-custom ${!NOTE_COLOR_PRESETS.some(([col]) => col === color.toUpperCase()) ? 'active' : ''}`}
                title="Chọn màu giấy khác"
              >
                <input
                  type="color"
                  aria-label="Chọn màu giấy tùy ý"
                  value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : '#FFE3A3'}
                  onChange={(e) => setColor(e.target.value.toUpperCase())}
                />
              </label>
            </div>
          </div>
        )}

        <div className="med-foot">
          <button
            type="button"
            className="btn btn-ghost"
            disabled={saving}
            onClick={onClose}
          >
            Bỏ qua
          </button>
          <button type="submit" className="btn btn-red" disabled={saving}>
            {saving ? 'Đang lưu…' : 'Lưu thay đổi'}
          </button>
        </div>
      </form>
    </div>
  );
}
