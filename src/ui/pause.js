export function createPauseMenu({ t, onResume, onRestart, onReturnToPrep, onLanguage, notice, onReplay, canReplay }) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'pause-title');
  dialog.className = 'ts-panel ts-pause';
  dialog.innerHTML = `
    <h1 class="ts-title" id="pause-title"></h1>
    <div data-pause-notice></div>
    <div class="ts-actions">
      <button class="ts-btn-primary" type="button" autofocus></button>
      <button class="ts-btn-secondary" type="button"></button>
      <button class="ts-btn-secondary" type="button"></button>
      <button class="ts-btn-secondary" type="button"></button>
      <button class="ts-btn-secondary" type="button"></button>
    </div>
  `;
  document.getElementById('app').appendChild(dialog);

  const buttons = [...dialog.querySelectorAll('button')];
  [onResume, onRestart, onReturnToPrep, onLanguage, onReplay].forEach((action, i) => {
    buttons[i].onclick = action;
  });
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    sync(paused) {
      if (paused) {
        dialog.querySelector('h1').textContent = t('paused');
        dialog.querySelector('[data-pause-notice]').innerHTML = notice();
        ['resume', 'restart', 'returnPrep', 'changeLanguage', 'replayText'].forEach((key, i) => {
          buttons[i].textContent = t(key);
        });
        buttons[4].hidden = !canReplay();
        if (!dialog.open) dialog.showModal();
      } else if (dialog.open) dialog.close();
    },
  };
}
