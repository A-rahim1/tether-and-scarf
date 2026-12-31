/**
 * Unified Desktop + Mobile Touch Input Controller.
 * Desktop: WASD / Arrows, Shift/Space (Grapple), E/J (Strike), Q (Hold/Go)
 * Touch: Left virtual joystick + right action buttons
 */

export function createInputController() {
  const keys = new Set();
  const prevActions = { grapple: false, strike: false, posture: false };
  const touchActions = { grapple: false, strike: false, posture: false };

  let joyVec = { x: 0, y: 0 };
  let activePointerId = null;
  let joyOrigin = { x: 0, y: 0 };

  const touchRoot = document.getElementById('touch-controls');
  const joyZone = document.getElementById('joystick-zone');
  const joyKnob = document.getElementById('joystick-knob');
  const btnGrapple = document.getElementById('btn-grapple');
  const btnStrike = document.getElementById('btn-strike');
  const btnPosture = document.getElementById('btn-posture');

  const isTouchDevice =
    'ontouchstart' in window || navigator.maxTouchPoints > 0;
  if (isTouchDevice && touchRoot) {
    touchRoot.classList.add('active');
    touchRoot.setAttribute('aria-hidden', 'false');
  }

  function onKeyDown(e) {
    const code = e.code;
    if (
      [
        'ArrowUp',
        'ArrowDown',
        'ArrowLeft',
        'ArrowRight',
        'Space',
      ].includes(code)
    ) {
      e.preventDefault();
    }
    keys.add(code);
  }

  function onKeyUp(e) {
    keys.delete(e.code);
  }

  function clearInputs() {
    keys.clear();
    touchActions.grapple = false;
    touchActions.strike = false;
    touchActions.posture = false;
    joyVec = { x: 0, y: 0 };
    if (joyKnob) joyKnob.style.transform = 'translate3d(0, 0, 0)';
  }

  window.addEventListener('keydown', onKeyDown, { passive: false });
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', clearInputs);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) clearInputs();
  });

  // Virtual joystick bindings
  const MAX_RADIUS = 44;

  function onJoyStart(e) {
    if (activePointerId !== null) return;
    activePointerId = e.pointerId;
    const rect = joyZone.getBoundingClientRect();
    joyOrigin = {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
    };
    joyZone.setPointerCapture?.(e.pointerId);
    updateJoystick(e.clientX, e.clientY);
  }

  function onJoyMove(e) {
    if (e.pointerId !== activePointerId) return;
    updateJoystick(e.clientX, e.clientY);
  }

  function onJoyEnd(e) {
    if (e.pointerId !== activePointerId) return;
    activePointerId = null;
    joyVec = { x: 0, y: 0 };
    if (joyKnob) joyKnob.style.transform = 'translate3d(0, 0, 0)';
  }

  function updateJoystick(clientX, clientY) {
    const dx = clientX - joyOrigin.x;
    const dy = clientY - joyOrigin.y;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, MAX_RADIUS);
    const nx = dist > 0.001 ? dx / dist : 0;
    const ny = dist > 0.001 ? dy / dist : 0;

    joyVec.x = (nx * clamped) / MAX_RADIUS;
    joyVec.y = (ny * clamped) / MAX_RADIUS;

    if (joyKnob) {
      joyKnob.style.transform = `translate3d(${nx * clamped}px, ${
        ny * clamped
      }px, 0)`;
    }
  }

  if (joyZone) {
    joyZone.addEventListener('pointerdown', onJoyStart);
    joyZone.addEventListener('pointermove', onJoyMove);
    joyZone.addEventListener('pointerup', onJoyEnd);
    joyZone.addEventListener('pointercancel', onJoyEnd);
  }

  function bindTouchButton(el, key) {
    if (!el) return;
    const down = (e) => {
      e.preventDefault();
      touchActions[key] = true;
      el.classList.add('pressed');
    };
    const up = () => {
      touchActions[key] = false;
      el.classList.remove('pressed');
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('pointerleave', up);
  }

  bindTouchButton(btnGrapple, 'grapple');
  bindTouchButton(btnStrike, 'strike');
  bindTouchButton(btnPosture, 'posture');

  function sample() {
    let moveX = joyVec.x;
    let moveZ = joyVec.y;

    if (keys.has('KeyA') || keys.has('ArrowLeft')) moveX -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) moveX += 1;
    if (keys.has('KeyW') || keys.has('ArrowUp')) moveZ -= 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) moveZ += 1;

    const len = Math.hypot(moveX, moveZ);
    if (len > 1) {
      moveX /= len;
      moveZ /= len;
    }

    const grappleDown =
      touchActions.grapple ||
      keys.has('ShiftLeft') ||
      keys.has('ShiftRight') ||
      keys.has('Space');
    const strikeDown =
      touchActions.strike || keys.has('KeyE') || keys.has('KeyJ');
    const postureDown = touchActions.posture || keys.has('KeyQ');

    const snapshot = {
      moveX,
      moveZ,
      grappleDown,
      strikeDown,
      postureDown,
      grapplePressed: grappleDown && !prevActions.grapple,
      strikePressed: strikeDown && !prevActions.strike,
      posturePressed: postureDown && !prevActions.posture,
    };

    prevActions.grapple = grappleDown;
    prevActions.strike = strikeDown;
    prevActions.posture = postureDown;

    return snapshot;
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', clearInputs);
  }

  return { sample, dispose };
}
