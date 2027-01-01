import { AnimationClip, AnimationMixer, LoopOnce, MathUtils, PropertyBinding } from 'three';

const TRANSITION = 0.1;
const WALK_MAX = 4.2;

export function createActorAnimation(root, clipMap, packs) {
  const mixer = new AnimationMixer(root);
  const actions = {};
  const fading = new Set();
  for (const [motion, [pack, name]] of Object.entries(clipMap)) {
    const source = packs[pack].find((clip) => clip.name === name);
    if (!source) throw new Error(`Missing animation ${pack}/${name}`);
    const tracks = source.tracks.filter((track) => track.name !== 'root.position');
    for (const track of tracks) {
      const { nodeName } = PropertyBinding.parseTrackName(track.name);
      if (!root.getObjectByName(nodeName)?.isBone) throw new Error(`Missing rig bone ${nodeName}`);
    }
    const clip = new AnimationClip(`${pack}/${name}`, source.duration, tracks);
    const action = mixer.clipAction(clip);
    if (['jump', 'land', 'hit'].includes(motion)) {
      action.setLoop(LoopOnce, 1);
      action.clampWhenFinished = true;
    }
    actions[motion] = action;
  }

  let motion;
  let wasAirborne = false;
  function play(next, fade = TRANSITION) {
    if (motion === next && !actions[next].paused) return;
    const previous = actions[motion];
    const action = actions[next];
    fading.delete(action);
    action.reset().setEffectiveWeight(1).setEffectiveTimeScale(1).play();
    // The simulation already lifted the player by the time this transition starts.
    if (next === 'jump') action.time = 0.3;
    if (previous && previous !== action) {
      action.crossFadeFrom(previous, fade, false);
      fading.add(previous);
    }
    motion = next;
  }

  function update(dt, speed, { airborne, rising, hurt }) {
    const finished = actions[motion].paused;
    if (hurt) {
      if (motion === 'hit') actions.hit.reset();
      else play('hit', 0.06);
    } else if (motion === 'hit' && !finished) {
      // Give the reaction priority over locomotion until it finishes.
    } else if (airborne) {
      if (!wasAirborne && rising) play('jump', 0.07);
      else if (motion !== 'jump' || finished || !rising) play('air');
    } else if (wasAirborne) {
      play('land', 0.07);
    } else if (motion !== 'land' || finished) {
      const run = speed > (motion === 'run' ? WALK_MAX - 0.35 : WALK_MAX);
      play(speed < 0.25 ? 'idle' : run ? 'run' : 'walk');
    }

    if (motion === 'walk') actions.walk.setEffectiveTimeScale(MathUtils.clamp(speed / 2.3, 0.45, 1.65));
    if (motion === 'run') actions.run.setEffectiveTimeScale(MathUtils.clamp(speed / 5, 0.8, 1.7));
    if (motion === 'jump') actions.jump.setEffectiveTimeScale(1.6);
    if (motion === 'land') actions.land.setEffectiveTimeScale(1.65);
    if (motion === 'hit') actions.hit.setEffectiveTimeScale(1.45);
    mixer.update(dt);
    for (const action of fading) {
      if (action.getEffectiveWeight() > 0) continue;
      action.stop();
      fading.delete(action);
    }
    wasAirborne = airborne;
  }

  function reset() {
    mixer.stopAllAction();
    fading.clear();
    wasAirborne = false;
    motion = undefined;
    play('idle');
    mixer.update(0);
  }

  reset();
  return {
    update, reset,
    dispose() {
      mixer.stopAllAction();
      mixer.uncacheRoot(root);
      fading.clear();
    },
  };
}
