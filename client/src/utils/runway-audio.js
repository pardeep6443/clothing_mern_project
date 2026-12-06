/**
 * DAYLIGHT Atelier - Luxury Runway Beat Synthesizer
 * Uses Web Audio API to generate high-fashion runway soundtracks in real-time.
 * Zero external audio dependencies, rock-solid precision scheduling, and real-time frequency analysis.
 */

class RunwayAudioEngine {
  constructor() {
    this.audioCtx = null;
    this.analyser = null;
    this.masterGain = null;
    this.isPlaying = false;
    this.bpm = 120;
    this.style = "paris"; // 'paris' | 'noir' | 'ambient' | 'lofi'
    this.currentStep = 0;
    this.timerId = null;
    this.lookahead = 25.0; // milliseconds
    this.scheduleAheadTime = 0.1; // seconds
    this.nextNoteTime = 0.0;
    this.noiseBuffer = null;
    this.chordStep = 0;
    this.onBeatCallback = null;
  }

  init() {
    if (this.audioCtx) return;
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    this.audioCtx = new AudioContextClass();
    
    // Analyser for soundwave visualizer
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 64;
    this.analyser.smoothingTimeConstant = 0.8;

    // Master Gain
    this.masterGain = this.audioCtx.createGain();
    this.masterGain.gain.setValueAtTime(0.7, this.audioCtx.currentTime);

    this.masterGain.connect(this.analyser);
    this.analyser.connect(this.audioCtx.destination);

    // Pre-create 1 second of white noise for hi-hats / snares
    const bufferSize = this.audioCtx.sampleRate;
    this.noiseBuffer = this.audioCtx.createBuffer(1, bufferSize, this.audioCtx.sampleRate);
    const output = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      output[i] = Math.random() * 2 - 1;
    }
  }

  setBeatCallback(cb) {
    this.onBeatCallback = cb;
  }

  async start() {
    this.init();
    if (this.audioCtx.state === "suspended") {
      try {
        await Promise.race([
          this.audioCtx.resume(),
          new Promise((resolve) => setTimeout(resolve, 160)),
        ]);
      } catch {
        // Browser autoplay policy blocked audio until user gesture
      }
    }

    if (this.audioCtx.state !== "running") {
      return false;
    }

    if (this.isPlaying) return true;

    this.isPlaying = true;
    this.currentStep = 0;
    this.nextNoteTime = this.audioCtx.currentTime + 0.05;
    this.scheduler();
    return true;
  }

  stop() {
    this.isPlaying = false;
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
  }

  toggle() {
    if (this.isPlaying) {
      this.stop();
      return false;
    } else {
      this.start();
      return true;
    }
  }

  setVolume(val) {
    if (!this.masterGain || !this.audioCtx) return;
    const clamped = Math.max(0, Math.min(1, val));
    this.masterGain.gain.setValueAtTime(clamped, this.audioCtx.currentTime);
  }

  setBpm(newBpm) {
    this.bpm = Math.max(60, Math.min(160, newBpm));
  }

  setStyle(styleName) {
    this.style = styleName;
  }

  scheduler() {
    if (!this.isPlaying) return;

    while (this.nextNoteTime < this.audioCtx.currentTime + this.scheduleAheadTime) {
      this.scheduleStep(this.currentStep, this.nextNoteTime);
      this.nextStep();
    }
    this.timerId = setTimeout(() => this.scheduler(), this.lookahead);
  }

  nextStep() {
    const secondsPerBeat = 60.0 / this.bpm;
    const secondsPer16th = secondsPerBeat / 4;
    this.nextNoteTime += secondsPer16th;
    this.currentStep = (this.currentStep + 1) % 16;
  }

  scheduleStep(step, time) {
    // Notify visual pulse on quarter notes (steps 0, 4, 8, 12)
    if (step % 4 === 0 && this.onBeatCallback) {
      setTimeout(() => {
        if (this.isPlaying && this.onBeatCallback) {
          this.onBeatCallback(step / 4);
        }
      }, Math.max(0, (time - this.audioCtx.currentTime) * 1000));
    }

    switch (this.style) {
      case "noir":
        this.playNoirPattern(step, time);
        break;
      case "ambient":
        this.playAmbientPattern(step, time);
        break;
      case "lofi":
        this.playLoFiPattern(step, time);
        break;
      case "paris":
      default:
        this.playParisPattern(step, time);
        break;
    }
  }

  // --- STYLES ---

  // 1. Paris Fashion Week Runway Minimal House (120 BPM)
  playParisPattern(step, time) {
    // 4-on-the-floor Kick
    if (step === 0 || step === 4 || step === 8 || step === 12) {
      this.triggerKick(time, 130, 38, 0.28, 0.9);
      this.triggerBass(time, step, [55, 55, 51, 58]);
    }

    // Offbeat Open Hi-Hat (2, 6, 10, 14)
    if (step === 2 || step === 6 || step === 10 || step === 14) {
      this.triggerHiHat(time, true, 0.35);
    } else {
      // 16th subtle closed hats
      this.triggerHiHat(time, false, 0.12);
    }

    // Clap / Snare on 4 and 12
    if (step === 4 || step === 12) {
      this.triggerClap(time, 0.4);
    }

    // Lush atmospheric chord pad on bar start (step 0 of 16)
    if (step === 0) {
      const chords = [
        [220, 261.63, 329.63, 392],    // Am7
        [174.61, 220, 261.63, 329.63], // Fmaj7
        [196, 246.94, 293.66, 349.23], // G7
        [164.81, 207.65, 246.94, 311.13] // E7
      ];
      const chord = chords[this.chordStep % chords.length];
      this.chordStep++;
      this.triggerChord(time, chord, 1.8, 0.25);
    }
  }

  // 2. Noir Catwalk Techno (125 BPM)
  playNoirPattern(step, time) {
    // Heavy Sub-Heavy Kick
    if (step === 0 || step === 4 || step === 8 || step === 12) {
      this.triggerKick(time, 160, 32, 0.32, 1.0);
    }
    // Driving 16th Rolling Bass
    if (step % 2 === 0) {
      const bassNotes = [45, 45, 48, 45, 45, 45, 52, 50];
      this.triggerBass(time, step, bassNotes);
    }
    // High sizzle hats
    if (step % 2 === 1) {
      this.triggerHiHat(time, false, 0.25);
    }
    // Industrial clap on 4 and 12
    if (step === 4 || step === 12) {
      this.triggerClap(time, 0.55);
    }
    // Dark resonant Drone
    if (step === 0) {
      this.triggerChord(time, [110, 164.81, 220], 1.9, 0.22);
    }
  }

  // 3. Atelier Velvet Ambient (112 BPM)
  playAmbientPattern(step, time) {
    // Soft subtle kick
    if (step === 0 || step === 8) {
      this.triggerKick(time, 100, 42, 0.35, 0.6);
    }
    // Soft velvet closed hi-hats
    if (step % 2 === 0) {
      this.triggerHiHat(time, false, 0.1);
    }
    // Deep warm chords
    if (step === 0) {
      const chords = [
        [130.81, 164.81, 196, 246.94], // Cmaj7
        [146.83, 174.61, 220, 261.63], // Dm7
        [164.81, 196, 246.94, 293.66], // Em7
        [174.61, 220, 261.63, 329.63]  // Fmaj7
      ];
      this.triggerChord(time, chords[this.chordStep % chords.length], 2.2, 0.32);
      this.chordStep++;
    }
  }

  // 4. Midnight Lo-Fi Couture (95 BPM)
  playLoFiPattern(step, time) {
    if (step === 0 || step === 6 || step === 10) {
      this.triggerKick(time, 110, 40, 0.24, 0.85);
    }
    if (step === 4 || step === 12) {
      this.triggerClap(time, 0.35);
    }
    if (step % 2 === 0) {
      this.triggerHiHat(time, false, 0.15);
    }
    if (step === 0) {
      this.triggerChord(time, [174.61, 220, 261.63, 311.13], 2.4, 0.28);
    }
  }

  // --- INSTRUMENT SYNTHESIZERS ---

  triggerKick(time, startFreq = 130, endFreq = 38, duration = 0.28, gainLevel = 0.9) {
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();

    osc.frequency.setValueAtTime(startFreq, time);
    osc.frequency.exponentialRampToValueAtTime(endFreq, time + duration);

    gain.gain.setValueAtTime(gainLevel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + duration);
  }

  triggerHiHat(time, isOpen = false, gainLevel = 0.2) {
    if (!this.noiseBuffer) return;

    const source = this.audioCtx.createBufferSource();
    source.buffer = this.noiseBuffer;

    const filter = this.audioCtx.createBiquadFilter();
    filter.type = "highpass";
    filter.frequency.setValueAtTime(isOpen ? 6500 : 8500, time);

    const gain = this.audioCtx.createGain();
    const duration = isOpen ? 0.22 : 0.045;

    gain.gain.setValueAtTime(gainLevel, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + duration);

    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    source.start(time);
    source.stop(time + duration);
  }

  triggerClap(time, gainLevel = 0.4) {
    if (!this.noiseBuffer) return;

    // Multi-burst clap
    [0, 0.015, 0.03].forEach((offset, idx) => {
      const source = this.audioCtx.createBufferSource();
      source.buffer = this.noiseBuffer;

      const filter = this.audioCtx.createBiquadFilter();
      filter.type = "bandpass";
      filter.frequency.setValueAtTime(1200, time + offset);
      filter.Q.setValueAtTime(3.0, time + offset);

      const gain = this.audioCtx.createGain();
      const burstDuration = idx === 2 ? 0.16 : 0.02;
      const vol = idx === 2 ? gainLevel : gainLevel * 0.4;

      gain.gain.setValueAtTime(vol, time + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, time + offset + burstDuration);

      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      source.start(time + offset);
      source.stop(time + offset + burstDuration);
    });
  }

  triggerBass(time, step, noteArray) {
    const osc = this.audioCtx.createOscillator();
    const filter = this.audioCtx.createBiquadFilter();
    const gain = this.audioCtx.createGain();

    osc.type = "triangle";
    const freq = noteArray[step % noteArray.length] || 55;
    osc.frequency.setValueAtTime(freq, time);

    filter.type = "lowpass";
    filter.frequency.setValueAtTime(300, time);
    filter.frequency.exponentialRampToValueAtTime(90, time + 0.2);

    gain.gain.setValueAtTime(0.45, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    osc.start(time);
    osc.stop(time + 0.22);
  }

  triggerChord(time, freqs, duration = 2.0, gainLevel = 0.25) {
    freqs.forEach((freq, idx) => {
      const osc = this.audioCtx.createOscillator();
      const filter = this.audioCtx.createBiquadFilter();
      const gain = this.audioCtx.createGain();

      osc.type = idx % 2 === 0 ? "sawtooth" : "triangle";
      // Slight detune for lush thickness
      osc.frequency.setValueAtTime(freq + (idx - 1.5) * 0.7, time);

      filter.type = "lowpass";
      filter.frequency.setValueAtTime(800, time);
      filter.frequency.exponentialRampToValueAtTime(450, time + duration);
      filter.Q.setValueAtTime(2, time);

      gain.gain.setValueAtTime(0.001, time);
      gain.gain.linearRampToValueAtTime(gainLevel / freqs.length, time + 0.1);
      gain.gain.exponentialRampToValueAtTime(0.0001, time + duration);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(this.masterGain);

      osc.start(time);
      osc.stop(time + duration);
    });
  }

  getFrequencyData(array) {
    if (!this.analyser) return;
    this.analyser.getByteFrequencyData(array);
  }
}

// Singleton export
export const runwayAudio = new RunwayAudioEngine();
