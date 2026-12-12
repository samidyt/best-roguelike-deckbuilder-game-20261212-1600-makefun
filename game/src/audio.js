// Tiny synthesized sound effects (Web Audio, no audio files). Everything is
// guarded: if audio is unavailable the game plays silently.

let audioCtx = null;

function ctx() {
  if (audioCtx) return audioCtx;
  try {
    const AC = window.AudioContext ?? window.webkitAudioContext;
    if (!AC) return null;
    audioCtx = new AC();
    return audioCtx;
  } catch {
    return null;
  }
}

function blip(freq, dur, type, gain) {
  const ac = ctx();
  if (!ac) return;
  try {
    if (ac.state === 'suspended') void ac.resume();
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ac.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + dur);
  } catch {
    // Sound is garnish; never let it break the game.
  }
}

export function playSound(name) {
  switch (name) {
    case 'card': blip(520, 0.09, 'triangle', 0.12); break;
    case 'hit': blip(140, 0.14, 'square', 0.14); break;
    case 'block': blip(300, 0.1, 'sine', 0.1); break;
    case 'gold': blip(880, 0.08, 'sine', 0.1); setTimeout(() => blip(1320, 0.1, 'sine', 0.08), 70); break;
    case 'win': [523, 659, 784].forEach((f, i) => setTimeout(() => blip(f, 0.16, 'triangle', 0.12), i * 90)); break;
    case 'lose': [330, 262, 196].forEach((f, i) => setTimeout(() => blip(f, 0.2, 'sawtooth', 0.08), i * 110)); break;
    case 'click': blip(700, 0.05, 'sine', 0.07); break;
    default: break;
  }
}
