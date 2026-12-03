// Sound, synthesised with WebAudio — no audio files. An engine hum whose pitch
// follows the player's speed, a skid hiss while drifting, countdown beeps and a
// short finish fanfare. The context starts on the first user gesture.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let skidSource = null;
  let skidGain = null;
  let muted = false;

  function ensure() {
    if (context !== null) return true;
    try {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return false;
      context = new Ctor();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 55;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 900;
      engineOsc.connect(engineFilter).connect(engineGain).connect(context.destination);
      engineOsc.start();
      // Looped noise for skids: a 1 s buffer of white noise, played quiet.
      const buffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      skidSource = context.createBufferSource();
      skidSource.buffer = buffer;
      skidSource.loop = true;
      skidGain = context.createGain();
      skidGain.gain.value = 0;
      const skidFilter = context.createBiquadFilter();
      skidFilter.type = 'bandpass';
      skidFilter.frequency.value = 1400;
      skidSource.connect(skidFilter).connect(skidGain).connect(context.destination);
      skidSource.start();
      return true;
    } catch {
      return false;
    }
  }

  function beep(frequency, seconds, when = 0, volume = 0.18) {
    if (context === null || muted) return;
    const osc = context.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, context.currentTime + when);
    gain.gain.exponentialRampToValueAtTime(0.001, context.currentTime + when + seconds);
    osc.connect(gain).connect(context.destination);
    osc.start(context.currentTime + when);
    osc.stop(context.currentTime + when + seconds + 0.05);
  }

  return {
    /** Start the context (call from a user gesture). */
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume().catch(() => {});
    },
    /** Engine pitch by speed (0..1 of top speed) and throttle; silent when idle. */
    engine(speedRatio, throttle, running) {
      if (context === null || muted || !running) {
        if (engineGain !== null) engineGain.gain.value = 0;
        if (skidGain !== null) skidGain.gain.value = 0;
        return;
      }
      engineOsc.frequency.value = 55 + speedRatio * 165 + throttle * 12;
      engineGain.gain.value = 0.035 + throttle * 0.03;
    },
    /** Skid hiss while `drifting` is true. */
    skid(drifting) {
      if (context === null || skidGain === null) return;
      skidGain.gain.value = muted || !drifting ? 0 : 0.05;
    },
    /** Countdown beep: low for 3-2-1, high for GO. */
    count(final) {
      beep(final ? 880 : 440, final ? 0.4 : 0.18);
    },
    /** A lap-completed chirp. */
    lap() {
      beep(660, 0.12);
      beep(990, 0.2, 0.12);
    },
    /** Finish fanfare: four rising notes. */
    fanfare() {
      [523, 659, 784, 1047].forEach((f, i) => beep(f, 0.35, i * 0.14, 0.2));
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
  };
}
