// Looping background music track (user-supplied clip).
export class BackgroundMusic {
  constructor() {
    this.audio = new Audio(`${import.meta.env.BASE_URL}sfx/music.mp3`);
    this.audio.loop = true;
    this.audio.volume = 0.3;
    this.muted = false;
  }

  start() {
    if (this.muted) return;
    if (!this.audio.paused) return;
    this.audio.play().catch(() => {}); // ignored — e.g. blocked before any user gesture
  }

  stop() {
    this.audio.pause();
  }

  toggleMute() {
    this.muted = !this.muted;
    this.audio.muted = this.muted;
    if (this.muted) this.stop();
    else this.start();
    return this.muted;
  }
}

// Bambi's "nom nom" eating clip — loops while she's holding still on a piece of food,
// stops the instant she finishes or wanders off. Boosted to 150% volume, which the
// plain <audio> element can't do on its own (its .volume caps at 100%) — routing it
// through a Web Audio gain node lets the level go past that ceiling.
const EATING_GAIN = 1.5;

export class EatingSound {
  constructor() {
    this.audio = new Audio(`${import.meta.env.BASE_URL}sfx/eating.mp3`);
    this.audio.loop = true;
    this.muted = false;
    this._gainNode = null; // wired up lazily on first start(), needs a user gesture
  }

  _ensureGainGraph() {
    if (this._gainNode) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return; // unsupported browser — fall back to unboosted playback below
    const ctx = new AudioCtx();
    const source = ctx.createMediaElementSource(this.audio);
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : EATING_GAIN;
    source.connect(gain);
    gain.connect(ctx.destination);
    this._ctx = ctx;
    this._gainNode = gain;
  }

  start() {
    if (this.muted) return;
    this._ensureGainGraph();
    if (this._ctx && this._ctx.state === 'suspended') this._ctx.resume();
    if (!this.audio.paused) return;
    this.audio.currentTime = 0;
    this.audio.play().catch(() => {});
  }

  stop() {
    this.audio.pause();
  }

  setMuted(muted) {
    this.muted = muted;
    if (this._gainNode) {
      this._gainNode.gain.setTargetAtTime(muted ? 0 : EATING_GAIN, this._ctx.currentTime, 0.05);
    } else {
      this.audio.muted = muted;
    }
    if (muted) this.stop();
  }
}

// Short, synthesized one-shot cues for game-feel moments where a real recording isn't
// warranted — built the same way as the old procedural music (oscillators + noise
// bursts through the Web Audio API), just single hits instead of a loop.
export class SfxKit {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;
  }

  _ensureContext() {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx) this.ctx = new AudioCtx();
    if (this.ctx.state === 'suspended') this.ctx.resume();
    if (!this.masterGain) {
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.35;
      this.masterGain.connect(this.ctx.destination);
    }
    return true;
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.masterGain) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.35, this.ctx.currentTime, 0.05);
    }
  }

  _tone(freq, time, duration, gainPeak, type, glideTo) {
    const osc = this.ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, time);
    if (glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, time + duration);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0, time);
    gain.gain.linearRampToValueAtTime(gainPeak, time + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(time);
    osc.stop(time + duration + 0.05);
  }

  _noiseBurst(time, duration, gainPeak, filterType, filterFreq) {
    const bufferSize = this.ctx.sampleRate * duration;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, time);
    gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    noise.start(time);
  }

  playJump() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    this._tone(320, now, 0.16, 0.25, 'sine', 620);
  }

  playLand() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    this._noiseBurst(now, 0.05, 0.12, 'lowpass', 900);
  }

  playCollect() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    this._tone(880, now, 0.1, 0.3, 'triangle');
    this._tone(1318.5, now + 0.07, 0.14, 0.28, 'triangle'); // little two-note "ding"
  }

  playLevelUp() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this._tone(freq, now + i * 0.09, 0.18, 0.26, 'triangle');
    });
  }

  playCaught() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    this._tone(220, now, 0.5, 0.3, 'sawtooth', 80);
    this._noiseBurst(now, 0.3, 0.2, 'lowpass', 500);
  }

  playTimeUp() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    [660, 550, 440].forEach((freq, i) => {
      this._tone(freq, now + i * 0.16, 0.22, 0.26, 'square');
    });
  }

  playWin() {
    if (!this._ensureContext()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
      this._tone(freq, now + i * 0.11, 0.3, 0.28, 'triangle');
    });
  }
}
