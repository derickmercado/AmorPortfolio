/** Small helpers with no three.js import, safe for the main bundle. */

/** Projects that have a 3D viewer so far. */
export const viewerSlugs = new Set(['rio-verde-center', 'two-storey-residence', 'modular-coffee-shop', 'bgc-pulse-station']);

let webgl: boolean | undefined;
export function hasWebGL(): boolean {
  if (webgl !== undefined) return webgl;
  // ?webgl=0 forces the image fallback, for testing
  if (new URLSearchParams(window.location.search).get('webgl') === '0') return (webgl = false);
  try {
    const c = document.createElement('canvas');
    webgl = !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    webgl = false;
  }
  return webgl;
}

/**
 * True when a real GLB has been dropped at `url`. Reads the first 4 bytes and
 * checks the glTF magic, so an HTML fallback page or a 404 counts as missing.
 */
export async function glbExists(url: string): Promise<boolean> {
  try {
    const res = await fetch(url, { headers: { Range: 'bytes=0-3' } });
    if (!res.ok) return false;
    const bytes = new Uint8Array(await res.arrayBuffer()).slice(0, 4);
    return String.fromCharCode(...bytes) === 'glTF';
  } catch {
    return false;
  }
}
