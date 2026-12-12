import { processHighResImage } from './mediaStorage';

export const norm = (s: string): string =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd');

export const mulberry = (s: number) => () => {
  s |= 0;
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

export const pad = (n: number): string => String(n).padStart(2, '0');

export const fmtD = (ts: number): string => {
  const d = new Date(ts);
  return `${pad(d.getDate())}.${pad(d.getMonth() + 1)}.${d.getFullYear()}`;
};

export const fmtT = (ts: number): string => {
  const d = new Date(ts);
  return `${pad(d.getHours())}:${pad(d.getMinutes())} · ${fmtD(ts)}`;
};

export const relTime = (ts: number, now = Date.now()): string => {
  const s = Math.max(0, (now - ts) / 1e3);
  if (s < 60) return 'vừa xong';
  if (s < 3600) return `${Math.floor(s / 60)} phút trước`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ trước`;
  if (s < 86400 * 7) return `${Math.floor(s / 86400)} ngày trước`;
  if (s < 86400 * 30) return `${Math.floor(s / (86400 * 7))} tuần trước`;
  if (s < 86400 * 365) return `${Math.floor(s / (86400 * 30))} tháng trước`;
  return `${Math.floor(s / (86400 * 365))} năm trước`;
};

export const cdText = (ts: number, now = Date.now()): string => {
  const d = Math.max(0, ts - now);
  const days = Math.floor(d / 864e5);
  if (days >= 1) return `còn ${days.toLocaleString('vi-VN')} ngày`;
  const h = Math.floor(d / 36e5);
  const m = Math.floor((d % 36e5) / 6e4);
  const s = Math.floor((d % 6e4) / 1e3);
  return `còn ${pad(h)}:${pad(m)}:${pad(s)}`;
};

export const prefersReducedMotion = (): boolean =>
  typeof window !== 'undefined' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ─── Web Audio Synthesized Effects ─── */
let AC: AudioContext | null = null;
let masterGain: GainNode | null = null;
let ambState: { g: GainNode; os: OscillatorNode[] } | null = null;
let soundEnabled = true;

export function setSoundEnabled(on: boolean) {
  soundEnabled = on;
  if (!on) {
    setAmbient(false);
    if (masterGain) masterGain.gain.value = 0;
  } else {
    getAudioCtx();
    if (masterGain) masterGain.gain.value = 0.55;
  }
}

function getAudioCtx(): AudioContext | null {
  if (!soundEnabled) return null;
  try {
    if (!AC) {
      const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      AC = new Ctx();
      masterGain = AC.createGain();
      masterGain.gain.value = 0.55;
      masterGain.connect(AC.destination);
    }
    if (AC.state === 'suspended') {
      void AC.resume();
    }
    return AC;
  } catch {
    return null;
  }
}

function env(g: GainNode, t: number, a: number, peak: number, dur: number) {
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

export const sfx = {
  shutter() {
    const c = getAudioCtx();
    if (!c || !masterGain) return;
    const t = c.currentTime;
    [0, 0.09].forEach((d, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'square';
      o.frequency.setValueAtTime(i ? 900 : 1400, t + d);
      o.frequency.exponentialRampToValueAtTime(180, t + d + 0.04);
      env(g, t + d, 0.004, 0.12, 0.06);
      o.connect(g);
      g.connect(masterGain!);
      o.start(t + d);
      o.stop(t + d + 0.08);
    });
  },
  pop() {
    const c = getAudioCtx();
    if (!c || !masterGain) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(520, t);
    o.frequency.exponentialRampToValueAtTime(920, t + 0.09);
    env(g, t, 0.008, 0.14, 0.14);
    o.connect(g);
    g.connect(masterGain);
    o.start(t);
    o.stop(t + 0.16);
  },
  whoosh() {
    const c = getAudioCtx();
    if (!c || !masterGain) return;
    const t = c.currentTime;
    const len = 0.22;
    const buf = c.createBuffer(1, c.sampleRate * len, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource();
    s.buffer = buf;
    const f = c.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(500, t);
    f.frequency.exponentialRampToValueAtTime(2600, t + len);
    const g = c.createGain();
    env(g, t, 0.02, 0.1, len);
    s.connect(f);
    f.connect(g);
    g.connect(masterGain);
    s.start(t);
  },
  chime() {
    const c = getAudioCtx();
    if (!c || !masterGain) return;
    const t = c.currentTime;
    [660, 990].forEach((freq, i) => {
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      env(g, t + i * 0.11, 0.01, 0.12, 0.5);
      o.connect(g);
      g.connect(masterGain!);
      o.start(t + i * 0.11);
      o.stop(t + i * 0.11 + 0.55);
    });
  },
};

export function setAmbient(on: boolean) {
  if (ambState && AC) {
    try {
      ambState.g.gain.linearRampToValueAtTime(0, AC.currentTime + 0.4);
      const a = ambState;
      setTimeout(() => {
        a.os.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
      }, 500);
    } catch {
      // ignore
    }
    ambState = null;
  }
  if (!on) return;
  const c = getAudioCtx();
  if (!c || !masterGain) return;
  const g = c.createGain();
  g.gain.value = 0;
  g.connect(masterGain);
  g.gain.linearRampToValueAtTime(0.045, c.currentTime + 1.2);
  const os = [110, 164.8, 220, 329.6].map((f, i) => {
    const o = c.createOscillator();
    o.type = i < 2 ? 'sine' : 'triangle';
    o.frequency.value = f;
    o.detune.value = (i - 1.5) * 4;
    const og = c.createGain();
    og.gain.value = i < 2 ? 0.5 : 0.22;
    o.connect(og);
    og.connect(g);
    o.start();
    return o;
  });
  const lfo = c.createOscillator();
  const lg = c.createGain();
  lfo.frequency.value = 0.13;
  lg.gain.value = 0.02;
  lfo.connect(lg);
  lg.connect(g.gain);
  lfo.start();
  os.push(lfo);
  ambState = { g, os };
}

export function launchConfetti(x: number, y: number) {
  if (prefersReducedMotion() || typeof Element === 'undefined' || !Element.prototype.animate) return;
  const container = document.getElementById('confetti');
  if (!container) return;
  const cols = ['#E23B2E', '#F0A32B', '#8656E8', '#1D7FA3', '#D6408B', '#4C8C3F'];
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span');
    s.className = 'cf';
    s.style.left = `${x}px`;
    s.style.top = `${y}px`;
    s.style.background = cols[i % 6];
    container.appendChild(s);
    const dx = (Math.random() - 0.5) * 260;
    const r = Math.random() * 720 - 360;
    s.animate(
      [
        { transform: 'translate(0,0) rotate(0)', opacity: 1 },
        { transform: `translate(${dx * 0.6}px,-130px) rotate(${r * 0.5}deg)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${dx}px,170px) rotate(${r}deg)`, opacity: 0 },
      ],
      { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' },
    ).onfinish = () => s.remove();
  }
}

export async function processImageFile(file: File): Promise<{ blob: Blob; w: number; h: number }> {
  return processHighResImage(file, {
    maxDim: 4096,
    quality: 0.94,
    bgColor: '#ffffff',
    keepIfUnderBytes: 1_200_000,
  });
}

export async function processHeroImageFile(
  file: File,
): Promise<{ blob: Blob; w: number; h: number }> {
  return processHighResImage(file, {
    maxDim: 4096,
    quality: 0.94,
    bgColor: '#1A242D',
    keepIfUnderBytes: 1_400_000,
  });
}
