export class SoundEngine {
    constructor() {
        const saved = (() => {
            try {
                return JSON.parse(localStorage.getItem('aether_audio') || '{}');
            } catch {
                return {};
            }
        })();

        this.masterVol = typeof saved.master === 'number' ? saved.master : 0.8;
        this.musicVol = typeof saved.music === 'number' ? saved.music : 0.65;
        this.sfxVol = typeof saved.sfx === 'number' ? saved.sfx : 0.85;
        this.muted = Boolean(saved.muted);
        this.ducked = false;

        this.ctx = null;
        this.unlocked = false;
        this.mode = 'menu';
        this._step = 0;
        this._nextStepTime = 0;
        this._turbineReady = false;
        this._noiseBuffer = null;
    }

    save() {
        localStorage.setItem(
            'aether_audio',
            JSON.stringify({
                master: this.masterVol,
                music: this.musicVol,
                sfx: this.sfxVol,
                muted: this.muted,
            })
        );
    }

    unlock() {
        if (this.unlocked && this.ctx) {
            if (this.ctx.state === 'suspended') {
                this.ctx.resume().catch(() => {});
            }
            return;
        }
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;

        if (!this.ctx) {
            this.ctx = new AudioCtx();
            this._setupBuses();
            this._createNoiseBuffer();
            this._setupTurbineAndWind();
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        this.unlocked = true;
        this._nextStepTime = this.ctx.currentTime + 0.05;
        this._applyVolumes();
    }

    _setupBuses() {
        const ctx = this.ctx;
        this.compressor = ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -14;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 4;
        this.compressor.attack.value = 0.004;
        this.compressor.release.value = 0.18;

        this.masterGain = ctx.createGain();
        this.musicGain = ctx.createGain();
        this.sfxGain = ctx.createGain();

        this.layerMenuGain = ctx.createGain();
        this.layerFlightGain = ctx.createGain();
        this.layerBossGain = ctx.createGain();

        this.layerMenuGain.gain.value = 0.16;
        this.layerFlightGain.gain.value = 0.0;
        this.layerBossGain.gain.value = 0.0;

        this.layerMenuGain.connect(this.musicGain);
        this.layerFlightGain.connect(this.musicGain);
        this.layerBossGain.connect(this.musicGain);

        this.musicGain.connect(this.masterGain);
        this.sfxGain.connect(this.masterGain);
        this.masterGain.connect(this.compressor);
        this.compressor.connect(ctx.destination);
    }

    _createNoiseBuffer() {
        const ctx = this.ctx;
        const len = ctx.sampleRate * 2;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
            const white = Math.random() * 2 - 1;
            last = (last + 0.04 * white) / 1.04;
            data[i] = last * 2.5;
        }
        this._noiseBuffer = buf;
    }

    _setupTurbineAndWind() {
        if (!this.ctx || !this._noiseBuffer) return;
        const ctx = this.ctx;

        // Jet turbine core hum + roar
        this.turbineNoise = ctx.createBufferSource();
        this.turbineNoise.buffer = this._noiseBuffer;
        this.turbineNoise.loop = true;

        this.turbineFilter = ctx.createBiquadFilter();
        this.turbineFilter.type = 'bandpass';
        this.turbineFilter.frequency.value = 340;
        this.turbineFilter.Q.value = 1.3;

        this.turbineOsc = ctx.createOscillator();
        this.turbineOsc.type = 'sawtooth';
        this.turbineOsc.frequency.value = 68;

        this.turbineOscGain = ctx.createGain();
        this.turbineOscGain.gain.value = 0.18;

        this.turbineGain = ctx.createGain();
        this.turbineGain.gain.value = 0.0;

        this.turbineNoise.connect(this.turbineFilter);
        this.turbineFilter.connect(this.turbineGain);
        this.turbineOsc.connect(this.turbineOscGain);
        this.turbineOscGain.connect(this.turbineGain);
        this.turbineGain.connect(this.sfxGain);

        // Supersonic wind rush scaling with Mach speed
        this.windNoise = ctx.createBufferSource();
        this.windNoise.buffer = this._noiseBuffer;
        this.windNoise.loop = true;
        this.windFilter = ctx.createBiquadFilter();
        this.windFilter.type = 'highpass';
        this.windFilter.frequency.value = 900;
        this.windGain = ctx.createGain();
        this.windGain.gain.value = 0.0;

        this.windNoise.connect(this.windFilter);
        this.windFilter.connect(this.windGain);
        this.windGain.connect(this.sfxGain);

        this.turbineNoise.start();
        this.turbineOsc.start();
        this.windNoise.start();
        this._turbineReady = true;
    }

    _applyVolumes() {
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        const m = this.muted ? 0 : this.masterVol;
        const duckFactor = this.ducked ? 0.5 : 1.0;
        this.masterGain.gain.setTargetAtTime(m, t, 0.03);
        this.musicGain.gain.setTargetAtTime(this.musicVol * duckFactor, t, 0.08);
        this.sfxGain.gain.setTargetAtTime(this.sfxVol, t, 0.03);
    }

    setDucked(ducked) {
        this.ducked = Boolean(ducked);
        this._applyVolumes();
    }

    setMasterVolume(v) {
        this.masterVol = Math.max(0, Math.min(1, v));
        this.save();
        this._applyVolumes();
    }

    setMusicVolume(v) {
        this.musicVol = Math.max(0, Math.min(1, v));
        this.save();
        this._applyVolumes();
    }

    setSfxVolume(v) {
        this.sfxVol = Math.max(0, Math.min(1, v));
        this.save();
        this._applyVolumes();
    }

    toggleMute() {
        this.muted = !this.muted;
        this.save();
        this._applyVolumes();
        return this.muted;
    }

    setMusicMode(mode) {
        this.mode = mode;
        if (!this.ctx) return;
        const t = this.ctx.currentTime;
        if (mode === 'menu') {
            this.layerMenuGain.gain.setTargetAtTime(0.16, t, 0.4);
            this.layerFlightGain.gain.setTargetAtTime(0.0, t, 0.4);
            this.layerBossGain.gain.setTargetAtTime(0.0, t, 0.4);
        } else if (mode === 'flight') {
            this.layerMenuGain.gain.setTargetAtTime(0.04, t, 0.4);
            this.layerFlightGain.gain.setTargetAtTime(0.20, t, 0.4);
            this.layerBossGain.gain.setTargetAtTime(0.0, t, 0.4);
        } else if (mode === 'boss') {
            this.layerMenuGain.gain.setTargetAtTime(0.0, t, 0.3);
            this.layerFlightGain.gain.setTargetAtTime(0.16, t, 0.3);
            this.layerBossGain.gain.setTargetAtTime(0.22, t, 0.3);
        }
    }

    updateTurbine(activeFlight, speedRatio, boosting, mach = 1.0) {
        if (!this._turbineReady || !this.ctx) return;
        const t = this.ctx.currentTime;
        if (!activeFlight) {
            this.turbineGain.gain.setTargetAtTime(0.0, t, 0.12);
            this.windGain.gain.setTargetAtTime(0.0, t, 0.12);
            return;
        }
        const targetGain = boosting ? 0.15 : 0.065;
        const targetFreq = 320 + speedRatio * 520 + (boosting ? 500 : 0);
        const oscFreq = 64 + speedRatio * 36 + (boosting ? 30 : 0);
        this.turbineGain.gain.setTargetAtTime(targetGain, t, 0.08);
        this.turbineFilter.frequency.setTargetAtTime(targetFreq, t, 0.08);
        this.turbineOsc.frequency.setTargetAtTime(oscFreq, t, 0.08);

        // Wind rush rises noticeably past Mach 1.0
        const windAmt = Math.max(0, (mach - 0.95) * 0.075) + (boosting ? 0.04 : 0);
        this.windGain.gain.setTargetAtTime(Math.min(0.11, windAmt), t, 0.08);
        this.windFilter.frequency.setTargetAtTime(750 + mach * 520, t, 0.08);
    }

    update(dt) {
        if (!this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
        const stepDur = 0.125;
        const now = this.ctx.currentTime;
        if (this._nextStepTime < now - 0.5) {
            this._nextStepTime = now + 0.05;
        }
        while (this._nextStepTime < now + 0.18) {
            this._scheduleStep(this._step, this._nextStepTime);
            this._nextStepTime += stepDur;
            this._step = (this._step + 1) % 32;
        }
    }

    _scheduleStep(step, time) {
        const rootScale = [55.0, 55.0, 65.41, 73.42, 61.74];
        const bar = Math.floor(step / 8);
        const root = rootScale[bar % rootScale.length];

        if (step % 8 === 0) {
            this._playTone(root * 2, time, 0.92, 'sine', 0.22, this.layerMenuGain, 900);
            this._playTone(root * 3, time, 0.92, 'triangle', 0.12, this.layerMenuGain, 1200);
        }
        if (step % 2 === 0) {
            const arpNotes = [root * 4, root * 5, root * 6, root * 8];
            const n = arpNotes[(step / 2) % arpNotes.length];
            this._playTone(n, time, 0.18, 'triangle', 0.08, this.layerMenuGain, 1600);
        }

        if (this.mode === 'flight' || this.mode === 'boss') {
            if (step % 4 === 0) this._playKick(time, this.layerFlightGain, 0.42);
            if (step % 8 === 4) this._playSnare(time, this.layerFlightGain, 0.22);
            const bassFreq = step % 2 === 0 ? root : root * 2;
            this._playTone(bassFreq, time, 0.105, 'sawtooth', 0.18, this.layerFlightGain, 680);

            const leadPattern = [4, -1, 5, -1, 6, 8, 6, 5];
            const mult = leadPattern[step % 8];
            if (mult > 0) {
                this._playTone(root * mult, time, 0.16, 'square', 0.075, this.layerFlightGain, 1800);
            }
        }

        if (this.mode === 'boss') {
            this._playTone(root * 1.5, time, 0.085, 'sawtooth', 0.16, this.layerBossGain, 980);
            const bossArp = [root * 4, root * 4.5, root * 6, root * 7.5];
            this._playTone(bossArp[step % 4], time, 0.09, 'sawtooth', 0.11, this.layerBossGain, 2400);
            if (step % 8 === 0) {
                this._playTone(root * 2, time, 0.35, 'sawtooth', 0.2, this.layerBossGain, 1400);
            }
        }
    }

    _playTone(freq, time, dur, type, gainVal, dest, cutoff = 1800) {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const flt = ctx.createBiquadFilter();
        const g = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, time);
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(cutoff, time);

        g.gain.setValueAtTime(0.0001, time);
        g.gain.linearRampToValueAtTime(gainVal, time + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, time + dur);

        osc.connect(flt);
        flt.connect(g);
        g.connect(dest);
        osc.start(time);
        osc.stop(time + dur + 0.02);
    }

    _playKick(time, dest, vol) {
        const ctx = this.ctx;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(140, time);
        osc.frequency.exponentialRampToValueAtTime(40, time + 0.11);
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
        osc.connect(g);
        g.connect(dest);
        osc.start(time);
        osc.stop(time + 0.15);
    }

    _playSnare(time, dest, vol) {
        if (!this._noiseBuffer) return;
        const ctx = this.ctx;
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const flt = ctx.createBiquadFilter();
        flt.type = 'highpass';
        flt.frequency.value = 900;
        const g = ctx.createGain();
        g.gain.setValueAtTime(vol, time);
        g.gain.exponentialRampToValueAtTime(0.001, time + 0.11);
        src.connect(flt);
        flt.connect(g);
        g.connect(dest);
        src.start(time);
        src.stop(time + 0.12);
    }

    playAfterburnerIgnite() {
        if (!this.unlocked || !this.ctx || !this._noiseBuffer) return;
        const ctx = this.ctx;
        const t = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(220, t);
        flt.frequency.exponentialRampToValueAtTime(1400, t + 0.25);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.01, t);
        g.gain.linearRampToValueAtTime(0.28, t + 0.06);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        src.start(t);
        src.stop(t + 0.44);
    }

    playSonicBoom() {
        if (!this.unlocked || !this.ctx) return;
        const ctx = this.ctx;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(125, t);
        osc.frequency.exponentialRampToValueAtTime(28, t + 0.48);
        g.gain.setValueAtTime(0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.52);
        this.playAfterburnerIgnite();
    }

    playFlarePop() {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        for (let i = 0; i < 3; i++) {
            this._playSnare(t + i * 0.055, this.sfxGain, 0.22);
            this._playTone(1700 + i * 240, t + i * 0.055, 0.05, 'triangle', 0.08, this.sfxGain, 4200);
        }
    }

    playMathSuccess() {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        this._playTone(587.33, t, 0.1, 'triangle', 0.18, this.sfxGain, 4500);
        this._playTone(880.0, t + 0.08, 0.12, 'triangle', 0.18, this.sfxGain, 5000);
        this._playTone(1174.66, t + 0.16, 0.26, 'sine', 0.2, this.sfxGain, 5500);
    }

    playMathWrong() {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        this._playTone(260, t, 0.16, 'sawtooth', 0.15, this.sfxGain, 1200);
        this._playTone(195, t + 0.14, 0.24, 'sawtooth', 0.15, this.sfxGain, 900);
    }

    playLaser(overdrive = false) {
        if (!this.unlocked || !this.ctx) return;
        const ctx = this.ctx;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = overdrive ? 'sawtooth' : 'triangle';
        const base = (overdrive ? 1080 : 880) + (Math.random() - 0.5) * 90;
        osc.frequency.setValueAtTime(base, t);
        osc.frequency.exponentialRampToValueAtTime(170, t + 0.09);
        g.gain.setValueAtTime(overdrive ? 0.13 : 0.095, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.1);
    }

    playLockChirp(fullLock = false) {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        if (fullLock) {
            this._playTone(1580, t, 0.055, 'sine', 0.12, this.sfxGain, 4000);
            this._playTone(2120, t + 0.06, 0.08, 'sine', 0.14, this.sfxGain, 4500);
        } else {
            this._playTone(1120, t, 0.04, 'sine', 0.07, this.sfxGain, 3000);
        }
    }

    playMissileLaunch() {
        if (!this.unlocked || !this.ctx) return;
        const ctx = this.ctx;
        const t = ctx.currentTime;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(220, t);
        osc.frequency.exponentialRampToValueAtTime(640, t + 0.24);
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + 0.3);
    }

    playBarrelRoll() {
        if (!this.unlocked || !this.ctx || !this._noiseBuffer) return;
        const ctx = this.ctx;
        const t = ctx.currentTime;
        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const flt = ctx.createBiquadFilter();
        flt.type = 'bandpass';
        flt.Q.value = 2.4;
        flt.frequency.setValueAtTime(380, t);
        flt.frequency.exponentialRampToValueAtTime(1950, t + 0.18);
        flt.frequency.exponentialRampToValueAtTime(420, t + 0.42);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.01, t);
        g.gain.linearRampToValueAtTime(0.32, t + 0.14);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
        src.connect(flt);
        flt.connect(g);
        g.connect(this.sfxGain);
        src.start(t);
        src.stop(t + 0.46);
    }

    playDeflect() {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        this._playTone(1440, t, 0.08, 'triangle', 0.16, this.sfxGain, 5000);
        this._playTone(2560, t + 0.03, 0.12, 'sine', 0.14, this.sfxGain, 5500);
    }

    playRingChime(combo = 1) {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        const base = 523.25 * Math.pow(1.06, Math.min(12, Math.floor((combo - 1) * 3)));
        this._playTone(base, t, 0.12, 'sine', 0.14, this.sfxGain, 4500);
        this._playTone(base * 1.5, t + 0.06, 0.18, 'triangle', 0.12, this.sfxGain, 5000);
    }

    playPickup() {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        this._playTone(587.33, t, 0.09, 'triangle', 0.15, this.sfxGain, 4000);
        this._playTone(783.99, t + 0.06, 0.09, 'triangle', 0.15, this.sfxGain, 4500);
        this._playTone(1174.66, t + 0.12, 0.2, 'sine', 0.16, this.sfxGain, 5500);
    }

    playDamage(shielded = false) {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        if (shielded) {
            this._playTone(460, t, 0.15, 'sine', 0.2, this.sfxGain, 2200);
        } else {
            this._playKick(t, this.sfxGain, 0.55);
            this._playSnare(t, this.sfxGain, 0.28);
        }
    }

    playExplosion(big = false) {
        if (!this.unlocked || !this.ctx || !this._noiseBuffer) return;
        const ctx = this.ctx;
        const t = ctx.currentTime;
        const dur = big ? 1.15 : 0.38;

        const osc = ctx.createOscillator();
        const og = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(big ? 115 : 140, t);
        osc.frequency.exponentialRampToValueAtTime(24, t + dur);
        og.gain.setValueAtTime(big ? 0.58 : 0.34, t);
        og.gain.exponentialRampToValueAtTime(0.001, t + dur);
        osc.connect(og);
        og.connect(this.sfxGain);
        osc.start(t);
        osc.stop(t + dur + 0.05);

        const src = ctx.createBufferSource();
        src.buffer = this._noiseBuffer;
        const flt = ctx.createBiquadFilter();
        flt.type = 'lowpass';
        flt.frequency.setValueAtTime(big ? 1600 : 1200, t);
        flt.frequency.exponentialRampToValueAtTime(140, t + dur);
        const ng = ctx.createGain();
        ng.gain.setValueAtTime(big ? 0.45 : 0.26, t);
        ng.gain.exponentialRampToValueAtTime(0.001, t + dur);
        src.connect(flt);
        flt.connect(ng);
        ng.connect(this.sfxGain);
        src.start(t);
        src.stop(t + dur + 0.05);
    }

    playBossWarning() {
        if (!this.unlocked || !this.ctx) return;
        const t = this.ctx.currentTime;
        for (let i = 0; i < 3; i++) {
            const s = t + i * 0.52;
            this._playTone(620, s, 0.22, 'sawtooth', 0.22, this.sfxGain, 1800);
            this._playTone(440, s + 0.22, 0.22, 'sawtooth', 0.20, this.sfxGain, 1500);
        }
    }
}
