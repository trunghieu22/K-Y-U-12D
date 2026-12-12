import React from 'react';

interface Props {
  children: React.ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    let msg = error.message || 'Đã xảy ra lỗi không mong muốn.';
    try {
      const parsed = JSON.parse(msg) as { error?: string; operationType?: string };
      if (parsed && parsed.error) {
        msg = `Không thể đồng bộ dữ liệu (${parsed.operationType || 'thao tác'}): ${parsed.error}`;
      }
    } catch {
      // plain error message
    }
    return { hasError: true, message: msg };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('ErrorBoundary caught:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          style={{
            minHeight: '100vh',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            background: 'var(--paper)',
            color: 'var(--ink)',
          }}
        >
          <div
            style={{
              maxWidth: 480,
              width: '100%',
              background: 'var(--card)',
              border: '1px solid var(--line)',
              borderRadius: 20,
              padding: 28,
              boxShadow: 'var(--sh2)',
              textAlign: 'center',
            }}
          >
            <h2
              style={{
                fontFamily: 'var(--fd)',
                fontSize: 26,
                fontWeight: 900,
                marginBottom: 10,
                color: 'var(--red2)',
              }}
            >
              Ối, trang kỷ yếu vừa vấp nhẹ!
            </h2>
            <p style={{ color: 'var(--ink2)', fontSize: 14.5, marginBottom: 20 }}>
              {this.state.message}
            </p>
            <button
              className="btn btn-red"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.reload();
              }}
            >
              Tải lại trang
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
