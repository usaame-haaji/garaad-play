/** Builds an element. Text goes in as text, so nothing a player types can run. */
export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === null || value === false) continue;
    if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
    else if (key === 'style') node.style.cssText = value;
    else if (key.includes('-') || key === 'role') node.setAttribute(key, value);
    else node[key] = value;
  }
  node.append(...children.flat(Infinity).filter((child) => child !== null && child !== undefined && child !== false && child !== ''));
  return node;
}

export const key = (text, onclick, { look = 'white', className = '', ...props } = {}) =>
  el('button', { type: 'button', className: `key ${look} ${className}`, onclick, ...props }, text);

export const number = (value) => Math.round(value).toLocaleString('en-US');

export function waitText(ms) {
  const minutes = Math.ceil(ms / 60_000);
  if (minutes < 60) return `${minutes} daqiiqo`;
  const hours = Math.floor(minutes / 60);
  return `${hours} saac${minutes % 60 ? ` iyo ${minutes % 60} daqiiqo` : ''}`;
}

let timer;
export function toast(text) {
  const node = document.getElementById('toast');
  node.textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => { node.textContent = ''; }, 3600);
}
