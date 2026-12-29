import { initData, demoKey, startParam } from './telegram.js';
export function createSocket({
  onMessage,
  onStatus
}) {
  let ws = null,
    closed = false,
    retry = 0,
    reconnectTimer = null,
    ready = false;
  let inviteSent = false;
  const queue = [];
  function open() {
    if (closed) return;
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:';
    const key = encodeURIComponent(demoKey());
    try {
      ws = new WebSocket(`${proto}//${location.host}/ws?key=${key}`);
    } catch {
      onStatus?.('offline');
      return;
    }
    ws.onopen = () => {
      ready = true;
      retry = 0;
      onStatus?.('online');
      const auth = {
        type: 'auth',
        initData: initData(),
        key: demoKey()
      };
      if (!inviteSent) {
        const sp = startParam();
        if (sp) auth.startParam = sp;
        inviteSent = true;
      }
      ws.send(JSON.stringify(auth));
      queue.splice(0).forEach(m => ws.send(JSON.stringify(m)));
    };
    ws.onmessage = e => {
      let msg;
      try {
        msg = JSON.parse(e.data);
      } catch {
        return;
      }
      onMessage?.(msg);
    };
    ws.onclose = () => {
      ready = false;
      onStatus?.('offline');
      if (!closed) {
        const wait = Math.min(6000, 600 * 2 ** retry++);
        reconnectTimer = setTimeout(open, wait);
      }
    };
    ws.onerror = () => {
      try {
        ws.close();
      } catch {}
    };
  }
  open();
  return {
    send(obj) {
      const raw = JSON.stringify(obj);
      if (ready && ws?.readyState === 1) {
        ws.send(raw);
        return true;
      }
      if (obj.type === 'gift') return false;
      queue.push(raw);
      return true;
    },
    close() {
      closed = true;
      clearTimeout(reconnectTimer);
      try {
        ws?.close();
      } catch {}
    },
    get ready() {
      return ready;
    }
  };
}
export async function api(path, options = {}) {
  const key = encodeURIComponent(demoKey());
  const sep = path.includes('?') ? '&' : '?';
  const res = await fetch(`${path}${sep}key=${key}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `tma ${initData()}`,
      ...(options.headers || {})
    }
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}
