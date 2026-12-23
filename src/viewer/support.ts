/** Small helpers with no three.js import, safe for the main bundle. */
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
