import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/**
 * React Three Fiber (9.8.2, the latest) still creates a THREE.Clock, which three has deprecated and warns
 * about on every page. This gives it an equal clock of its own. Remove once Fiber has moved to THREE.Timer.
 */
const fiberClock: Plugin = {
  name: 'fiber-clock',
  apply: 'build',
  transform(code, id) {
    if (!id.includes('@react-three/fiber') || !code.includes('new THREE.Clock()')) return;
    const clock = `{ autoStart: true, startTime: 0, oldTime: 0, elapsedTime: 0, running: false,
      start() { this.startTime = this.oldTime = performance.now(); this.elapsedTime = 0; this.running = true; },
      stop() { this.getElapsedTime(); this.running = false; this.autoStart = false; },
      getElapsedTime() { this.getDelta(); return this.elapsedTime; },
      getDelta() {
        if (this.autoStart && !this.running) { this.start(); return 0; }
        if (!this.running) return 0;
        const now = performance.now(), d = (now - this.oldTime) / 1000;
        this.oldTime = now; this.elapsedTime += d; return d;
      } }`;
    return { code: code.replace('new THREE.Clock()', clock), map: null };
  },
};

// The preview serves the built pages as the host does: one file per route, 404.html for the rest.
export default defineConfig(({ isPreview }) => ({ appType: isPreview ? 'mpa' : 'spa', plugins: [react(), fiberClock] }));
