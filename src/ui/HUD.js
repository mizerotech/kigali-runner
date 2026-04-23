const POWERUP_ICONS = {
  boost:  { icon: '⚡', color: '#00E676', label: 'Inyange Boost' },
  magnet: { icon: '🧲', color: '#2979FF', label: 'Kora Kora' },
  shield: { icon: '🛡️', color: '#FF6D00', label: 'Umuganda Shield' },
};

export class HUD {
  constructor() {
    this.el = document.getElementById('hud');
    this.coinEl = document.getElementById('coin-count');
    this.distEl = document.getElementById('dist-count');
    this.livesEl = document.getElementById('hud-lives');
    this.flashEl = document.getElementById('level-flash');
    this.powerupIcon = document.getElementById('powerup-icon');
    this.powerupBarWrap = document.getElementById('powerup-bar-wrap');
    this.powerupBar = document.getElementById('powerup-bar');
    this._flashTimer = null;
    this._activePowerup = null;
    this._powerupMax = 1;
  }

  show() { this.el.style.display = 'block'; }
  hide() { this.el.style.display = 'none'; }

  setCoins(n) { this.coinEl.textContent = n; }
  setDistance(m) { this.distEl.textContent = Math.floor(m); }

  setLives(n) {
    this.livesEl.textContent = '❤️'.repeat(Math.max(0, n)) + '🖤'.repeat(Math.max(0, 3 - n));
  }

  flashLevel(name, subtitle) {
    this.flashEl.innerHTML = name + (subtitle ? `<br><span style="font-size:20px;color:#fff">${subtitle}</span>` : '');
    this.flashEl.style.opacity = '1';
    clearTimeout(this._flashTimer);
    this._flashTimer = setTimeout(() => { this.flashEl.style.opacity = '0'; }, 2500);
  }

  showPowerup(type, duration) {
    const cfg = POWERUP_ICONS[type];
    if (!cfg) return;
    this._activePowerup = type;
    this._powerupMax = duration;
    this.powerupIcon.textContent = cfg.icon;
    this.powerupIcon.style.display = 'flex';
    this.powerupBarWrap.style.display = 'block';
    this.powerupBar.style.background = cfg.color;
    this.powerupBar.style.width = '100%';
  }

  updatePowerup(remaining) {
    if (!this._activePowerup) return;
    const pct = Math.max(0, remaining / this._powerupMax) * 100;
    this.powerupBar.style.width = pct + '%';
    if (pct <= 0) this.clearPowerup();
  }

  clearPowerup() {
    this._activePowerup = null;
    this.powerupIcon.style.display = 'none';
    this.powerupBarWrap.style.display = 'none';
  }
}
