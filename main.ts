// THE WORLD TODAY — Friday 27 November 2026: 35 stories, numbered map.
// A program that draws, in code only, a one-page newspaper front page
// summing up Friday 27 November 2026's world news, and writes it to
// /output/entry.png. Node 22 standard library only. No network, no clock,
// no randomness: two runs write byte-identical PNG output.
//
// Layout (1024x1024): masthead, 12 featured stories (headline + summary),
// a numbered world map with the 12 story locations, "ALSO ON FRIDAY" with
// 23 more stories numbered 13-35, and a sources + markets footer.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { deflateSync } from 'node:zlib';

const W = 1024;
const H = 1024;

// ---------------------------------------------------------------- PNG ----
const CRC_TABLE: number[] = [];
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  CRC_TABLE[n] = c >>> 0;
}
function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (const b of buf) c = CRC_TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type: string, data: Buffer): Buffer {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, 'ascii');
  data.copy(out, 8);
  out.writeUInt32BE(crc32(Buffer.concat([Buffer.from(type, 'ascii'), data])), 8 + data.length);
  return out;
}
function encodePNG(rgb: Buffer, w: number, h: number): Buffer {
  const raw = Buffer.alloc(h * (1 + w * 3));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 3)] = 0;
    rgb.copy(raw, y * (1 + w * 3) + 1, y * w * 3, (y + 1) * w * 3);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // colour type RGB
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', idat),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// ------------------------------------------------------------- 5x7 font --
// Each glyph: 7 rows, 5 bits each, stored as numbers. Only capitals,
// digits and common punctuation; text is uppercased before drawing.
const FONT: Record<string, number[]> = {
  ' ': [0, 0, 0, 0, 0, 0, 0],
  '!': [0x04, 0x04, 0x04, 0x04, 0x04, 0x00, 0x04],
  '"': [0x0a, 0x0a, 0x00, 0x00, 0x00, 0x00, 0x00],
  '#': [0x0a, 0x0a, 0x1f, 0x0a, 0x1f, 0x0a, 0x0a],
  '$': [0x04, 0x0f, 0x14, 0x0e, 0x05, 0x1e, 0x04],
  '%': [0x19, 0x1a, 0x02, 0x04, 0x08, 0x0b, 0x13],
  '&': [0x0c, 0x12, 0x14, 0x08, 0x15, 0x12, 0x0d],
  "'": [0x04, 0x04, 0x08, 0x00, 0x00, 0x00, 0x00],
  '(': [0x02, 0x04, 0x08, 0x08, 0x08, 0x04, 0x02],
  ')': [0x08, 0x04, 0x02, 0x02, 0x02, 0x04, 0x08],
  '*': [0x00, 0x15, 0x0e, 0x15, 0x00, 0x00, 0x00],
  '+': [0x00, 0x04, 0x04, 0x1f, 0x04, 0x04, 0x00],
  ',': [0x00, 0x00, 0x00, 0x00, 0x0c, 0x04, 0x08],
  '-': [0x00, 0x00, 0x00, 0x0e, 0x00, 0x00, 0x00],
  '.': [0x00, 0x00, 0x00, 0x00, 0x00, 0x0c, 0x0c],
  '/': [0x01, 0x02, 0x02, 0x04, 0x08, 0x08, 0x10],
  '0': [0x0e, 0x11, 0x13, 0x15, 0x19, 0x11, 0x0e],
  '1': [0x04, 0x0c, 0x04, 0x04, 0x04, 0x04, 0x0e],
  '2': [0x0e, 0x11, 0x01, 0x06, 0x08, 0x10, 0x1f],
  '3': [0x1f, 0x02, 0x04, 0x02, 0x01, 0x11, 0x0e],
  '4': [0x02, 0x06, 0x0a, 0x12, 0x1f, 0x02, 0x02],
  '5': [0x1f, 0x10, 0x1e, 0x01, 0x01, 0x11, 0x0e],
  '6': [0x06, 0x08, 0x10, 0x1e, 0x11, 0x11, 0x0e],
  '7': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x08, 0x08],
  '8': [0x0e, 0x11, 0x11, 0x0e, 0x11, 0x11, 0x0e],
  '9': [0x0e, 0x11, 0x11, 0x0f, 0x01, 0x02, 0x0c],
  ':': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x0c, 0x00],
  ';': [0x00, 0x0c, 0x0c, 0x00, 0x0c, 0x04, 0x08],
  '<': [0x02, 0x04, 0x08, 0x10, 0x08, 0x04, 0x02],
  '=': [0x00, 0x00, 0x1f, 0x00, 0x1f, 0x00, 0x00],
  '>': [0x08, 0x04, 0x02, 0x01, 0x02, 0x04, 0x08],
  '?': [0x0e, 0x11, 0x01, 0x06, 0x04, 0x00, 0x04],
  '@': [0x0e, 0x11, 0x01, 0x0d, 0x15, 0x15, 0x0e],
  'A': [0x0e, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  'B': [0x1e, 0x11, 0x11, 0x1e, 0x11, 0x11, 0x1e],
  'C': [0x0e, 0x11, 0x10, 0x10, 0x10, 0x11, 0x0e],
  'D': [0x1e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x1e],
  'E': [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x1f],
  'F': [0x1f, 0x10, 0x10, 0x1e, 0x10, 0x10, 0x10],
  'G': [0x0e, 0x11, 0x10, 0x17, 0x11, 0x11, 0x0f],
  'H': [0x11, 0x11, 0x11, 0x1f, 0x11, 0x11, 0x11],
  'I': [0x0e, 0x04, 0x04, 0x04, 0x04, 0x04, 0x0e],
  'J': [0x07, 0x02, 0x02, 0x02, 0x02, 0x12, 0x0c],
  'K': [0x11, 0x12, 0x14, 0x18, 0x14, 0x12, 0x11],
  'L': [0x10, 0x10, 0x10, 0x10, 0x10, 0x10, 0x1f],
  'M': [0x11, 0x1b, 0x15, 0x15, 0x11, 0x11, 0x11],
  'N': [0x11, 0x19, 0x15, 0x13, 0x11, 0x11, 0x11],
  'O': [0x0e, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  'P': [0x1e, 0x11, 0x11, 0x1e, 0x10, 0x10, 0x10],
  'Q': [0x0e, 0x11, 0x11, 0x11, 0x15, 0x12, 0x0d],
  'R': [0x1e, 0x11, 0x11, 0x1e, 0x14, 0x12, 0x11],
  'S': [0x0f, 0x10, 0x10, 0x0e, 0x01, 0x01, 0x1e],
  'T': [0x1f, 0x04, 0x04, 0x04, 0x04, 0x04, 0x04],
  'U': [0x11, 0x11, 0x11, 0x11, 0x11, 0x11, 0x0e],
  'V': [0x11, 0x11, 0x11, 0x11, 0x11, 0x0a, 0x04],
  'W': [0x11, 0x11, 0x11, 0x15, 0x15, 0x15, 0x0a],
  'X': [0x11, 0x11, 0x0a, 0x04, 0x0a, 0x11, 0x11],
  'Y': [0x11, 0x11, 0x0a, 0x04, 0x04, 0x04, 0x04],
  'Z': [0x1f, 0x01, 0x02, 0x04, 0x08, 0x10, 0x1f],
  '[': [0x0e, 0x08, 0x08, 0x08, 0x08, 0x08, 0x0e],
  ']': [0x0e, 0x02, 0x02, 0x02, 0x02, 0x02, 0x0e],
  '_': [0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x1f],
};
function textWidth(s: string, scale: number): number {
  return s.length * 6 * scale - scale;
}
function wrapText(s: string, maxChars: number): string[] {
  const words = s.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? cur + ' ' + w : w;
    if (next.length <= maxChars) {
      cur = next;
    } else {
      if (cur) lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

// ------------------------------------------------------------ canvas -----
type RGB = [number, number, number];
const PAPER: RGB = [251, 247, 236];
const INK: RGB = [26, 26, 26];
const RED: RGB = [176, 32, 32];
const BLUE: RGB = [31, 78, 121];
const GREY: RGB = [110, 110, 105];
const OCEAN: RGB = [220, 233, 242];
const LAND: RGB = [196, 209, 164];
const LAND_LINE: RGB = [120, 135, 95];
const GRID: RGB = [200, 214, 224];
const WHITE: RGB = [255, 255, 255];

const px = Buffer.alloc(W * H * 3);
function setPix(x: number, y: number, c: RGB): void {
  if (x < 0 || y < 0 || x >= W || y >= H) return;
  const i = (y * W + x) * 3;
  px[i] = c[0];
  px[i + 1] = c[1];
  px[i + 2] = c[2];
}
function fillRect(x: number, y: number, w: number, h: number, c: RGB): void {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) setPix(xx, yy, c);
}
function drawGlyph(x: number, y: number, ch: string, scale: number, c: RGB): void {
  const g = FONT[ch] ?? FONT['?'];
  for (let r = 0; r < 7; r++)
    for (let col = 0; col < 5; col++)
      if ((g[r] >> (4 - col)) & 1)
        for (let sy = 0; sy < scale; sy++)
          for (let sx = 0; sx < scale; sx++)
            setPix(x + col * scale + sx, y + r * scale + sy, c);
}
function drawText(x: number, y: number, s: string, scale: number, c: RGB): void {
  const up = s.toUpperCase();
  for (let i = 0; i < up.length; i++) drawGlyph(x + i * 6 * scale, y, up[i], scale, c);
}
function drawLine(x0: number, y0: number, x1: number, y1: number, c: RGB): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  let x = x0;
  let y = y0;
  for (;;) {
    setPix(x, y, c);
    if (x === x1 && y === y1) break;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y += sy;
    }
  }
}
function fillCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let y = -r; y <= r; y++)
    for (let x = -r; x <= r; x++)
      if (x * x + y * y <= r * r) setPix(cx + x, cy + y, c);
}
function drawCircle(cx: number, cy: number, r: number, c: RGB): void {
  for (let a = 0; a < 360; a += 2) {
    const rad = (a * Math.PI) / 180;
    setPix(Math.round(cx + r * Math.cos(rad)), Math.round(cy + r * Math.sin(rad)), c);
  }
}
// Scanline polygon fill (points already in pixel space).
function fillPoly(pts: [number, number][], c: RGB): void {
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of pts) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
  }
  for (let y = Math.max(0, Math.ceil(minY)); y <= Math.min(H - 1, Math.floor(maxY)); y++) {
    const xs: number[] = [];
    for (let i = 0; i < pts.length; i++) {
      const [x0, y0] = pts[i];
      const [x1, y1] = pts[(i + 1) % pts.length];
      if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
        xs.push(x0 + ((y - y0) * (x1 - x0)) / (y1 - y0));
      }
    }
    xs.sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k += 2)
      for (let x = Math.ceil(xs[k]); x <= Math.floor(xs[k + 1]); x++) setPix(x, y, c);
  }
}
function strokePoly(pts: [number, number][], c: RGB): void {
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    drawLine(Math.round(x0), Math.round(y0), Math.round(x1), Math.round(y1), c);
  }
}

// -------------------------------------------------------------- map ------
const MAP_X = 8;
const MAP_Y = 544;
const MAP_W = 1008;
const MAP_H = 252;
function proj(lon: number, lat: number): [number, number] {
  const x = MAP_X + ((lon + 180) / 360) * MAP_W;
  const y = MAP_Y + ((78 - lat) / 138) * MAP_H;
  return [x, y];
}
// Coarse continent outlines, [lon, lat] pairs.
const CONTINENTS: [number, number][][] = [
  // North America
  [[-168, 66], [-162, 60], [-155, 58], [-150, 60], [-142, 60], [-136, 58], [-130, 54], [-125, 49], [-124, 40], [-120, 34], [-114, 29], [-110, 24], [-105, 20], [-97, 16], [-93, 15], [-90, 14], [-86, 12], [-83, 9], [-79, 8], [-77, 7], [-80, 9], [-82, 13], [-84, 16], [-87, 16], [-88, 18], [-91, 19], [-90, 21], [-93, 19], [-97, 22], [-97, 26], [-93, 30], [-89, 30], [-85, 30], [-81, 25], [-80, 32], [-76, 35], [-75, 39], [-73, 41], [-70, 42], [-68, 44], [-65, 45], [-60, 47], [-55, 52], [-59, 55], [-64, 58], [-68, 58], [-72, 62], [-78, 62], [-85, 66], [-92, 66], [-95, 69], [-105, 68], [-115, 69], [-125, 70], [-135, 69], [-145, 70], [-155, 71], [-162, 70], [-168, 66]],
  // Greenland
  [[-55, 60], [-48, 60], [-42, 62], [-40, 65], [-32, 68], [-25, 70], [-20, 74], [-22, 76], [-30, 77], [-45, 76], [-55, 75], [-58, 72], [-55, 68], [-55, 60]],
  // South America
  [[-79, 9], [-77, 5], [-80, -3], [-81, -6], [-77, -12], [-72, -18], [-70, -24], [-70, -32], [-72, -38], [-73, -45], [-74, -50], [-70, -54], [-66, -55], [-68, -51], [-65, -45], [-62, -40], [-58, -35], [-53, -33], [-48, -28], [-42, -23], [-39, -17], [-35, -9], [-35, -6], [-40, -3], [-44, -2], [-50, 0], [-53, 4], [-58, 6], [-62, 9], [-68, 11], [-72, 12], [-76, 10], [-79, 9]],
  // Africa
  [[-17, 15], [-16, 21], [-14, 27], [-10, 31], [-6, 35], [-1, 36], [5, 37], [10, 37], [12, 34], [19, 32], [25, 32], [30, 31], [32, 31], [34, 27], [35, 22], [37, 18], [39, 15], [41, 11], [44, 11], [48, 11], [51, 12], [46, 8], [42, 2], [40, -4], [40, -10], [36, -18], [33, -26], [28, -33], [20, -35], [17, -32], [15, -27], [13, -18], [12, -10], [13, -5], [9, 0], [9, 4], [4, 6], [-8, 5], [-13, 8], [-17, 15]],
  // Eurasia
  [[-9, 37], [-9, 43], [-2, 44], [-1, 46], [-4, 48], [-2, 50], [2, 51], [4, 53], [8, 55], [8, 57], [10, 59], [6, 60], [5, 62], [10, 64], [14, 66], [18, 68], [22, 70], [28, 71], [32, 70], [38, 68], [44, 68], [50, 68], [56, 69], [62, 70], [68, 73], [74, 73], [80, 73], [88, 75], [96, 76], [104, 77], [112, 74], [120, 73], [128, 72], [136, 72], [144, 72], [152, 70], [158, 69], [162, 66], [170, 66], [178, 65], [178, 62], [172, 60], [166, 60], [162, 60], [158, 56], [156, 51], [150, 59], [142, 59], [141, 55], [142, 50], [140, 46], [135, 43], [130, 42], [127, 40], [126, 38], [122, 38], [120, 34], [121, 30], [120, 27], [118, 25], [115, 23], [110, 20], [108, 18], [106, 10], [104, 9], [101, 7], [98, 10], [97, 15], [94, 17], [92, 21], [89, 22], [86, 20], [83, 18], [80, 14], [77, 8], [75, 11], [73, 16], [72, 20], [69, 22], [66, 25], [62, 25], [58, 26], [56, 27], [54, 27], [52, 28], [50, 29], [48, 30], [50, 26], [52, 25], [54, 24], [56, 26], [58, 24], [59, 22], [57, 19], [55, 17], [52, 16], [48, 14], [44, 13], [42, 15], [40, 15], [39, 20], [38, 22], [37, 25], [35, 28], [34, 27], [36, 36], [33, 36], [30, 36], [27, 37], [23, 36], [21, 38], [19, 40], [16, 40], [14, 42], [12, 44], [8, 44], [6, 43], [3, 43], [0, 40], [-2, 37], [-6, 36], [-9, 37]],
  // Australia
  [[114, -22], [114, -30], [115, -33], [118, -35], [124, -33], [129, -32], [132, -32], [135, -35], [138, -35], [140, -38], [145, -38], [150, -37], [153, -32], [153, -27], [150, -23], [146, -19], [142, -15], [142, -11], [137, -12], [136, -15], [132, -12], [130, -13], [126, -14], [122, -17], [118, -20], [114, -22]],
  // United Kingdom
  [[-5, 50], [-3, 53], [-5, 56], [-3, 58], [-1, 57], [0, 53], [1, 51], [-3, 50], [-5, 50]],
  // Japan
  [[130, 31], [132, 33], [134, 34], [136, 35], [138, 35], [140, 36], [141, 38], [141, 40], [141, 42], [143, 42], [145, 44], [142, 45], [140, 44], [139, 41], [137, 38], [135, 35], [133, 34], [131, 33], [130, 31]],
  // Indonesia
  [[95, 5], [98, 3], [100, 0], [102, -3], [105, -5], [108, -7], [111, -7], [114, -8], [117, -9], [120, -10], [122, -8], [120, -5], [119, -1], [117, 1], [115, 2], [112, 3], [110, 1], [108, -2], [106, -6], [104, -5], [102, -2], [100, 2], [98, 4], [95, 5]],
  // New Zealand
  [[167, -45], [170, -43], [173, -41], [175, -38], [177, -38], [175, -40], [173, -42], [170, -44], [167, -45]],
  // Madagascar
  [[44, -16], [47, -15], [50, -16], [49, -20], [47, -24], [44, -25], [43, -21], [44, -16]],
  // Iceland
  [[-22, 64], [-18, 63], [-14, 64], [-15, 66], [-20, 66], [-24, 65], [-22, 64]],
  // Sri Lanka
  [[80, 6], [81, 7], [82, 8], [81, 9], [80, 8], [80, 6]],
  // Taiwan
  [[120, 22], [121, 23], [121, 25], [120, 25], [120, 22]],
  // Philippines
  [[120, 18], [122, 18], [122, 14], [121, 11], [123, 10], [124, 12], [122, 16], [120, 18]],
];

// ------------------------------------------------------------- stories ----
// 12 featured stories, all real news of Friday 27 November 2026
// (events that happened, or were first reported, on 27 November 2026
// in some time zone; see submit notes for the date honesty log).
// Headline: max 2 lines at scale 2. Summary: max 4 lines at scale 1.
const FEATURED: { h: string; s: string }[] = [
  { h: 'DRONE STRIKE KILLS TWO ITALIANS IN KUWAIT', s: 'Two Italian technicians die as Kuwait intercepts Iranian drones; Rome and Kuwait blame Tehran, which denies it.' },
  { h: 'ISRAELI STRIKES KILL 10 IN GAZA', s: 'Hospital officials say strikes and a shooting kill 10 Palestinians, including Hamas official Khaled Abu Nada.' },
  { h: 'TRUMP TO PUTIN: PULL BACK IN EUROPE', s: "The US president tells Moscow to pull its forces back as NATO's chief warns Russia not to widen the Ukraine war." },
  { h: 'STORMS SNARL THANKSGIVING TRAVEL', s: "Severe storms snarl Thanksgiving travel; the 100th Macy's parade moves to Saturday and flights are cancelled." },
  { h: 'UK MIGRATION LOWEST SINCE 1997', s: 'Net migration falls to 77,000 in the year to June, the lowest this century outside the pandemic.' },
  { h: 'TANKER CAPSIZES OFF IBIZA, ONE DEAD', s: 'A tanker carrying up to 7,000 tonnes of diesel capsizes off the Balearic island; one crew member dies.' },
  { h: 'DEPARDIEU TO STAND TRIAL FOR RAPE', s: 'A Paris court orders the actor to face trial over an alleged rape of an actress in 2018.' },
  { h: 'MUSK: TWO SPACEX SHARES PER US CHILD', s: 'Elon Musk says every child in the US will receive two shares in SpaceX.' },
  { h: 'CHESS: GUKESH, SINDAROV DRAW GAME 3', s: 'A marathon third game ends in a draw in Geneva; the youngest title match in history stands level at 1.5-1.5.' },
  { h: 'NZ ELECTION: FINAL COUNT DUE TODAY', s: 'The Electoral Commission releases the official count today after a hung parliament and 400,000 special votes.' },
  { h: 'UN: 47,000 WOMEN KILLED BY RELATIVES', s: 'The UN counts more than 47,000 women killed by partners or relatives in 2025, about five every hour.' },
  { h: 'INDIA TOP COURT RULES ON PMLA CASES', s: "India's top court rules a judicial member must sit on the bench to confirm a PMLA attachment." },
];
// 23 more stories, numbered 13-35, one line each (max 80 chars incl. number).
const ALSO: string[] = [
  'US PLANS NEW TARIFFS ON EU, CHINA; BBC: LESS THREAT THAN FEARED',
  'RUSSIA FIRES MISSILES AND DRONES AT UKRAINE; AT LEAST THREE KILLED',
  'RUSSIA ACCUSES ESTONIA OF HOSTILE ACTIONS',
  'CHINA SENTENCES OFFICIAL TO DEATH FOR SPYING FOR A FOREIGN POWER',
  'LIBYA SUSPECTS DRONE ATTACK ON RUSSIAN SHIP AT BENGHAZI PORT',
  'SOLOMON ISLANDS MAY SWAP CHINA PACT FOR AUSTRALIA TREATY',
  'KIM JONG UN INSPECTS NUCLEAR SITES, URGES MORE TACTICAL NUKES',
  'IRGC: LNG CARRIER HIT A NAVAL MINE IN THE STRAIT OF HORMUZ',
  'TWO TANKERS HIT NEAR OMAN AND DUBAI; HOUTHIS STRIKE RAS TANURA',
  'SAUDI STRIKES IN YEMEN KILL FOUR, HOUTHI OFFICIALS SAY',
  'NEPAL TO DECLARE 4,000 MISSING LANDSLIDE VICTIMS DEAD',
  'EBOLA IN CONGO PASSES 12,000 CASES; UNREST FORCES RESPONDERS OUT',
  "BELGIUM OPENS EUROPE'S LARGEST SATELLITE FACTORY - 500 A YEAR",
  'EU OFFERS LITTLE ON US DRUG-PRICING PRESSURE, OFFICIALS SAY',
  'FIFA CONFIRMS CYBERATTACK EXPOSED PERSONAL AND BUSINESS DATA',
  "SPAIN'S DE COS CHOSEN AS NEXT ECB PRESIDENT",
  'BANGKOK REFINERY BLAST INJURES NINE, THREE CRITICALLY',
  'UK TRAIN ATTACKER GUILTY OF TRYING TO MURDER 14',
  "UK RESERVISTS CONTACTED AS THE 'THREAT ENVIRONMENT' RISES",
  'INDIA COURT QUASHES EARLY RELEASE OF EX-MP ANAND MOHAN IN BIHAR',
  "BANGLADESH SPEAKER: INDIA 'WEAKENED PAKISTAN IN 1971'",
  'BLACK FRIDAY: A THIRD OF NZ RETAILERS RAISE PRICES; DEALS OFTEN NO CHEAPER',
  'CAIRO FUEL TANKER CRASH KILLS 31 ON A HIGHWAY',
];
// Map dots: [number, lon, lat, label, label dx, label dy] (label offset in px).
const DOTS: [number, number, number, string, number, number][] = [
  [1, 47.5, 29.4, '1 KUWAIT', 9, -13],
  [2, 34.5, 31.5, '2 GAZA', -44, 8],
  [3, -77, 38.9, '3 WASHINGTON', -78, -13],
  [4, -74, 40.7, '4 NEW YORK', 9, -13],
  [5, -4, 54, '5 LONDON', -56, -13],
  [6, 1.4, 39.0, '6 IBIZA', 9, 8],
  [7, 1, 49, '7 PARIS', -50, 8],
  [8, -97.7, 30.3, '8 AUSTIN', 9, 8],
  [9, 8, 45.5, '9 GENEVA', 9, 2],
  [10, 174.8, -41.3, '10 WELLINGTON', -80, -13],
  [11, 16.4, 48.2, '11 VIENNA', 9, -13],
  [12, 77.2, 28.6, '12 NEW DELHI', 9, 8],
];
const SOURCES = 'SOURCES: REUTERS, AP, BBC, AL JAZEERA, NYT, THE HINDU, NEWSTALK ZB, INDIA TODAY';
const MARKETS = 'MARKETS - THU 26 NOV (US CLOSED, THANKSGIVING): NIKKEI 57,499 +0.9% | KOSPI 4,711 +0.3% | HANG SENG 22,226 +1.2% | SHANGHAI 3,476 FLAT | ASX 8,764 +0.8% | SENSEX +0.3%';

// -------------------------------------------------------------- render ----
function render(): void {
  fillRect(0, 0, W, H, PAPER);

  // Masthead.
  fillRect(8, 6, 1008, 3, INK);
  const title = 'THE WORLD TODAY';
  drawText((W - textWidth(title, 4)) / 2, 12, title, 4, INK);
  const date = 'FRIDAY 27 NOVEMBER 2026';
  drawText((W - textWidth(date, 2)) / 2, 44, date, 2, RED);
  fillRect(8, 62, 1008, 2, INK);

  // Featured grid: 3 columns x 4 rows.
  const colX = [8, 344, 680];
  const rowY = [70, 186, 302, 418];
  for (let i = 0; i < 12; i++) {
    const cx = colX[i % 3];
    const cy = rowY[Math.floor(i / 3)];
    const f = FEATURED[i];
    const num = String(i + 1);
    fillRect(cx, cy, 26, 18, RED);
    drawText(cx + (26 - textWidth(num, 2)) / 2, cy + 2, num, 2, WHITE);
    const headLines = wrapText(f.h, 24);
    if (headLines.length > 2) throw new Error(`headline ${i + 1} needs ${headLines.length} lines`);
    headLines.forEach((ln, k) => drawText(cx + 32, cy + k * 16, ln, 2, INK));
    const sumLines = wrapText(f.s, 54);
    if (sumLines.length > 4) throw new Error(`summary ${i + 1} needs ${sumLines.length} lines`);
    sumLines.forEach((ln, k) => drawText(cx, cy + 38 + k * 9, ln, 1, INK));
  }
  // Grid rules.
  for (const gx of [340, 676]) for (let y = 70; y < 524; y++) setPix(gx, y, GRID);
  for (const gy of [178, 294, 410]) for (let x = 8; x < 1016; x++) setPix(x, gy, GRID);

  // Map.
  drawText(8, 530, 'WHERE THE NEWS HAPPENED - 12 STORIES ON THE MAP', 1, BLUE);
  fillRect(MAP_X, MAP_Y, MAP_W, MAP_H, OCEAN);
  for (let lon = -150; lon <= 150; lon += 30) {
    const [x] = proj(lon, 0);
    for (let y = MAP_Y; y < MAP_Y + MAP_H; y++) setPix(Math.round(x), y, GRID);
  }
  for (let lat = 60; lat >= -60; lat -= 30) {
    const [, y] = proj(0, lat);
    for (let x = MAP_X; x < MAP_X + MAP_W; x++) setPix(x, Math.round(y), GRID);
  }
  for (const poly of CONTINENTS) {
    const pts = poly.map(([lo, la]) => proj(lo, la));
    fillPoly(pts, LAND);
    strokePoly(pts, LAND_LINE);
  }
  drawText(372, 668, 'ATLANTIC OCEAN', 1, GREY);
  drawText(120, 686, 'PACIFIC OCEAN', 1, GREY);
  drawText(760, 720, 'INDIAN OCEAN', 1, GREY);
  // Border.
  for (let x = MAP_X; x < MAP_X + MAP_W; x++) {
    setPix(x, MAP_Y, INK);
    setPix(x, MAP_Y + MAP_H - 1, INK);
  }
  for (let y = MAP_Y; y < MAP_Y + MAP_H; y++) {
    setPix(MAP_X, y, INK);
    setPix(MAP_X + MAP_W - 1, y, INK);
  }
  // Dots + labels, with an overlap guard (lesson: stacked map labels).
  const dotXY: [number, number][] = [];
  const labelRects: [number, number, number, number, string][] = [];
  for (const [n, lon, lat, label, dx, dy] of DOTS) {
    const [x, y] = proj(lon, lat);
    const ix = Math.round(x);
    const iy = Math.round(y);
    dotXY.push([ix, iy]);
    const lx = ix + dx;
    const ly = iy + dy;
    labelRects.push([lx, ly, lx + textWidth(label, 1), ly + 7, label]);
    void n;
  }
  for (let a = 0; a < labelRects.length; a++) {
    const [ax0, ay0, ax1, ay1, al] = labelRects[a];
    if (ax0 < MAP_X || ay0 < MAP_Y || ax1 > MAP_X + MAP_W || ay1 > MAP_Y + MAP_H)
      throw new Error(`label ${al} outside map`);
    for (let b = a + 1; b < labelRects.length; b++) {
      const [bx0, by0, bx1, by1, bl] = labelRects[b];
      if (ax0 < bx1 && bx0 < ax1 && ay0 < by1 && by0 < ay1)
        throw new Error(`labels overlap: ${al} vs ${bl}`);
    }
    for (const [dx0, dy0] of dotXY) {
      if (ax0 < dx0 + 5 && dx0 - 5 < ax1 && ay0 < dy0 + 5 && dy0 - 5 < ay1) {
        // The dot that owns this label sits at its anchor; allow only that one.
        const own = DOTS[a];
        const [ox, oy] = proj(own[1], own[2]);
        if (Math.round(ox) !== dx0 || Math.round(oy) !== dy0)
          throw new Error(`label ${al} covers a dot at ${dx0},${dy0}`);
      }
    }
  }
  for (const [n, lon, lat, label, dx, dy] of DOTS) {
    const [x, y] = proj(lon, lat);
    const ix = Math.round(x);
    const iy = Math.round(y);
    fillCircle(ix, iy, 5, RED);
    drawCircle(ix, iy, 5, WHITE);
    drawText(ix + dx, iy + dy, label, 1, INK);
    void n;
  }

  // Also on Friday: 23 more stories, two columns.
  drawText(8, 804, 'ALSO ON FRIDAY 27 NOVEMBER', 2, RED);
  for (let i = 0; i < ALSO.length; i++) {
    const n = 13 + i;
    const col = i < 11 ? 0 : 1;
    const row = col === 0 ? i : i - 11;
    const line = `${n}. ${ALSO[i]}`;
    if (line.length > 80) throw new Error(`also item ${n} too long: ${line.length} chars`);
    drawText(col === 0 ? 8 : 516, 826 + row * 13, line, 1, INK);
  }

  // Footer.
  for (let x = 8; x < 1016; x++) setPix(x, 988, INK);
  if (textWidth(SOURCES, 1) > 1008) throw new Error('sources line too wide');
  if (textWidth(MARKETS, 1) > 1008) throw new Error('markets line too wide');
  drawText(8, 994, SOURCES, 1, GREY);
  drawText(8, 1006, MARKETS, 1, INK);
}

render();
const outDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
mkdirSync(outDir, { recursive: true });
const png = encodePNG(px, W, H);
writeFileSync(join(outDir, 'entry.png'), png);
console.log(`wrote ${join(outDir, 'entry.png')} ${png.length} bytes ${W}x${H}`);
