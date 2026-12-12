import { mulberry } from '../utils/soundAndEffects';

export type AlbumName = 'Kỷ yếu' | 'Đồng phục' | 'Đời thường' | '20/10' | '19/11';

export const ALBUMS: Record<AlbumName, string> = {
  'Kỷ yếu': '#F0A32B',
  'Đồng phục': '#1D7FA3',
  'Đời thường': '#4C8C3F',
  '20/10': '#D6408B',
  '19/11': '#8656E8',
};

export const ALBUM_LIST: AlbumName[] = ['20/10', '19/11', 'Kỷ yếu', 'Đồng phục', 'Đời thường'];

export const HEART_PATH =
  'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

export const LOGO_DATA_URL =
  'data:image/png;base64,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';

function uri(w: number, h: number, body: string): string {
  const defs = `<defs><radialGradient id='vg' cx='.5' cy='.42' r='.8'><stop offset='.62' stop-color='rgba(0,0,0,0)'/><stop offset='1' stop-color='rgba(43,20,10,.3)'/></radialGradient><linearGradient id='lk' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='rgba(255,205,110,.4)'/><stop offset='.4' stop-color='rgba(255,205,110,0)'/></linearGradient></defs>`;
  const over = `<rect width='${w}' height='${h}' fill='url(#lk)'/><rect width='${w}' height='${h}' fill='url(#vg)'/>`;
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      `<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}' viewBox='0 0 ${w} ${h}'>${defs}${body}${over}</svg>`,
    )
  );
}

const sky = (id: string, stops: [number, string][]) =>
  `<linearGradient id='${id}' x1='0' y1='0' x2='0' y2='1'>${stops
    .map((s) => `<stop offset='${s[0]}' stop-color='${s[1]}'/>`)
    .join('')}</linearGradient>`;

function petals(r: () => number, n: number, w: number, _h: number, y0: number, y1: number) {
  let s = '';
  for (let i = 0; i < n; i++) {
    s += `<ellipse cx='${(r() * w) | 0}' cy='${(y0 + r() * (y1 - y0)) | 0}' rx='${4 + r() * 4}' ry='${2.5 + r() * 2.5}' fill='${['#E23B2E', '#C0271B', '#F06A3C'][(r() * 3) | 0]}' opacity='${0.5 + r() * 0.4}' transform='rotate(${(r() * 360) | 0} 400 500)'/>`;
  }
  return s;
}

export type SceneKey =
  | 'phuong'
  | 'aodai'
  | 'dahoi'
  | 'hoanghon'
  | 'bangden'
  | 'cuaso'
  | 'sanbong'
  | 'cantin'
  | 'tungmu';

export const SCENES: Record<SceneKey, (seed: number) => { w: number; h: number; src: string }> = {
  phuong(seed) {
    const r = mulberry(seed);
    let can = '';
    for (let i = 0; i < 24; i++) {
      const a = r() * Math.PI * 2;
      const d = r() * 150;
      can += `<circle cx='${(310 + Math.cos(a) * d * 1.25) | 0}' cy='${(330 + Math.sin(a) * d * 0.75) | 0}' r='${(26 + r() * 40) | 0}' fill='${['#E23B2E', '#C0271B', '#F06A3C', '#B3271E'][(r() * 4) | 0]}'/>`;
    }
    return {
      w: 800,
      h: 1000,
      src: uri(
        800,
        1000,
        `<defs>${sky('s', [
          [0, '#FFE9C4'],
          [0.55, '#FFC98F'],
          [1, '#F49E6B'],
        ])}</defs><rect width='800' height='1000' fill='url(#s)'/><circle cx='570' cy='230' r='120' fill='#FFF3D6' opacity='.9'/><rect x='0' y='560' width='800' height='190' fill='#C4552E' opacity='.32'/><g fill='#FFE1B0' opacity='.5'>${[0, 1, 2, 3, 4, 5]
          .map((i) => `<rect x='${40 + i * 130}' y='595' width='58' height='44'/>`)
          .join('')}</g><rect y='740' width='800' height='260' fill='#E8875A'/><path d='M330 1000 Q322 700 300 430 M310 560 Q380 500 420 470' stroke='#5A2E1E' stroke-width='30' fill='none' stroke-linecap='round'/>${can}${petals(r, 12, 800, 1000, 620, 980)}<rect x='560' y='840' width='150' height='14' rx='6' fill='#7A3A22'/><rect x='575' y='854' width='12' height='60' fill='#7A3A22'/><rect x='684' y='854' width='12' height='60' fill='#7A3A22'/>`,
      ),
    };
  },
  aodai(seed) {
    const r = mulberry(seed);
    const fig = (x: number) =>
      `<ellipse cx='${x}' cy='948' rx='68' ry='14' fill='#C77F3F' opacity='.4'/><path d='M${x - 46} 940 L${x - 14} 610 Q${x} 594 ${x + 14} 610 L${x + 46} 940 Q${x} 954 ${x - 46} 940 Z' fill='#FFFDF7'/><path d='M${x + 8} 640 L${x + 34} 930 L${x + 16} 936 Z' fill='#EFE3CE'/><circle cx='${x}' cy='574' r='23' fill='#E8B48C'/><path d='M${x - 23} 566 Q${x} 538 ${x + 23} 566 L${x + 20} 596 Q${x} 584 ${x - 20} 596 Z' fill='#2A2320'/>`;
    return {
      w: 800,
      h: 1000,
      src: uri(
        800,
        1000,
        `<defs>${sky('s', [
          [0, '#FFF6E3'],
          [1, '#FFD9A0'],
        ])}</defs><rect width='800' height='1000' fill='url(#s)'/><circle cx='400' cy='300' r='168' fill='#FFCF6E'/><circle cx='400' cy='300' r='210' fill='#FFCF6E' opacity='.3'/><rect y='700' width='800' height='300' fill='#E9B36B'/><rect y='700' width='800' height='16' fill='#D9A05B'/>${fig(210)}${fig(400)}${fig(590)}<path d='M556 552 Q590 522 624 552 L610 560 Q590 542 570 560 Z' fill='#E9D9A8'/>${petals(r, 8, 800, 1000, 760, 970)}`,
      ),
    };
  },
  dahoi(seed) {
    const r = mulberry(seed);
    let bk = '';
    let bl = '';
    for (let i = 0; i < 14; i++) {
      bk += `<circle cx='${(r() * 800) | 0}' cy='${(r() * 760) | 0}' r='${(10 + r() * 30) | 0}' fill='${['#8656E8', '#D6408B', '#F0A32B'][(r() * 3) | 0]}' opacity='${0.12 + r() * 0.14}'/>`;
    }
    for (let i = 0; i < 9; i++) {
      const x = 60 + i * 85;
      const y = 90 + Math.sin(i * 1.1) * 34;
      bl += `<circle cx='${x}' cy='${y}' r='13' fill='#FFD98F' opacity='.28'/><circle cx='${x}' cy='${y}' r='5.5' fill='#FFD98F'/>`;
    }
    const dancer = (x: number, f: number) =>
      `<circle cx='${x}' cy='716' r='20' fill='#12101E'/><path d='M${x - 24} 900 Q${x - 20} 770 ${x} 742 Q${x + 20} 770 ${x + 24} 900 Z' fill='#12101E'/><path d='M${x - 14} 762 Q${x - 44} ${720 - f} ${x - 52} ${688 - f} M${x + 14} 762 Q${x + 46} ${724 - f} ${x + 58} ${694 - f}' stroke='#12101E' stroke-width='13' fill='none' stroke-linecap='round'/>`;
    return {
      w: 800,
      h: 1000,
      src: uri(
        800,
        1000,
        `<defs>${sky('s', [
          [0, '#1A1430'],
          [1, '#2A1B4A'],
        ])}</defs><rect width='800' height='1000' fill='url(#s)'/><path d='M0 0 L260 780 L120 780 Z' fill='#F0A32B' opacity='.12'/><path d='M800 0 L560 780 L700 780 Z' fill='#D6408B' opacity='.12'/>${bk}<path d='M20 78 Q220 140 420 92 T790 96' stroke='#4A3B6B' stroke-width='3' fill='none'/>${bl}<rect y='780' width='800' height='220' fill='#241B3E'/><g stroke='#8656E8' opacity='.3'>${[0, 1, 2, 3]
          .map((i) => `<line x1='${100 + i * 180}' y1='800' x2='${60 + i * 180}' y2='1000' stroke-width='2'/>`)
          .join('')}</g>${dancer(250, 10)}${dancer(420, 34)}${dancer(580, 16)}<g fill='#FFE9B0'>${[0, 1, 2, 3, 4]
          .map(
            (i) =>
              `<path d='M${120 + i * 140} ${300 + (i % 3) * 90} l4 10 10 4 -10 4 -4 10 -4 -10 -10 -4 10 -4 z' opacity='.8'/>`,
          )
          .join('')}</g>`,
      ),
    };
  },
  hoanghon(seed) {
    const r = mulberry(seed);
    return {
      w: 900,
      h: 600,
      src: uri(
        900,
        600,
        `<defs>${sky('s', [
          [0, '#6E4BD8'],
          [0.35, '#C4457E'],
          [0.68, '#F0703C'],
          [1, '#FFC66E'],
        ])}</defs><rect width='900' height='600' fill='url(#s)'/><circle cx='620' cy='430' r='74' fill='#FFE9B0'/><rect y='430' width='900' height='170' fill='#3A2C3E'/><path d='M120 430 V330 H300 V430 M120 348 H300' stroke='#241B2E' stroke-width='9' fill='none'/><g fill='#241B2E'><circle cx='620' cy='470' r='16'/><rect x='602' y='484' width='36' height='42' rx='12'/><circle cx='668' cy='476' r='15'/><rect x='652' y='489' width='33' height='38' rx='11'/></g><g stroke='#241B2E' stroke-width='3' fill='none' opacity='.8'>${[0, 1, 2, 3]
          .map((i) => `<path d='M${180 + i * 150} ${90 + (i % 2) * 50} q10 -12 20 0 q10 -12 20 0'/>`)
          .join('')}</g><g stroke='#4A3A50' stroke-width='2'>${Array.from(
          { length: 18 },
          () =>
            `<line x1='${(r() * 900) | 0}' y1='${(540 + r() * 50) | 0}' x2='${(r() * 900) | 0}' y2='${(520 + r() * 40) | 0}' opacity='.5'/>`,
        ).join('')}</g>`,
      ),
    };
  },
  bangden() {
    return {
      w: 800,
      h: 800,
      src: uri(
        800,
        800,
        `<rect width='800' height='800' fill='#8A5A33'/><rect x='34' y='34' width='732' height='690' rx='8' fill='#2F4A3A'/><ellipse cx='400' cy='360' rx='330' ry='230' fill='#3A5A48' opacity='.5'/><g fill='#F6F1E4' font-family='"Comic Sans MS","Segoe Print",cursive' text-anchor='middle'><text x='400' y='330' font-size='150' transform='rotate(-2 400 300)' opacity='.93'>12D</text><text x='400' y='430' font-size='52' opacity='.85'>mãi đỉnh ✶</text><text x='400' y='560' font-size='34' opacity='.6'>2026 – 2027</text></g><path d='M600 180 c-14 -22 -46 -12 -46 12 c0 20 26 32 46 46 c20 -14 46 -26 46 -46 c0 -24 -32 -34 -46 -12 z' fill='none' stroke='#F6A5A0' stroke-width='5' opacity='.8'/><circle cx='170' cy='170' r='30' fill='none' stroke='#FFE9B0' stroke-width='4' opacity='.7'/><g stroke='#FFE9B0' stroke-width='3' opacity='.7'>${[0, 1, 2, 3, 4, 5]
          .map(
            (i) =>
              `<line x1='170' y1='170' x2='${170 + 52 * Math.cos(i * 1.05)}' y2='${170 + 52 * Math.sin(i * 1.05)}'/>`,
          )
          .join('')}</g><g fill='#F6F1E4' opacity='.09'>${[0, 1, 2]
          .map((i) => `<ellipse cx='${200 + i * 180}' cy='640' rx='90' ry='16'/>`)
          .join('')}</g><rect x='34' y='724' width='732' height='26' fill='#6B4226'/><rect x='90' y='714' width='60' height='12' rx='5' fill='#F6F1E4'/><rect x='170' y='714' width='44' height='12' rx='5' fill='#FFE9B0'/><rect x='560' y='702' width='90' height='24' rx='4' fill='#5C4632'/>`,
      ),
    };
  },
  cuaso(seed) {
    const r = mulberry(seed);
    let rain = '';
    for (let i = 0; i < 26; i++) {
      const x = 170 + r() * 460;
      const y = 140 + r() * 400;
      rain += `<line x1='${x}' y1='${y}' x2='${x - 9}' y2='${y + 26}' stroke='#DCE9F2' stroke-width='2.5' opacity='${0.3 + r() * 0.4}'/>`;
    }
    return {
      w: 800,
      h: 800,
      src: uri(
        800,
        800,
        `<defs>${sky('s', [
          [0, '#7FA8C9'],
          [1, '#4E7A9E'],
        ])}</defs><rect width='800' height='800' fill='#F2E7D2'/><rect x='140' y='110' width='520' height='470' fill='url(#s)'/><ellipse cx='300' cy='430' rx='120' ry='90' fill='#3E6E58' opacity='.55'/>${rain}<rect x='140' y='110' width='520' height='470' fill='none' stroke='#8A5A33' stroke-width='22'/><line x1='400' y1='120' x2='400' y2='570' stroke='#8A5A33' stroke-width='14'/><line x1='150' y1='345' x2='650' y2='345' stroke='#8A5A33' stroke-width='14'/><rect x='110' y='580' width='580' height='30' rx='6' fill='#A9744A'/><path d='M210 580 l14 -46 h44 l14 46 z' fill='#C96A3B'/><path d='M246 534 q-30 -40 -8 -74 q20 26 12 74 q26 -44 52 -46 q-8 36 -44 48' fill='#4C8C3F'/><g transform='rotate(-6 480 560)'><rect x='420' y='536' width='130' height='58' rx='5' fill='#FFFDF7'/><g stroke='#B9C2D8' stroke-width='3'>${[0, 1, 2]
          .map((i) => `<line x1='434' y1='${552 + i * 14}' x2='536' y2='${552 + i * 14}'/>`)
          .join('')}</g></g><circle cx='620' cy='556' r='22' fill='#F0A32B'/><path d='M614 528 q-8 -14 4 -24 M628 528 q8 -14 -2 -26' stroke='#C9B586' stroke-width='4' fill='none'/><circle cx='680' cy='120' r='150' fill='#FFD98F' opacity='.25'/>`,
      ),
    };
  },
  sanbong() {
    return {
      w: 900,
      h: 600,
      src: uri(
        900,
        600,
        `<defs>${sky('s', [
          [0, '#178585'],
          [1, '#0F6B6B'],
        ])}</defs><rect width='900' height='600' fill='url(#s)'/><circle cx='790' cy='90' r='46' fill='#F0A32B' opacity='.85'/><g stroke='#FFF6E3' stroke-width='3' fill='none' opacity='.85'><rect x='30' y='40' width='840' height='520' rx='8'/><line x1='450' y1='40' x2='450' y2='560'/><circle cx='450' cy='300' r='70'/><path d='M30 180 h130 a120 120 0 0 1 0 240 H30'/></g><rect x='96' y='120' width='12' height='300' fill='#2A2320'/><rect x='60' y='96' width='96' height='64' rx='6' fill='#FFF6E3' stroke='#2A2320' stroke-width='5'/><ellipse cx='128' cy='168' rx='30' ry='9' fill='none' stroke='#E23B2E' stroke-width='6'/><g stroke='#E8E0CE' stroke-width='2' opacity='.8'>${[0, 1, 2, 3]
          .map((i) => `<path d='M${104 + i * 16} 172 q${4 - i * 2} 26 ${i * 3 - 4} 44'/>`)
          .join('')}</g><circle cx='600' cy='170' r='26' fill='#F0703C'/><path d='M578 158 q22 14 44 0 M600 146 v48' stroke='#9E4A1E' stroke-width='3' fill='none'/><path d='M600 200 Q560 320 460 350' stroke='#FFE9B0' stroke-width='3' stroke-dasharray='4 10' fill='none'/><g fill='#1E2A28'><circle cx='470' cy='330' r='19'/><path d='M450 470 Q448 380 470 352 Q494 380 492 470 Z'/><path d='M462 366 Q430 330 418 296 M480 366 Q510 340 526 312' stroke='#1E2A28' stroke-width='12' fill='none' stroke-linecap='round'/></g>`,
      ),
    };
  },
  cantin() {
    return {
      w: 900,
      h: 600,
      src: uri(
        900,
        600,
        `<rect width='900' height='600' fill='#F7E7C8'/><rect y='420' width='900' height='180' fill='#D9A96B'/><rect x='60' y='90' width='300' height='190' rx='10' fill='#2F4A3A'/><g fill='#F6F1E4' font-family='"Comic Sans MS","Segoe Print",cursive'><text x='210' y='150' font-size='34' text-anchor='middle'>MENU 10K</text><text x='210' y='200' font-size='24' text-anchor='middle' opacity='.8'>trà sữa · bánh tráng</text><text x='210' y='240' font-size='24' text-anchor='middle' opacity='.8'>nem chua rán ✶</text></g><rect x='430' y='150' width='420' height='130' rx='10' fill='#C96A3B'/><rect x='430' y='270' width='420' height='20' fill='#A9502B'/><g><rect x='480' y='96' width='34' height='58' rx='6' fill='#FFFDF7'/><rect x='484' y='104' width='26' height='24' fill='#E8B48C'/><line x1='497' y1='72' x2='497' y2='100' stroke='#E23B2E' stroke-width='5'/><rect x='560' y='96' width='34' height='58' rx='6' fill='#FFFDF7'/><rect x='564' y='104' width='26' height='24' fill='#C4457E'/><line x1='577' y1='72' x2='577' y2='100' stroke='#F0A32B' stroke-width='5'/><circle cx='700' cy='124' r='30' fill='#FFE9B0'/><circle cx='700' cy='124' r='22' fill='#F5D08A'/></g><g fill='#8A5A33'><circle cx='250' cy='470' r='42'/><rect x='236' y='500' width='28' height='70'/><circle cx='450' cy='480' r='42'/><rect x='436' y='510' width='28' height='66'/><circle cx='650' cy='470' r='42'/><rect x='636' y='500' width='28' height='70'/></g><ellipse cx='450' cy='456' rx='30' ry='10' fill='#FFFDF7'/><path d='M436 448 q14 -18 28 0' stroke='#E23B2E' stroke-width='5' fill='none'/>`,
      ),
    };
  },
  tungmu(seed) {
    const r = mulberry(seed);
    let cf = '';
    let caps = '';
    for (let i = 0; i < 26; i++) {
      cf += `<rect x='${(r() * 800) | 0}' y='${(r() * 520) | 0}' width='9' height='13' rx='2' fill='${['#E23B2E', '#F0A32B', '#8656E8', '#1D7FA3', '#D6408B', '#4C8C3F'][(r() * 6) | 0]}' transform='rotate(${(r() * 360) | 0} 400 300)' opacity='.85'/>`;
    }
    for (let i = 0; i < 5; i++) {
      const x = 120 + i * 140;
      const y = 110 + (i % 3) * 90;
      const a = (r() * 50 - 25) | 0;
      caps += `<g transform='rotate(${a} ${x} ${y})'><path d='M${x - 52} ${y} L${x} ${y - 24} L${x + 52} ${y} L${x} ${y + 24} Z' fill='#2A2320'/><rect x='${x - 16}' y='${y + 8}' width='32' height='16' rx='4' fill='#1C1815'/><circle cx='${x}' cy='${y}' r='5' fill='#F0A32B'/><path d='M${x} ${y} q40 10 44 44' stroke='#F0A32B' stroke-width='4' fill='none'/><circle cx='${x + 44}' cy='${y + 48}' r='6' fill='#F0A32B'/></g>`;
    }
    const arms = (x: number) =>
      `<circle cx='${x}' cy='700' r='26' fill='#2A2320'/><path d='M${x - 34} 800 Q${x - 30} 736 ${x} 728 Q${x + 30} 736 ${x + 34} 800 Z' fill='#2A2320'/><path d='M${x - 20} 742 Q${x - 52} 690 ${x - 58} 640 M${x + 20} 742 Q${x + 52} 690 ${x + 58} 640' stroke='#2A2320' stroke-width='15' fill='none' stroke-linecap='round'/>`;
    return {
      w: 800,
      h: 800,
      src: uri(
        800,
        800,
        `<defs>${sky('s', [
          [0, '#DFF0EA'],
          [1, '#FFF3D9'],
        ])}</defs><rect width='800' height='800' fill='url(#s)'/><circle cx='400' cy='430' r='210' fill='#FFE9B0' opacity='.5'/>${cf}${caps}${arms(200)}${arms(400)}${arms(600)}<rect y='780' width='800' height='20' fill='#E9B36B'/>`,
      ),
    };
  },
};

export interface AvatarSpec {
  s: number;
  h: number;
  k: number;
  c: string;
  o: 'ao' | 'vest';
  g: number;
  e: number;
}

export function generateAvatarSvg(o: AvatarSpec): string {
  const skins = ['#F6C9A0', '#E8B48C', '#D9A06B'];
  const hcs = ['#2A2320', '#4A3226', '#1C1C24', '#6B4226'];
  const sk = skins[o.s];
  const hc = hcs[o.h];
  const hairs = [
    `<path d='M58 96 Q56 50 100 48 Q144 50 142 96 L138 96 Q138 70 100 66 Q62 70 62 96 Z' fill='${hc}'/>`,
    `<path d='M58 90 Q56 48 100 46 Q144 48 142 90 L142 128 Q136 134 130 128 L130 86 Q120 70 100 68 Q80 70 70 86 L70 128 Q64 134 58 128 Z' fill='${hc}'/>`,
    `<path d='M58 90 Q56 46 100 44 Q144 46 142 90 L146 168 Q138 176 130 168 L128 88 Q118 68 100 66 Q82 68 72 88 L70 168 Q62 176 54 168 Z' fill='${hc}'/>`,
    `<path d='M58 96 Q56 50 100 48 Q144 50 142 96 L138 96 Q138 70 100 66 Q62 70 62 96 Z' fill='${hc}'/><circle cx='100' cy='44' r='15' fill='${hc}'/>`,
    `<g fill='${hc}'><circle cx='68' cy='74' r='16'/><circle cx='84' cy='60' r='17'/><circle cx='102' cy='54' r='18'/><circle cx='120' cy='60' r='17'/><circle cx='134' cy='74' r='16'/><circle cx='60' cy='90' r='12'/><circle cx='140' cy='90' r='12'/></g>`,
  ];
  const outfit =
    o.o === 'vest'
      ? `<path d='M30 205 Q100 142 170 205 L170 210 L30 210 Z' fill='${o.c}'/><path d='M86 158 L100 178 L114 158 L100 166 Z' fill='#FFFDF7'/>`
      : `<path d='M30 205 Q100 142 170 205 L170 210 L30 210 Z' fill='#FFFDF7'/><path d='M92 152 Q100 162 108 152 L108 166 Q100 174 92 166 Z' fill='#F0E6D2'/>`;
  const gl = o.g
    ? `<g fill='none' stroke='#2A2320' stroke-width='2.5'><circle cx='85' cy='100' r='10'/><circle cx='115' cy='100' r='10'/><line x1='95' y1='100' x2='105' y2='100'/></g>`
    : '';
  const ear = o.e
    ? `<circle cx='60' cy='110' r='3' fill='#F0A32B'/><circle cx='140' cy='110' r='3' fill='#F0A32B'/>`
    : '';
  return uri(
    200,
    200,
    `<defs><radialGradient id='b' cx='.5' cy='.35' r='.9'><stop offset='0' stop-color='${o.c}' stop-opacity='.55'/><stop offset='1' stop-color='${o.c}'/></radialGradient></defs><rect width='200' height='200' fill='url(#b)'/><g fill='#FFF6E3' opacity='.7'><path d='M30 40 l3 7 7 3 -7 3 -3 7 -3 -7 -7 -3 7 -3 z'/><path d='M168 60 l2.5 6 6 2.5 -6 2.5 -2.5 6 -2.5 -6 -6 -2.5 6 -2.5 z'/></g>${outfit}<rect x='92' y='126' width='16' height='30' rx='7' fill='${sk}'/><circle cx='60' cy='98' r='7' fill='${sk}'/><circle cx='140' cy='98' r='7' fill='${sk}'/>${ear}<circle cx='100' cy='96' r='40' fill='${sk}'/>${hairs[o.k]}<circle cx='85' cy='100' r='3.6' fill='#2A2320'/><circle cx='115' cy='100' r='3.6' fill='#2A2320'/>${gl}<path d='M79 88 q6 -5 12 -2 M109 86 q6 -3 12 2' stroke='#2A2320' stroke-width='2.5' fill='none' stroke-linecap='round'/><circle cx='78' cy='112' r='6' fill='#F08A6B' opacity='.35'/><circle cx='122' cy='112' r='6' fill='#F08A6B' opacity='.35'/><path d='M88 116 Q100 126 112 116' stroke='#2A2320' stroke-width='3' fill='none' stroke-linecap='round'/>`,
  );
}

const D = (s: string) => new Date(s).getTime();

export interface SeedPhotoDef {
  id: string;
  sc: SceneKey;
  sd: number;
  cap: string;
  album: AlbumName;
  loc: string;
  ts: number;
  tags: string[];
  loves: number;
}

export interface PhotoItem {
  id: string;
  src: string;
  url: string;
  w: number;
  h: number;
  cap: string;
  album: AlbumName;
  loc: string;
  ts: number;
  tags: string[];
  baseLoves: number;
  lovesCount: number;
  seed: boolean;
  seedScene: string;
  seedNum: number;
  isHidden: boolean;
  authorUid: string;
  authorName: string;
  authorAvatar?: string;
  inFirestore: boolean;
}

export const SEED_PHOTOS: SeedPhotoDef[] = [
  { id: 'p-aodai', sc: 'aodai', sd: 11, cap: 'Áo dài trắng hành lang B — nắng 7 giờ sáng', album: 'Kỷ yếu', loc: 'Hành lang', ts: D('2026-11-21T07:30:00'), tags: ['áo dài', 'nắng', 'hành lang'], loves: 41 },
  { id: 'p-phuong', sc: 'phuong', sd: 22, cap: 'Gốc phượng già — nhân chứng mọi vụ trốn tiết', album: 'Kỷ yếu', loc: 'Gốc phượng', ts: D('2026-11-21T13:20:00'), tags: ['phượng', 'sân trường'], loves: 36 },
  { id: 'p-dahoi', sc: 'dahoi', sd: 33, cap: 'Đêm 19/11 — đèn tắt mà tụi mình còn sáng', album: '19/11', loc: 'Hội trường', ts: D('2026-11-19T20:40:00'), tags: ['19/11', 'ánh đèn', 'nhảy'], loves: 48 },
  { id: 'p-hoanghon', sc: 'hoanghon', sd: 44, cap: 'Hoàng hôn sân bóng, phút cuối trước khi nắng tắt', album: 'Kỷ yếu', loc: 'Sân bóng', ts: D('2026-11-21T16:50:00'), tags: ['hoàng hôn', 'sân bóng'], loves: 33 },
  { id: 'p-bangden', sc: 'bangden', sd: 55, cap: 'Bảng đen lớp mình — dòng phấn cuối chưa ai xóa', album: 'Đời thường', loc: 'Lớp 12D', ts: D('2026-12-04T09:10:00'), tags: ['bảng', 'phấn', 'lớp học'], loves: 29 },
  { id: 'p-cuaso', sc: 'cuaso', sd: 66, cap: 'Mưa qua ô cửa dãy B — chỗ ngồi của Nhi «ngăn bàn»', album: 'Đời thường', loc: 'Lớp 12D', ts: D('2026-11-20T14:05:00'), tags: ['mưa', 'cửa sổ'], loves: 22 },
  { id: 'p-sanbong', sc: 'sanbong', sd: 77, cap: 'Cú sút để đời của Dũng — bóng vào lưới, tim vào tim', album: 'Đồng phục', loc: 'Sân bóng', ts: D('2026-11-21T10:30:00'), tags: ['bóng', 'thể dục', 'đồng phục'], loves: 27 },
  { id: 'p-cantin', sc: 'cantin', sd: 88, cap: 'Căn tin 10k — nơi tình bạn tính bằng ly trà sữa', album: 'Đời thường', loc: 'Căn tin', ts: D('2026-12-05T09:45:00'), tags: ['căn tin', 'trà sữa', 'ăn vặt'], loves: 31 },
  { id: 'p-tungmu', sc: 'tungmu', sd: 99, cap: 'Concept tung mũ dưới gốc phượng — hẹn 31.05.2027', album: 'Đồng phục', loc: 'Gốc phượng', ts: D('2026-11-21T15:10:00'), tags: ['tung mũ', 'tốt nghiệp', 'phượng'], loves: 38 },
  { id: 'p-phuong2', sc: 'phuong', sd: 123, cap: 'Hoa phượng rơi đầy vai áo — góc máy của Linh «ống kính»', album: 'Kỷ yếu', loc: 'Gốc phượng', ts: D('2026-11-21T13:45:00'), tags: ['phượng', 'hậu trường'], loves: 19 },
  { id: 'p-aodai2', sc: 'aodai', sd: 321, cap: 'Ba tà áo dài, một trời nắng — ảnh chưa qua chỉnh sửa', album: 'Kỷ yếu', loc: 'Hành lang', ts: D('2026-11-21T08:05:00'), tags: ['áo dài', 'nắng'], loves: 26 },
];

export interface DefaultMemberDef {
  n: string;
  k: string;
  r: string;
  c: string;
  q: string;
  st: string;
  a: AvatarSpec;
}

export interface MemberItem {
  index: number;
  n: string;
  k: string;
  r: string;
  c: string;
  q: string;
  st: string;
  a: AvatarSpec;
  avatarUrl: string;
  inFirestore: boolean;
  updatedBy?: string;
}

export const DEFAULT_MEMBERS: DefaultMemberDef[] = [
  { n: 'Nguyễn Minh Anh', k: 'Anh «đồng hồ»', r: 'Lớp trưởng', c: '#C97F12', q: 'Điểm danh ba năm chưa quên một ai, chỉ quên chính mình ăn sáng.', st: 'Góp mặt trong 28 khung hình', a: { s: 0, h: 0, k: 2, c: '#F0A32B', o: 'ao', g: 0, e: 1 } },
  { n: 'Trần Quốc Bảo', k: 'Bảo «gấu»', r: 'Cây hài', c: '#C0271B', q: 'Mai này họp lớp, tao vẫn xin ngồi cạnh cửa sổ để ngắm tụi mày.', st: 'Kỷ lục: làm cả lớp cười 3 tiết liên tiếp', a: { s: 1, h: 1, k: 0, c: '#E23B2E', o: 'vest', g: 0, e: 0 } },
  { n: 'Lê Thu Hà', k: 'Hà «họa mi»', r: 'Văn nghệ', c: '#8656E8', q: 'Bài hát cuối cấp chưa kịp thuộc lời, nhưng thuộc lòng từng gương mặt.', st: 'Giọng ca vàng hội trại 2025', a: { s: 0, h: 3, k: 3, c: '#8656E8', o: 'ao', g: 0, e: 1 } },
  { n: 'Phạm Đức Huy', k: 'Huy «mượn bút»', r: 'Thủ quỹ', c: '#1D7FA3', q: 'Nợ cả lớp 37 cái bút, trả bằng một lời hứa: mười năm nữa có mặt đủ.', st: 'Chủ nợ lớn nhất niên khóa', a: { s: 2, h: 0, k: 4, c: '#1D7FA3', o: 'vest', g: 1, e: 0 } },
  { n: 'Vũ Ngọc Mai', k: 'Mai «mọt sách»', r: 'Lớp phó học tập', c: '#3B6E30', q: 'Giải được phương trình khó nhất, không giải nổi vì sao nhớ lớp đến thế.', st: '9.8 Toán — vẫn chép bài thể dục', a: { s: 0, h: 1, k: 1, c: '#4C8C3F', o: 'ao', g: 1, e: 0 } },
  { n: 'Đặng Khánh Linh', k: 'Linh «ống kính»', r: 'Trưởng ban kỷ yếu', c: '#D6408B', q: 'Máy ảnh của tớ nhớ hết — cả những đứa luôn trốn ống kính.', st: '2.400 tấm ảnh hậu trường', a: { s: 1, h: 0, k: 2, c: '#D6408B', o: 'ao', g: 0, e: 1 } },
  { n: 'Bùi Tiến Dũng', k: 'Dũng «sút phạt»', r: 'Đội trưởng bóng đá', c: '#0F6B6B', q: 'Sân bóng sau giờ học là nơi tụi mình đá bay mọi áp lực.', st: 'Vua phá lưới giải khối 12', a: { s: 2, h: 2, k: 0, c: '#1D7FA3', o: 'vest', g: 0, e: 0 } },
  { n: 'Hoàng Yến Nhi', k: 'Nhi «ngăn bàn»', r: 'Nhà thơ lớp', c: '#C97F12', q: 'Ngăn bàn số 4 vẫn còn nguyên một mùa nắng và hai chữ «thích cậu».', st: 'Tác giả bài thơ dán góc bảng', a: { s: 0, h: 3, k: 2, c: '#F0A32B', o: 'ao', g: 0, e: 1 } },
  { n: 'Đỗ Quang Minh', k: 'Minh «ngủ gật»', r: 'Chuyên gia ngủ gật', c: '#5B3BB8', q: 'Ngủ quên ba tiết, nhưng chưa từng lỡ một buổi nào có mặt đủ lớp.', st: 'Kỷ lục ngủ đứng giờ chào cờ', a: { s: 1, h: 1, k: 4, c: '#8656E8', o: 'vest', g: 1, e: 0 } },
  { n: 'Ngô Thảo Nguyên', k: 'Nguyên «bếp trưởng»', r: 'Trùm ăn vặt', c: '#C0271B', q: 'Menu thanh xuân: bánh tráng trộn, trà sữa và những buổi chiều không muốn về.', st: 'Nuôi sống căn tin cô Tư', a: { s: 0, h: 0, k: 3, c: '#E23B2E', o: 'ao', g: 0, e: 1 } },
  { n: 'Trịnh Hải Đăng', k: 'Đăng «loa phường»', r: 'Bí thư', c: '#1D6FB8', q: 'Thông báo cuối cùng: 12D ơi, nhớ nhau thì phải nói, đừng để dành.', st: 'Giọng loa 3 năm không tắt', a: { s: 1, h: 2, k: 0, c: '#1D7FA3', o: 'vest', g: 0, e: 0 } },
  { n: 'Phan Bảo Ngọc', k: 'Ngọc «đúng giờ»', r: 'Lớp phó kỷ luật', c: '#3B6E30', q: 'Đi trễ bị tớ ghi tên ba năm liền — hôm chụp kỷ yếu, không đứa nào trễ một giây.', st: 'Sổ đầu bài: 214 lần ghi tên', a: { s: 0, h: 1, k: 1, c: '#4C8C3F', o: 'ao', g: 1, e: 0 } },
  { n: 'Đỗ Phương Uyên', k: 'Uyên «thả thính»', r: 'Chuyên gia thả thính', c: '#D6408B', q: 'Thính thì thả suốt ba năm, chỉ chưa từng thả đúng người — tới cả hôm chụp kỷ yếu.', st: 'Làm 9 đứa lớp «té ghế» cùng lúc', a: { s: 0, h: 1, k: 1, c: '#D6408B', o: 'ao', g: 0, e: 1 } },
  { n: 'Vương Thanh Long', k: 'Long «xe tăng»', r: 'Hậu vệ sắt', c: '#0F6B6B', q: 'Chặn được mọi đường bóng, chặn không nổi một lời chia tay cuối năm.', st: 'Cứu 2 quả pen giúp đội giữ mạng', a: { s: 1, h: 0, k: 0, c: '#0F6B6B', o: 'vest', g: 0, e: 0 } },
  { n: 'Đinh Khánh Chi', k: 'Chi «kẹo mút»', r: 'Trưởng nhóm cổ vũ', c: '#E85D9E', q: 'Hò reo ba năm không biết mệt, giọng cuối cùng để dành cho câu «12D vô địch».', st: 'Dẫn vỗ tay cả sân vận động', a: { s: 0, h: 2, k: 3, c: '#E85D9E', o: 'ao', g: 0, e: 1 } },
  { n: 'Phùng Gia Bảo', k: 'Gia Bảo «điểm 10»', r: 'Học sinh tiêu biểu', c: '#3B6E30', q: 'Điểm 10 thì nhiều, điều đáng giá nhất là ba năm không một đứa nào bị bỏ lại phía sau.', st: 'Đăng bìa báo tường suốt 12 kỳ', a: { s: 0, h: 0, k: 2, c: '#4C8C3F', o: 'vest', g: 1, e: 0 } },
  { n: 'Nguyễn Thanh Trúc', k: 'Trúc «sổ tay»', r: 'Thư ký lớp', c: '#1D7FA3', q: 'Ghi chép hết mọi buổi sinh hoạt, trừ những gì cả lớp đã hiểu mà không nói ra.', st: 'Sổ tay ghi kín 2 quyển 200 trang', a: { s: 0, h: 1, k: 4, c: '#1D7FA3', o: 'ao', g: 0, e: 1 } },
  { n: 'Lý Hoàng Nam', k: 'Nam «cầu thủ mưa»', r: 'Tiền đạo', c: '#1D6FB8', q: 'Mưa to nhất vẫn đá, nắng gắt nhất vẫn đá — đam mê không có giờ tan học.', st: 'Hat-trick đầu tiên của 12D', a: { s: 1, h: 2, k: 0, c: '#1D6FB8', o: 'vest', g: 0, e: 0 } },
  { n: 'Võ Mỹ Duyên', k: 'Duyên «bánh bao»', r: 'Trùm ngủ gật thứ hai', c: '#8656E8', q: 'Ngủ thật nhanh, dậy thật giật — nhưng chưa từng bỏ tiết sinh hoạt lớp.', st: 'Ngủ 20 phút mà hết 1 tiết Toán', a: { s: 0, h: 0, k: 1, c: '#8656E8', o: 'ao', g: 0, e: 1 } },
  { n: 'Trần Khả Ân', k: 'Ân «cam kết»', r: 'Bạc học bổng', c: '#3B6E30', q: 'Học sure, nhắc sure, dạy lại sure — miệng luôn «sure sure» là mách bài cho bạn.', st: 'Kèm học miễn phí cho 14 đứa', a: { s: 0, h: 3, k: 2, c: '#4C8C3F', o: 'vest', g: 1, e: 0 } },
  { n: 'Lâm Gia Hân', k: 'Hân «đuôi sao»', r: 'Phó văn nghệ', c: '#C97F12', q: 'Cả lớp gọi là «đuôi sao» vì cứ nơi nào có sàn diễn, nơi đó có tớ.', st: 'Đăng ký 9 tiết mục hội trại', a: { s: 0, h: 1, k: 3, c: '#F0A32B', o: 'ao', g: 0, e: 1 } },
  { n: 'Lâm Thu Vy', k: 'Vy «mì tôm»', r: 'Đầu bếp căng tin', c: '#C0271B', q: 'Ba năm gói mì cho cả lớp, ba năm cũng học xong xào mì cho cả lớp.', st: 'Nấu ăn cùng lúc cho 36 đứa', a: { s: 1, h: 1, k: 0, c: '#E23B2E', o: 'ao', g: 0, e: 0 } },
  { n: 'Bùi Phúc An', k: 'An «ngôi sao may»', r: 'Lớp phó lao động', c: '#5B3BB8', q: 'Không có gì là khó, chỉ sợ bảng đen không hết phấn — lau xong là hết buổi.', st: 'Lau bảng nhanh nhất dãy B', a: { s: 0, h: 0, k: 4, c: '#8656E8', o: 'ao', g: 0, e: 0 } },
  { n: 'Ngô Hải Minh', k: 'Minh «nhíp đen»', r: 'Trưởng nhóm thiết kế', c: '#D6408B', q: 'Kỷ yếu là một bộ phim, tớ là đứa ngồi ghế đạo diễn — và cả lớp là ngôi sao.', st: 'Thiết kế 5 concept chụp ảnh', a: { s: 1, h: 0, k: 4, c: '#D6408B', o: 'vest', g: 1, e: 0 } },
  { n: 'Đặng Bảo Trân', k: 'Trân «trà sữa»', r: 'Đặc vụ căng tin', c: '#1D7FA3', q: 'Một ly trà sữa chia ba đứa uống, ba năm chia nhau đủ 100 lần.', st: 'Kỷ lục 50 ly trà sữa 1 học kỳ', a: { s: 0, h: 2, k: 1, c: '#1D7FA3', o: 'ao', g: 0, e: 1 } },
  { n: 'Phan Minh Tân', k: 'Tân «đèn pin»', r: 'Cây bút lớp', c: '#0F6B6B', q: 'Viết xong chuyện lớp, giờ muốn viết câu này: «chúng mình thật sự là gia đình».', st: 'Đoản văn đạt giải trường 3 lần', a: { s: 1, h: 2, k: 2, c: '#0F6B6B', o: 'vest', g: 0, e: 0 } },
  { n: 'Cao Thanh Hà', k: 'Hà «hát rong»', r: 'Người hát rong lớp', c: '#C97F12', q: 'Tụi mình là một bài hát — tớ là người cầm micro, còn 35 đứa là điệp khúc.', st: 'Hát rong 30 bài trong 1 tháng', a: { s: 0, h: 1, k: 0, c: '#F0A32B', o: 'ao', g: 0, e: 1 } },
  { n: 'Tạ Quang Vinh', k: 'Vinh «cua»', r: 'Trưởng ban thể thao', c: '#1D6FB8', q: 'Thắng thì kỷ yếu có tên, thua thì kỷ yếu vẫn có ảnh — nên không bao giờ thua thiệt.', st: 'Thủ lĩnh 5 đội thi đấu của lớp', a: { s: 1, h: 0, k: 2, c: '#1D6FB8', o: 'vest', g: 0, e: 0 } },
  { n: 'Lê Hồng Nhung', k: 'Nhung «senpai»', r: 'Senpai của lớp', c: '#E85D9E', q: 'Nói nhỏ nhẹ nhất lớp nhưng nhất quyết bảo vệ 35 đứa em của mình.', st: 'Giải quyết 12 cuộc «chiến» nội bộ', a: { s: 0, h: 0, k: 3, c: '#E85D9E', o: 'ao', g: 1, e: 1 } },
  { n: 'Phạm Quốc Khánh', k: 'Khánh «khô»', r: 'Trùm meme lớp', c: '#5B3BB8', q: 'Kỷ yếu mà thiếu ảnh meme của 12D thì sau này không ai tin mình đã vui thế nào.', st: 'Lưu 500+ ảnh chế của lớp', a: { s: 1, h: 3, k: 0, c: '#8656E8', o: 'ao', g: 0, e: 0 } },
  { n: 'Lưu Bảo Châu', k: 'Châu «hoa hậu»', r: 'Hoa khôi lớp', c: '#D6408B', q: 'Vẻ đẹp của 12D không nằm ở một người — nó nằm ở 36 người cùng cười một lúc.', st: 'Hoa khôi hội trại 2026', a: { s: 0, h: 1, k: 3, c: '#D6408B', o: 'ao', g: 0, e: 1 } },
  { n: 'Trịnh Thảo Vy', k: 'Vy «ngôi tuyết»', r: 'Người lặng lẽ', c: '#3B6E30', q: 'Ít nói nhất lớp nhưng là đứa đầu tiên khóc hôm chụp ảnh kỷ yếu cuối.', st: 'Lặng lẽ sửa đồ dùng học tập cho 20 đứa', a: { s: 0, h: 2, k: 4, c: '#4C8C3F', o: 'ao', g: 0, e: 1 } },
  { n: 'Nguyễn Bảo Lam', k: 'Lam «vệ sinh»', r: 'Trưởng ban trực nhật', c: '#0F6B6B', q: 'Lớp sạch là cả lớp đâu còn nhau — nên mỗi ngày tớ vẫn lau kỹ góc bàn cuối.', st: 'Trực 100 buổi không bỏ một ngày', a: { s: 1, h: 1, k: 2, c: '#0F6B6B', o: 'ao', g: 0, e: 0 } },
  { n: 'Vũ Anh Tuấn', k: 'Tuấn «đốvui»', r: 'Vua đố vui', c: '#1D7FA3', q: 'Câu đố cuối cùng tớ hỏi: «Chúng mình là gì của nhau?» — đáp án là tất cả.', st: 'Chinh phục 60 câu đố trên sóng', a: { s: 0, h: 0, k: 4, c: '#1D7FA3', o: 'vest', g: 1, e: 0 } },
  { n: 'Ngô Diệu Quân', k: 'Quân «đom đóm»', r: 'Người phát sáng', c: '#F0A32B', q: 'Tớ không giỏi nhất lớp, nhưng là đứa luôn rủ cả lớp đi học thêm ký ức.', st: 'Tổ chức 6 chuyến đi class', a: { s: 0, h: 3, k: 1, c: '#F0A32B', o: 'ao', g: 0, e: 1 } },
  { n: 'Lưu Quốc Tuấn', k: 'Tuấn «guitar»', r: 'Nghệ sĩ guitar', c: '#C0271B', q: 'Đêm cuối cấp, tớ vẫn đàn bản «Tuổi ngông» — cả lớp hát theo từng câu.', st: 'Đàn cho 8 đêm lửa trại', a: { s: 1, h: 0, k: 0, c: '#E23B2E', o: 'vest', g: 0, e: 0 } },
  { n: '', k: '', r: '', c: '#C0271B', q: '', st: '', a: { s: 0, h: 0, k: 2, c: '#C0271B', o: 'ao', g: 0, e: 0 } },
];

export interface SpotItem {
  id: string;
  name: string;
  x: number;
  y: number;
  story: string;
}

export const SPOTS: SpotItem[] = [
  { id: 'phuong', name: 'Gốc phượng', x: 452, y: 224, story: 'Cây phượng già hơn tuổi tụi mình cộng lại. Nơi hẹn nhau mỗi sáng, nơi trốn tiết bị bắt quả tang, và là chỗ cả lớp đứng dưới tán đỏ để chụp tấm quan trọng nhất.' },
  { id: 'hanhlang', name: 'Hành lang', x: 175, y: 300, story: 'Hành lang dãy B đón nắng sớm đẹp nhất trường. Chỗ chụp áo dài hôm kỷ yếu, cũng là chỗ đứng hóng gió mỗi giờ ra chơi và… chỗ trực nhật khóc thầm.' },
  { id: 'cantin', name: 'Căn tin', x: 710, y: 130, story: 'Cô Tư và thiên đường đồng giá 10k. Ba năm tình bạn của 12D được tính bằng số ly trà sữa uống chung và những lần «tao quên ví» chưa đứa nào trả.' },
  { id: 'sanbong', name: 'Sân bóng', x: 715, y: 385, story: '17h mỗi chiều, sân bóng là của tụi mình. Nơi Dũng thành vua phá lưới, nơi hoàng hôn hôm kỷ yếu đẹp đến mức nhiếp ảnh gia xin chụp thêm 15 phút.' },
  { id: 'lop', name: 'Lớp 12D', x: 210, y: 296, story: 'Phòng 305, dãy B. Bảng đen còn dòng phấn «12D mãi đỉnh», ngăn bàn số 4 còn một bí mật, và cửa sổ góc phải vẫn là chỗ ngắm mưa đẹp nhất.' },
];

export const LOC2SPOT: Record<string, string> = {
  'Gốc phượng': 'phuong',
  'Hành lang': 'hanhlang',
  'Căn tin': 'cantin',
  'Sân bóng': 'sanbong',
  'Lớp 12D': 'lop',
};

export type NoteColor = string;

export const NOTE_COLOR_PRESETS: ReadonlyArray<readonly [string, string, string]> = [
  ['#FFE3A3', 'nc1', 'Vàng nắng'],
  ['#FFD3C9', 'nc2', 'Hồng phượng'],
  ['#DDE8C8', 'nc3', 'Xanh lá'],
  ['#E3DAF6', 'nc4', 'Tím bằng lăng'],
  ['#CDE8FA', 'nc5', 'Xanh trời'],
  ['#FFE8B8', 'nc6', 'Kem bơ'],
  ['#F8D5E8', 'nc7', 'Hồng phấn'],
  ['#CFF0E6', 'nc8', 'Bạc hà'],
  ['#FFF8E6', 'nc9', 'Giấy trắng kem'],
];

export interface NoteItem {
  id: string;
  who: string;
  msg: string;
  c: NoteColor;
  ts: number;
  baseLoves: number;
  lovesCount: number;
  authorUid: string;
  seed: boolean;
  inFirestore: boolean;
}

export const SEED_NOTES: NoteItem[] = [
  { id: 'ns1', who: 'Minh Anh «đồng hồ»', msg: 'Cảm ơn vì đã để tớ làm lớp trưởng của một tập thể quá đỗi tử tế. Điểm danh lần cuối, tớ đọc tên từng đứa mà nghẹn.', c: '#FFE3A3', ts: D('2026-12-07T10:00:00'), baseLoves: 24, lovesCount: 0, authorUid: 'seed', seed: true, inFirestore: false },
  { id: 'ns2', who: 'Bảo «gấu»', msg: 'Mai này đứa nào giàu thì nhớ bao cả lớp đi ăn nhé. Tao đặt gạch trước 3 suất, khỏi giành.', c: '#FFD3C9', ts: D('2026-12-07T22:00:00'), baseLoves: 31, lovesCount: 0, authorUid: 'seed', seed: true, inFirestore: false },
  { id: 'ns3', who: 'Cô Lan — GVCN', msg: 'Cô chỉ mong các em thành người tử tế trước khi thành người thành đạt. Lớp mình là khóa cô sẽ kể mãi.', c: '#DDE8C8', ts: D('2026-12-08T10:00:00'), baseLoves: 56, lovesCount: 0, authorUid: 'seed', seed: true, inFirestore: false },
  { id: 'ns4', who: 'Hà «họa mi»', msg: 'Hẹn 10 năm nữa tụi mình lại đứng chung sân khấu, hát lại bài này — lần đó nhớ thuộc lời nha tụi bây.', c: '#E3DAF6', ts: D('2026-12-08T14:00:00'), baseLoves: 18, lovesCount: 0, authorUid: 'seed', seed: true, inFirestore: false },
  { id: 'ns5', who: 'Huy «mượn bút»', msg: 'Xin lỗi vì 3 năm mượn bút không trả. Kỷ yếu này là lời hứa: họp lớp năm nào tao cũng mang bút mới phát đủ 36 cây.', c: '#FFE3A3', ts: D('2026-12-09T04:00:00'), baseLoves: 27, lovesCount: 0, authorUid: 'seed', seed: true, inFirestore: false },
];

export interface LetterItem {
  id: string;
  who: string;
  msg: string;
  openAt: number;
  opened: boolean;
  authorUid: string;
  seed: boolean;
}

export const SEED_LETTERS: LetterItem[] = [
  { id: 'ls1', who: 'Minh Anh, 18 tuổi', msg: 'Gửi tôi của năm 2036: nếu cậu đang mệt, hãy nhớ chiều 21.11.2026 — 35 đứa đứng sau lưng cậu dưới gốc phượng, cười tươi hơn nắng. Cậu từng được yêu thương như thế đó.', openAt: D('2026-11-21T18:00:00'), opened: true, authorUid: 'seed', seed: true },
  { id: 'ls2', who: 'Cả lớp 12D đồng ký tên', msg: 'Bức thư này do 36 đứa cùng viết trong giờ sinh hoạt cuối. Nội dung được niêm phong bằng sáp đỏ — hẹn ngày 21.11.2036, họp lớp 10 năm, đứa nào vắng phạt 36 ly trà sữa.', openAt: D('2036-11-21T09:00:00'), opened: false, authorUid: 'seed', seed: true },
];

export type TimelineVariant = '' | 'hot' | 'future';

export interface TimelineItem {
  id: string;
  year: string;
  season: string;
  date: string;
  sortTs: number;
  title: string;
  desc: string;
  variant?: TimelineVariant;
  seed?: boolean;
  isHidden?: boolean;
  authorUid?: string;
  inFirestore?: boolean;
}

export const TIMELINE_ITEMS: TimelineItem[] = [
  { id: 'tl-05092026', year: '2026', season: 'khai giảng năm cuối', date: '05.09.2026', sortTs: D('2026-09-05T12:00:00+07:00'), title: 'Ngày khai giảng 12D', desc: 'Tiếng trống tựu trường vang lên cho năm học cuối — 36 đứa tự hứa sẽ không bỏ lỡ bất kỳ kỷ niệm nào bên nhau.', variant: '', seed: true, isHidden: false, authorUid: 'seed', inFirestore: false },
  { id: 'tl-20102026', year: '2026', season: 'học kỳ đầu 12D', date: '20.10.2026', sortTs: D('2026-10-20T12:00:00+07:00'), title: 'Kỷ niệm 20/10 của lớp', desc: 'Những món quà bí mật, lời chúc viết vội và loạt ảnh hậu trường đầy tiếng cười dành cho các bạn nữ 12D.', variant: '', seed: true, isHidden: false, authorUid: 'seed', inFirestore: false },
  { id: 'tl-19112026', year: '2026', season: 'mùa kỷ yếu 2026', date: '19.11.2026', sortTs: D('2026-11-19T12:00:00+07:00'), title: 'Đêm văn nghệ 19/11', desc: 'Ánh đèn hội trường bật sáng — cả lớp đứng chung sân khấu hát hết mình, đứa nào cũng khóc mà đứa nào cũng chối.', variant: '', seed: true, isHidden: false, authorUid: 'seed', inFirestore: false },
  { id: 'tl-21112026', year: '2026', season: 'mùa kỷ yếu 2026', date: '21.11.2026', sortTs: D('2026-11-21T12:00:00+07:00'), title: 'Ngày chụp kỷ yếu', desc: 'Áo dài buổi sớm, đồng phục giữa trưa, hoàng hôn sân bóng trước khi nắng tắt. Nhiếp ảnh gia bảo: «Lớp này cười tươi nhất mùa.»', variant: 'hot', seed: true, isHidden: false, authorUid: 'seed', inFirestore: false },
  { id: 'tl-28112026', year: '2026', season: 'mùa kỷ yếu 2026', date: '28.11.2026', sortTs: D('2026-11-28T12:00:00+07:00'), title: 'Đêm dạ hội cuối cấp', desc: 'Váy mượn nhau, vest rộng một cỡ, và một sân khấu đủ sáng để nhớ cả đời.', variant: '', seed: true, isHidden: false, authorUid: 'seed', inFirestore: false },
  { id: 'tl-31052027', year: '2027', season: 'sân ga cuối', date: '31.05.2027', sortTs: D('2027-05-31T12:00:00+07:00'), title: 'Hẹn ngày bế giảng', desc: 'Chuyến tàu tới bến, tụi mình xuống ga trưởng thành.', variant: 'future', seed: true, isHidden: false, authorUid: 'seed', inFirestore: false },
];

export interface SeedShowcasePhoto {
  id: string;
  url: string;
  w: number;
  h: number;
  cap: string;
  ts: number;
}

export const SEED_SHOWCASE_PHOTOS: SeedShowcasePhoto[] = [
  {
    id: 'sc-seed-1',
    url: '/assets/aistudio/CTT08087_2137fcb4.jpg',
    w: 1600,
    h: 1067,
    cap: 'Dáng hình năm ấy, không bao giờ quên',
    ts: D('2026-11-21T08:00:00+07:00'),
  },
  {
    id: 'sc-seed-2',
    url: '/assets/aistudio/image_a83b5c72.jpg',
    w: 1600,
    h: 1067,
    cap: 'Ném mũ lên, ước mơ bay cao',
    ts: D('2026-11-21T10:30:00+07:00'),
  },
  {
    id: 'sc-seed-3',
    url: '/assets/aistudio/image_318fc7f7.jpg',
    w: 1600,
    h: 1067,
    cap: 'Mũ giấy tới, năm cuối chào tạm biệt',
    ts: D('2026-11-21T14:00:00+07:00'),
  },
];
