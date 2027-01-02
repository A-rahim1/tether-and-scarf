import { createCampaignSaveService, createSaveService, normalizeSave } from './saveService.js';
import { canDeploy, commitDecision, createCampaignDeployment, createCheckpoint, equip, recordOutcome } from './campaign.js';
import { recordPierMeeting } from './campaignProgress.js';
import { QUAY_CHAPTER } from '../content/v2/chapters.js';
import { CAMPAIGN_VERSION, normalizeCampaignSave } from './saveMigration.js';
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

export function selectSession(search, browserStorage) {
  const isRework = search.get('rework') === '2';
  const storage = isRework ? createCampaignSaveService(browserStorage) : createSaveService(browserStorage);
  return { campaign: legacyMission, storage, isRework };
}

export function createSession({
  root, touchRoot, storage, campaign, lighting, isTouch, isRework,
  state, view, audio, fx, input, invalidate, loadPlayerModel,
}) {
  const loaded = storage.read();
  let save = loaded.save;
  let sessionNotice = loaded.error === 'saveBlocked' ? 'saveSession' : loaded.error;
  let saveError;
  let selected = isRework ? QUAY_CHAPTER.number : save.checkpoint;
  let reward = 0;
  let pendingOutcome = null;
  let checkpointSaveError;
  const i18n = createI18n(save.language);
  const { t } = i18n;
  const owner = createMissionOwner(view.scene, state, campaign, isRework);
  let loading = null;

  function notice() {
    const key = saveError ?? checkpointSaveError ?? sessionNotice;
    return key ? `<p class="ts-notice" role="status">${t(key)}</p>` : '';
  }

  function saveChange(change) {
    if (sessionNotice) {
      const next = change(save);
      if (next) save = next.version === CAMPAIGN_VERSION ? normalizeCampaignSave(next) : normalizeSave(next);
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
    if (!point) return false;
    const pos = mission.player.getPosition();
    return Math.hypot(point.x - pos.x, point.z - pos.z) <= 2.6;
  }

  function updateHud(dt = 0) {
    const mission = owner.current;
    hud.update(state, mission?.enemies?.aliveCount() ?? 0, dt,
      mission ? view.offscreenLockDirection(mission.player.getLockPosition()) : '',
      mission?.objective, clueNearby(mission), (mission?.level.coverNodes.length ?? 0) > 1, Boolean(mission?.level.district));
  }

  function renderPhase() {
    overlays.sync(state, save, state.phase === PHASES.DEBRIEF ? owner.current.level.meta.id : selected,
      reward, pendingOutcome || checkpointSaveError, loading?.failed);
    pauseMenu.sync(state.phase === PHASES.PAUSE);
    updateHud();
  }

  function showPhase(phase) {
    input.clear();
    simulation.clearTransient();
    view.chase.clearPendingLook();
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
    const checkpoint = isRework ? createCampaignDeployment(save) : createCheckpoint(save, chapter);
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
    const isPier = Boolean(mission.level.district);
    input.setChase(isPier);
    hud.setChase(isPier);
    fx.reset();
    reward = 0;
    pendingOutcome = null;
    const { level } = mission;
    const deployment = isPier ? { treatment: 'quay' } :
      campaign.prepareDeployment(mission, state, save.decisions, withOpening);
    if (isPier) withOpening = false;
    view.setTreatment(lighting ?? deployment.treatment);
    state.camera.targetX = level.playerSpawn.x;
    state.camera.targetZ = level.playerSpawn.z;
    if (isPier) view.resetChase(mission.player, level);
    else view.resetCamera(state.camera);

    function startPlay() {
      showPhase(PHASES.EXECUTE);
      hud.showHint(isPier ? (isTouch ? 'pierTouch' : 'pierDesktop') : isTouch ? 'touchControls' : 'desktopControls');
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
    selected = isRework ? QUAY_CHAPTER.number : save.checkpoint;
    owner.dispose();
    dialogue.reset();
    fx.reset();
    showPhase(PHASES.PREP);
  }

  function savePierCheckpoint() {
    const saved = saveChange(recordPierMeeting);
    checkpointSaveError = saved ? undefined : saveError;
    saveError = undefined;
    return saved;
  }

  function showCheckpointFeedback() {
    const saved = savePierCheckpoint();
    const message = saved ? (sessionNotice ? 'pierCheckpointSession' : 'pierCheckpointSaved') : 'pierCheckpointRetry';
    hud.showToast(message, 4);
  }

  function saveOutcome() {
    const { chapter, won, defeated, id } = pendingOutcome;
    let payout = 0;
    const saved = saveChange((current) => {
      const result = recordOutcome(current, chapter, won, defeated, id);
      payout = result?.reward ?? 0;
      return result?.save;
    });
    if (saved) pendingOutcome = null;
    reward = saved ? payout : 0;
  }

  function enterDebrief(mission) {
    const won = state.run.outcome === 'victory';
    pendingOutcome = {
      chapter: mission.level.meta.id, won, defeated: state.run.sentinelsDefeated,
      id: crypto.getRandomValues(new Uint32Array(4)).join('-'),
    };
    saveOutcome();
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
    if (document.hidden || state.phase !== PHASES.PAUSE) return;
    showPhase(PHASES.EXECUTE);
    if (checkpointSaveError) showCheckpointFeedback();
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
      if (!isRework && canDeploy(save, chapter)) selected = chapter;
      renderPhase();
    },
    prep: openPrep,
    retryLoad: () => { if (loading?.failed) deploy(loading.chapter, loading.withOpening); },
    retry: () => deploy(owner.current.level.meta.id, false),
    retrySave: () => {
      if (pendingOutcome) saveOutcome();
      else if (checkpointSaveError) savePierCheckpoint();
      renderPhase();
    },
    replay: () => replayExchange(PHASES.DEBRIEF),
    reset: () => {
      if (!window.confirm(t('confirmReset'))) return;
      const result = storage.reset();
      saveError = result.error;
      if (result.save) {
        save = result.save;
        sessionNotice = null;
        checkpointSaveError = undefined;
        selected = isRework ? QUAY_CHAPTER.number : save.checkpoint;
        applySettings();
        showPhase(PHASES.LANGUAGE);
      } else renderPhase();
    },
  }, notice, isRework);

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
    state, owner, input, audio, fx, hud, chase: view.chase, onOutcome: enterDebrief,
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
    if (mission.checkpointReached) {
      mission.checkpointReached = false;
      showCheckpointFeedback();
    }
    if (mission.level.district) mission.level.update(mission.elapsed, mission.keeperPosition, mission.keeperRoute.arrived);
    else mission.level.update(mission.elapsed, mission.player.getPosition());
    fx.update(dt);
    if (mission.level.district) view.updateChase(mission.player, mission.level, dt);
    else view.updateCamera(state.camera, dt);
    updateHud(dt);
  }

  return { advance, pause, resume };
}
