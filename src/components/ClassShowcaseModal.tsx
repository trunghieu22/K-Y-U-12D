import React, { useCallback, useEffect, useRef, useState } from 'react';
import { evictCachedMediaUrl } from '../utils/mediaStorage';
import { SmartImg } from './SmartImg';

export interface ClassShowcaseItem {
  id: string;
  url: string;
  fallbackUrl?: string;
  w: number;
  h: number;
  seed?: boolean;
}

interface ClassShowcaseViewerProps {
  items: ClassShowcaseItem[];
  index: number;
  open: boolean;
  onClose: () => void;
  onNav: (dir: number) => void;
}

const MIN_ZOOM = 1;
const MAX_ZOOM = 4;

export function ClassShowcaseViewer({
  items,
  index,
  open,
  onClose,
  onNav,
}: ClassShowcaseViewerProps) {
  const item = items[index];
  const [imgError, setImgError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const [dragging, setDragging] = useState(false);

  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
    moved: boolean;
  } | null>(null);
  const pinchRef = useRef<{ dist: number; startScale: number } | null>(null);
  const pointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const suppressClickRef = useRef(false);

  const resetZoom = useCallback(() => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
    setDragging(false);
    dragRef.current = null;
    pinchRef.current = null;
    pointersRef.current.clear();
  }, []);

  useEffect(() => {
    setImgError(false);
    setRetryNonce(0);
    resetZoom();
  }, [item?.id, item?.url, open, resetZoom]);

  const clampOffset = useCallback((nx: number, ny: number, nextScale: number) => {
    if (nextScale <= 1) return { x: 0, y: 0 };
    const stage = stageRef.current;
    const img = imgRef.current;
    const bw = img ? img.clientWidth : stage ? stage.clientWidth : 800;
    const bh = img ? img.clientHeight : stage ? stage.clientHeight : 600;
    const maxX = Math.max(0, ((bw * nextScale) - bw) / 2 + 40);
    const maxY = Math.max(0, ((bh * nextScale) - bh) / 2 + 40);
    return {
      x: Math.max(-maxX, Math.min(maxX, nx)),
      y: Math.max(-maxY, Math.min(maxY, ny)),
    };
  }, []);

  const applyZoom = useCallback(
    (nextRaw: number, centerOffset?: { dx: number; dy: number }) => {
      const next = Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, Number(nextRaw.toFixed(2))));
      setScale((prev) => {
        if (next <= 1) {
          setOffset({ x: 0, y: 0 });
          return 1;
        }
        const ratio = prev > 0 ? next / prev : 1;
        setOffset((cur) => {
          if (centerOffset) {
            const nx = cur.x * ratio - centerOffset.dx * (ratio - 1);
            const ny = cur.y * ratio - centerOffset.dy * (ratio - 1);
            return clampOffset(nx, ny, next);
          }
          return clampOffset(cur.x * ratio, cur.y * ratio, next);
        });
        return next;
      });
    },
    [clampOffset],
  );

  const applyZoomRef = useRef(applyZoom);
  const scaleRef = useRef(scale);
  applyZoomRef.current = applyZoom;
  scaleRef.current = scale;

  useEffect(() => {
    const el = stageRef.current;
    if (!open || !el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const step = e.deltaY < 0 ? 0.25 : -0.25;
      applyZoomRef.current(scaleRef.current + step, { dx, dy });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [open, item?.id]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (scaleRef.current > 1) {
          resetZoom();
        } else {
          onClose();
        }
      } else if (e.key === 'ArrowLeft') {
        onNav(-1);
      } else if (e.key === 'ArrowRight') {
        onNav(1);
      } else if (e.key === '+' || e.key === '=') {
        applyZoomRef.current(scaleRef.current + 0.35);
      } else if (e.key === '-' || e.key === '_') {
        applyZoomRef.current(scaleRef.current - 0.35);
      } else if (e.key === '0') {
        resetZoom();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose, onNav, resetZoom]);

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (scale > 1.05) {
      resetZoom();
      return;
    }
    const stage = stageRef.current;
    if (stage) {
      const rect = stage.getBoundingClientRect();
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      applyZoom(2, { dx, dy });
    } else {
      applyZoom(2);
    }
  };

  return (
    <div
      id="scViewer"
      className={open && item ? 'open' : ''}
      role="dialog"
      aria-modal="true"
      aria-label="Xem ảnh lớp toàn màn hình"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {item && (
        <div className="sc-viewer-in">
          <div className="viewer-zoom-bar" role="toolbar" aria-label="Điều khiển phóng to thu nhỏ">
            <button
              type="button"
              className="vz-btn"
              aria-label="Thu nhỏ ảnh"
              disabled={scale <= MIN_ZOOM}
              onClick={() => applyZoom(scale - 0.4)}
            >
              −
            </button>
            <button
              type="button"
              className="vz-readout"
              aria-label="Đặt lại kích thước gốc"
              title="Bấm để đặt lại 100%"
              onClick={resetZoom}
            >
              {Math.round(scale * 100)}%
            </button>
            <button
              type="button"
              className="vz-btn"
              aria-label="Phóng to ảnh"
              disabled={scale >= MAX_ZOOM}
              onClick={() => applyZoom(scale + 0.4)}
            >
              +
            </button>
            {scale > 1 && (
              <button type="button" className="vz-reset" onClick={resetZoom}>
                Đặt lại
              </button>
            )}
          </div>

          <button
            type="button"
            className="sc-viewer-close"
            aria-label="Đóng"
            onClick={onClose}
          >
            ✕
          </button>

          {items.length > 1 && (
            <button
              type="button"
              className="sc-viewer-nav prev"
              aria-label="Ảnh trước"
              onClick={() => onNav(-1)}
            >
              ‹
            </button>
          )}

          <figure className="sc-viewer-fig sc-viewer-nocap">
            {!imgError ? (
              <div
                ref={stageRef}
                className={`zoom-stage ${scale > 1 ? 'is-zoomed' : ''} ${dragging ? 'is-dragging' : ''}`}
                onPointerDown={(e) => {
                  pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  if (pointersRef.current.size === 2) {
                    const pts = Array.from(pointersRef.current.values());
                    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                    pinchRef.current = { dist, startScale: scale };
                    dragRef.current = null;
                    return;
                  }
                  if (scale <= 1) return;
                  e.preventDefault();
                  e.currentTarget.setPointerCapture(e.pointerId);
                  setDragging(true);
                  dragRef.current = {
                    pointerId: e.pointerId,
                    startX: e.clientX,
                    startY: e.clientY,
                    origX: offset.x,
                    origY: offset.y,
                    moved: false,
                  };
                }}
                onPointerMove={(e) => {
                  if (pointersRef.current.has(e.pointerId)) {
                    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
                  }
                  if (pointersRef.current.size === 2 && pinchRef.current) {
                    const pts = Array.from(pointersRef.current.values());
                    const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
                    if (pinchRef.current.dist > 10) {
                      const next = (pinchRef.current.startScale * dist) / pinchRef.current.dist;
                      applyZoom(next);
                    }
                    return;
                  }
                  const d = dragRef.current;
                  if (!d || d.pointerId !== e.pointerId) return;
                  const dx = e.clientX - d.startX;
                  const dy = e.clientY - d.startY;
                  if (Math.hypot(dx, dy) > 4) {
                    d.moved = true;
                  }
                  setOffset(clampOffset(d.origX + dx, d.origY + dy, scale));
                }}
                onPointerUp={(e) => {
                  pointersRef.current.delete(e.pointerId);
                  if (pointersRef.current.size < 2) pinchRef.current = null;
                  if (dragRef.current?.pointerId === e.pointerId) {
                    if (dragRef.current.moved) {
                      suppressClickRef.current = true;
                    }
                    dragRef.current = null;
                    setDragging(false);
                  }
                }}
                onPointerCancel={(e) => {
                  pointersRef.current.delete(e.pointerId);
                  pinchRef.current = null;
                  dragRef.current = null;
                  setDragging(false);
                }}
              >
                <SmartImg
                  key={`${item.id}:${item.url}:${retryNonce}`}
                  ref={imgRef}
                  src={item.url}
                  fallbackSrc={item.fallbackUrl}
                  alt="Ảnh tập thể lớp 12D · THPT Quang Hà"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className={`zoomable-img ${scale > 1 ? 'zoomed' : ''}`}
                  style={{
                    transform: `translate3d(${offset.x}px, ${offset.y}px, 0) scale(${scale})`,
                  }}
                  onClick={handleImageClick}
                  onError={() => setImgError(true)}
                />
              </div>
            ) : (
              <div className="sc-viewer-fallback">
                <p>Không thể tải ảnh này ngay lúc này.</p>
                <button
                  type="button"
                  className="btn btn-red btn-sm lb-retry-btn"
                  onClick={() => {
                    evictCachedMediaUrl(item.url);
                    setImgError(false);
                    setRetryNonce((n) => n + 1);
                  }}
                >
                  Thử tải lại ảnh ↻
                </button>
              </div>
            )}
            <div className="sc-zoom-tip">
              Bấm hoặc lăn chuột để zoom · Kéo ảnh để di chuyển · ← → chuyển ảnh · Esc đóng
            </div>
          </figure>

          {items.length > 1 && (
            <button
              type="button"
              className="sc-viewer-nav next"
              aria-label="Ảnh tiếp theo"
              onClick={() => onNav(1)}
            >
              ›
            </button>
          )}
        </div>
      )}
    </div>
  );
}
