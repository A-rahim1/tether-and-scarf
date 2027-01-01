export const STRIKE_REACH = 3.2;
export const STRIKE_HALF_ARC = Math.PI * 0.36;
export const STRIKE_HEIGHT = 1.15;
export const MOMENTUM_WINDOW = 0.65;
const COMBO_WINDOW = 0.72;
const CHAIN = [
  { damage: 24, start: 0.045, end: 0.14, recovery: 0.23 },
  { damage: 30, start: 0.035, end: 0.13, recovery: 0.24 },
  { damage: 40, start: 0.065, end: 0.19, recovery: 0.34 },
];

export function createCombat() {
  let swing;
  let chain = 0;
  let comboLeft = 0;

  function start(yaw, momentum) {
    chain = comboLeft > 0 ? (chain + 1) % CHAIN.length : 0;
    const timing = CHAIN[chain];
    comboLeft = COMBO_WINDOW;
    swing = { ...timing, age: 0, yaw, momentum, step: chain + 1, contacted: new Set() };
    return swing;
  }

  function advance(dt) {
    comboLeft -= dt;
    if (swing) {
      swing.age += dt;
      if (swing.age >= swing.recovery) swing = null;
    }
    return swing;
  }

  return {
    start, advance,
    canStrike: (dt) => !swing || swing.age + dt >= swing.recovery,
    reset() { swing = null; chain = 0; comboLeft = 0; },
  };
}

export function canBeHit(enemy) {
  return enemy.alive && enemy.aiState !== 'dying' && enemy.hp > 0;
}

export function isRear(origin, enemy) {
  const dx = origin.x - enemy.root.position.x;
  const dz = origin.z - enemy.root.position.z;
  return dx * Math.sin(enemy.yaw) + dz * Math.cos(enemy.yaw) < -0.2 * Math.hypot(dx, dz);
}

function inArc(origin, point, yaw, radius = 0) {
  const dx = point.x - origin.x;
  const dz = point.z - origin.z;
  const distance = Math.hypot(dx, dz);
  return distance <= STRIKE_REACH + radius && Math.abs(point.y - origin.y) <= 0.88 &&
    (distance <= radius || dx * Math.sin(yaw) + dz * Math.cos(yaw) >= distance * Math.cos(STRIKE_HALF_ARC));
}

export function assistStrike(origin, yaw, targets, visible) {
  let best = 0.68;
  let assisted = yaw;
  for (const target of targets) {
    if (!inArc(origin, target.body, yaw, 0.6) || !visible(origin, target.body)) continue;
    const toward = Math.atan2(target.body.x - origin.x, target.body.z - origin.z);
    const difference = Math.atan2(Math.sin(toward - yaw), Math.cos(toward - yaw));
    if (Math.abs(difference) >= best) continue;
    best = Math.abs(difference);
    assisted = toward;
  }
  return assisted;
}

export function resolveSwing(swing, origin, targets, visible, bladeLevel, applyDamage) {
  if (!swing || swing.age < swing.start || swing.age > swing.end) return [];
  const impacts = [];
  for (const target of targets) {
    const { enemy, body, weak } = target;
    if (!canBeHit(enemy) || swing.contacted.has(enemy.id)) continue;
    const crystal = weak && isRear(origin, enemy) && inArc(origin, weak, swing.yaw, 0.25) && visible(origin, weak);
    if (!crystal && (!inArc(origin, body, swing.yaw, 0.6) || !visible(origin, body))) continue;
    swing.contacted.add(enemy.id);
    const marked = enemy.markTime > 0;
    const armored = !crystal && !marked && enemy.kind === 'sentinel' && !isRear(origin, enemy);
    const kind = crystal ? 'weak' : armored ? 'armored' : 'normal';
    const damage = Math.round((crystal && swing.momentum ? 110 :
      swing.damage * (crystal ? 2.1 : marked ? 1.55 : armored ? 0.5 : 1) * (swing.momentum ? 1.4 : 1)) *
      (1 + (bladeLevel - 1) * 0.2));
    const interrupted = enemy.aiState === 'windup' &&
      (crystal || (marked && swing.momentum) || (!armored && swing.step === 3));
    impacts.push({
      enemy, kind, interrupted, momentum: swing.momentum,
      position: crystal ? weak : body,
      killed: applyDamage(enemy, damage, interrupted),
    });
  }
  return impacts;
}
