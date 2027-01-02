import assert from 'node:assert/strict';
import test from 'node:test';
import { createInputController } from '../src/core/input.js';

function key(target, type, code, repeat = false) {
  const event = new Event(type, { cancelable: true });
  Object.assign(event, { code, repeat });
  target.dispatchEvent(event);
}

function fixture() {
  const keyboard = new EventTarget();
  const elements = new Map();
  for (const id of ['joystick-zone', 'joystick-knob', 'btn-grapple', 'btn-strike', 'btn-posture', 'btn-dodge', 'game-canvas']) {
    const element = new EventTarget();
    element.style = {};
    element.classList = { add() {}, remove() {} };
    element.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 100 });
    elements.set(id, element);
  }
  const document = Object.assign(new EventTarget(), { getElementById: (id) => elements.get(id) });
  let time = 0;
  const input = createInputController({ keyboard, document, now: () => time });
  return { input, keyboard, elements, advance: (ms) => { time += ms; } };
}

test('a quick strike survives a frozen step and is consumed once', () => {
  const { input, keyboard, advance } = fixture();
  key(keyboard, 'keydown', 'KeyE');
  key(keyboard, 'keyup', 'KeyE');
  assert.equal(input.sample({ strike: false }).strikePressed, false);
  advance(55);
  assert.equal(input.sample().strikePressed, true);
  assert.equal(input.sample().strikePressed, false);
});

test('held actions and repeated keydown only produce one action', () => {
  const { input, keyboard } = fixture();
  key(keyboard, 'keydown', 'KeyQ');
  assert.equal(input.sample().posturePressed, true);
  key(keyboard, 'keydown', 'KeyQ', true);
  assert.equal(input.sample().posturePressed, false);
  key(keyboard, 'keyup', 'KeyQ');
  key(keyboard, 'keydown', 'KeyQ');
  assert.equal(input.sample().posturePressed, true);
});

function pointer(element, type, pointerId, clientX = 50, clientY = 50) {
  element.dispatchEvent(Object.assign(new Event(type, { cancelable: true }), {
    pointerId, clientX, clientY, button: 0,
  }));
}

test('ten fast posture taps survive steering with an independently owned pointer', () => {
  const { input, elements } = fixture();
  const joystick = elements.get('joystick-zone');
  const posture = elements.get('btn-posture');
  pointer(joystick, 'pointerdown', 1, 54);
  assert.equal(input.sample().moveX, 0);
  pointer(joystick, 'pointermove', 1, 94);
  for (let i = 0; i < 10; i++) {
    pointer(posture, 'pointerdown', 2);
    pointer(posture, 'pointerup', 2);
  }
  for (let i = 0; i < 10; i++) {
    const sample = input.sample();
    assert.equal(sample.moveX, 1);
    assert.equal(sample.posturePressed, true);
  }
  assert.equal(input.sample().posturePressed, false);
  pointer(joystick, 'lostpointercapture', 1);
  assert.equal(input.sample().moveX, 0);
});

test('expired presses, blur and disposal clear stale input and pointer ownership', () => {
  const { input, keyboard, elements, advance } = fixture();
  key(keyboard, 'keydown', 'Space');
  advance(151);
  assert.equal(input.sample().grapplePressed, false);
  const joystick = elements.get('joystick-zone');
  pointer(joystick, 'pointerdown', 1, 94);
  key(keyboard, 'keydown', 'KeyQ');
  keyboard.dispatchEvent(new Event('blur'));
  assert.equal(input.sample().posturePressed, false);
  assert.equal(input.sample().moveX, 0);
  pointer(joystick, 'pointerdown', 2, 6);
  assert.equal(input.sample().moveX, -1);
  pointer(joystick, 'pointercancel', 2);
  assert.equal(input.sample().moveX, 0);
  input.dispose();
  key(keyboard, 'keydown', 'KeyQ');
  assert.equal(input.sample().posturePressed, false);
});

test('a direction released in the same frame as a quick grapple still supplies its aim', () => {
  const { input, keyboard } = fixture();
  key(keyboard, 'keydown', 'KeyD');
  key(keyboard, 'keydown', 'Space');
  key(keyboard, 'keyup', 'KeyD');
  key(keyboard, 'keyup', 'Space');
  const sampled = input.sample();
  assert.equal(sampled.moveX, 0);
  assert.equal(sampled.grapplePressed, true);
  assert.equal(sampled.grappleAim.moveX, 1);
});

test('a slow frame gives a new tap one chance but still expires stale buffered strikes', () => {
  const { input, keyboard, advance } = fixture();
  advance(5);
  key(keyboard, 'keydown', 'KeyE');
  key(keyboard, 'keyup', 'KeyE');
  advance(250);
  assert.equal(input.sample({}, 0).strikePressed, true);
  key(keyboard, 'keydown', 'KeyE');
  key(keyboard, 'keyup', 'KeyE');
  assert.equal(input.sample({ strike: false }, 0).strikePressed, false);
  advance(151);
  assert.equal(input.sample({}, 260).strikePressed, false);
});

test('landscape steering, canvas look and Dodge each own their pointer', () => {
  const { input, keyboard, elements } = fixture();
  const stick = elements.get('joystick-zone');
  const look = elements.get('game-canvas');
  const dodge = elements.get('btn-dodge');
  input.setChase(true);
  pointer(stick, 'pointerdown', 1, 50, 6);
  pointer(look, 'pointerdown', 2);
  pointer(look, 'pointermove', 2, 85, 55);
  pointer(dodge, 'pointerdown', 3);
  let frame = input.sample();
  assert.equal(frame.moveZ, -1);
  assert.equal(frame.lookX, 35);
  assert.equal(frame.lookY, 5);
  assert.equal(frame.dodgePressed, true);
  assert.equal(frame.dodgeAim.moveZ, -1);

  pointer(dodge, 'pointercancel', 3);
  pointer(look, 'pointermove', 2, 82, 55);
  frame = input.sample();
  assert.equal(frame.dodgePressed, false);
  assert.equal(frame.lookX, -3);
  assert.equal(frame.moveZ, -1);

  pointer(dodge, 'pointerdown', 3);
  pointer(dodge, 'pointercancel', 3);
  assert.equal(input.sample().dodgePressed, false);
  assert.equal(input.sample().moveZ, -1);

  pointer(look, 'pointercancel', 2);
  pointer(look, 'pointermove', 2, 120, 55);
  assert.equal(input.sample().lookX, 0);
  assert.equal(input.sample().moveZ, -1);

  pointer(look, 'pointerdown', 4);
  pointer(stick, 'pointercancel', 1);
  pointer(look, 'pointermove', 4, 80);
  frame = input.sample();
  assert.equal(frame.moveZ, 0);
  assert.equal(frame.lookX, 30);

  pointer(stick, 'pointerdown', 5, 50, 6);
  key(keyboard, 'keydown', 'KeyQ');
  keyboard.dispatchEvent(new Event('resize'));
  frame = input.sample();
  assert.equal(frame.moveZ, 0);
  assert.equal(frame.dodgePressed, false);
  assert.equal(frame.posturePressed, false);
  key(keyboard, 'keydown', 'KeyQ');
  assert.equal(input.sample().dodgePressed, true);
  keyboard.dispatchEvent(new Event('blur'));
  assert.equal(input.sample().dodgePressed, false);
});
