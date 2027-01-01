/**
 * Describes a page and draws only what changed, so that no press and no half-written word is lost.
 * Text goes in as text, so nothing a player types can run.
 */
const flat = (kids) => kids.flat(Infinity).filter((kid) => kid !== null && kid !== undefined && kid !== false && kid !== '');

export const h = (tag, props, ...kids) => ({ tag, props: props ?? {}, kids: flat(kids) });
/** Something that looks after itself, such as a clock. It is made once and stays while its name stays the same. */
export const keep = (name, make) => ({ tag: 'keep', props: { key: name }, make, kids: [] });

const SVG = new Set(['svg', 'path']);
const NAMES = { className: 'class', htmlFor: 'for' };
/** These belong to the player once they are on the page. */
const ONCE = new Set(['value', 'checked']);

function set(node, props, old = {}) {
  for (const key of new Set([...Object.keys(old), ...Object.keys(props)])) {
    const value = props[key];
    if (key === 'key' || key === 'ref' || (key in old && old[key] === value)) continue;
    if (key.startsWith('on')) node[key] = value ?? null;
    else if (ONCE.has(key)) { if (!(key in old)) node[key] = value; }
    else if (value === undefined || value === null || value === false) node.removeAttribute(NAMES[key] ?? key);
    else node.setAttribute(NAMES[key] ?? key, value === true ? '' : value);
  }
}

function build(next) {
  if (typeof next !== 'object') return document.createTextNode(next);
  if (next.make) { const node = next.make(); node.$ = next; return node; }
  const node = SVG.has(next.tag) ? document.createElementNS('http://www.w3.org/2000/svg', next.tag) : document.createElement(next.tag);
  node.$ = next;
  draw(node, next.kids);
  set(node, next.props);
  next.props.ref?.(node);
  return node;
}

function same(node, next) {
  if (typeof next !== 'object') return node.nodeType === 3;
  return node.$?.tag === next.tag && node.$.props.key === next.props.key;
}

export function draw(parent, kids) {
  const list = flat([kids]);
  list.forEach((next, i) => {
    const node = parent.childNodes[i];
    if (!node) parent.append(build(next));
    else if (!same(node, next)) node.replaceWith(build(next));
    else if (typeof next !== 'object') { if (node.data !== String(next)) node.data = next; } else if (!next.make) {
      draw(node, next.kids);
      set(node, next.props, node.$.props);
      node.$ = next;
    }
  });
  while (parent.childNodes.length > list.length) parent.lastChild.remove();
}
