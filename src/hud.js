export class Hud {
  constructor() {
    this.scoreValue = document.getElementById('score-value');
    this.timerValue = document.getElementById('timer-value');
    this.suspicionFill = document.getElementById('suspicion-bar-fill');
    this.popupLayer = document.getElementById('popup-layer');
    this.startScreen = document.getElementById('start-screen');
    this.gameoverScreen = document.getElementById('gameover-screen');
    this.winScreen = document.getElementById('win-screen');
    this.finalScoreEl = document.getElementById('final-score');
    this.winScoreEl = document.getElementById('win-score');
    this.crosshairHint = document.getElementById('crosshair-hint');
    this.hiddenIndicator = document.getElementById('hidden-indicator');
    this.sneakingIndicator = document.getElementById('sneaking-indicator');
    this.gameoverTitleEl = document.getElementById('gameover-title');
    this.gameoverMessageEl = document.getElementById('gameover-message');
    this.winMessageEl = document.getElementById('win-message');
    this.timerBox = document.getElementById('timer-box');
    this.levelToastEl = document.getElementById('level-toast');
    this._levelToastTimer = null;

    this.pickupPrompt = document.createElement('div');
    this.pickupPrompt.id = 'pickup-prompt';
    this.pickupPrompt.className = 'hidden';
    this.pickupPrompt.innerHTML = `
      <div id="pickup-prompt-label"></div>
      <div id="pickup-prompt-track"><div id="pickup-prompt-fill"></div></div>
    `;
    document.getElementById('app').appendChild(this.pickupPrompt);
    this.pickupLabel = this.pickupPrompt.querySelector('#pickup-prompt-label');
    this.pickupFill = this.pickupPrompt.querySelector('#pickup-prompt-fill');
  }

  setScore(score) {
    this.scoreValue.textContent = score.toLocaleString();
  }

  setTimer(seconds) {
    const s = Math.max(0, Math.floor(seconds));
    const mm = Math.floor(s / 60);
    const ss = s % 60;
    this.timerValue.textContent = `${mm}:${ss.toString().padStart(2, '0')}`;
    this.timerBox.classList.toggle('low-time', s <= 20);
  }

  setSneaking(isSneaking) {
    this.sneakingIndicator.classList.toggle('hidden', !isSneaking);
  }

  setPickupProgress(info) {
    if (!info) {
      this.pickupPrompt.classList.add('hidden');
      return;
    }
    this.pickupPrompt.classList.remove('hidden');
    this.pickupLabel.textContent = `Eating ${info.label}...`;
    this.pickupFill.style.width = `${Math.round(info.pct * 100)}%`;
  }

  setSuspicion(pct) {
    this.suspicionFill.style.width = `${Math.max(0, Math.min(100, pct))}%`;
  }

  showPopup(text, screenX, screenY) {
    const el = document.createElement('div');
    el.className = 'score-popup';
    el.textContent = text;
    el.style.left = `${screenX}px`;
    el.style.top = `${screenY}px`;
    this.popupLayer.appendChild(el);
    setTimeout(() => el.remove(), 1000);
  }

  hideStart() {
    this.startScreen.classList.add('hidden');
  }

  showGameOver(score, title = 'CAUGHT!', message = 'The human noticed you.') {
    this.gameoverTitleEl.textContent = title;
    this.gameoverMessageEl.textContent = message;
    this.finalScoreEl.textContent = `Final Score: ${score.toLocaleString()}`;
    this.gameoverScreen.classList.remove('hidden');
  }

  hideGameOver() {
    this.gameoverScreen.classList.add('hidden');
  }

  showWin(score, bonus = 0, humanCount = 1) {
    this.winMessageEl.textContent = `You stole every last bite — right under ${humanCount} pairs of eyes.`;
    this.winScoreEl.textContent = bonus > 0
      ? `Final Score: ${score.toLocaleString()} (includes +${bonus.toLocaleString()} time bonus)`
      : `Final Score: ${score.toLocaleString()}`;
    this.winScreen.classList.remove('hidden');
  }

  hideWin() {
    this.winScreen.classList.add('hidden');
  }

  showCrosshairHint() {
    this.crosshairHint.classList.remove('hidden');
  }

  hideCrosshairHint() {
    this.crosshairHint.classList.add('hidden');
  }

  setHidden(isHidden) {
    this.hiddenIndicator.classList.toggle('hidden', !isHidden);
  }

  showLevelToast(text) {
    this.levelToastEl.textContent = text;
    // Restart the CSS animation even if a toast is already mid-flight.
    this.levelToastEl.classList.remove('hidden');
    this.levelToastEl.style.animation = 'none';
    void this.levelToastEl.offsetWidth;
    this.levelToastEl.style.animation = '';
    clearTimeout(this._levelToastTimer);
    this._levelToastTimer = setTimeout(() => this.levelToastEl.classList.add('hidden'), 2700);
  }
}
