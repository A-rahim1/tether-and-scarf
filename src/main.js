import { createSaveService } from './core/saveService.js';
import { canDeploy, commitDecision, createCheckpoint, equip, recordOutcome } from './core/campaign.js';
import { createI18n } from './core/i18n.js';
import { createMissionOwner } from './core/mission.js';
import { PHASES, POSTURES, createInitialState, setPhase, advanceRunClock, settleRun } from './core/state.js';
import { createRendererBundle, PALETTE } from './core/renderer.js';
import { createInputController } from './core/input.js';
import { createAudio } from './core/audio.js';
import { createFxSystem } from './core/fx.js';
import { STRIKE_HEIGHT } from './entities/combat.js';
import { createHud } from './ui/hud.js';
import { createOverlayManager } from './ui/prepScreen.js';
import { createPauseMenu } from './ui/pause.js';
import { createDialogue } from './ui/dialogue.js';
import { renderChoice } from './ui/choices.js';

const root = document.getElementById('overlay-root');
const touchRoot = document.getElementById('touch-controls');
const storage = createSaveService();
const loaded = storage.read();
let save = loaded.save;
let sessionNotice = loaded.error === 'saveBlocked' ? 'saveSession' : loaded.error;
let saveError;
let selected = save.checkpoint;
let reward = 0;
let pendingOutcome = false;
let lastTime = performance.now();
let placementRequested = false;
let drawRequested = true;

const i18n = createI18n(save.language);
const { t } = i18n;
const state = createInitialState();
const view = createRendererBundle(document.getElementById('game-canvas'));
const audio = createAudio();
const fx = createFxSystem(view.scene, view.quality.burstCapacity);
const owner = createMissionOwner(view.scene, state);
const input = createInputController();
const isTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;

for (const gesture of ['pointerdown', 'keydown']) {
  window.addEventListener(gesture, () => { if (!document.hidden) audio.unlock(); }, { once: true });
}

function notice() {
  const key = saveError ?? sessionNotice;
  return key ? `<p class="ts-notice" role="status">${t(key)}</p>` : '';
}

function saveChange(change) {
  if (sessionNotice) {
    save = change(save) ?? save;
    saveError = null;
    return true;
  }
  const result = storage.write(change);
  saveError = result.error;
  if (result.error) return false;
  save = result.save;
  return true;
}

function applySettings() {
  i18n.setLanguage(save.language);
  audio.setMuted(save.settings.muted);
  hud.localize(audio.isMuted());
}

function setLanguage(language) {
  const success = saveChange((current) => ({ ...current, language }));
  if (success) applySettings();
  return success;
}

function toggleLanguage() {
  setLanguage(i18n.language === 'bn' ? 'en' : 'bn');
}

function clueNearby(mission) {
  if (!mission || mission.clueRead || state.run.gateOpening > 0) return false;
  const point = mission.level.clue;
  const pos = mission.player.getPosition();
  return Math.hypot(point.x - pos.x, point.z - pos.z) <= 2.6;
}

function updateHud(dt = 0) {
  const mission = owner.current;
  hud.update(state, mission?.enemies.aliveCount() ?? 0, dt,
    mission ? view.offscreenLockDirection(mission.player.getLockPosition()) : '',
    mission?.objective, clueNearby(mission), (mission?.level.coverNodes.length ?? 0) > 1);
}

function renderPhase() {
  overlays.sync(state, save, state.phase === PHASES.DEBRIEF ? owner.current.level.meta.id : selected,
    reward, pendingOutcome);
  pauseMenu.sync(state.phase === PHASES.PAUSE);
  updateHud();
}

function showPhase(phase) {
  drawRequested = true;
  input.clear();
  placementRequested = false;
  setPhase(state, phase);
  input.setEnabled(phase === PHASES.EXECUTE);
  if (phase === PHASES.EXECUTE) document.activeElement?.blur();
  const showTouch = isTouch && phase === PHASES.EXECUTE;
  touchRoot.classList.toggle('active', showTouch);
  touchRoot.setAttribute('aria-hidden', String(!showTouch));
  renderPhase();
  lastTime = performance.now();
}

function playText(mission, lines, done) {
  showPhase(PHASES.NARRATIVE);
  dialogue.play(lines, () => { if (owner.current === mission) done(); });
}

function choose(mission, done) {
  const { id, story } = mission.level.meta;
  showPhase(PHASES.NARRATIVE);
  renderChoice(root, t, story.decision, (option) => {
    if (owner.current !== mission || !saveChange((current) => commitDecision(current, id, option))) return false;
    const choice = save.decisions[story.decision.id];
    if (!choice) return false;
    owner.applyChoice(mission, choice);
    done();
    return true;
  }, toggleLanguage, notice);
}

function deploy(chapter, withOpening) {
  const checkpoint = createCheckpoint(save, chapter);
  if (!checkpoint) return;
  audio.playUiClick();
  const mission = owner.start(checkpoint);
  dialogue.reset();
  hud.reset();
  fx.reset();
  reward = 0;
  pendingOutcome = false;
  const { level, keeper, player } = mission;
  const lighting = new URLSearchParams(window.location.search).get('lighting');
  view.setTreatment(lighting ?? (chapter === 3 ? 'memory' : 'dusk'));
  state.camera.targetX = level.playerSpawn.x;
  state.camera.targetZ = level.playerSpawn.z;
  view.resetCamera(state.camera);

  if (chapter === 2) keeper.order(player.getPosition(), state);
  function startPlay() {
    showPhase(PHASES.EXECUTE);
    hud.showHint(isTouch ? 'touchControls' : 'desktopControls');
  }
  function afterOpening() {
    if (chapter !== 2 && !mission.choice) choose(mission, startPlay);
    else startPlay();
  }
  if (!withOpening) {
    afterOpening();
    return;
  }
  const lines = [...level.meta.story.opening];
  if (chapter === 2 && save.decisions.market) lines.unshift(save.decisions.market === 'stall' ? 'stallEcho' : 'bellEcho');
  playText(mission, lines, afterOpening);
}

function openPrep() {
  selected = save.checkpoint;
  owner.dispose();
  dialogue.reset();
  fx.reset();
  showPhase(PHASES.PREP);
}

function saveOutcome() {
  const chapter = owner.current.level.meta.id;
  const won = state.run.outcome === 'victory';
  let payout = 0;
  pendingOutcome = !saveChange((current) => {
    const result = recordOutcome(current, chapter, won, state.run.sentinelsDefeated);
    payout = result?.reward ?? 0;
    return result?.save;
  });
  reward = pendingOutcome ? 0 : payout;
}

function enterDebrief(mission) {
  saveOutcome();
  const won = state.run.outcome === 'victory';
  audio.playOutcome(won);
  if (won) {
    playText(mission, mission.level.meta.story.closing, () => showPhase(PHASES.DEBRIEF));
  } else {
    showPhase(PHASES.DEBRIEF);
  }
}

function pause() {
  if (state.phase === PHASES.EXECUTE) showPhase(PHASES.PAUSE);
}

function resume() {
  if (!document.hidden && state.phase === PHASES.PAUSE) showPhase(PHASES.EXECUTE);
}

function replayExchange(returnPhase) {
  if (!dialogue.canReplay) return;
  const mission = owner.current;
  showPhase(PHASES.NARRATIVE);
  dialogue.replay(() => { if (owner.current === mission) showPhase(returnPhase); });
}

const hud = createHud({
  i18n, onPause: pause,
  onToggleMute: () => {
    const muted = !audio.isMuted();
    audio.setMuted(muted);
    saveChange((current) => ({ ...current, settings: { ...current.settings, muted } }));
    return muted;
  },
  onSelectPlacement: () => { placementRequested = true; },
  onClue: () => {
    const mission = owner.current;
    if (state.phase !== PHASES.EXECUTE || !clueNearby(mission)) return;
    mission.clueRead = true;
    playText(mission, mission.level.meta.story.clue, () => showPhase(PHASES.EXECUTE));
  },
});

const overlays = createOverlayManager(root, i18n, {
  language: (language) => {
    if (setLanguage(language)) showPhase(PHASES.PREP);
    else renderPhase();
  },
  toggleLanguage: () => { toggleLanguage(); renderPhase(); },
  equip: (id) => {
    if (saveChange((current) => equip(current, id))) audio.playUiClick();
    renderPhase();
  },
  deploy: () => deploy(selected, true),
  select: (chapter) => {
    if (canDeploy(save, chapter)) selected = chapter;
    renderPhase();
  },
  prep: openPrep,
  retry: () => deploy(owner.current.level.meta.id, false),
  retrySave: () => { if (pendingOutcome) saveOutcome(); renderPhase(); },
  replay: () => replayExchange(PHASES.DEBRIEF),
  reset: () => {
    if (!window.confirm(t('confirmReset'))) return;
    const result = storage.reset();
    saveError = result.error;
    if (result.save) {
      save = result.save;
      sessionNotice = null;
      selected = save.checkpoint;
      applySettings();
      showPhase(PHASES.LANGUAGE);
    } else renderPhase();
  },
}, notice);

const dialogue = createDialogue(root, t, toggleLanguage, notice);
const pauseMenu = createPauseMenu({
  t, notice, onResume: resume,
  onLanguage: () => { toggleLanguage(); renderPhase(); },
  onRestart: () => { if (window.confirm(t('confirmRestart'))) deploy(owner.current.level.meta.id, false); },
  onReturnToPrep: () => { if (window.confirm(t('confirmPrep'))) openPrep(); },
  canReplay: () => dialogue.canReplay,
  onReplay: () => replayExchange(PHASES.PAUSE),
});

applySettings();
showPhase(save.language ? PHASES.PREP : PHASES.LANGUAGE);

window.addEventListener('keydown', (event) => {
  if (event.code !== 'Escape' || event.repeat) return;
  if (state.phase === PHASES.EXECUTE || state.phase === PHASES.PAUSE) {
    event.preventDefault();
    if (state.phase === PHASES.EXECUTE) pause();
    else resume();
  }
});

window.addEventListener('resize', () => { drawRequested = true; });

document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause();
  lastTime = performance.now();
});

function updateMission(mission, dt, inp) {
  const { level, player, keeper, enemies, squad, elapsed: elapsedTime } = mission;
  advanceRunClock(state, dt);
  if (state.hitStop > 0) {
    state.hitStop = Math.max(0, state.hitStop - dt);
    return;
  }

  if (inp.placementPressed || placementRequested) {
    keeper.selectAlternative(state);
    placementRequested = false;
  }
  if (inp.posturePressed) {
    const oldPosture = state.run.posture;
    const order = keeper.order(player.getPosition(), state);
    hud.showOrder(order, level.coverNodes.find(({ id }) => id === state.run.holdId)?.label);
    if (oldPosture !== state.run.posture) audio.playPosture(state.run.posture === POSTURES.HOLD);
  }

  const weakAnchors = enemies.getWeakPointAnchors();
  const position = player.getPosition();
  const targets = inp.strikePressed ? enemies.getStrikeTargets(position.y + STRIKE_HEIGHT) : [];
  const pStatus = player.update(inp, state, elapsedTime, dt, weakAnchors, targets);
  state.run.momentumReady = pStatus.isCritReady;
  state.run.combo = pStatus.swing?.step ?? 0;

  if (pStatus.grappleStarted) {
    audio.playGrapple();
    fx.spawnBurst(position.clone().setY(position.y + 1), {
      color: PALETTE.pylonCyan, count: 6, speed: 5, scale: 0.75, life: 0.28, gravity: 4,
    });
  }
  if (pStatus.swingStarted) audio.playSlash(pStatus.swing.momentum);
  for (const impact of enemies.applyPlayerStrike(pStatus.swing, pStatus.strikeOrigin, state, player.visible)) {
    audio.playHit(impact.kind, impact.killed);
    fx.strikeImpact(impact);
    if (impact.interrupted) hud.showToast(impact.killed ? 'interruptedDown' : 'interrupted', 1.15);
    else if (impact.killed) hud.showToast(impact.enemy.kind === 'hunter' ? 'hunterDown' : 'sentinelDown', 0.9);
    else if (impact.kind === 'weak') hud.showToast('weakHit', 0.85);
    else if (impact.kind === 'armored') hud.showToast('armoredHit', 0.85);
  }

  const dangers = enemies.getDangers();
  if (dangers.length && !mission.warned) {
    mission.warned = true;
    hud.showHint('slamHint');
  }
  const squadBonus = squad.update(position, keeper.getPosition(), enemies, state, elapsedTime, dt, dangers, player.visible);
  const { markPosition } = keeper.update(position, state, elapsedTime, dt, squadBonus, dangers,
    (origin) => enemies.markNearest(origin, player.visible));
  if (markPosition) {
    audio.playPosture(false);
    fx.spawnBurst(markPosition, { color: PALETTE.pylonCyan, count: 10, speed: 3, life: 0.5, gravity: 0 });
    hud.showToast('marked', 1.65);
  }
  const hadHunter = state.run.hunterActive;
  enemies.update(position, keeper, squadBonus.aggroTargets, state, elapsedTime, dt);
  if (!hadHunter && state.run.hunterActive) {
    hud.showToast(state.run.holdId === 'bell' ? 'hunterBell' : 'hunterMarket', 1.5);
  }

  if (state.run.gateOpening > 0) {
    const focus = Math.min(1, state.run.gateOpening / 0.45);
    state.camera.targetX += (level.gatePos.x - state.camera.targetX) * focus;
    state.camera.targetZ += (level.gatePos.z - state.camera.targetZ) * focus;
  }

  const event = owner.advance(mission, dt);
  if (settleRun(state)) enterDebrief(mission);
  else if (event === 'choose') choose(mission, () => {
    hud.showToast('roofRestored', 2.5);
    showPhase(PHASES.EXECUTE);
  });
  else if (event) hud.showToast(event, 2.5);
}

const MAX_STEP = 1 / 60;
let atmosphereTime = 0;

function loop(now) {
  const previousFrame = lastTime;
  const dt = Math.max(0, Math.min((now - previousFrame) / 1000, MAX_STEP * 3));
  lastTime = now;

  if (!document.hidden) {
    const mission = owner.current;
    if (state.phase === PHASES.EXECUTE && dt > 0) {
      mission.elapsed += dt;
      const ready = state.hitStop <= 0;
      const inputFrame = input.sample({
        grapple: ready, posture: ready, placement: ready,
        strike: ready && mission.player.canStrike(Math.min(dt, MAX_STEP)),
      }, previousFrame);
      const movement = { moveX: inputFrame.moveX, moveZ: inputFrame.moveZ };
      let remaining = dt;
      let stepInput = inputFrame;
      while (remaining > 0 && state.phase === PHASES.EXECUTE) {
        const step = Math.min(remaining, MAX_STEP);
        updateMission(mission, step, stepInput);
        stepInput = movement;
        remaining -= step;
      }
      mission.level.update(mission.elapsed, mission.player.getPosition());
      fx.update(dt);
      view.updateCamera(state.camera, dt);
      updateHud(dt);
    }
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
