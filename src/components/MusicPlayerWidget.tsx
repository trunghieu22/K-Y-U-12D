import React, { useCallback, useEffect, useRef, useState } from 'react';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { db } from '../firebase';

export interface MusicConfig {
  youtubeUrl: string;
  videoId: string;
  title: string;
  enabled: boolean;
}

interface MusicPlayerWidgetProps {
  config: MusicConfig;
  globalSoundOn: boolean;
  isAdmin: boolean;
  currentUserUid: string;
  onPlayingStateChange?: (isPlaying: boolean) => void;
  onToast: (msg: string, tone?: 'ok' | 'warn' | 'err' | 'info') => void;
}

interface YTPlayerInstance {
  playVideo: () => void;
  pauseVideo: () => void;
  mute: () => void;
  unMute: () => void;
  setVolume: (v: number) => void;
  loadVideoById: (id: string) => void;
  destroy: () => void;
}

declare global {
  interface Window {
    YT?: {
      Player: new (
        el: HTMLElement | string,
        opts: {
          height?: string | number;
          width?: string | number;
          videoId: string;
          playerVars?: Record<string, string | number>;
          events?: {
            onReady?: (e: { target: YTPlayerInstance }) => void;
            onStateChange?: (e: { data: number }) => void;
            onError?: () => void;
          };
        },
      ) => YTPlayerInstance;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

export function extractYouTubeVideoId(raw: string): string {
  const input = raw.trim();
  if (!input) return '';
  if (/^[a-zA-Z0-9_-]{11}$/.test(input)) return input;
  try {
    const normalized = /^https?:\/\//i.test(input) ? input : `https://${input}`;
    const u = new URL(normalized);
    const host = u.hostname.replace(/^www\./, '').toLowerCase();
    if (host === 'youtu.be') {
      const seg = u.pathname.split('/').filter(Boolean)[0] || '';
      return /^[a-zA-Z0-9_-]{11}$/.test(seg) ? seg : '';
    }
    if (
      host === 'youtube.com' ||
      host === 'm.youtube.com' ||
      host === 'music.youtube.com' ||
      host === 'youtube-nocookie.com'
    ) {
      const v = u.searchParams.get('v') || '';
      if (/^[a-zA-Z0-9_-]{11}$/.test(v)) return v;
      const parts = u.pathname.split('/').filter(Boolean);
      if (parts.length >= 2 && ['shorts', 'embed', 'live', 'v'].includes(parts[0])) {
        const candidate = parts[1];
        return /^[a-zA-Z0-9_-]{11}$/.test(candidate) ? candidate : '';
      }
    }
  } catch {
    return '';
  }
  return '';
}

let ytApiPromise: Promise<void> | null = null;
function loadYouTubeIframeApi(): Promise<void> {
  if (typeof window === 'undefined') return Promise.resolve();
  if (window.YT?.Player) return Promise.resolve();
  if (ytApiPromise) return ytApiPromise;
  ytApiPromise = new Promise<void>((resolve) => {
    const prevReady = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = () => {
      prevReady?.();
      resolve();
    };
    const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
    if (!existing) {
      const tag = document.createElement('script');
      tag.src = 'https://www.youtube.com/iframe_api';
      tag.async = true;
      document.head.appendChild(tag);
    }
  });
  return ytApiPromise;
}

export function MusicPlayerWidget({
  config,
  globalSoundOn,
  isAdmin,
  currentUserUid,
  onPlayingStateChange,
  onToast,
}: MusicPlayerWidgetProps) {
  const [muted, setMuted] = useState(false);
  const [ytPlaying, setYtPlaying] = useState(false);
  const [needsGesture, setNeedsGesture] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);

  // Admin form fields
  const [urlInput, setUrlInput] = useState(config.youtubeUrl);
  const [titleInput, setTitleInput] = useState(config.title);
  const [enabledInput, setEnabledInput] = useState(config.enabled);
  const [saving, setSaving] = useState(false);

  const hostRef = useRef<HTMLDivElement>(null);
  const playerRef = useRef<YTPlayerInstance | null>(null);
  const loadedVideoIdRef = useRef<string>('');
  const shouldRunRef = useRef(false);
  const isAudioMutedRef = useRef(false);

  const shouldRun = Boolean(config.enabled && config.videoId);
  const isAudioMuted = muted || !globalSoundOn;
  shouldRunRef.current = shouldRun;
  isAudioMutedRef.current = isAudioMuted;

  useEffect(() => {
    onPlayingStateChange?.(shouldRun && ytPlaying && !isAudioMuted);
  }, [shouldRun, ytPlaying, isAudioMuted, onPlayingStateChange]);

  useEffect(() => {
    if (modalOpen) {
      setUrlInput(config.youtubeUrl);
      setTitleInput(config.title);
      setEnabledInput(config.enabled);
    }
  }, [modalOpen, config.youtubeUrl, config.title, config.enabled]);

  useEffect(() => {
    if (!shouldRun) {
      setYtPlaying(false);
      setNeedsGesture(false);
      loadedVideoIdRef.current = '';
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
      return;
    }

    let cancelled = false;
    void loadYouTubeIframeApi().then(() => {
      if (cancelled || !hostRef.current || !window.YT?.Player) return;

      if (playerRef.current && loadedVideoIdRef.current !== config.videoId) {
        loadedVideoIdRef.current = config.videoId;
        try {
          playerRef.current.loadVideoById(config.videoId);
          playerRef.current.playVideo();
        } catch {
          // fallback recreate below
        }
        return;
      }

      if (playerRef.current) return;

      loadedVideoIdRef.current = config.videoId;
      while (hostRef.current.firstChild) {
        hostRef.current.removeChild(hostRef.current.firstChild);
      }
      const mount = document.createElement('div');
      hostRef.current.appendChild(mount);

      playerRef.current = new window.YT.Player(mount, {
        height: '1',
        width: '1',
        videoId: config.videoId,
        playerVars: {
          autoplay: 1,
          controls: 0,
          disablekb: 1,
          fs: 0,
          loop: 1,
          playlist: config.videoId,
          playsinline: 1,
          rel: 0,
          origin: window.location.origin,
        },
        events: {
          onReady: (ev) => {
            if (cancelled) return;
            ev.target.setVolume(75);
            if (isAudioMutedRef.current) ev.target.mute();
            else ev.target.unMute();
            if (shouldRunRef.current) {
              ev.target.playVideo();
            }
          },
          onStateChange: (ev) => {
            const playingNow = ev.data === 1;
            const endedOrPaused = ev.data === 0 || ev.data === 2;
            setYtPlaying(playingNow);
            if (playingNow) {
              setNeedsGesture(false);
            } else if (endedOrPaused && shouldRunRef.current) {
              // Continuous playback loop until admin changes or disables music
              try {
                playerRef.current?.playVideo();
              } catch {
                // ignore
              }
            }
          },
          onError: () => {
            setYtPlaying(false);
          },
        },
      });
    });

    return () => {
      cancelled = true;
    };
  }, [shouldRun, config.videoId]);

  // Keep player unpaused while enabled and sync mute/unmute state only
  useEffect(() => {
    const p = playerRef.current;
    if (!p || !shouldRun) return;
    try {
      p.setVolume(75);
      if (isAudioMuted) p.mute();
      else p.unMute();
      p.playVideo();
    } catch {
      // ignore before ready
    }
  }, [shouldRun, isAudioMuted]);

  // Auto-unlock playback on first user gesture if browser blocked initial unmuted autoplay
  useEffect(() => {
    if (!shouldRun || ytPlaying) {
      setNeedsGesture(false);
      return;
    }
    setNeedsGesture(true);
    const unlock = () => {
      const p = playerRef.current;
      if (!p || !shouldRunRef.current) return;
      try {
        p.setVolume(75);
        if (isAudioMutedRef.current) p.mute();
        else p.unMute();
        p.playVideo();
      } catch {
        // ignore
      }
    };
    window.addEventListener('pointerdown', unlock, { once: true, passive: true });
    window.addEventListener('keydown', unlock, { once: true, passive: true });
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, [shouldRun, ytPlaying]);

  useEffect(() => {
    return () => {
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prevMuted) => {
      const nextMuted = !prevMuted;
      const p = playerRef.current;
      if (p && shouldRunRef.current) {
        try {
          p.setVolume(75);
          if (nextMuted || !globalSoundOn) p.mute();
          else p.unMute();
          p.playVideo();
        } catch {
          // ignore
        }
      }
      return nextMuted;
    });
  }, [globalSoundOn]);

  const handleSaveMusic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || !currentUserUid || saving) return;

    const trimmedUrl = urlInput.trim();
    const vid = trimmedUrl ? extractYouTubeVideoId(trimmedUrl) : '';
    if (trimmedUrl && !vid) {
      onToast(
        'Link YouTube chưa hợp lệ — dán link dạng youtube.com/watch?v=... hoặc youtu.be/... nhé.',
        'warn',
      );
      return;
    }
    if (enabledInput && !vid) {
      onToast('Vui lòng dán link YouTube trước khi bật nhạc nền.', 'warn');
      return;
    }

    setSaving(true);
    try {
      await setDoc(doc(db, 'siteSettings', 'music'), {
        youtubeUrl: trimmedUrl.slice(0, 512),
        videoId: vid,
        title: (titleInput.trim() || 'Nhạc nền lớp 12D').slice(0, 120),
        enabled: Boolean(enabledInput && vid),
        isPublic: true,
        updatedBy: currentUserUid,
        updatedAt: serverTimestamp(),
      });
      setModalOpen(false);
      onToast(
        enabledInput && vid
          ? 'Đã cập nhật nhạc nền YouTube phát liên tục cho toàn web ✓'
          : 'Đã lưu cài đặt nhạc nền (đang tắt).',
        'ok',
      );
    } catch {
      onToast('Không thể lưu cài đặt nhạc nền lúc này.', 'err');
    } finally {
      setSaving(false);
    }
  };

  if (!shouldRun && !isAdmin) return null;

  const previewVideoId = extractYouTubeVideoId(urlInput);
  const isAudiblyPlaying = shouldRun && ytPlaying && !isAudioMuted;

  return (
    <>
      <div ref={hostRef} className="yt-hidden-host" aria-hidden="true" />

      <div className="music-dock" role="region" aria-label="Nhạc nền lớp 12D">
        {shouldRun ? (
          <div className={`music-pill ${isAudiblyPlaying ? 'playing' : ''}`}>
            <button
              type="button"
              className={`music-mute-btn ${isAudioMuted ? 'muted' : ''}`}
              aria-label={isAudioMuted ? 'Bật âm thanh nhạc nền' : 'Tắt âm thanh nhạc nền'}
              title={
                needsGesture && !isAudioMuted
                  ? 'Bấm để nghe nhạc nền'
                  : isAudioMuted
                    ? 'Bật âm thanh nhạc'
                    : 'Tắt âm thanh nhạc'
              }
              onClick={toggleMute}
            >
              {isAudioMuted ? '🔇' : '🔊'}
            </button>

            <button
              type="button"
              className="music-info"
              onClick={toggleMute}
              title={isAudioMuted ? 'Bấm để bật âm thanh nhạc' : 'Bấm để tắt âm thanh nhạc'}
            >
              <span className="music-eq" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="music-title">
                {config.title || 'Nhạc nền 12D'}
                {isAudioMuted ? ' (Đang tắt tiếng)' : ''}
              </span>
            </button>

            {isAdmin && (
              <button
                type="button"
                className="music-admin-gear"
                aria-label="Cài đặt nhạc YouTube (Admin)"
                title="Đổi link nhạc YouTube (Admin)"
                onClick={() => setModalOpen(true)}
              >
                ⚙
              </button>
            )}
          </div>
        ) : (
          isAdmin && (
            <button
              type="button"
              className="music-pill music-pill-add"
              onClick={() => setModalOpen(true)}
            >
              <span>🎵 Thêm nhạc</span>
            </button>
          )
        )}
      </div>

      {isAdmin && (
        <div
          id="musicModal"
          className={modalOpen ? 'open' : ''}
          role="dialog"
          aria-modal="true"
          aria-label="Cài đặt nhạc nền YouTube (Admin)"
          onClick={(e) => {
            if (e.target === e.currentTarget && !saving) setModalOpen(false);
          }}
        >
          <div className="med-panel">
            <div className="up-head">
              <h3>Nhạc nền YouTube (Admin) 🎵</h3>
              <button
                type="button"
                className="modal-close"
                aria-label="Đóng"
                onClick={() => !saving && setModalOpen(false)}
              >
                ✕
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveMusic(e)}>
              <div className="fld">
                <label htmlFor="ytUrlIn">Dán link YouTube (chỉ Admin thêm & đổi nhạc)</label>
                <input
                  id="ytUrlIn"
                  type="url"
                  maxLength={512}
                  placeholder="https://www.youtube.com/watch?v=... hoặc https://youtu.be/..."
                  value={urlInput}
                  onChange={(e) => setUrlInput(e.target.value)}
                />
              </div>

              {urlInput.trim() && (
                <p className={`yt-check-msg ${previewVideoId ? 'ok' : 'err'}`}>
                  {previewVideoId
                    ? `✓ Đã nhận mã video YouTube: ${previewVideoId}`
                    : 'Link chưa đúng định dạng YouTube (youtube.com/watch?v=… hoặc youtu.be/…).'}
                </p>
              )}

              <div className="fld">
                <label htmlFor="ytTitleIn">Tên hiển thị trên trình phát</label>
                <input
                  id="ytTitleIn"
                  type="text"
                  maxLength={120}
                  placeholder="VD: Mùa Hè Không Tan · Lớp 12D"
                  value={titleInput}
                  onChange={(e) => setTitleInput(e.target.value)}
                />
              </div>

              <label className="yt-enable-row">
                <input
                  type="checkbox"
                  checked={enabledInput}
                  onChange={(e) => setEnabledInput(e.target.checked)}
                />
                <span>Phát nhạc liên tục trên web (người dùng chỉ bật/tắt tiếng)</span>
              </label>

              <div className="med-foot" style={{ justifyContent: 'space-between', marginTop: 18 }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm"
                  disabled={saving}
                  onClick={() => {
                    setUrlInput('');
                    setEnabledInput(false);
                  }}
                >
                  Tắt nhạc nền
                </button>
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    disabled={saving}
                    onClick={() => setModalOpen(false)}
                  >
                    Đóng
                  </button>
                  <button type="submit" className="btn btn-red" disabled={saving}>
                    {saving ? 'Đang lưu…' : 'Lưu nhạc nền'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
