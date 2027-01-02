import { PHASES } from '../core/state.js';
import { LOADOUTS } from '../content/loadouts.js';
import { PIER_LOCK } from '../content/v2/chapters.js';

/**
 * Tactical Prep & Debrief overlays mounted inside #overlay-root.
 * Lets the player spend Supply Shards before deploying and review results after.
 */

function injectOverlayStyles() {
  if (document.getElementById('overlay-styles')) return;
  const style = document.createElement('style');
  style.id = 'overlay-styles';
  style.textContent = `
    .ts-overlay {
      position: absolute;
      inset: 0;
      display: flex;
      align-items: center;
      justify-content: flex-start;
      flex-direction: column;
      padding: max(18px, env(safe-area-inset-top))
        max(18px, env(safe-area-inset-right))
        max(18px, env(safe-area-inset-bottom))
        max(18px, env(safe-area-inset-left));
      background: rgba(10, 16, 26, 0.56);
      backdrop-filter: blur(5px);
      overflow-y: auto;
      overscroll-behavior: contain;
      touch-action: pan-y;
    }
    .ts-panel {
      width: min(560px, 100%);
      flex: none;
      margin-block: auto;
      background: rgba(15, 23, 36, 0.92);
      border: 1px solid rgba(147, 164, 189, 0.28);
      border-radius: 18px;
      padding: 20px 20px 18px;
      box-shadow: 0 18px 50px rgba(0, 0, 0, 0.55);
      color: #e8eef7;
    }
    .ts-pause {
      max-width: calc(100% - max(18px, env(safe-area-inset-left)) - max(18px, env(safe-area-inset-right)));
      max-height: calc(100% - max(18px, env(safe-area-inset-top)) - max(18px, env(safe-area-inset-bottom)));
      margin: auto;
    }
    .ts-pause::backdrop { background: rgba(10, 16, 26, 0.65); }
    .ts-pause button { min-height: 48px; }
    .ts-kicker {
      font-size: 10px;
      font-weight: 800;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #4de2f7;
    }
    .ts-title {
      margin: 4px 0 6px;
      font-size: 24px;
      font-weight: 800;
      letter-spacing: 0.02em;
    }
    .ts-intel {
      margin: 0 0 14px;
      font-size: 13px;
      line-height: 1.45;
      color: #a9b8cf;
    }
    .ts-shard-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 9px 12px;
      border-radius: 10px;
      background: rgba(255, 156, 66, 0.12);
      border: 1px solid rgba(255, 156, 66, 0.35);
      margin-bottom: 14px;
      font-size: 13px;
      font-weight: 700;
      color: #ffd07a;
    }
    .ts-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 10px;
      margin-bottom: 16px;
    }
    .ts-upgrade {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      gap: 8px;
      text-align: left;
      padding: 12px;
      border-radius: 12px;
      background: rgba(28, 39, 57, 0.8);
      border: 1px solid rgba(147, 164, 189, 0.22);
      color: #e8eef7;
      cursor: pointer;
      transition: border-color 140ms ease, transform 120ms ease;
    }
    .ts-panel button, .ts-panel select { min-height: 48px; font-family: inherit; }
    .ts-panel select {
      max-width: 100%;
      margin: 0 0 12px;
      background: #1c2739;
      color: inherit;
      border: 1px solid #687b97;
      border-radius: 9px;
      padding: 7px 10px;
    }
    .ts-slot { font-size: 13px; margin: 10px 0 5px; color: #d4e4f8; }
    .ts-notice { color: #ffd596; font-size: 13px; line-height: 1.5; }
    .ts-dialogue-line { font-size: clamp(18px, 4vw, 24px); line-height: 1.55; margin: 12px 0 20px; }
    .ts-language-default { border-color: #4de2f7; color: #a4f3ff; }
    .ts-actions button:disabled { opacity: 0.48; }
    .ts-upgrade:hover:not(:disabled) {
      border-color: #4de2f7;
      transform: translateY(-1px);
    }
    .ts-upgrade:disabled {
      opacity: 0.52;
      cursor: not-allowed;
    }
    .ts-upgrade.owned {
      border-color: rgba(98, 242, 197, 0.55);
      background: rgba(31, 61, 58, 0.42);
      opacity: 0.9;
    }
    .ts-up-name {
      font-size: 13px;
      font-weight: 700;
    }
    .ts-up-desc {
      font-size: 11px;
      line-height: 1.35;
      color: #9cb0cb;
    }
    .ts-up-cost {
      font-size: 11px;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #ffd07a;
      text-transform: uppercase;
    }
    .ts-upgrade.owned .ts-up-cost {
      color: #62f2c5;
    }
    .ts-actions {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      flex-wrap: wrap;
    }
    .ts-btn-primary {
      flex: 1;
      min-width: 140px;
      padding: 12px 18px;
      border: none;
      border-radius: 12px;
      background: linear-gradient(135deg, #e03a4c, #b92436);
      color: #fff;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      cursor: pointer;
    }
    .ts-btn-primary:hover {
      filter: brightness(1.08);
    }
    .ts-btn-secondary {
      padding: 11px 14px;
      border-radius: 12px;
      border: 1px solid rgba(147, 164, 189, 0.32);
      background: transparent;
      color: #cbd7e8;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .ts-btn-reset {
      background: none;
      border: none;
      color: #7c8ea8;
      font-size: 11px;
      cursor: pointer;
      text-decoration: underline;
    }
    .ts-stats {
      display: grid;
      grid-template-columns: repeat(3, minmax(0, 1fr));
      gap: 8px;
      margin: 14px 0 18px;
    }
    .ts-stat-box {
      background: rgba(28, 39, 57, 0.72);
      border: 1px solid rgba(147, 164, 189, 0.18);
      border-radius: 10px;
      padding: 10px;
      text-align: center;
    }
    .ts-stat-val {
      font-size: 18px;
      font-weight: 800;
      color: #fff;
    }
    .ts-stat-lbl {
      font-size: 10px;
      color: #93a4bd;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      margin-top: 2px;
    }
    @media (max-width: 480px) {
      .ts-grid { grid-template-columns: 1fr; }
      .ts-title { font-size: 20px; }
    }
  `;
  document.head.appendChild(style);
}

export function createOverlayManager(root, i18n, handlers, notice, isRework = false) {
  const { t, number, time } = i18n;
  injectOverlayStyles();

  function panel(content, keepScroll = false) {
    const scroll = keepScroll ? root.firstElementChild?.scrollTop ?? 0 : 0;
    root.innerHTML = `<div class="ts-overlay"><section class="ts-panel">${content}</section></div>`;
    root.firstElementChild.scrollTop = scroll;
  }

  function bind(selector, action) {
    root.querySelectorAll(selector).forEach((element) => { element.onclick = () => action(element); });
  }

  const languageButton = () => `<button class="ts-btn-secondary" data-language>${t('changeLanguage')}</button>`;

  function chooseLanguage() {
    panel(`
      <h1 class="ts-title">${t('title')}</h1>
      <h2 class="ts-slot">${t('language')} / <span lang="en">Choose your language</span></h2>
      ${notice()}
      <div class="ts-actions">
        <button class="ts-btn-secondary ts-language-default" data-first="bn" lang="bn">বাংলা</button>
        <button class="ts-btn-secondary" data-first="en" lang="en">English</button>
      </div>`);
    bind('[data-first]', (button) => handlers.language(button.dataset.first));
    root.querySelector('[data-first]').focus();
  }

  function renderPrep(save, chapter, failedWrite) {
    const isPier = isRework;
    const atLock = isPier && save.campaign.checkpoint.checkpointId === PIER_LOCK.checkpointId;
    const chapterTitle = (id) => t(isRework && id === 1 ? 'pierName' : 'chapter' + id);
    const loadoutGroup = (slot) => `
      <h2 class="ts-slot">${t(slot)}</h2>
      <div class="ts-grid">
        ${Object.entries(LOADOUTS).filter(([, item]) => item.slot === slot).map(([id, item]) => {
          const owned = save.unlocks.includes(id);
          const active = save.loadout[slot] === id;
          return `<button class="ts-upgrade ${active ? 'owned' : ''}" data-upgrade="${id}"
            aria-pressed="${active}" ${!owned && save.supplyShards < item.cost ? 'disabled' : ''}>
            <div><div class="ts-up-name">${t(id + 'Name')}</div><div class="ts-up-desc">${t(id + 'Desc')}</div></div>
            <div class="ts-up-cost">${active ? t('unequip') : owned ? t('equip') : t('cost', { count: item.cost })}</div>
          </button>`;
        }).join('')}
      </div>`;
    panel(`
      <div class="ts-kicker">${t('prep')} · ${t('chapter', { number: chapter })}</div>
      <h1 class="ts-title">${chapterTitle(chapter)}</h1>
      <p class="ts-intel">${t(isPier ? (atLock ? 'pierContinueIntel' : 'pierIntel') : 'intel' + chapter)}</p>
      ${notice()}
      ${isPier ? '' : `<select id="chapter-select" aria-label="${t('chapterSelect')}">
        ${save.unlocked.map((id) => `<option value="${id}" ${id === chapter ? 'selected' : ''}>${chapterTitle(id)}</option>`).join('')}
      </select>`}
      <div class="ts-shard-row"><span>${t('shards')}</span><span id="prep-shards">${number(save.supplyShards)}</span></div>
      ${isPier ? '' : loadoutGroup('support')}
      ${loadoutGroup('equipment')}
      ${save.upgrades.gasLevel > 1 || save.upgrades.bladeLevel > 1
        ? `<p class="ts-intel">${t('legacyGear', { gas: save.upgrades.gasLevel, blade: save.upgrades.bladeLevel })}</p>` : ''}
      <div class="ts-actions">
        <button class="ts-btn-reset" id="btn-reset-save">${t('reset')}</button>
        ${languageButton()}
        ${failedWrite ? `<button class="ts-btn-secondary" id="btn-save-retry">${t('saveRetry')}</button>` : ''}
        <button class="ts-btn-primary" id="btn-deploy">${t(isPier ? (atLock ? 'pierContinue' : 'deploy') :
          save.completed.includes(chapter) ? 'replay' : 'deploy')}</button>
      </div>`, true);

    const chapterSelect = root.querySelector('#chapter-select');
    if (chapterSelect) chapterSelect.onchange = (event) => {
      handlers.select(Number(event.target.value));
      root.querySelector('#chapter-select').focus();
    };
    bind('#btn-save-retry', handlers.retrySave);
    bind('[data-upgrade]', (button) => {
      handlers.equip(button.dataset.upgrade);
      root.querySelector(`[data-upgrade="${button.dataset.upgrade}"]`)?.focus();
    });
    bind('#btn-deploy', handlers.deploy);
    bind('#btn-reset-save', handlers.reset);
    bind('[data-language]', () => {
      handlers.toggleLanguage();
      root.querySelector('[data-language]').focus();
    });
  }

  function renderDebrief(state, save, chapter, reward, failedWrite) {
    const won = state.run.outcome === 'victory';
    const boundary = won && chapter === 3;
    const next = won && save.checkpoint > chapter;
    panel(`
      <div class="ts-kicker">${t('debrief')} · ${t('chapter' + chapter)}</div>
      <h1 class="ts-title" style="color:${won ? '#62f2c5' : '#ff6b7a'}">${t(boundary ? 'chapterComplete' : won ? 'secured' : 'failed')}</h1>
      <p class="ts-intel">${t(boundary ? 'boundary' : won ? 'clearResult' : state.run.keeperHp <= 0 ? 'keeperFell' : 'vanguardFell')}</p>
      ${notice()}
      <div class="ts-stats">
        ${Object.entries({ time: time(Math.floor(state.run.elapsed)), defeated: number(state.run.sentinelsDefeated),
          reward: '+' + number(reward) }).map(([label, value]) => `<div class="ts-stat-box">
            <div class="ts-stat-val" data-result="${label}">${value}</div>
            <div class="ts-stat-lbl">${t(label)}</div>
          </div>`).join('')}
      </div>
      <div class="ts-actions">
        ${languageButton()}
        ${failedWrite ? `<button class="ts-btn-primary" id="btn-save-retry">${t('saveRetry')}</button>` : `
          <button class="ts-btn-secondary" id="btn-retry">${t(won ? 'replay' : 'retry')}</button>
          ${won ? `<button class="ts-btn-secondary" id="btn-closing">${t('replayText')}</button>` : ''}
          <button class="ts-btn-primary" id="btn-next-prep">${t(next ? 'nextChapter' : 'returnPrep')}</button>`}
      </div>`);
    bind('#btn-retry', handlers.retry);
    bind('#btn-next-prep', handlers.prep);
    bind('#btn-save-retry', handlers.retrySave);
    bind('#btn-closing', handlers.replay);
    bind('[data-language]', () => {
      handlers.toggleLanguage();
      root.querySelector('[data-language]').focus();
    });
  }

  function renderLoading(failed) {
    panel(`
      <h1 class="ts-title" role="status">${t(failed ? 'vanguardLoadFailed' : 'vanguardLoading')}</h1>
      <div class="ts-actions">
        <button class="ts-btn-secondary" data-load-prep>${t('returnPrep')}</button>
        ${failed ? `<button class="ts-btn-primary" data-load-retry>${t('retry')}</button>` : ''}
      </div>`);
    bind('[data-load-prep]', handlers.prep);
    bind('[data-load-retry]', handlers.retryLoad);
    root.querySelector(failed ? '[data-load-retry]' : '[data-load-prep]').focus();
  }

  return {
    sync(state, save, chapter, reward, failedWrite, failedLoad) {
      if (state.phase === PHASES.LANGUAGE) chooseLanguage();
      else if (state.phase === PHASES.PREP) renderPrep(save, chapter, failedWrite);
      else if (state.phase === PHASES.LOADING) renderLoading(failedLoad);
      else if (state.phase === PHASES.DEBRIEF) renderDebrief(state, save, chapter, reward, failedWrite);
      else root.replaceChildren();
    },
  };
}
