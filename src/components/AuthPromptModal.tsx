import { useEffect } from 'react';

interface AuthPromptModalProps {
  open: boolean;
  loading: boolean;
  actionLabel?: string;
  onClose: () => void;
  onSignIn: () => void;
}

export function AuthPromptModal({
  open,
  loading,
  actionLabel,
  onClose,
  onSignIn,
}: AuthPromptModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  return (
    <div
      id="authModal"
      className={open ? 'open' : ''}
      role="dialog"
      aria-modal="true"
      aria-label="Đăng nhập để chỉnh sửa kỷ yếu"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="auth-panel">
        <div className="up-head">
          <h3>Tham gia viết kỷ yếu ✦</h3>
          <button
            className="modal-close"
            type="button"
            aria-label="Đóng"
            onClick={onClose}
          >
            ✕
          </button>
        </div>
        <p style={{ color: 'var(--ink2)', fontSize: 14.5, marginBottom: 14, lineHeight: 1.6 }}>
          Mọi người đều có thể xem công khai toàn bộ kỷ yếu lớp 12D. Để{' '}
          <strong style={{ color: 'var(--ink)' }}>
            {actionLabel || 'tải ảnh, thả tim, sửa thông tin hay viết lưu bút'}
          </strong>{' '}
          và đồng bộ trực tiếp cho cả lớp cùng thấy, bạn chỉ cần đăng nhập nhanh bằng Google.
        </p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <button
            type="button"
            className="btn btn-red"
            disabled={loading}
            onClick={onSignIn}
            style={{ width: '100%' }}
          >
            {loading ? (
              <>
                <span className="spin" /> Đang kết nối Google…
              </>
            ) : (
              <>
                <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z" />
                </svg>
                Đăng nhập nhanh bằng Google
              </>
            )}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={onClose}
            style={{ width: '100%' }}
          >
            Để sau, tiếp tục xem
          </button>
        </div>
      </div>
    </div>
  );
}
