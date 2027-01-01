/** English is the normal language. One button changes everything to Somali, and the phone remembers it. */
let now = 'en';
try { now = localStorage.getItem('garaad-lang') === 'so' ? 'so' : 'en'; } catch { /* English. */ }

export const lang = () => now;
/** Both languages stand side by side, so that none is forgotten. */
export const t = (en, so) => (now === 'so' ? so : en);
/** The same for a pair from a list: [English, Somali]. */
export const say = (pair) => pair[now === 'so' ? 1 : 0];

export function swap() {
  now = now === 'so' ? 'en' : 'so';
  try { localStorage.setItem('garaad-lang', now); } catch { /* Only for now. */ }
}

export const number = (value) => Math.round(value ?? 0).toLocaleString('en-US');
export const people = (n) => t(`${n} ${n === 1 ? 'player' : 'players'}`, `${n} qof`);
export function waitText(ms) {
  const minutes = Math.max(1, Math.ceil(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return t(`${minutes} min`, `${minutes} daqiiqo`);
  return t(`${hours} h${rest ? ` ${rest} min` : ''}`, `${hours} saac${rest ? ` iyo ${rest} daqiiqo` : ''}`);
}
