import { cameraRelative } from './chaseCamera.js';
import { PALETTE } from './renderer.js';
import { PHASES, POSTURES, advanceRunClock, settleRun } from './state.js';
import { STRIKE_HEIGHT } from '../entities/combat.js';

const MAX_STEP = 1 / 60;
export const MAX_FRAME_TIME = MAX_STEP * 3;

export function createSimulation({ state, owner, input, audio, fx, hud, chase, onOutcome, onMissionEvent }) {
  let placementRequested = false;
  let accumulated = 0;

  function updateMission(mission, dt, inp) {
    const { level, player, keeper, enemies, squad, elapsed: elapsedTime } = mission;
    advanceRunClock(state, dt);
    if (state.hitStop > 0) {
      state.hitStop = Math.max(0, state.hitStop - dt);
      return;
    }

    if (level.district) {
      const status = player.update(inp, state, elapsedTime, dt);
      if (status.grappleStarted) audio.playGrapple();
      if (status.swingStarted) audio.playSlash();
      if (status.recovered) hud.showToast('pierRecovered', 1.8);
      owner.advance(mission, dt);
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
    if (settleRun(state)) onOutcome(mission);
    else if (event) onMissionEvent(mission, event);
  }

  function advance(dt, previousFrame) {
    const mission = owner.current;
    if (!mission || state.phase !== PHASES.EXECUTE || dt <= 0) return null;

    if (mission.level.district) {
      accumulated = Math.min(MAX_FRAME_TIME, accumulated + dt);
      if (accumulated + 1e-9 < MAX_STEP) return mission;
      const frame = input.sample({
        dodge: mission.player.canDodge(MAX_STEP),
        strike: mission.player.canStrike(MAX_STEP),
      }, previousFrame);
      chase.look(frame.lookX ?? 0, frame.lookY ?? 0);
      const yaw = chase.yaw;
      const movement = cameraRelative(frame, yaw);
      const actions = { ...frame, ...movement };
      for (const key of ['grappleAim', 'strikeAim', 'dodgeAim']) {
        if (frame[key]) actions[key] = cameraRelative(frame[key], yaw);
      }
      let stepInput = actions;
      while (accumulated + 1e-9 >= MAX_STEP) {
        mission.elapsed += MAX_STEP;
        updateMission(mission, MAX_STEP, stepInput);
        accumulated = Math.max(0, accumulated - MAX_STEP);
        stepInput = movement;
      }
      return mission;
    }
    mission.elapsed += dt;
    const ready = state.hitStop <= 0;
    const inputFrame = input.sample({
      grapple: ready, posture: ready, placement: ready,
      strike: ready && mission.player.canStrike(Math.min(dt, MAX_STEP)),
    }, previousFrame);
    const movement = { moveX: inputFrame.moveX, moveZ: inputFrame.moveZ };
    const steps = Math.ceil(dt / MAX_STEP);
    for (let index = 0; index < steps && state.phase === PHASES.EXECUTE; index++) {
      const step = Math.min(dt - index * MAX_STEP, MAX_STEP);
      updateMission(mission, step, index === 0 ? inputFrame : movement);
    }
    return mission;
  }

  return {
    advance,
    requestPlacement() { placementRequested = true; },
    clearTransient() {
      placementRequested = false;
      accumulated = 0;
    },
  };
}
