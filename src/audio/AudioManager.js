// Procedural audio using Web Audio API — no external files needed
export class AudioManager {
  constructor() {
    this.muted = false;
    this.ctx = null;
    this.bgGain = null;
    this.sfxGain = null;
    this.bgNodes = [];
    this._init();
  }

  _init() {
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.bgGain = this.ctx.createGain();
      this.bgGain.gain.value = 0.35;
      this.bgGain.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.6;
      this.sfxGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn('Web Audio not available');
    }
  }

  _resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  // Simple procedural Afrobeat-ish loop using oscillators + noise
  startBGM() {
    if (!this.ctx || this.muted) return;
    this._resume();
    this._stopBGM();
    this._scheduleBeat();
  }

  _stopBGM() {
    this.bgNodes.forEach(n => { try { n.stop(); } catch(e){} });
    this.bgNodes = [];
  }

  _scheduleBeat() {
    if (!this.ctx || this.muted) return;
    const bpm = 110;
    const beat = 60 / bpm;
    const now = this.ctx.currentTime;
    // Bass pattern: 4 beats
    const bassNotes = [55, 55, 73.4, 55]; // A1, A1, D2, A1
    bassNotes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0, now + i * beat);
      g.gain.linearRampToValueAtTime(0.4, now + i * beat + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * beat + beat * 0.8);
      osc.connect(g); g.connect(this.bgGain);
      osc.start(now + i * beat);
      osc.stop(now + i * beat + beat);
      this.bgNodes.push(osc);
    });
    // Hi-hat pattern
    for (let i = 0; i < 8; i++) {
      this._noise(now + i * beat * 0.5, 0.04, 0.08, 8000);
    }
    // Kick on beats 1 & 3
    [0, 2].forEach(b => this._kick(now + b * beat));
    // Snare on beats 2 & 4
    [1, 3].forEach(b => this._snare(now + b * beat));
    // Melodic stab
    const melNotes = [220, 261.6, 293.7, 349.2];
    melNotes.forEach((freq, i) => {
      if (i % 2 === 0) this._stab(now + i * beat, freq);
    });

    this._bgTimer = setTimeout(() => this._scheduleBeat(), beat * 4 * 1000 - 50);
  }

  _kick(time) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(0.001, time + 0.3);
    g.gain.setValueAtTime(1, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.3);
    osc.connect(g); g.connect(this.bgGain);
    osc.start(time); osc.stop(time + 0.3);
    this.bgNodes.push(osc);
  }

  _snare(time) {
    this._noise(time, 0.1, 0.15, 3000);
  }

  _noise(time, duration, gain, freq) {
    if (!this.ctx) return;
    const buf = this.ctx.createBuffer(1, this.ctx.sampleRate * duration, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = freq;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + duration);
    src.connect(filter); filter.connect(g); g.connect(this.bgGain);
    src.start(time); src.stop(time + duration);
    this.bgNodes.push(src);
  }

  _stab(time, freq) {
    if (!this.ctx) return;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.15, time);
    g.gain.exponentialRampToValueAtTime(0.001, time + 0.12);
    osc.connect(g); g.connect(this.bgGain);
    osc.start(time); osc.stop(time + 0.12);
    this.bgNodes.push(osc);
  }

  stopBGM() {
    clearTimeout(this._bgTimer);
    this._stopBGM();
  }

  // SFX
  playCoin() { this._sfxTone(880, 'sine', 0.08, 0.15); }
  playJump()  { this._sfxSweep(200, 600, 'sine', 0.1, 0.2); }
  playSlide() { this._sfxSweep(400, 150, 'sawtooth', 0.08, 0.15); }
  playHit()   { this._noise(this.ctx?.currentTime || 0, 0.25, 0.5, 200); }
  playLevelUp() {
    [523, 659, 784, 1047].forEach((f, i) => {
      this._sfxTone(f, 'sine', 0.08, 0.15, i * 0.12);
    });
  }
  playChest() {
    [440, 554, 659, 880].forEach((f, i) => {
      this._sfxTone(f, 'triangle', 0.1, 0.2, i * 0.08);
    });
  }
  playPowerup() { this._sfxSweep(300, 900, 'triangle', 0.1, 0.3); }

  _sfxTone(freq, type, gain, dur, delay = 0) {
    if (!this.ctx || this.muted) return;
    this._resume();
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(now); osc.stop(now + dur);
  }

  _sfxSweep(f1, f2, type, gain, dur) {
    if (!this.ctx || this.muted) return;
    this._resume();
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(f1, now);
    osc.frequency.exponentialRampToValueAtTime(f2, now + dur);
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(g); g.connect(this.sfxGain);
    osc.start(now); osc.stop(now + dur);
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.bgGain) this.bgGain.gain.value = this.muted ? 0 : 0.35;
    if (this.sfxGain) this.sfxGain.gain.value = this.muted ? 0 : 0.6;
    const btn = document.getElementById('mute-btn');
    if (btn) btn.textContent = this.muted ? '🔇' : '🔊';
    if (!this.muted) this.startBGM();
    else this.stopBGM();
  }
}
