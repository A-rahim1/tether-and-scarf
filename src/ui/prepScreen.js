import { PHASES } from '../core/state.js';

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

export function createOverlayManager({
  onBuyUpgrade,
  onDeploy,
  onRetry,
  onOpenPrep,
  onResetSave,
}) {
  injectOverlayStyles();
  const root = document.getElementById('overlay-root');

  function clear() {
    root.innerHTML = '';
  }

  function renderPrep(state, levelMeta) {
    const scrollTop = root.firstElementChild?.scrollTop ?? 0;
    const u = state.upgrades;
    const cards = [
      {
        id: 'scout',
        name: 'Scout Soldier',
        desc: 'Follows your flank, draws Sentinel aggro, and chips nearby armor.',
        cost: 1,
        owned: u.hasScout,
        disabled: u.hasScout || state.supplyShards < 1,
        badge: u.hasScout ? 'ACTIVE' : '1 SHARD',
      },
      {
        id: 'engineer',
        name: 'Anchor Engineer',
        desc: 'Stays with Keeper, speeds gate unlock by +35%, and refills gas.',
        cost: 1,
        owned: u.hasEngineer,
        disabled: u.hasEngineer || state.supplyShards < 1,
        badge: u.hasEngineer ? 'ACTIVE' : '1 SHARD',
      },
      {
        id: 'gas',
        name: `Gas Tank Lv.${u.gasLevel}`,
        desc: 'Increases max grapple gas by +25 per level.',
        cost: 1,
        owned: false,
        disabled: state.supplyShards < 1,
        badge: '1 SHARD',
      },
      {
        id: 'blade',
        name: `Steel Blades Lv.${u.bladeLevel}`,
        desc: 'Boosts slash & Momentum Crit damage (+20% per level).',
        cost: 1,
        owned: false,
        disabled: state.supplyShards < 1,
        badge: '1 SHARD',
      },
    ];

    root.innerHTML = `
      <div class="ts-overlay">
        <div class="ts-panel">
          <div class="ts-kicker">District ${levelMeta.id} · Tactical Prep</div>
          <h1 class="ts-title">${levelMeta.name}</h1>
          <p class="ts-intel">${levelMeta.intel}</p>
          <div class="ts-shard-row">
            <span>SUPPLY SHARDS</span>
            <span>${state.supplyShards}</span>
          </div>
          <div class="ts-grid">
            ${cards
              .map(
                (c) => `
              <button
                class="ts-upgrade ${c.owned ? 'owned' : ''}"
                data-upgrade="${c.id}"
                type="button"
                ${c.disabled ? 'disabled' : ''}
              >
                <div>
                  <div class="ts-up-name">${c.name}</div>
                  <div class="ts-up-desc">${c.desc}</div>
                </div>
                <div class="ts-up-cost">${c.badge}</div>
              </button>
            `
              )
              .join('')}
          </div>
          <div class="ts-actions">
            <button class="ts-btn-reset" id="btn-reset-save" type="button">Reset save</button>
            <button class="ts-btn-primary" id="btn-deploy" type="button">DEPLOY</button>
          </div>
        </div>
      </div>
    `;

    root.firstElementChild.scrollTop = scrollTop;
    root.querySelectorAll('[data-upgrade]').forEach((btn) => {
      btn.addEventListener('click', () => {
        onBuyUpgrade?.(btn.dataset.upgrade);
      });
    });
    root.querySelector('#btn-deploy')?.addEventListener('click', () => onDeploy?.());
    root.querySelector('#btn-reset-save')?.addEventListener('click', () => onResetSave?.());
  }

  function renderDebrief(state, levelMeta, shardsEarned) {
    const won = state.run.outcome === 'victory';
    const secs = Math.floor(state.run.elapsed);
    const mm = String(Math.floor(secs / 60)).padStart(1, '0');
    const ss = String(secs % 60).padStart(2, '0');

    root.innerHTML = `
      <div class="ts-overlay">
        <div class="ts-panel">
          <div class="ts-kicker">District ${levelMeta.id} · Debrief</div>
          <h1 class="ts-title" style="color:${won ? '#62f2c5' : '#ff6b7a'}">
            ${won ? 'DISTRICT SECURED' : 'BREACH FAILED'}
          </h1>
          <p class="ts-intel">
            ${
              won
                ? 'The Keeper unlocked the northern gate and slipped through.'
                : state.run.keeperHp <= 0
                  ? 'The Keeper fell before the Key Shard finished channeling.'
                  : 'The Vanguard fell defending the courtyard.'
            }
          </p>
          <div class="ts-stats">
            <div class="ts-stat-box">
              <div class="ts-stat-val">${mm}:${ss}</div>
              <div class="ts-stat-lbl">Time</div>
            </div>
            <div class="ts-stat-box">
              <div class="ts-stat-val">${state.run.sentinelsDefeated}</div>
              <div class="ts-stat-lbl">Sentinels</div>
            </div>
            <div class="ts-stat-box">
              <div class="ts-stat-val">+${shardsEarned}</div>
              <div class="ts-stat-lbl">Shards</div>
            </div>
          </div>
          <div class="ts-actions">
            <button class="ts-btn-secondary" id="btn-retry" type="button">RETRY</button>
            <button class="ts-btn-primary" id="btn-next-prep" type="button">TACTICAL PREP</button>
          </div>
        </div>
      </div>
    `;

    root.querySelector('#btn-retry')?.addEventListener('click', () => onRetry?.());
    root.querySelector('#btn-next-prep')?.addEventListener('click', () => onOpenPrep?.());
  }

  function sync(state, levelMeta, lastShardsEarned = 0) {
    if (state.phase === PHASES.PREP) {
      renderPrep(state, levelMeta);
    } else if (state.phase === PHASES.DEBRIEF) {
      renderDebrief(state, levelMeta, lastShardsEarned);
    } else {
      clear();
    }
  }

  return { sync, clear };
}
