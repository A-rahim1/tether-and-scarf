const speakers = {
  marketPromise: 'vanguard', marketReply: 'keeper', marketKnot: 'vanguard',
  marketVoice: 'sentinel', marketDiscovery: 'keeper', marketClue: 'vanguard',
  roofLookout: 'keeper', roofPower: 'vanguard', stallEcho: 'keeper', bellEcho: 'keeper',
  roofDiscovery: 'keeper', roofReply: 'vanguard', roofClue: 'keeper',
  bridgeNoise: 'vanguard', bridgeOffer: 'keeper', bridgeDiscovery: 'keeper',
  bridgeReply: 'vanguard', bridgeClue: 'keeper',
};

export function createDialogue(root, t, onLanguage, notice) {
  let active = null;
  let last = [];
  const queue = [];
  const completions = [];

  function render() {
    const { lines, index } = active;
    const line = lines[index];
    const end = index === lines.length - 1;
    root.innerHTML = `
      <div class="ts-overlay"><section class="ts-panel" role="dialog" aria-modal="true" aria-label="${t('dialogue')}">
        <div class="ts-kicker">${t(speakers[line])}</div>
        <p class="ts-dialogue-line" lang="${document.documentElement.lang}">${t(line)}</p>
        ${notice()}
        <div class="ts-actions">
          <button class="ts-btn-secondary" data-dialogue="back" ${index === 0 ? 'disabled' : ''}>${t('previous')}</button>
          <button class="ts-btn-secondary" data-dialogue="skip">${t('skip')}</button>
          <button class="ts-btn-secondary" data-dialogue="language">${t('changeLanguage')}</button>
          <button class="ts-btn-primary" data-dialogue="next">${t(end ? 'done' : 'next')}</button>
        </div>
      </section></div>`;
    root.querySelector('[data-dialogue=back]').onclick = () => { active.index--; render(); };
    root.querySelector('[data-dialogue=skip]').onclick = finish;
    root.querySelector('[data-dialogue=next]').onclick = end ? finish : () => { active.index++; render(); };
    root.querySelector('[data-dialogue=language]').onclick = () => {
      onLanguage();
      render();
      root.querySelector('[data-dialogue=language]').focus();
    };
    root.querySelector('[data-dialogue=next]').focus();
  }

  function start(entry) {
    active = { ...entry, index: 0 };
    render();
  }

  function finish() {
    const { done, lines } = active;
    last = lines;
    completions.push(done);
    active = null;
    if (queue.length) {
      start(queue.shift());
    } else {
      for (const complete of completions.splice(0)) complete();
    }
  }

  return {
    play(lines, done) {
      const entry = { lines, done };
      if (active) queue.push(entry);
      else start(entry);
    },
    replay(done) { if (last.length) start({ lines: last, done }); },
    get canReplay() { return last.length > 0; },
    reset() { active = null; last = []; queue.length = completions.length = 0; },
  };
}
