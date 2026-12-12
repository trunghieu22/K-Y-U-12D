import {
  deleteDoc,
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../firebase';

export const MEDIA_URI_PREFIX = 'media://';
const INLINE_THRESHOLD_CHARS = 620_000;
const CHUNK_SIZE_CHARS = 500_000;
const MAX_CHUNKS = 24;
const MAX_PAYLOAD_BINARY_BYTES = 8_600_000;
const MAX_CONCURRENT_CHUNK_READS = 8;
const MAX_CONCURRENT_CHUNK_WRITES = 4;

const resolvedUrlCache = new Map<string, string>();
const inflightResolves = new Map<string, Promise<string>>();

export type MediaAssetKind = 'photo' | 'avatar' | 'user_avatar' | 'hero' | 'member_gallery';

export function isMediaUri(url?: string | null): boolean {
  return Boolean(url && url.startsWith(MEDIA_URI_PREFIX));
}

export function extractMediaId(url: string): string {
  if (!url.startsWith(MEDIA_URI_PREFIX)) return '';
  return url.slice(MEDIA_URI_PREFIX.length).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
}

export function getCachedMediaUrl(url?: string | null): string {
  if (!url || !isMediaUri(url)) return '';
  return resolvedUrlCache.get(url) || '';
}

export function evictCachedMediaUrl(url?: string | null): void {
  if (!url || !isMediaUri(url)) return;
  const prev = resolvedUrlCache.get(url);
  if (prev && prev.startsWith('blob:')) {
    URL.revokeObjectURL(prev);
  }
  resolvedUrlCache.delete(url);
}

export function isValidImageFile(file: File): boolean {
  if (!file || file.size <= 0 || file.size > 50 * 1024 * 1024) return false;
  if (file.type && file.type.toLowerCase().startsWith('image/')) return true;
  return /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i.test(file.name || '');
}

async function withRetry<T>(fn: () => Promise<T>, attempts = 3, baseDelayMs = 280): Promise<T> {
  let lastErr: unknown;
  for (let i = 0; i < attempts; i++) {
    try {
      return await fn();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) {
        await new Promise((r) => setTimeout(r, baseDelayMs * Math.pow(2, i)));
      }
    }
  }
  throw lastErr;
}

async function runWithConcurrency<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  if (items.length === 0) return [];
  const results = new Array<R>(items.length);
  let cursor = 0;
  const count = Math.min(concurrency, items.length);
  await Promise.all(
    Array.from({ length: count }, async () => {
      while (cursor < items.length) {
        const idx = cursor++;
        results[idx] = await worker(items[idx], idx);
      }
    }),
  );
  return results;
}

export function canvasToHighQualityBlob(
  cv: HTMLCanvasElement,
  quality = 0.94,
  fallbackType: 'image/jpeg' | 'image/png' = 'image/jpeg',
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    cv.toBlob(
      (webpBlob) => {
        if (webpBlob && webpBlob.type === 'image/webp') {
          resolve(webpBlob);
          return;
        }
        cv.toBlob(
          (fallbackBlob) => {
            if (fallbackBlob) resolve(fallbackBlob);
            else reject(new Error('Không thể xuất ảnh từ canvas'));
          },
          fallbackType,
          quality,
        );
      },
      'image/webp',
      quality,
    );
  });
}

async function decodeImageSource(source: Blob): Promise<{
  width: number;
  height: number;
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void;
  cleanup: () => void;
}> {
  const objUrl = URL.createObjectURL(source);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => {
      const el = new Image();
      const to = setTimeout(() => rej(new Error('timeout')), 30000);
      el.onload = () => {
        clearTimeout(to);
        res(el);
      };
      el.onerror = () => {
        clearTimeout(to);
        rej(new Error('decode'));
      };
      el.src = objUrl;
    });
    return {
      width: Math.max(1, img.naturalWidth),
      height: Math.max(1, img.naturalHeight),
      draw: (ctx, w, h) => ctx.drawImage(img, 0, 0, w, h),
      cleanup: () => URL.revokeObjectURL(objUrl),
    };
  } catch (err) {
    URL.revokeObjectURL(objUrl);
    if (typeof createImageBitmap === 'function') {
      const bmp = await createImageBitmap(source);
      return {
        width: Math.max(1, bmp.width),
        height: Math.max(1, bmp.height),
        draw: (ctx, w, h) => ctx.drawImage(bmp, 0, 0, w, h),
        cleanup: () => bmp.close(),
      };
    }
    throw err;
  }
}

export async function processHighResImage(
  source: File | Blob,
  opts?: {
    maxDim?: number;
    quality?: number;
    bgColor?: string;
    keepIfUnderBytes?: number;
  },
): Promise<{ blob: Blob; w: number; h: number }> {
  const maxDim = opts?.maxDim ?? 4096;
  const quality = opts?.quality ?? 0.94;
  const bgColor = opts?.bgColor ?? '#ffffff';
  const keepIfUnderBytes = opts?.keepIfUnderBytes ?? 1_200_000;

  const decoded = await decodeImageSource(source);
  try {
    const nw = decoded.width;
    const nh = decoded.height;
    const isEfficientNative =
      source.type === 'image/webp' || source.type === 'image/jpeg';

    if (
      isEfficientNative &&
      source.size <= keepIfUnderBytes &&
      Math.max(nw, nh) <= maxDim
    ) {
      return { blob: source, w: nw, h: nh };
    }

    const scale = Math.min(1, maxDim / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * scale));
    const h = Math.max(1, Math.round(nh * scale));

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    const cx = cv.getContext('2d');
    if (!cx) throw new Error('Không thể khởi tạo canvas');
    cx.imageSmoothingEnabled = true;
    cx.imageSmoothingQuality = 'high';
    cx.fillStyle = bgColor;
    cx.fillRect(0, 0, w, h);
    decoded.draw(cx, w, h);

    const tryEncode = async (targetMaxDim: number, q: number): Promise<Blob> => {
      if (targetMaxDim >= Math.max(nw, nh) || targetMaxDim === maxDim) {
        return canvasToHighQualityBlob(cv, q, 'image/jpeg');
      }
      const s2 = Math.min(1, targetMaxDim / Math.max(nw, nh));
      const w2 = Math.max(1, Math.round(nw * s2));
      const h2 = Math.max(1, Math.round(nh * s2));
      const c2 = document.createElement('canvas');
      c2.width = w2;
      c2.height = h2;
      const x2 = c2.getContext('2d');
      if (!x2) return blob;
      x2.imageSmoothingEnabled = true;
      x2.imageSmoothingQuality = 'high';
      x2.fillStyle = bgColor;
      x2.fillRect(0, 0, w2, h2);
      decoded.draw(x2, w2, h2);
      return canvasToHighQualityBlob(c2, q, 'image/jpeg');
    };

    let finalW = w;
    let finalH = h;
    let blob = await canvasToHighQualityBlob(cv, quality, 'image/jpeg');

    // Keep full 4K resolution first, only stepping quality down if needed to fit MAX_CHUNKS
    const fallbackSteps: Array<[number, number]> = [
      [maxDim, 0.88],
      [maxDim, 0.82],
      [maxDim, 0.75],
      [Math.min(maxDim, 3840), 0.78],
      [Math.min(maxDim, 2880), 0.80],
      [Math.min(maxDim, 2160), 0.78],
    ];
    for (const [stepDim, stepQ] of fallbackSteps) {
      if (blob.size <= MAX_PAYLOAD_BINARY_BYTES) break;
      blob = await tryEncode(stepDim, stepQ);
      const nextScale = Math.min(1, stepDim / Math.max(nw, nh));
      finalW = Math.max(1, Math.round(nw * nextScale));
      finalH = Math.max(1, Math.round(nh * nextScale));
    }
    return { blob, w: finalW, h: finalH };
  } finally {
    decoded.cleanup();
  }
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Không thể đọc dữ liệu ảnh'));
    };
    reader.onerror = () => reject(new Error('Không thể đọc dữ liệu ảnh'));
    reader.readAsDataURL(blob);
  });
}

function dataUrlToBlob(dataUrl: string, fallbackMime = 'image/webp'): Blob {
  const commaIdx = dataUrl.indexOf(',');
  let mime = fallbackMime;
  let rawBase64 = dataUrl;
  if (commaIdx !== -1) {
    const header = dataUrl.slice(0, commaIdx);
    rawBase64 = dataUrl.slice(commaIdx + 1);
    const mimeMatch = header.match(/data:([^;]+);base64/i);
    if (mimeMatch?.[1]) mime = mimeMatch[1];
  }
  const cleanBase64 = rawBase64.replace(/\s+/g, '');
  const binary = atob(cleanBase64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function saveMediaAsset(params: {
  id: string;
  kind: MediaAssetKind;
  ownerUid: string;
  blob: Blob;
  w: number;
  h: number;
}): Promise<string> {
  const safeId = params.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 80);
  if (!safeId) throw new Error('Mã ảnh không hợp lệ');

  const dataUrl = await blobToDataUrl(params.blob);
  const mimeType = (params.blob.type || 'image/webp').slice(0, 64);
  const parentRef = doc(db, 'mediaAssets', safeId);

  if (dataUrl.length <= INLINE_THRESHOLD_CHARS) {
    await withRetry(() =>
      setDoc(parentRef, {
        id: safeId,
        kind: params.kind,
        mimeType,
        w: Math.max(1, Math.round(params.w)),
        h: Math.max(1, Math.round(params.h)),
        chunkCount: 0,
        inlineData: dataUrl,
        isPublic: true,
        authorUid: params.ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );
  } else {
    const chunks: string[] = [];
    for (let i = 0; i < dataUrl.length; i += CHUNK_SIZE_CHARS) {
      chunks.push(dataUrl.slice(i, i + CHUNK_SIZE_CHARS));
    }
    if (chunks.length > MAX_CHUNKS) {
      throw new Error('Ảnh quá lớn sau khi nén 4K — thử chọn ảnh nhẹ hơn dưới 50MB.');
    }

    await withRetry(() =>
      setDoc(parentRef, {
        id: safeId,
        kind: params.kind,
        mimeType,
        w: Math.max(1, Math.round(params.w)),
        h: Math.max(1, Math.round(params.h)),
        chunkCount: chunks.length,
        inlineData: '',
        isPublic: true,
        authorUid: params.ownerUid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }),
    );

    try {
      await runWithConcurrency(chunks, MAX_CONCURRENT_CHUNK_WRITES, (chunkData, idx) =>
        withRetry(() =>
          setDoc(doc(db, 'mediaAssets', safeId, 'chunks', String(idx)), {
            assetId: safeId,
            chunkIndex: String(idx),
            data: chunkData,
            isPublic: true,
            authorUid: params.ownerUid,
            createdAt: serverTimestamp(),
          }),
        ),
      );
    } catch (err) {
      try {
        await deleteDoc(parentRef);
      } catch {
        // ignore cleanup failure
      }
      throw err;
    }
  }

  const mediaUri = `${MEDIA_URI_PREFIX}${safeId}`;
  const prev = resolvedUrlCache.get(mediaUri);
  if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
  const objUrl = URL.createObjectURL(params.blob);
  resolvedUrlCache.set(mediaUri, objUrl);
  return mediaUri;
}

export async function resolveMediaUrl(url: string): Promise<string> {
  if (!url) return '';
  if (!isMediaUri(url)) return url;

  const cached = resolvedUrlCache.get(url);
  if (cached) return cached;

  const existingPromise = inflightResolves.get(url);
  if (existingPromise) return existingPromise;

  const assetId = extractMediaId(url);
  if (!assetId) return '';

  const promise = (async () => {
    const parentSnap = await withRetry(() => getDoc(doc(db, 'mediaAssets', assetId)), 3, 300);
    if (!parentSnap.exists()) {
      throw new Error(`Không tìm thấy media asset ${assetId}`);
    }
    const meta = parentSnap.data() as {
      chunkCount?: number;
      inlineData?: string;
      mimeType?: string;
    };

    let dataUrl = '';
    const chunkCount = Number(meta.chunkCount) || 0;
    if (chunkCount === 0 && typeof meta.inlineData === 'string' && meta.inlineData) {
      dataUrl = meta.inlineData;
    } else if (chunkCount > 0 && chunkCount <= MAX_CHUNKS) {
      const indices = Array.from({ length: chunkCount }, (_, i) => i);
      const snaps = await runWithConcurrency(indices, MAX_CONCURRENT_CHUNK_READS, (idx) =>
        withRetry(() => getDoc(doc(db, 'mediaAssets', assetId, 'chunks', String(idx))), 3, 300),
      );
      dataUrl = snaps
        .map((s) => {
          if (!s.exists()) throw new Error(`Thiếu phân đoạn ảnh ${assetId}/${s.id}`);
          return String((s.data() as { data?: string }).data || '');
        })
        .join('');
    } else {
      throw new Error(`Dữ liệu ảnh không hợp lệ (${assetId})`);
    }

    const blob = dataUrlToBlob(dataUrl, meta.mimeType || 'image/webp');
    const objUrl = URL.createObjectURL(blob);
    resolvedUrlCache.set(url, objUrl);
    return objUrl;
  })();

  inflightResolves.set(url, promise);
  try {
    return await promise;
  } finally {
    inflightResolves.delete(url);
  }
}

export async function deleteMediaAsset(url?: string | null): Promise<void> {
  if (!url || !isMediaUri(url)) return;
  const assetId = extractMediaId(url);
  if (!assetId) return;

  evictCachedMediaUrl(url);

  try {
    const parentRef = doc(db, 'mediaAssets', assetId);
    const snap = await getDoc(parentRef);
    if (snap.exists()) {
      const chunkCount = Math.min(
        MAX_CHUNKS,
        Number((snap.data() as { chunkCount?: number }).chunkCount) || 0,
      );
      if (chunkCount > 0) {
        await runWithConcurrency(
          Array.from({ length: chunkCount }, (_, i) => i),
          MAX_CONCURRENT_CHUNK_WRITES,
          (i) =>
            deleteDoc(doc(db, 'mediaAssets', assetId, 'chunks', String(i))).catch(() => undefined),
        );
      }
      await deleteDoc(parentRef);
    }
  } catch {
    // Best-effort cleanup
  }
}
