const BASE_URL = import.meta.env?.BASE_URL ?? '/';

export const CLIP_PACKS = Object.freeze({
  general: 'Rig_Medium_General.glb',
  movement: 'Rig_Medium_MovementBasic.glb',
});

export const MODEL_MANIFEST = Object.freeze({
  vanguard: {
    file: 'vanguard.glb',
    scale: 0.82,
    groundOffset: 0.02,
    forwardYaw: 0, // The boots and face point along gameplay +Z.
    capeMesh: 'Rogue_Cape',
    collar: { bone: 'chest', position: [0.11, 0.13, -0.38] },
    clips: {
      idle: ['general', 'Idle_A'],
      walk: ['movement', 'Walking_A'],
      run: ['movement', 'Running_A'],
      jump: ['movement', 'Jump_Start'],
      air: ['movement', 'Jump_Idle'],
      land: ['movement', 'Jump_Land'],
      hit: ['general', 'Hit_A'],
    },
  },
  shieldBearer: { file: 'enemy_shield.glb' },
});

export function modelUrl(file, base = BASE_URL) {
  return `${base}models/${file}`;
}
