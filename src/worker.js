export { Bank } from './bank.js';
export { Room } from './room.js';
import { GAMES } from '../public/js/games.js';

const YEAR = 31_536_000;
const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const hex = (bytes) => [...crypto.getRandomValues(new Uint8Array(bytes))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function hash(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** The cookie holds the name of the account and a secret. The Bank keeps only a hash of the secret. */
async function whoIs(request, bank) {
  const [, id, secret] = /(?:^|; )p=([0-9a-f]{16})\.([0-9a-f]{48})/.exec(request.headers.get('cookie') ?? '') ?? [];
  return id ? bank.knows(id, await hash(secret)) : null;
}

async function api(request, env) {
  const url = new URL(request.url);
  const path = url.pathname.slice('/api/'.length);
  const bank = env.BANK.get(env.BANK.idFromName('all'));
  const roomOf = (code) => env.ROOM.get(env.ROOM.idFromName(code));
  const room = /^room\/(\d{5})(\/ws)?$/.exec(path);
  const socket = Boolean(room?.[2]);

  // Another website may not act in a player's name.
  if ((request.method !== 'GET' || socket) && request.headers.get('origin') !== url.origin) return json({ error: 'origin' }, 403);

  if (request.method === 'GET' && room && !socket) return json({ room: await roomOf(room[1]).info() });
  const player = await whoIs(request, bank);
  if (request.method === 'GET' && path === 'me') return json({ me: player && (await bank.me(player.id)) });
  if (request.method === 'GET' && path === 'top') return json(await bank.top(player?.id ?? ''));

  if (socket) {
    if (request.headers.get('upgrade') !== 'websocket') return json({ error: 'socket' }, 426);
    if (!player) return json({ error: 'who' }, 401);
    const headers = new Headers(request.headers);
    headers.set('x-player', player.id);
    headers.set('x-name', encodeURIComponent(player.name));
    return roomOf(room[1]).fetch(new Request(request, { headers }));
  }

  if (request.method !== 'POST') return json({ error: 'nothing' }, 404);
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') return json({ error: 'body' }, 400);

  if (path === 'join' || path === 'room') {
    const address = request.headers.get('cf-connecting-ip') ?? 'here';
    if (env.NEW && !(await env.NEW.limit({ key: address })).success) return json({ error: 'busy' }, 429);
  }
  if (path === 'join') {
    if (body.adult !== true) return json({ error: 'adult' }, 400);
    if (player) {
      const me = await bank.rename(player.id, body.name);
      return json(me.error ? me : { me }, me.error ? 400 : 200);
    }
    const id = hex(8);
    const secret = hex(24);
    const me = await bank.create({ id, secret: await hash(secret), name: body.name });
    if (me.error) return json(me, 400);
    const secure = url.protocol === 'https:' ? '; Secure' : '';
    return json({ me }, 200, { 'set-cookie': `p=${id}.${secret}; Path=/; Max-Age=${YEAR}; HttpOnly; SameSite=Lax${secure}` });
  }
  if (!player) return json({ error: 'who' }, 401);
  if (path === 'leave') {
    await bank.forget(player.id);
    return json({ me: null }, 200, { 'set-cookie': `p=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${url.protocol === 'https:' ? '; Secure' : ''}` });
  }
  if (path === 'room') {
    const wish = { game: String(body.game), set: body.set && typeof body.set === 'object' ? body.set : {}, door: body.door, hostId: player.id, bots: Number.isInteger(body.bots) ? Math.min(11, Math.max(0, body.bots)) : 0 };
    for (let tries = 0; tries < 12; tries += 1) {
      const code = String(10_000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 90_000));
      if (await roomOf(code).open({ ...wish, code })) return json({ code });
    }
    return json({ error: 'busy' }, 503);
  }
  if (path === 'do') return json(await bank.do(player.id, body));
  return json({ error: 'nothing' }, 404);
}

/** Gives each game its own title and description, for search engines and for a link in a chat. */
async function page(request, env) {
  const url = new URL(request.url);
  const game = GAMES[/^\/g\/(\w+)\/?$/.exec(url.pathname)?.[1]];
  const response = await env.ASSETS.fetch(new Request(new URL('/', url), request));
  if (!response.headers.get('content-type')?.includes('html')) return response;
  const [, code] = /^\/r\/(\d{5})\/?$/.exec(url.pathname) ?? [];
  const title = game ? `${game.name[0]} (${game.name[1]}), Garaad Play` : code ? `Join room ${code} on Garaad Play` : 'Top players, Garaad Play';
  const about = game ? `${game.line[0]} ${game.steps[0][0]} Free, in English and Somali.` : code ? 'Choose a nickname and play with your group.' : 'The highest IQ, the most Coins and the most games played.';
  const text = (value) => ({ element: (node) => { node.setInnerContent(value); } });
  const content = (value) => ({ element: (node) => { node.setAttribute('content', value); } });
  const here = `https://garaadplay.usaamehaji10.workers.dev${url.pathname.replace(/\/$/, '')}`;
  return new HTMLRewriter().on('title', text(title)).on('meta[name=description], meta[property="og:description"]', content(about)).on('meta[property="og:title"]', content(title)).on('meta[property="og:url"]', content(here))
    .on('link[rel=canonical]', { element: (node) => { node.setAttribute('href', here); } }).transform(response);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname.startsWith('/api/')) return api(request, env);
    return /^\/(g|r|top)\b/.test(pathname) ? page(request, env) : env.ASSETS.fetch(request);
  },
};
