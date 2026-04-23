export class InputHandler {
  constructor() {
    this.keys = {};
    this.callbacks = {};
    this.touchStart = null;
    this.touchStartTime = 0;
    this.swipeThreshold = 40;
    this._onKey = this._onKey.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
    window.addEventListener('keydown', this._onKey);
    window.addEventListener('touchstart', this._onTouchStart, { passive: true });
    window.addEventListener('touchend', this._onTouchEnd, { passive: true });
  }

  on(action, cb) { this.callbacks[action] = cb; }

  _emit(action) { if (this.callbacks[action]) this.callbacks[action](); }

  _onKey(e) {
    if (e.repeat) return;
    switch (e.code) {
      case 'ArrowLeft':  this._emit('left');  break;
      case 'ArrowRight': this._emit('right'); break;
      case 'ArrowUp':
      case 'Space':      this._emit('jump');  break;
      case 'ArrowDown':
      case 'ShiftLeft':
      case 'ShiftRight': this._emit('slide'); break;
      case 'Escape':
      case 'KeyP':       this._emit('pause'); break;
    }
  }

  _onTouchStart(e) {
    if (e.touches.length === 2) { this._emit('pause'); return; }
    const t = e.touches[0];
    this.touchStart = { x: t.clientX, y: t.clientY };
    this.touchStartTime = Date.now();
  }

  _onTouchEnd(e) {
    if (!this.touchStart) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - this.touchStart.x;
    const dy = t.clientY - this.touchStart.y;
    const adx = Math.abs(dx), ady = Math.abs(dy);
    if (Math.max(adx, ady) < this.swipeThreshold) { this.touchStart = null; return; }
    if (adx > ady) {
      this._emit(dx > 0 ? 'right' : 'left');
    } else {
      this._emit(dy > 0 ? 'slide' : 'jump');
    }
    this.touchStart = null;
  }

  destroy() {
    window.removeEventListener('keydown', this._onKey);
    window.removeEventListener('touchstart', this._onTouchStart);
    window.removeEventListener('touchend', this._onTouchEnd);
  }
}
