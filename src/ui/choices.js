export function renderChoice(root, t, decision, select, changeLanguage, notice) {
  const render = () => renderChoice(root, t, decision, select, changeLanguage, notice);
  root.innerHTML = `
    <div class="ts-overlay"><section class="ts-panel" role="dialog" aria-modal="true" aria-labelledby="choice-title">
      <h1 class="ts-title" id="choice-title">${t(decision.id + 'Choice')}</h1>
      <div class="ts-grid">
        ${decision.options.map((id) => `
          <button class="ts-upgrade" data-choice="${id}">
            <div><div class="ts-up-name">${t(id + 'Choice')}</div>
            <div class="ts-up-desc">${t(id + 'Consequence')}</div></div>
          </button>`).join('')}
      </div>
      ${notice()}
      <button class="ts-btn-secondary" data-choice-language>${t('changeLanguage')}</button>
    </section></div>`;
  root.querySelectorAll('[data-choice]').forEach((button) => {
    button.onclick = () => { if (!select(button.dataset.choice)) render(); };
  });
  const language = root.querySelector('[data-choice-language]');
  language.onclick = () => {
    changeLanguage();
    render();
    root.querySelector('[data-choice-language]').focus();
  };
  root.querySelector('[data-choice]').focus();
}
