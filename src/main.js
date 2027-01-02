import { createSession, selectSession } from './core/session.js';
import { MAX_FRAME_TIME } from './core/simulation.js';
import { PHASES, createInitialState } from './core/state.js';
import { createRendererBundle } from './core/renderer.js';
import { createInputController } from './core/input.js';
import { createAudio } from './core/audio.js';
import './ui/layout.css';
import { createFxSystem } from './core/fx.js';

const search = new URLSearchParams(window.location.search);
const state = createInitialState();
const view = createRendererBundle(document.getElementById('game-canvas'));
const audio = createAudio();
const fx = createFxSystem(view.scene, view.quality.burstCapacity);
const input = createInputController();
let lastTime = performance.now();
let drawRequested = true;
let atmosphereTime = 0;

const session = createSession({
  ...selectSession(search),
  loadPlayerModel: search.get('rework') === '2'
    ? () => import('./assets/modelCache.js').then(({ loadVanguard }) => loadVanguard())
    : undefined,
  root: document.getElementById('overlay-root'),
  touchRoot: document.getElementById('touch-controls'),
  lighting: search.get('lighting'),
  isTouch: 'ontouchstart' in window || navigator.maxTouchPoints > 0,
  state, view, audio, fx, input,
  invalidate() {
    drawRequested = true;
    lastTime = performance.now();
  },
});

for (const gesture of ['pointerdown', 'keydown']) {
  window.addEventListener(gesture, () => { if (!document.hidden) audio.unlock(); }, { once: true });
}

window.addEventListener('keydown', (event) => {
  if (event.code !== 'Escape' || event.repeat) return;
  if (state.phase === PHASES.EXECUTE || state.phase === PHASES.PAUSE) {
    event.preventDefault();
    if (state.phase === PHASES.EXECUTE) session.pause();
    else session.resume();
  }
});

window.addEventListener('resize', () => {
  view.chase.clearPendingLook();
  drawRequested = true;
});
window.addEventListener('blur', () => { view.chase.clearPendingLook(); });

document.addEventListener('visibilitychange', () => {
  if (document.hidden) session.pause();
  lastTime = performance.now();
});

function loop(now) {
  const previousFrame = lastTime;
  const dt = Math.max(0, Math.min((now - previousFrame) / 1000, MAX_FRAME_TIME));
  lastTime = now;

  if (!document.hidden) {
    session.advance(dt, previousFrame);
    if (drawRequested || state.phase === PHASES.EXECUTE) {
      atmosphereTime += dt;
      view.updateAtmosphere(atmosphereTime);
      view.renderer.render(view.scene, view.camera);
      drawRequested = false;
    }
  }
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
