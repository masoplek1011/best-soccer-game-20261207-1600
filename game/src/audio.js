// Sound: tiny synthesised effects through WebAudio — a kick thock, a
// pass tick, a goal cheer swell and the referee's whistle. No audio
// files are loaded, so the game stays offline and the references gate
// has nothing to check. Everything is guarded: if the browser has no
// audio, or the context cannot start before a gesture, the game plays
// on silently.

export function makeAudio() {
  return { ctx: null, enabled: true };
}

function ensureContext(audio) {
  if (!audio.enabled) return null;
  try {
    if (!audio.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) {
        audio.enabled = false;
        return null;
      }
      audio.ctx = new Ctor();
    }
    if (audio.ctx.state === 'suspended') void audio.ctx.resume();
    return audio.ctx;
  } catch {
    audio.enabled = false;
    return null;
  }
}

function tone(audio, freq, dur, type, gain, when = 0) {
  const ctx = ensureContext(audio);
  if (!ctx) return;
  try {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(gain, ctx.currentTime + when);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + dur);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + dur);
  } catch {
    // Sound is decoration; a failure never stops the match.
  }
}

export function playKick(audio) {
  tone(audio, 180, 0.08, 'triangle', 0.25);
}

export function playPass(audio) {
  tone(audio, 520, 0.06, 'sine', 0.18);
}

export function playWhistle(audio, long = false) {
  tone(audio, 2200, long ? 0.5 : 0.18, 'square', 0.08);
  if (long) tone(audio, 2200, 0.4, 'square', 0.08, 0.55);
}

export function playGoalCheer(audio) {
  // A rising swell: three tones climbing, then a held crowd chord.
  tone(audio, 392, 0.3, 'sawtooth', 0.05);
  tone(audio, 523, 0.3, 'sawtooth', 0.05, 0.12);
  tone(audio, 659, 0.55, 'sawtooth', 0.06, 0.24);
  tone(audio, 784, 0.7, 'triangle', 0.07, 0.3);
}
