export async function api(method, path, body) {
  try {
    const response = await fetch(`/api/${path}`, { method, headers: body && { 'content-type': 'application/json' }, body: body && JSON.stringify(body) });
    return await response.json();
  } catch {
    return { error: 'offline' };
  }
}

/** A line to a room that calls again by itself when the phone loses it. */
export function connect(code, { onmessage, onstate }) {
  let socket;
  let tries = 0;
  let closed = false;
  let beat;
  let retry;
  const open = () => {
    clearTimeout(retry);
    socket = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/api/room/${code}/ws`);
    const mine = socket;
    let heard = Date.now();
    socket.onopen = () => {
      tries = 0;
      onstate(true);
      clearInterval(beat);
      beat = setInterval(() => {
        if (Date.now() - heard > 25_000) mine.close();
        else if (mine.readyState === 1) mine.send('ping');
      }, 10_000);
    };
    socket.onmessage = ({ data }) => {
      heard = Date.now();
      if (data === 'pong') return;
      const message = JSON.parse(data);
      if (message.t === 'no') closed = true;
      onmessage(message);
    };
    socket.onclose = () => {
      clearInterval(beat);
      if (closed || mine !== socket) return;
      onstate(false);
      retry = setTimeout(open, Math.min(5000, 400 * 2 ** tries));
      tries += 1;
    };
  };
  const wake = () => { if (!document.hidden && !closed && socket.readyState > 1) open(); };
  document.addEventListener('visibilitychange', wake);
  open();
  return {
    send: (message) => { if (socket.readyState !== 1) return false; socket.send(JSON.stringify(message)); return true; },
    close: () => { closed = true; clearInterval(beat); clearTimeout(retry); document.removeEventListener('visibilitychange', wake); socket.close(); },
  };
}
