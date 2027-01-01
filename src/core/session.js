import { createSaveService } from './saveService.js';
import { canDeploy, commitDecision, createCheckpoint, equip, recordOutcome } from './campaign.js';
import { createI18n } from './i18n.js';
import { createMissionOwner } from './mission.js';
import { createSimulation } from './simulation.js';
import { PHASES, setPhase } from './state.js';
import { legacyMission } from '../legacy/mission.js';
import { createHud } from '../ui/hud.js';
import { createOverlayManager } from '../ui/prepScreen.js';
import { createPauseMenu } from '../ui/pause.js';
import { createDialogue } from '../ui/dialogue.js';
import { renderChoice } from '../ui/choices.js';

export function selectSession(search, liveStorage = createSaveService()) {
  if (search.get('rework') !== '2') return { campaign: legacyMission, storage: liveStorage };

  // Use the same save rules with a fresh store for each page load.
  const data = new Map();
  const storage = createSaveService(() => ({
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: (key) => data.delete(key),
  }));
  return { campaign: legacyMission, storage };
}

export function createSession({
  root, touchRoot, storage, campaign, lighting, isTouch,
  state, view, audio, fx, input, invalidate, loadPlayerModel,
}) {
  const loaded = storage.read();
  let save = loaded.save;
  let sessionNotice = loaded.error === 'saveBlocked' ? 'saveSession' : loaded.error;
  let saveError;
  let selected = save.checkpoint;
  let reward = 0;
  let pendingOutcome = false;
  const i18n = createI18n(save.language);
  const { t } = i18n;
  const owner = createMissionOwner(view.scene, state, campaign);
  let loading = null;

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
      reward, pendingOutcome, loading?.failed);
    pauseMenu.sync(state.phase === PHASES.PAUSE);
    updateHud();
  }

  function showPhase(phase) {
    input.clear();
    simulation.clearPlacement();
    setPhase(state, phase);
    input.setEnabled(phase === PHASES.EXECUTE);
    if (phase === PHASES.EXECUTE) document.activeElement?.blur();
    const showTouch = isTouch && phase === PHASES.EXECUTE;
    touchRoot.classList.toggle('active', showTouch);
    touchRoot.setAttribute('aria-hidden', String(!showTouch));
    renderPhase();
    invalidate();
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
    if (!loadPlayerModel) {
      startDeployment(checkpoint, withOpening);
      return;
    }

    const request = { chapter, withOpening, failed: false };
    loading = request;
    showPhase(PHASES.LOADING);
    loadPlayerModel().then((model) => {
      if (loading !== request) {
        model.dispose();
        return;
      }
      loading = null;
      startDeployment(checkpoint, withOpening, model);
    }, (error) => {
      if (loading !== request) return;
      console.warn('Vanguard assets failed to load', error);
      request.failed = true;
      renderPhase();
    });
  }

  function startDeployment(checkpoint, withOpening, model) {
    const mission = owner.start(checkpoint, model);
    dialogue.reset();
    hud.reset();
    fx.reset();
    reward = 0;
    pendingOutcome = false;
    const { level } = mission;
    const deployment = campaign.prepareDeployment(mission, state, save.decisions, withOpening);
    view.setTreatment(lighting ?? deployment.treatment);
    state.camera.targetX = level.playerSpawn.x;
    state.camera.targetZ = level.playerSpawn.z;
    view.resetCamera(state.camera);

    function startPlay() {
      showPhase(PHASES.EXECUTE);
      hud.showHint(isTouch ? 'touchControls' : 'desktopControls');
    }
    function afterOpening() {
      if (deployment.chooseBeforePlay) choose(mission, startPlay);
      else startPlay();
    }
    if (withOpening) playText(mission, deployment.opening, afterOpening);
    else afterOpening();
  }

  function openPrep() {
    loading = null;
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
    onSelectPlacement: () => simulation.requestPlacement(),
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
    retryLoad: () => { if (loading?.failed) deploy(loading.chapter, loading.withOpening); },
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

  const simulation = createSimulation({
    state, owner, input, audio, fx, hud, onOutcome: enterDebrief,
    onMissionEvent: (mission, event) => {
      if (event === 'choose') choose(mission, () => {
        hud.showToast('roofRestored', 2.5);
        showPhase(PHASES.EXECUTE);
      });
      else hud.showToast(event, 2.5);
    },
  });

  applySettings();
  showPhase(save.language ? PHASES.PREP : PHASES.LANGUAGE);

  function advance(dt, previousFrame) {
    const mission = simulation.advance(dt, previousFrame);
    if (!mission) return;
    mission.level.update(mission.elapsed, mission.player.getPosition());
    fx.update(dt);
    view.updateCamera(state.camera, dt);
    updateHud(dt);
  }

  return { advance, pause, resume };
}
