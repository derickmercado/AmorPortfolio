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

/** Asphalt road surface. */
export const asphalt = (repeat: [number, number]) => make('asphalt', 256, (g, s) => {
  g.fillStyle = '#3c3f42';
  g.fillRect(0, 0, s, s);
  noise(g, s, 0.25, 4, 1);
}, repeat);

