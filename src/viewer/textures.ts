import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

/**
 * Small procedural textures drawn on a canvas, so the realistic finish needs no
 * downloaded image files. Each is cached and tiles seamlessly.
 */
const cache = new Map<string, Texture>();

function make(key: string, size: number, draw: (g: CanvasRenderingContext2D, s: number) => void, repeat: [number, number] = [1, 1]) {
  const k = `${key}:${repeat.join('x')}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d')!;
  draw(g, size);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.wrapS = t.wrapT = RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 8;
  cache.set(k, t);
  return t;
}

function rand(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

function noise(g: CanvasRenderingContext2D, s: number, amount: number, seed: number, scale = 2) {
  const r = rand(seed);
  for (let i = 0; i < (s * s) / (scale * scale * 2); i++) {
    const v = (r() - 0.5) * amount;
    g.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    g.fillRect(r() * s, r() * s, scale, scale);
  }
}

/** Vertical timber slats with dark joints and grain (admin drum cladding, p.10 render). */
export const timberSlats = (repeat: [number, number]) => make('slats', 512, (g, s) => {
  const r = rand(3);
  const n = 16, w = s / n;
  for (let i = 0; i < n; i++) {
    const l = 52 + r() * 10;
    g.fillStyle = `hsl(33, 48%, ${l}%)`;
    g.fillRect(i * w, 0, w, s);
    for (let k = 0; k < 18; k++) { // grain
      g.strokeStyle = `rgba(90,55,25,${0.08 + r() * 0.12})`;
      g.lineWidth = 0.6 + r();
      const x = i * w + r() * w;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + r() * 3 - 1.5, s * 0.3, x + r() * 3 - 1.5, s * 0.7, x, s); g.stroke();
    }
    g.fillStyle = 'rgba(40,24,12,0.55)'; // joint
    g.fillRect(i * w, 0, 2, s);
  }
}, repeat);

/** Warm timber ceiling planks (canopy undersides, p.15). */
export const woodPlanks = (repeat: [number, number]) => make('planks', 512, (g, s) => {
  const r = rand(7);
  const n = 12, h = s / n;
  for (let i = 0; i < n; i++) {
    g.fillStyle = `hsl(24, 45%, ${26 + r() * 8}%)`;
    g.fillRect(0, i * h, s, h);
    for (let k = 0; k < 10; k++) {
      g.strokeStyle = `rgba(20,10,5,${0.1 + r() * 0.15})`;
      g.beginPath(); const y = i * h + r() * h; g.moveTo(0, y); g.lineTo(s, y + r() * 2 - 1); g.stroke();
    }
    g.fillStyle = 'rgba(15,8,4,0.6)';
    g.fillRect(0, i * h, s, 1.5);
  }
}, repeat);

/** Lawn: mottled greens. */
export const grass = (repeat: [number, number]) => make('grass', 512, (g, s) => {
  g.fillStyle = '#6c8a4a';
  g.fillRect(0, 0, s, s);
  const r = rand(11);
  for (let i = 0; i < 2200; i++) {
    g.fillStyle = `hsla(${78 + r() * 22}, ${22 + r() * 18}%, ${26 + r() * 22}%, 0.32)`;
    const rr = 2 + r() * 9;
    g.beginPath(); g.arc(r() * s, r() * s, rr, 0, Math.PI * 2); g.fill();
  }
  noise(g, s, 0.12, 12, 1);
}, repeat);

/** Light stone paving in a running bond (plazas and walks). */
export const paving = (repeat: [number, number]) => make('paving', 512, (g, s) => {
  const r = rand(5);
  const rows = 8, cols = 4, h = s / rows, w = s / cols;
  for (let y = 0; y < rows; y++) {
    for (let x = -1; x < cols; x++) {
      const ox = (y % 2) * w * 0.5;
      g.fillStyle = `hsl(35, ${10 + r() * 6}%, ${76 + r() * 8}%)`;
      g.fillRect(x * w + ox, y * h, w, h);
      g.strokeStyle = 'rgba(80,70,60,0.35)';
      g.strokeRect(x * w + ox + 0.5, y * h + 0.5, w - 1, h - 1);
    }
  }
  noise(g, s, 0.08, 6, 1);
}, repeat);

/** Irregular stone deck floor (roof deck, p.15). */
export const deckStone = (repeat: [number, number]) => make('deckstone', 512, (g, s) => {
  const r = rand(9);
  g.fillStyle = '#8a7c72';
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 70; i++) {
    g.fillStyle = `hsl(${20 + r() * 12}, ${10 + r() * 8}%, ${46 + r() * 14}%)`;
    const cx = r() * s, cy = r() * s, rr = 22 + r() * 30;
    g.beginPath();
    for (let a = 0; a < 7; a++) {
      const ang = (a / 7) * Math.PI * 2, d = rr * (0.7 + r() * 0.4);
      a ? g.lineTo(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d) : g.moveTo(cx + Math.cos(ang) * d, cy + Math.sin(ang) * d);
    }
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,30,25,0.4)'; g.stroke();
  }
  noise(g, s, 0.08, 10, 1);
}, repeat);

/** Asphalt road surface. */
export const asphalt = (repeat: [number, number]) => make('asphalt', 256, (g, s) => {
  g.fillStyle = '#3c3f42';
  g.fillRect(0, 0, s, s);
  noise(g, s, 0.25, 4, 1);
}, repeat);

/** Fine concrete for walls, slabs and the stair. */
export const concrete = (repeat: [number, number]) => make('concrete', 256, (g, s) => {
  g.fillStyle = '#e9e6e0';
  g.fillRect(0, 0, s, s);
  noise(g, s, 0.06, 8, 2);
}, repeat);

/** Signage lettering on a transparent background. */
export function signTexture(text: string) {
  const k = `sign:${text}`;
  const hit = cache.get(k);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 128;
  const g = c.getContext('2d')!;
  g.font = '600 78px Georgia, "Times New Roman", serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(0,0,0,0.35)';
  g.fillText(text, 515, 69);
  g.fillStyle = '#f1e9dc';
  g.fillText(text, 512, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  cache.set(k, t);
  return t;
}
