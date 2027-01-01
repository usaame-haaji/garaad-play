/** The tones of a real phone keypad, made by the browser. */
const LOW = [697, 770, 852, 941];
const HIGH = [1209, 1336, 1477];
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
let audio;
let on = true;
try { on = localStorage.getItem('garaad-sound') !== 'off'; } catch { /* On. */ }

export const isOn = () => on;
export function toggle() {
  on = !on;
  try { localStorage.setItem('garaad-sound', on ? 'on' : 'off'); } catch { /* Only for now. */ }
  if (on) press('5');
  return on;
}

function play(tones, at = 0, length = 0.11, loud = 0.05) {
  if (!on) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const start = audio.currentTime + at;
    for (const tone of tones) {
      const wave = audio.createOscillator();
      const gain = audio.createGain();
      wave.frequency.value = tone;
      gain.gain.setValueAtTime(loud, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
      wave.connect(gain).connect(audio.destination);
      wave.start(start);
      wave.stop(start + length);
    }
  } catch { /* A browser without sound plays on. */ }
}

export function press(key) {
  const at = KEYS.indexOf(String(key));
  play([LOW[Math.floor(at / 3)] ?? 770, HIGH[at % 3] ?? 1336]);
}
export const good = () => [523, 659, 784].forEach((tone, i) => play([tone], i * 0.09, 0.2, 0.07));
export const bad = () => [220, 175].forEach((tone, i) => play([tone], i * 0.14, 0.22, 0.08));
export const win = () => [523, 659, 784, 1047, 784, 1047].forEach((tone, i) => play([tone], i * 0.12, 0.26, 0.07));
