const ACTIONS = {
  ShiftLeft: 'grapple',
  ShiftRight: 'grapple',
  Space: 'grapple',
  KeyE: 'strike',
  KeyJ: 'strike',
  KeyQ: 'posture',
  KeyR: 'placement',
};
const MOVEMENT = new Set(['KeyA', 'KeyD', 'KeyW', 'KeyS', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown']);
const BUFFER_MS = 150;
const JOYSTICK_RADIUS = 44;
const DEAD_ZONE = 7;

export function createInputController({
  keyboard = window,
  document: doc = document,
  now = () => performance.now(),
} = {}) {
  const keys = new Set();
  const queues = { grapple: [], strike: [], posture: [], placement: [], dodge: [] };
  const bindings = new AbortController();
  const joyZone = doc.getElementById('joystick-zone');
  const joyKnob = doc.getElementById('joystick-knob');
  const lookZone = doc.getElementById('game-canvas');
  let enabled = true;
  let chase = false;
  let look = null;
  let lookX = 0;
  let lookY = 0;
  let joystick = null;
  let joyX = 0;
  let joyZ = 0;
  const touchButtons = [];

  function listen(target, event, callback) {
    target?.addEventListener(event, callback, { signal: bindings.signal });
  }

  function enqueue(action) {
    const press = { timestamp: now(), aim: ['grapple', 'strike', 'dodge'].includes(action) ? readMovement() : null };
    queues[action].push(press);
    return press;
  }

  listen(keyboard, 'keydown', (event) => {
    const { code, repeat, target } = event;
    if (chase && code === 'KeyR') return;
    const action = chase && code === 'KeyQ' ? 'dodge' : ACTIONS[code];
    if (!enabled || event.defaultPrevented || (!action && !MOVEMENT.has(code))) return;
    if (target?.closest?.('input, select, textarea, [contenteditable]') ||
        (code === 'Space' && target?.closest?.('button'))) return;
    event.preventDefault();
    if (repeat || keys.has(code)) return;
    keys.add(code);
    if (action) enqueue(action);
  });
  listen(keyboard, 'keyup', (event) => keys.delete(event.code));
  listen(keyboard, 'blur', clear);
  listen(keyboard, 'resize', clear);
  listen(keyboard, 'orientationchange', clear);
  listen(doc, 'visibilitychange', () => { if (doc.hidden) clear(); });

  function positionKnob(x, y) {
    if (joyKnob) joyKnob.style.transform = `translate3d(${x}px, ${y}px, 0)`;
  }

  function moveJoystick(event) {
    if (event.pointerId !== joystick?.id) return;
    const dx = event.clientX - joystick.x;
    const dy = event.clientY - joystick.y;
    const distance = Math.hypot(dx, dy);
    const knobScale = distance ? Math.min(1, JOYSTICK_RADIUS / distance) : 0;
    const magnitude = Math.max(0, (Math.min(distance, JOYSTICK_RADIUS) - DEAD_ZONE) /
      (JOYSTICK_RADIUS - DEAD_ZONE));
    const moveScale = distance ? magnitude / distance : 0;
    joyX = dx * moveScale;
    joyZ = dy * moveScale;
    positionKnob(dx * knobScale, dy * knobScale);
  }

  function resetJoystick() {
    const id = joystick?.id;
    joystick = null;
    joyX = 0;
    joyZ = 0;
    positionKnob(0, 0);
    if (joyZone?.hasPointerCapture?.(id)) joyZone.releasePointerCapture(id);
  }

  listen(joyZone, 'pointerdown', (event) => {
    if (!enabled || joystick || event.button !== 0) return;
    const rect = joyZone.getBoundingClientRect();
    joystick = { id: event.pointerId, x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
    joyZone.setPointerCapture?.(event.pointerId);
    moveJoystick(event);
  });
  listen(joyZone, 'pointermove', moveJoystick);
  const releaseEvents = ['pointerup', 'pointercancel', 'lostpointercapture'];
  for (const event of releaseEvents) {
    listen(joyZone, event, (pointer) => {
      if (pointer.pointerId === joystick?.id) resetJoystick();
    });
  }

  function releaseLook() {
    const id = look?.id;
    look = null;
    if (lookZone?.hasPointerCapture?.(id)) lookZone.releasePointerCapture(id);
  }
  listen(lookZone, 'pointerdown', (event) => {
    if (!enabled || !chase || look || event.button !== 0) return;
    look = { id: event.pointerId, x: event.clientX, y: event.clientY };
    lookZone.setPointerCapture?.(event.pointerId);
  });
  listen(lookZone, 'pointermove', (event) => {
    if (event.pointerId !== look?.id) return;
    lookX += event.clientX - look.x;
    lookY += event.clientY - look.y;
    look.x = event.clientX;
    look.y = event.clientY;
  });
  for (const type of releaseEvents) {
    listen(lookZone, type, (event) => {
      if (event.pointerId !== look?.id) return;
      if (type === 'pointercancel') lookX = lookY = 0;
      releaseLook();
    });
  }

  for (const action of Object.keys(queues)) {
    const button = doc.getElementById(`btn-${action}`);
    if (!button) continue;
    let pointerId = null;
    let pendingPress;
    function release() {
      const id = pointerId;
      pointerId = null;
      pendingPress = null;
      button.classList.remove('pressed');
      if (button.hasPointerCapture?.(id)) button.releasePointerCapture(id);
    }
    touchButtons.push(release);
    listen(button, 'pointerdown', (event) => {
      if (!enabled || pointerId !== null || event.button !== 0) return;
      event.preventDefault();
      pointerId = event.pointerId;
      button.setPointerCapture?.(pointerId);
      button.classList.add('pressed');
      pendingPress = enqueue(action);
    });
    for (const event of releaseEvents) {
      listen(button, event, (pointer) => {
        if (pointer.pointerId !== pointerId) return;
        if (event !== 'pointerup') {
          const index = queues[action].indexOf(pendingPress);
          if (index >= 0) queues[action].splice(index, 1);
        }
        release();
      });
    }
    listen(button, 'click', (event) => {
      // Keyboard and assistive activation have no pointerdown.
      if (enabled && event.detail === 0) enqueue(action);
    });
  }

  function clear() {
    keys.clear();
    lookX = lookY = 0;
    releaseLook();
    for (const queue of Object.values(queues)) queue.length = 0;
    resetJoystick();
    for (const release of touchButtons) release();
  }

  function setEnabled(next) {
    if (enabled !== next) clear();
    enabled = next;
  }

  function readMovement() {
    const moveX = joyX + Number(keys.has('KeyD') || keys.has('ArrowRight')) -
      Number(keys.has('KeyA') || keys.has('ArrowLeft'));
    const moveZ = joyZ + Number(keys.has('KeyS') || keys.has('ArrowDown')) -
      Number(keys.has('KeyW') || keys.has('ArrowUp'));
    const length = Math.max(1, Math.hypot(moveX, moveZ));
    return { moveX: moveX / length, moveZ: moveZ / length };
  }

  function sample(ready = {}, previousFrame = Infinity) {
    const movement = readMovement();
    // A press arriving between two slow frames gets one chance to be consumed.
    // Presses already waiting on recovery still expire after the normal window.
    const cutoff = Math.min(now() - BUFFER_MS, previousFrame);

    function take(action) {
      const queue = queues[action];
      while (queue.length && queue[0].timestamp < cutoff) queue.shift();
      return ready[action] === false ? undefined : queue.shift();
    }

    const grapple = take('grapple');
    const strike = take('strike');
    const dodge = take('dodge');
    const delta = chase ? { lookX, lookY, dodgePressed: Boolean(dodge), dodgeAim: dodge?.aim } : null;
    lookX = lookY = 0;
    return {
      ...delta,
      ...movement,
      grapplePressed: Boolean(grapple),
      grappleAim: grapple?.aim,
      strikePressed: Boolean(strike),
      ...(strike && { strikeAim: strike.aim }),
      ...(take('placement') && { placementPressed: true }),
      posturePressed: Boolean(take('posture')),
    };
  }

  return {
    sample,
    clear,
    setEnabled,
    setChase(next) {
      if (chase !== next) clear();
      chase = next;
    },
    dispose() {
      bindings.abort();
      clear();
    },
  };
}
