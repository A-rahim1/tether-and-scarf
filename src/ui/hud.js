import { DODGE_COOLDOWN } from '../entities/movement.js';
import { POSTURES, PHASES } from '../core/state.js';

/**
 * Mobile-first tactical HUD mounted inside #hud-root.
 * Presents live combat and Keeper orders.
 */

const ORDERS = {
  committed: 'orderCommitted',
  'return-to-stall': 'orderReturn',
  follow: 'orderFollow',
};

function injectHudStyles() {
  if (document.getElementById('hud-styles')) return;
  const style = document.createElement('style');
  style.id = 'hud-styles';
  style.textContent = `
    .hud-wrap {
      position: absolute;
      inset: 0;
      pointer-events: none;
      padding:
        max(10px, env(safe-area-inset-top))
        max(12px, env(safe-area-inset-right))
        0
        max(12px, env(safe-area-inset-left));
      display: flex;
      flex-direction: column;
      gap: 8px;
      transition: opacity 180ms ease;
    }
    .hud-wrap.hidden {
      opacity: 0;
      visibility: hidden;
    }
    .hud-top {
      display: flex;
      align-items: flex-start;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: nowrap;
    }
    .hud-card {
      background: rgba(12, 19, 31, 0.72);
      border: 1px solid rgba(147, 164, 189, 0.22);
      border-radius: 11px;
      padding: 8px 10px;
      backdrop-filter: blur(6px);
      min-width: 142px;
      max-width: 210px;
    }
    .hud-meter {
      display: flex;
      flex-direction: column;
      gap: 3px;
      margin-bottom: 6px;
    }
    .hud-meter:last-child {
      margin-bottom: 0;
    }
    .hud-meter-label {
      display: flex;
      justify-content: space-between;
      font-size: 10px;
      letter-spacing: 0.08em;
      font-weight: 700;
      color: #a9b8cf;
      text-transform: uppercase;
    }
    .hud-bar {
      width: 100%;
      height: 6px;
      border-radius: 99px;
      background: rgba(255, 255, 255, 0.1);
      overflow: hidden;
    }
    .hud-bar-fill {
      height: 100%;
      width: 100%;
      border-radius: 99px;
      transition: width 100ms linear;
    }
    .fill-hp { background: linear-gradient(90deg, #e03a4c, #ff6b7a); }
    .fill-keeper { background: linear-gradient(90deg, #3ea6d6, #4de2f7); }
    .fill-gas { background: linear-gradient(90deg, #ff9c42, #ffd07a); }
    .fill-gate { background: linear-gradient(90deg, #4de2f7, #8af2ff); }

    .hud-center {
      flex: 1;
      max-width: 240px;
      min-width: 110px;
      text-align: center;
    }
    .hud-gate-title {
      font-size: 10px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: #cbd7e8;
      margin-bottom: 4px;
      font-weight: 700;
    }
    .hud-sub {
      margin-top: 4px;
      font-size: 10px;
      color: #93a4bd;
    }
    .hud-lock { color: #92ecf9; }
    .hud-right {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 6px;
      pointer-events: auto;
    }
    .hud-btn-row {
      display: flex;
      gap: 6px;
    }
    .hud-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      padding: 6px 10px;
      border-radius: 999px;
      font-size: 11px;
      font-weight: 700;
      letter-spacing: 0.06em;
      background: rgba(12, 19, 31, 0.78);
      border: 1px solid rgba(77, 226, 247, 0.45);
      color: #4de2f7;
    }
    .hud-pill.hold {
      border-color: rgba(255, 156, 66, 0.65);
      color: #ff9c42;
    }
    .hud-clue { position: absolute; top: 55%; left: 50%; translate: -50% 0; }
    .hud-prep-btn {
      pointer-events: auto;
      cursor: pointer;
      border: 1px solid rgba(232, 238, 247, 0.24);
      background: rgba(12, 19, 31, 0.72);
      color: #cbd7e8;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      padding: 5px 8px;
      min-height: 34px;
      border-radius: 8px;
    }
    .hud-prep-btn:hover {
      border-color: #4de2f7;
      color: #fff;
    }
    .hud-orders, .hud-hint {
      align-self: center;
      display: flex;
      align-items: center;
      gap: 8px;
      border: 1px solid rgba(147, 164, 189, 0.35);
      border-radius: 9px;
      padding: 4px 8px;
      background: rgba(12, 19, 31, 0.88);
      color: #e3edf9;
      font-size: 12px;
      line-height: 1.25;
      max-width: 100%;
    }
    .hud-meter[hidden], .hud-pill[hidden], .hud-orders[hidden], .hud-hint[hidden] { display: none; }
    .hud-order-name { display: block; font-weight: 800; color: #ffd596; }
    .hud-momentum { color: #ffd596; font-weight: 800; }
    .hud-toast {
      align-self: center;
      margin-top: 6px;
      padding: 6px 14px;
      border-radius: 999px;
      background: rgba(224, 58, 76, 0.88);
      color: #fff;
      font-size: 12px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      box-shadow: 0 6px 20px rgba(0, 0, 0, 0.35);
      opacity: 0;
      transform: translateY(-6px);
      transition: opacity 150ms ease, transform 150ms ease;
    }
    .hud-toast.visible {
      opacity: 1;
      transform: translateY(0);
    }
    @media (max-width: 520px) {
      .hud-top { display: grid; grid-template-columns: 1fr 1fr auto; gap: 6px; }
      .hud-card { min-width: 0; padding: 6px; }
      .hud-center { min-width: 0; }
      .hud-gate-title { letter-spacing: 0.03em; }
      .hud-btn-row { flex-direction: column; gap: 4px; }
      .hud-pill { max-width: 104px; }
    }
    @media (pointer: coarse) {
      .hud-prep-btn { min-height: 48px; min-width: 48px; }
    }
    @media (orientation: landscape) and (max-height: 420px) {
      .hud-orders, .hud-hint, .hud-toast {
        position: absolute;
        left: 50%;
        translate: -50% 0;
      }
      .hud-orders { top: max(88px, calc(env(safe-area-inset-top) + 78px)); }
      .hud-hint, .hud-toast {
        bottom: max(10px, env(safe-area-inset-bottom));
        max-width: 44%;
      }
      .hud-toast { bottom: max(74px, calc(env(safe-area-inset-bottom) + 64px)); }
    }
  `;
  document.head.appendChild(style);
}

export function createHud({ i18n, onPause, onToggleMute, onSelectPlacement, onClue }) {
  const { t, number } = i18n;
  injectHudStyles();
  const hudRoot = document.getElementById('hud-root');
  hudRoot.innerHTML = '';

  const wrap = document.createElement('div');
  wrap.className = 'hud-wrap hidden';
  wrap.innerHTML = `
    <div class="hud-top">
      <div class="hud-card">
        <div class="hud-meter">
          <div class="hud-meter-label"><span data-label="vanguard"></span><span id="hud-hp-txt">100</span></div>
          <div class="hud-bar"><div class="hud-bar-fill fill-hp" id="hud-hp-bar"></div></div>
        </div>
        <div class="hud-meter">
          <div class="hud-meter-label"><span data-label="keeper"></span><span id="hud-keeper-txt">100</span></div>
          <div class="hud-bar"><div class="hud-bar-fill fill-keeper" id="hud-keeper-bar"></div></div>
        </div>
        <div class="hud-meter">
          <div class="hud-meter-label"><span data-label="gas"></span><span id="hud-gas-txt">100%</span></div>
          <div class="hud-bar"><div class="hud-bar-fill fill-gas" id="hud-gas-bar"></div></div>
        </div>
      </div>

      <div class="hud-card hud-center">
        <div class="hud-gate-title"><span id="hud-objective"></span> · <span id="hud-gate-txt">0%</span></div>
        <div class="hud-bar"><div class="hud-bar-fill fill-gate" id="hud-gate-bar"></div></div>
        <div class="hud-sub" id="hud-sentinels-txt">Threats: 1</div>
        <div class="hud-sub hud-momentum" id="hud-combat" hidden></div>
        <div class="hud-sub" id="hud-dodge" hidden></div>
        <div class="hud-sub hud-lock" id="hud-lock" hidden></div>
      </div>

      <div class="hud-right">
        <div class="hud-pill" id="hud-posture-pill">FOLLOW</div>
        <div class="hud-btn-row">
          <button class="hud-prep-btn" id="hud-mute-btn" type="button" aria-pressed="false">SFX</button>
          <button class="hud-prep-btn" id="hud-prep-btn" type="button" aria-keyshortcuts="Escape">PAUSE</button>
        </div>
      </div>
    </div>
    <div class="hud-orders" id="hud-orders" hidden>
      <div><span class="hud-order-name" id="hud-cover"></span><span id="hud-tradeoff"></span></div>
      <button class="hud-prep-btn" id="hud-placement" type="button" aria-keyshortcuts="R">Change cover</button>
    </div>
    <div class="hud-hint" id="hud-hint" hidden>
      <span id="hud-hint-text"></span>
      <button class="hud-prep-btn" id="hud-dismiss" type="button" aria-label="Dismiss hint">×</button>
    </div>
    <button class="hud-prep-btn hud-clue" id="hud-clue" type="button" hidden></button>
    <div class="hud-toast" id="hud-toast" role="status"></div>
  `;
  hudRoot.appendChild(wrap);

  const hpTxt = wrap.querySelector('#hud-hp-txt');
  const hpBar = wrap.querySelector('#hud-hp-bar');
  const keeperTxt = wrap.querySelector('#hud-keeper-txt');
  const keeperBar = wrap.querySelector('#hud-keeper-bar');
  const gasTxt = wrap.querySelector('#hud-gas-txt');
  const gasBar = wrap.querySelector('#hud-gas-bar');
  const gateTxt = wrap.querySelector('#hud-gate-txt');
  const gateBar = wrap.querySelector('#hud-gate-bar');
  const sentinelsTxt = wrap.querySelector('#hud-sentinels-txt');
  const dodgeStatus = wrap.querySelector('#hud-dodge');
  const lock = wrap.querySelector('#hud-lock');
  const posturePill = wrap.querySelector('#hud-posture-pill');
  const objectiveTxt = wrap.querySelector('#hud-objective');
  const clue = wrap.querySelector('#hud-clue');
  clue.onclick = onClue;
  const muteBtn = wrap.querySelector('#hud-mute-btn');
  const prepBtn = wrap.querySelector('#hud-prep-btn');
  const combat = wrap.querySelector('#hud-combat');
  const orders = wrap.querySelector('#hud-orders');
  const cover = wrap.querySelector('#hud-cover');
  const tradeoff = wrap.querySelector('#hud-tradeoff');
  const placementBtn = wrap.querySelector('#hud-placement');
  const hint = wrap.querySelector('#hud-hint');
  const hintText = wrap.querySelector('#hud-hint-text');
  const dismiss = wrap.querySelector('#hud-dismiss');
  const toastEl = wrap.querySelector('#hud-toast');
  const touchRoot = document.getElementById('touch-controls');
  const touchDodgeBtn = document.getElementById('btn-dodge');
  const touchPostureBtn = document.getElementById('btn-posture');

  placementBtn.addEventListener('click', (event) => {
    if (event.detail) placementBtn.blur();
    onSelectPlacement?.();
  });
  dismiss.addEventListener('click', () => { hint.hidden = true; });
  prepBtn.addEventListener('click', () => onPause?.());
  muteBtn.addEventListener('click', (event) => {
    if (event.detail) muteBtn.blur();
    const isMuted = onToggleMute?.();
    localize(isMuted);
  });

  let toastTimer = 0;
  let hintKey;
  let toastKey;
  let toastVars;

  let chase = false;
  function setChase(next) {
    chase = next;
    wrap.classList.toggle('chase', next);
    touchRoot.classList.toggle('chase', next);
    touchDodgeBtn.hidden = !next;
    touchPostureBtn.hidden = next;
    setText(document.getElementById('btn-grapple'), t(next ? 'rope' : 'grapple'));
  }

  function localize(muted) {
    for (const el of wrap.querySelectorAll('[data-label]')) setText(el, t(el.dataset.label));
    setText(prepBtn, t('pause'));
    setText(muteBtn, t(muted ? 'muted' : 'sfx'));
    muteBtn.setAttribute('aria-pressed', String(muted));
    setText(clue, t('memory'));
    setText(placementBtn, t('changeCover'));
    dismiss.setAttribute('aria-label', t('dismiss'));
    setText(document.getElementById('btn-grapple'), t(chase ? 'rope' : 'grapple'));
    setText(touchDodgeBtn, t('dodge'));
    setText(document.getElementById('btn-strike'), t('strike'));
    document.getElementById('joystick-zone').setAttribute('aria-label', t('movement'));
    if (hintKey) setText(hintText, t(hintKey));
    if (toastKey) setText(toastEl, t(toastKey, toastVars));
  }

  function showToast(key, duration = 0.85, vars) {
    toastKey = key;
    toastVars = vars;
    toastEl.textContent = t(key, vars);
    toastEl.classList.add('visible');
    toastTimer = duration;
  }

  function setText(element, value) {
    const text = String(value);
    if (element.textContent !== text) element.textContent = text;
  }

  function setMeter(element, percent) {
    const width = `${Math.round(percent)}%`;
    if (element.style.width !== width) element.style.width = width;
  }

  function showOrder(order, label) {
    showToast(order === 'hold' ? 'orderHold' : ORDERS[order], 1.4, { place: t(label ?? 'cover') });
  }

  function showHint(key) {
    hintKey = key;
    setText(hintText, t(key));
    hint.hidden = false;
  }

  function reset() {
    hint.hidden = true;
    toastTimer = 0;
    hintKey = toastKey = null;
    setText(toastEl, '');
    toastEl.classList.remove('visible');
  }

  function update(state, aliveSentinels, dt, offscreenLock = '', objective = '', clueAvailable = false, canChangeCover = true, isPier = false) {
    const visible = state.phase === PHASES.EXECUTE;
    wrap.classList.toggle('hidden', !visible);
    if (!visible) return;

    keeperTxt.closest('.hud-meter').hidden = isPier;
    sentinelsTxt.hidden = isPier;
    posturePill.hidden = isPier;
    dodgeStatus.hidden = !isPier || state.run.dodgeCooldown <= 0;
    if (isPier) {
      if (!dodgeStatus.hidden) setText(dodgeStatus, t('dodgeRecovering'));
      const recovery = `${Math.round(state.run.dodgeCooldown * 100 / DODGE_COOLDOWN)}%`;
      if (touchDodgeBtn.style.getPropertyValue('--dodge-recovery') !== recovery) {
        touchDodgeBtn.style.setProperty('--dodge-recovery', recovery);
      }
    }
    const hpPct = Math.max(0, (state.run.playerHp / state.run.maxPlayerHp) * 100);
    const kpPct = Math.max(0, (state.run.keeperHp / state.run.maxKeeperHp) * 100);
    const gasPct = Math.max(0, (state.run.gas / state.run.maxGas) * 100);
    const gatePct = Math.round(state.run.gateProgress * 100);

    setText(hpTxt, number(Math.round(state.run.playerHp)));
    setMeter(hpBar, hpPct);
    setText(keeperTxt, number(Math.round(state.run.keeperHp)));
    setMeter(keeperBar, kpPct);
    setText(gasTxt, `${number(Math.round(gasPct))}%`);
    setMeter(gasBar, gasPct);

    setText(gateTxt, `${number(gatePct)}%`);
    setMeter(gateBar, gatePct);
    setText(objectiveTxt, t(objective));
    setText(sentinelsTxt, state.run.gateOpening > 0 ? t('opening') :
      ['channeling', 'stabilizing'].includes(state.run.keeperStatus) ? t('chargeInterrupted') : t('threats', { count: aliveSentinels }));
    clue.hidden = !clueAvailable;
    lock.hidden = !offscreenLock;
    if (offscreenLock) setText(lock, t('lock', { direction: offscreenLock }));

    const isHold = state.run.posture === POSTURES.HOLD;
    const { placementPreview: choice, keeperStatus } = state.run;
    setText(posturePill, keeperStatus === 'to-cover' ? t('toCover', { place: t(choice?.label ?? 'cover') }) : t(keeperStatus));
    orders.hidden = !choice || state.run.keeperStatus === 'channeling' || state.run.gateProgress >= 1;
    if (choice && !orders.hidden) {
      setText(cover, t(choice.label));
      setText(tradeoff, t(choice.tip));
      placementBtn.hidden = isHold || !canChangeCover;
    }
    combat.hidden = !state.run.momentumReady && !state.run.combo;
    if (!combat.hidden) setText(combat, state.run.momentumReady ? t('critReady') : t('combo', { step: state.run.combo, total: 3 }));
    posturePill.classList.toggle('hold', isHold);
    if (touchPostureBtn) {
      setText(touchPostureBtn, t(isHold ? 'go' : 'hold'));
    }

    if (toastTimer > 0) {
      toastTimer -= dt;
      if (toastTimer <= 0) {
        toastEl.classList.remove('visible');
      }
    }
  }

  return { update, showToast, showOrder, showHint, reset, localize, setChase };
}
