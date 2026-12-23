import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PortfolioImage } from '../content/types';
import { largestSrc } from './Picture';
import { ArrowLeft, ArrowRight, Close, Minus, Plus, Reset } from './Icons';
import './zoom-viewer.css';

interface Props {
  items: PortfolioImage[];
  index: number;
  onIndex: (i: number) => void;
  onClose: () => void;
}

interface View { s: number; x: number; y: number }
const MIN = 1;
const FIT: View = { s: 1, x: 0, y: 0 };

/**
 * Full-screen drawing viewer: wheel / pinch / buttons / keys to zoom, drag to pan.
 * Uses a modal <dialog>, so focus stays inside and Esc closes it.
 */
export function ZoomViewer({ items, index, onIndex, onClose }: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; view: View } | null>(null);
  const drag = useRef<{ x: number; y: number; view: View; moved: boolean } | null>(null);
  const [view, setView] = useState<View>(FIT);
  const [loaded, setLoaded] = useState(false);
  const [max, setMax] = useState(1);
  const item = items[index];
  const many = items.length > 1;

  // open as modal, lock page scroll, restore focus on close
  useLayoutEffect(() => {
    const trigger = document.activeElement as HTMLElement | null;
    const dialog = dialogRef.current!;
    dialog.showModal();
    const html = document.documentElement;
    const prev = html.style.overflow;
    html.style.overflow = 'hidden';
    return () => {
      html.style.overflow = prev;
      if (dialog.open) dialog.close();
      trigger?.focus({ preventScroll: true });
    };
  }, []);

  useEffect(() => { setView(FIT); setLoaded(false); setMax(1); }, [index]);

  // 100% fits the whole image; the most it zooms is the image's own size, past which it would only blur
  const measure = useCallback(() => {
    const img = imgRef.current;
    if (img?.naturalWidth && img.offsetWidth) setMax(Math.max(1, img.naturalWidth / img.offsetWidth));
  }, []);
  useEffect(() => { const on = () => { setView(FIT); measure(); }; window.addEventListener('resize', on); return () => window.removeEventListener('resize', on); }, [measure]);

  /** Keep the image from being dragged out of view. */
  const clamp = useCallback((v: View): View => {
    const stage = stageRef.current, img = imgRef.current;
    if (!stage || !img) return v;
    const s = Math.min(max, Math.max(MIN, v.s));
    if (s === 1) return FIT;
    const maxX = Math.max(0, (img.offsetWidth * s - stage.clientWidth) / 2);
    const maxY = Math.max(0, (img.offsetHeight * s - stage.clientHeight) / 2);
    return { s, x: Math.min(maxX, Math.max(-maxX, v.x)), y: Math.min(maxY, Math.max(-maxY, v.y)) };
  }, [max]);

  /** Zoom by `factor` keeping the point (cx, cy) — client coordinates — still. */
  const zoomAt = useCallback((factor: number, cx?: number, cy?: number, from?: View) => {
    setView((cur) => {
      const base = from ?? cur;
      const stage = stageRef.current!;
      const r = stage.getBoundingClientRect();
      const px = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2);
      const py = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
      const s = Math.min(max, Math.max(MIN, base.s * factor));
      const k = s / base.s;
      return clamp({ s, x: px - (px - base.x) * k, y: py - (py - base.y) * k });
    });
  }, [clamp, max]);

  // wheel zoom (non-passive so the page never scrolls behind the dialog)
  useEffect(() => {
    const stage = stageRef.current!;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0022)), e.clientX, e.clientY);
    };
    stage.addEventListener('wheel', onWheel, { passive: false });
    return () => stage.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    const step = 60;
    switch (e.key) {
      case '+': case '=': zoomAt(1.4); break;
      case '-': case '_': zoomAt(1 / 1.4); break;
      case '0': setView(FIT); break;
      case 'ArrowLeft':
        if (view.s > 1) setView((v) => clamp({ ...v, x: v.x + step }));
        else if (many) onIndex((index - 1 + items.length) % items.length);
        break;
      case 'ArrowRight':
        if (view.s > 1) setView((v) => clamp({ ...v, x: v.x - step }));
        else if (many) onIndex((index + 1) % items.length);
        break;
      case 'ArrowUp': if (view.s > 1) setView((v) => clamp({ ...v, y: v.y + step })); break;
      case 'ArrowDown': if (view.s > 1) setView((v) => clamp({ ...v, y: v.y - step })); break;
      default: return;
    }
    e.preventDefault();
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as Element).setPointerCapture?.(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), view };
      drag.current = null;
    } else {
      drag.current = { x: e.clientX, y: e.clientY, view, moved: false };
    }
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch.current && pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      zoomAt(d / pinch.current.dist, (a.x + b.x) / 2, (a.y + b.y) / 2, pinch.current.view);
    } else if (drag.current) {
      const dx = e.clientX - drag.current.x, dy = e.clientY - drag.current.y;
      if (Math.abs(dx) + Math.abs(dy) > 3) drag.current.moved = true;
      const v = drag.current.view;
      setView(clamp({ s: v.s, x: v.x + dx, y: v.y + dy }));
    }
  };
  const onPointerUp = (e: React.PointerEvent) => {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
    if (pointers.current.size === 0) drag.current = null;
  };

  const label = item.caption ?? item.alt;

  return (
    <dialog
      ref={dialogRef}
      className="zoom"
      aria-label={`Enlarged image: ${label}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={onKeyDown}
    >
      <div className="zoom__top">
        <p className="zoom__caption">
          {many && <span className="zoom__count">{index + 1} / {items.length}</span>}
          {label}
        </p>
        <button className="icon-btn" onClick={onClose} aria-label="Close enlarged image (Esc)" autoFocus>
          <Close />
        </button>
      </div>

      <div
        ref={stageRef}
        className={`zoom__stage${view.s > 1 ? ' is-zoomed' : max === 1 ? ' is-full' : ''}`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => (view.s > 1 ? setView(FIT) : zoomAt(2.5, e.clientX, e.clientY))}
      >
        {!loaded && <div className="zoom__loading" role="status">Loading image…</div>}
        <div className="zoom__canvas" style={{ transform: `translate3d(${view.x}px, ${view.y}px, 0) scale(${view.s})` }}>
          <picture key={item.src}>
            <source type="image/avif" srcSet={largestSrc(item, 'avif')} />
            <img
              ref={imgRef}
              src={largestSrc(item, 'webp')}
              alt={item.alt}
              draggable={false}
              onLoad={() => { setLoaded(true); measure(); }}
              className={loaded ? 'is-loaded' : ''}
            />
          </picture>
        </div>
      </div>

      <div className="zoom__bar" role="toolbar" aria-label="Zoom controls">
        {many && (
          <button className="icon-btn" onClick={() => onIndex((index - 1 + items.length) % items.length)} aria-label="Previous image">
            <ArrowLeft />
          </button>
        )}
        <button className="icon-btn" onClick={() => zoomAt(1 / 1.5)} disabled={view.s <= MIN} aria-label="Zoom out (minus key)"><Minus /></button>
        <output className="zoom__level" aria-live="polite">{Math.round(view.s * 100)}%</output>
        <button className="icon-btn" onClick={() => zoomAt(1.5)} disabled={view.s >= max - 0.001} aria-label="Zoom in (plus key)"><Plus /></button>
        <button className="icon-btn" onClick={() => setView(FIT)} disabled={view.s === 1} aria-label="Fit to screen (0 key)"><Reset /></button>
        {many && (
          <button className="icon-btn" onClick={() => onIndex((index + 1) % items.length)} aria-label="Next image">
            <ArrowRight />
          </button>
        )}
      </div>
      <p className="zoom__hint">Scroll or pinch to zoom · drag to move · double-click to zoom in</p>
    </dialog>
  );
}
