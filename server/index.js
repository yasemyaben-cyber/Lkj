import 'dotenv/config';
import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { Store } from './store.js';
import { RoomManager } from './rooms.js';
import { createBot } from './bot.js';
import { userFromRequest } from './telegram.js';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 3000);
const TOKEN = process.env.BOT_TOKEN || '';
const RAILWAY_DOMAIN = (process.env.RAILWAY_PUBLIC_DOMAIN || '').trim();
const APP_URL = (process.env.APP_URL || (RAILWAY_DOMAIN ? `https://${RAILWAY_DOMAIN}` : '')).replace(/\/+$/, '');
const BOT_USERNAME = process.env.BOT_USERNAME || 'LudooApp';
const store = new Store(process.env.DATA_DIR || './data');
const manager = new RoomManager({
  store,
  botToken: TOKEN,
  appUrl: APP_URL,
  botUsername: BOT_USERNAME
});
const bot = createBot({
  token: TOKEN,
  appUrl: APP_URL,
  store,
  manager,
  botUsername: BOT_USERNAME
});
const app = express();
app.disable('x-powered-by');
app.use(express.json({
  limit: '256kb'
}));
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});
const health = () => ({
  ok: true,
  app: 'Ludora · Ludo Royale',
  version: '1.0.0',
  uptime: Math.round(process.uptime()),
  bot: !!TOKEN,
  appUrl: APP_URL || null,
  fakeCleaned: store.purged,
  savedPlayers: Object.keys(store.data.users).length,
  ...manager.stats()
});
app.get('/api/health', (req, res) => res.json(health()));
app.get('/api/config', (req, res) => res.json({
  appUrl: APP_URL,
  botUsername: BOT_USERNAME,
  hasBot: !!TOKEN,
  turnMs: 25000
}));
app.get('/api/me', (req, res) => {
  const u = userFromRequest(req, TOKEN);
  res.json({
    user: u,
    profile: store.touch(u),
    leaderboard: store.leaderboard(10)
  });
});
app.get('/api/leaderboard', (req, res) => res.json({
  rows: store.leaderboard(50)
}));
app.post('/api/daily', (req, res) => {
  const u = userFromRequest(req, TOKEN);
  store.touch(u);
  res.json(store.daily(u.id) || {
    ok: false
  });
});
app.post(`/bot/${bot.secret}`, (req, res) => {
  const given = req.headers['x-telegram-bot-api-secret-token'];
  if (given !== bot.secret) return res.status(401).json({
    ok: false
  });
  bot.handleUpdate(req.body || {});
  res.json({
    ok: true
  });
});
app.use(express.static(path.join(ROOT, 'public'), {
  maxAge: '1h'
}));
app.use(express.static(path.join(ROOT, 'dist'), {
  maxAge: '1h',
  index: false
}));
app.get('*', (req, res) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/bot/') || req.path === '/ws') {
    return res.status(404).json({
      ok: false,
      error: 'not found'
    });
  }
  const file = path.join(ROOT, 'dist', 'index.html');
  if (fs.existsSync(file)) {
    res.setHeader('Cache-Control', 'no-cache');
    return res.sendFile(file);
  }
  res.type('html').send(`<!doctype html><meta charset="utf-8"><title>Ludora</title>
    <div style="font:16px system-ui;color:#f4c96b;background:#0a0918;padding:40px;min-height:100vh">
    <h1>Ludora · Ludo Royale</h1><p>Frontend henüz derlenmedi.</p>
    <code>npm run build</code> çalıştır ya da <code>npm run dev</code> ile Vite'i aç.</div>`);
});
async function registerWebhook() {
  if (!TOKEN || !APP_URL) {
    console.log('[webhook] BOT_TOKEN veya APP_URL yok, kurulum atlandı.');
    return;
  }
  if (process.env.SKIP_WEBHOOK === '1') {
    console.log('[webhook] SKIP_WEBHOOK=1, kurulum atlandı.');
    return;
  }
  const url = `${APP_URL}/bot/${bot.secret}`;
  for (let attempt = 1; attempt <= 5; attempt++) {
    const r = await bot.api('setWebhook', {
      url,
      secret_token: bot.secret,
      allowed_updates: ['message', 'callback_query'],
      drop_pending_updates: false
    });
    if (r.ok) {
      console.log('[webhook] Telegram webhook kuruldu.');
      return;
    }
    console.warn(`[webhook] deneme ${attempt} başarısız:`, r.description || 'bilinmeyen hata');
    await new Promise(res => setTimeout(res, 3000 * attempt));
  }
  console.warn('[webhook] kurulamadı. SKIP_WEBHOOK=1 ile bu adımı atlayabilir veya APP_URL\'i kontrol edebilirsin.');
}
const server = http.createServer(app);
const wss = new WebSocketServer({
  server,
  path: '/ws',
  maxPayload: 64 * 1024
});
wss.on('connection', ws => manager.connect(ws));
setInterval(() => {
  for (const ws of wss.clients) {
    try {
      ws.ping();
    } catch {}
  }
}, 30000).unref();
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n  LUDORA · LUDO ROYALE`);
  console.log(`  http://0.0.0.0:${PORT}`);
  console.log(`  bot: ${TOKEN ? 'aktif' : 'token yok'}  |  webhook: /bot/${bot.secret.slice(0, 8)}…`);
  console.log(`  APP_URL: ${APP_URL || '(tanımlı değil)'}\n`);
  registerWebhook();
});
