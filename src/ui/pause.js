export function createPauseMenu({ onResume, onRestart, onReturnToPrep }) {
  const dialog = document.createElement('dialog');
  dialog.setAttribute('aria-labelledby', 'pause-title');
  dialog.className = 'ts-panel ts-pause';
  dialog.innerHTML = `
    <h1 class="ts-title" id="pause-title">Paused</h1>
    <div class="ts-actions">
      <button class="ts-btn-primary" type="button" autofocus>Resume</button>
      <button class="ts-btn-secondary" type="button">Restart</button>
      <button class="ts-btn-secondary" type="button">Return to Prep</button>
    </div>
  `;
  document.getElementById('app').appendChild(dialog);

  const [resume, restart, returnToPrep] = dialog.querySelectorAll('button');
  resume.addEventListener('click', onResume);
  restart.addEventListener('click', onRestart);
  returnToPrep.addEventListener('click', onReturnToPrep);
  dialog.addEventListener('cancel', (event) => event.preventDefault());

  return {
    sync(paused) {
      if (paused && !dialog.open) dialog.showModal();
      if (!paused && dialog.open) dialog.close();
    },
  };
}
