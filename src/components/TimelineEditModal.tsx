import { useEffect, useRef, useState } from 'react';
import { TimelineItem, TimelineVariant } from '../data/yearbookData';

export type TimelineModalTarget = 'new' | TimelineItem | null;

export interface TimelineSaveValues {
  date: string;
  sortTs: number;
  year: string;
  season: string;
  title: string;
  desc: string;
  variant: TimelineVariant;
}

interface TimelineEditModalProps {
  target: TimelineModalTarget;
  saving: boolean;
  canDelete?: boolean;
  onClose: () => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
  onSave: (target: 'new' | TimelineItem, values: TimelineSaveValues) => Promise<void>;
  onDelete: (entry: TimelineItem) => void;
}

const MIN_DATE_ISO = '2026-09-05';

function dmyToIso(dmy: string): string {
  const m = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(dmy.trim());
  if (!m) return MIN_DATE_ISO;
  const iso = `${m[3]}-${m[2]}-${m[1]}`;
  return iso < MIN_DATE_ISO ? MIN_DATE_ISO : iso;
}

function isoToDmy(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return '05.09.2026';
  return `${m[3]}.${m[2]}.${m[1]}`;
}

export function TimelineEditModal({
  target,
  saving,
  canDelete = true,
  onClose,
  onToast,
  onSave,
  onDelete,
}: TimelineEditModalProps) {
  const [dateIso, setDateIso] = useState(MIN_DATE_ISO);
  const [season, setSeason] = useState('thanh xuân 12D');
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [variant, setVariant] = useState<TimelineVariant>('');

  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!target) return;
    if (target === 'new') {
      const todayIso = new Date().toISOString().slice(0, 10);
      setDateIso(todayIso >= MIN_DATE_ISO ? todayIso : MIN_DATE_ISO);
      setSeason('mùa kỷ yếu 2026');
      setTitle('');
      setDesc('');
      setVariant('');
    } else {
      setDateIso(dmyToIso(target.date));
      setSeason(target.season);
      setTitle(target.title);
      setDesc(target.desc);
      setVariant(target.variant || '');
    }
    setTimeout(() => titleRef.current?.focus(), 0);
  }, [target]);

  useEffect(() => {
    if (!target) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [target, saving, onClose]);

  const isEdit = Boolean(target && target !== 'new');

  const handleSubmit = () => {
    if (!target || saving) return;
    const cleanDateIso = dateIso.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanDateIso) || cleanDateIso < MIN_DATE_ISO) {
      onToast('Thời gian cột mốc chỉ tính từ 05.09.2026 trở đi nhé!', 'warn');
      return;
    }
    const cleanTitle = title.trim();
    const cleanDesc = desc.trim();
    if (!cleanTitle) {
      onToast('Nhập tiêu đề cho cột mốc nhé ✍', 'warn');
      titleRef.current?.focus();
      return;
    }
    if (!cleanDesc) {
      onToast('Viết vài dòng kỷ niệm cho cột mốc này nhé ✍', 'warn');
      return;
    }

    const year = cleanDateIso.slice(0, 4);
    const sortTs = new Date(`${cleanDateIso}T12:00:00+07:00`).getTime();
    if (!Number.isFinite(sortTs) || sortTs < 1788480000000) {
      onToast('Ngày không hợp lệ — vui lòng chọn từ 05.09.2026 trở đi.', 'warn');
      return;
    }

    void onSave(target, {
      date: isoToDmy(cleanDateIso).slice(0, 20),
      sortTs,
      year,
      season: (season.trim() || 'thanh xuân 12D').slice(0, 40),
      title: cleanTitle.slice(0, 80),
      desc: cleanDesc.slice(0, 400),
      variant,
    });
  };

  return (
    <div
      id="tledit"
      className={target ? 'open' : ''}
      role="dialog"
      aria-modal="true"
      aria-label={isEdit ? 'Chỉnh sửa cột mốc' : 'Thêm cột mốc mới'}
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="med-panel">
        <div className="up-head">
          <h3>{isEdit ? 'Chỉnh sửa cột mốc ✎' : 'Thêm cột mốc thanh xuân ✦'}</h3>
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

        <div className="tl-form-row">
          <div className="fld">
            <label htmlFor="tlDate">Ngày cột mốc (từ 05.09.2026)</label>
            <input
              id="tlDate"
              type="date"
              min={MIN_DATE_ISO}
              value={dateIso}
              onChange={(e) => setDateIso(e.target.value)}
            />
          </div>
          <div className="fld">
            <label htmlFor="tlSeasonIn">Chặng / Mùa</label>
            <input
              id="tlSeasonIn"
              maxLength={40}
              placeholder="VD: mùa kỷ yếu 2026"
              value={season}
              onChange={(e) => setSeason(e.target.value)}
            />
          </div>
        </div>

        <div className="fld">
          <label htmlFor="tlTitleIn">Tiêu đề cột mốc</label>
          <input
            ref={titleRef}
            id="tlTitleIn"
            maxLength={80}
            placeholder="VD: Chuyến đi chia tay cuối cấp"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        <div className="fld">
          <label htmlFor="tlDescIn">Câu chuyện / Mô tả</label>
          <textarea
            id="tlDescIn"
            maxLength={400}
            rows={3}
            placeholder="Kể lại khoảnh khắc đáng nhớ của 12D vào ngày này…"
            value={desc}
            onChange={(e) => setDesc(e.target.value)}
          />
          <div className="cnt">{desc.length}/400</div>
        </div>

        <div className="fld">
          <label htmlFor="tlVariantIn">Kiểu thẻ cột mốc</label>
          <select
            id="tlVariantIn"
            value={variant}
            onChange={(e) => setVariant(e.target.value as TimelineVariant)}
          >
            <option value="">Bình thường</option>
            <option value="hot">Nổi bật (viền nổi bật)</option>
            <option value="future">Sắp tới (kèm đếm ngược bế giảng)</option>
          </select>
        </div>

        <div
          className="med-foot"
          style={{ justifyContent: isEdit && canDelete ? 'space-between' : 'flex-end' }}
        >
          {isEdit && canDelete && target && target !== 'new' && (
            <button
              type="button"
              className="btn btn-ghost tl-del-btn"
              disabled={saving}
              onClick={() => onDelete(target)}
            >
              Xóa cột mốc
            </button>
          )}
          <div style={{ display: 'flex', gap: 10 }}>
            <button
              type="button"
              className="btn btn-ghost"
              disabled={saving}
              onClick={onClose}
            >
              Bỏ qua
            </button>
            <button
              type="button"
              className="btn btn-red"
              disabled={saving}
              onClick={handleSubmit}
            >
              {saving ? 'Đang lưu…' : isEdit ? 'Lưu thay đổi' : 'Thêm vào hành trình'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
