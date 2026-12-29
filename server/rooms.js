import { createState, performRoll, performMove, extraTurn, endTurn, DICE_ROLL_MS, pickBotMove, legalMoves, publicState, isActive, activePlayers, rankPlayer, finalizeIfNeeded } from './game.js';
import { createReactionHandler } from './reactions.js';
const handleReaction = createReactionHandler();
import { GIFTS } from './gifts.js';
import { createGiftHandler } from './gift-handler.js';
const handleGift = createGiftHandler(GIFTS);
import { validateInitData, demoUser } from './telegram.js';
export const PHRASES = ['İyi şanslar', 'Harika hamle', 'Şans bugün bizimle', 'Afferin', 'Bir dahakine', 'Tebrikler', 'Zarlar sıcak', 'Kraliyet usulü'];
const TURN_MS = 25000;
const BOT_NAMES = ['Vezir', 'Şövalye', 'Muhafız', 'Sancaktar', 'Hanedan', 'Kâşif'];
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const code = () => Array.from({
  length: 5
}, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
const send = (ws, obj) => {
  try {
    if (ws && ws.readyState === 1) ws.send(JSON.stringify(obj));
  } catch {}
};
export class RoomManager {
  constructor({
    store,
    botToken,
    appUrl,
    botUsername
  }) {
    this.store = store;
    this.botToken = botToken;
    this.appUrl = appUrl;
    this.botUsername = botUsername;
    this.rooms = new Map();
    this.metaByWs = new Map();
  }
  resolve(initData, key) {
    return validateInitData(initData, this.botToken) || demoUser({
      url: `/?demo=${encodeURIComponent(String(key || 'demo').slice(0, 24))}`
    });
  }
  connect(ws) {
    const meta = {
      ws,
      user: null,
      room: null,
      authed: false,
      lastChat: 0
    };
    this.metaByWs.set(ws, meta);
    ws.on('message', raw => {
      let msg;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }
      this.handle(meta, msg).catch(e => console.error('[ws] handler', e));
    });
    ws.on('close', () => this.disconnect(meta));
    ws.on('error', () => {});
    ws.on('pong', () => {
      meta.alive = true;
    });
    send(ws, {
      type: 'needAuth'
    });
  }
  async handle(meta, msg) {
    if (msg.type === 'auth') {
      const user = this.resolve(msg.initData, msg.key);
      meta.user = user;
      meta.authed = true;
      const profile = this.store.touch(user);
      send(meta.ws, {
        type: 'hello',
        user,
        profile,
        config: {
          appUrl: this.appUrl,
          botUsername: this.botUsername,
          turnMs: TURN_MS,
          phrases: PHRASES
        }
      });
      const invite = String(msg.startParam || '').trim().toUpperCase();
      if (/^[A-Z0-9]{5}$/.test(invite)) {
        const target = this.rooms.get(invite);
        if (!target || target.over || target.leftPlayers.has(user.id)) {
          send(meta.ws, {
            type: 'error',
            message: 'Davet bağlantısı artık geçerli değil; oda kapanmış olabilir.'
          });
          this.reconnect(meta);
        } else if (meta.room?.code !== invite) {
          this.join(meta, invite);
        }
      } else {
        this.reconnect(meta);
      }
      return;
    }
    if (!meta.authed) return;
    switch (msg.type) {
      case 'quick':
        return this.quick(meta);
      case 'create':
        return this.create(meta, msg);
      case 'solo':
        return this.solo(meta);
      case 'join':
        return this.join(meta, String(msg.code || '').toUpperCase());
      case 'start':
        return this.hostStart(meta);
      case 'toggleBots':
        return this.toggleBots(meta);
      case 'setCapacity':
        return this.setCapacity(meta, msg.capacity);
      case 'leave':
        return this.leave(meta);
      case 'rematch':
        return this.rematch(meta);
      case 'roll':
        return this.humanRoll(meta);
      case 'move':
        return this.humanMove(meta, msg.token);
      case 'chat':
        return this.chat(meta, msg);
      case 'reaction':
        return handleReaction.call(this, meta, msg);
      case 'gift':
        return this.gift(meta, msg);
      case 'ping':
        return send(meta.ws, {
          type: 'pong'
        });
      default:
        return;
    }
  }
  createRoom(mode, hostUser, opts = {}) {
    let c = code();
    while (this.rooms.has(c)) c = code();
    const room = {
      code: c,
      mode,
      hostId: hostUser.id,
      players: [],
      metas: new Map(),
      state: null,
      started: false,
      fillBots: opts.fillBots ?? true,
      fast: opts.fast ?? false,
      capacity: Number.isInteger(opts.capacity) && opts.capacity >= 2 && opts.capacity <= 6 ? opts.capacity : 4,
      createdAt: Date.now(),
      timer: null,
      turnTimer: null,
      startTimer: null,
      cleanupTimer: null,
      over: false,
      leftPlayers: new Set()
    };
    this.rooms.set(c, room);
    return room;
  }
  addSeat(room, meta) {
    const seat = {
      user: meta.user,
      bot: false,
      meta
    };
    room.players.push(seat);
    room.metas.set(meta.user.id, meta);
    return seat;
  }
  attach(meta, room) {
    if (meta.room === room) {
      room.metas.set(meta.user.id, meta);
      return;
    }
    this.detach(meta, true);
    meta.room = room;
    room.metas.set(meta.user.id, meta);
  }
  detach(meta, silent = false) {
    const old = meta.room;
    if (!old) return;
    old.metas.delete(meta.user.id);
    meta.room = null;
    if (old.state) {
      const p = old.state.players.find(x => x.id === meta.user.id);
      if (p) p.online = false;
      if (!silent) this.broadcast(old, {
        type: 'state',
        state: this.view(old),
        events: []
      });
    } else {
      old.players = old.players.filter(p => p.user.id !== meta.user.id);
      if (!old.players.length) {
        this.destroy(old);
        return;
      }
      if (old.hostId === meta.user.id) old.hostId = old.players[0].user.id;
      if (!silent) this.broadcast(old, {
        type: 'room',
        room: this.roomInfo(old)
      });
    }
    if (old.started) {
      clearTimeout(old.cleanupTimer);
      old.cleanupTimer = setTimeout(() => {
        if (![...old.metas.values()].some(m => m.ws.readyState === 1)) this.destroy(old);
      }, 120000);
    }
  }
  destroy(room) {
    clearTimeout(room.timer);
    clearTimeout(room.turnTimer);
    clearTimeout(room.startTimer);
    clearTimeout(room.cleanupTimer);
    this.rooms.delete(room.code);
  }
  quick(meta) {
    let room = [...this.rooms.values()].find(r => r.mode === 'quick' && !r.started && r.players.length < 4 && !r.over);
    if (!room) room = this.createRoom('quick', meta.user, {
      fillBots: true,
      fast: true
    });
    this.attach(meta, room);
    if (!room.players.some(p => p.user.id === meta.user.id)) this.addSeat(room, meta);
    this.broadcast(room, {
      type: 'room',
      room: this.roomInfo(room)
    });
    send(meta.ws, {
      type: 'screen',
      screen: 'lobby'
    });
    clearTimeout(room.startTimer);
    const humans = room.players.length;
    room.startTimer = setTimeout(() => this.startGame(room), humans >= 4 ? 700 : humans >= 2 ? 2500 : 4500);
  }
  create(meta, msg) {
    this.detach(meta);
    const room = this.createRoom('private', meta.user, {
      fillBots: msg.fillBots !== false,
      fast: false,
      capacity: msg.capacity
    });
    this.attach(meta, room);
    this.addSeat(room, meta);
    send(meta.ws, {
      type: 'screen',
      screen: 'lobby'
    });
    this.broadcast(room, {
      type: 'room',
      room: this.roomInfo(room)
    });
  }
  solo(meta) {
    this.create(meta, {
      fillBots: true,
      fast: true
    });
    const room = meta.room;
    if (!room) return;
    send(meta.ws, {
      type: 'toast',
      message: 'Antrenman maçı hazırlanıyor…'
    });
    clearTimeout(room.startTimer);
    room.startTimer = setTimeout(() => this.startGame(room), 360);
  }
  join(meta, c) {
    const room = this.rooms.get(c);
    if (!room || room.over) return send(meta.ws, {
      type: 'error',
      message: 'Oda bulunamadı veya süresi doldu.'
    });
    if (room.leftPlayers.has(meta.user.id)) {
      return send(meta.ws, {
        type: 'error',
        message: 'Bu odadan çıktın; aynı odaya yeniden giremezsin. Yeni bir oda aç.'
      });
    }
    if (room.started) {
      const seat = room.state.players.find(p => p.id === meta.user.id);
      if (!seat) return send(meta.ws, {
        type: 'error',
        message: 'Bu maç çoktan başladı.'
      });
      this.attach(meta, room);
      seat.online = true;
      seat.bot = false;
      clearTimeout(room.cleanupTimer);
      send(meta.ws, {
        type: 'screen',
        screen: 'game'
      });
      this.broadcast(room, {
        type: 'state',
        state: this.view(room),
        events: [{
          t: 'rejoin',
          name: meta.user.name
        }]
      });
      return;
    }
    if (room.players.some(p => p.user.id === meta.user.id)) {
      const reserved = room.players.find(p => p.user.id === meta.user.id);
      if (reserved && !reserved.meta) reserved.meta = meta;
      this.attach(meta, room);
    } else {
      if (room.players.length >= room.capacity) return send(meta.ws, {
        type: 'error',
        message: 'Oda dolu.'
      });
      this.attach(meta, room);
      this.addSeat(room, meta);
    }
    send(meta.ws, {
      type: 'screen',
      screen: 'lobby'
    });
    this.broadcast(room, {
      type: 'room',
      room: this.roomInfo(room)
    });
    this.broadcast(room, {
      type: 'toast',
      message: `${meta.user.name} odaya katıldı.`
    });
  }
  reconnect(meta) {
    for (const room of this.rooms.values()) {
      if (room.leftPlayers.has(meta.user.id)) continue;
      const seat = room.state?.players.find(p => p.id === meta.user.id && !p.bot);
      if (seat) {
        this.attach(meta, room);
        seat.online = true;
        clearTimeout(room.cleanupTimer);
        send(meta.ws, {
          type: 'screen',
          screen: room.started && room.state.status === 'playing' ? 'game' : 'lobby'
        });
        send(meta.ws, {
          type: 'room',
          room: this.roomInfo(room)
        });
        this.broadcast(room, {
          type: 'state',
          state: this.view(room),
          events: []
        });
        return true;
      }
    }
    return false;
  }
  hostStart(meta) {
    const room = meta.room;
    if (!room || room.hostId !== meta.user.id) return;
    if (room.players.length < 2 && !room.fillBots) {
      return send(meta.ws, {
        type: 'error',
        message: 'En az 2 oyuncu gerekli ya da botları aç.'
      });
    }
    this.startGame(room);
  }
  toggleBots(meta) {
    const room = meta.room;
    if (!room || room.hostId !== meta.user.id || room.started) return;
    room.fillBots = !room.fillBots;
    this.broadcast(room, {
      type: 'room',
      room: this.roomInfo(room)
    });
  }
  setCapacity(meta, capacity) {
    const room = meta.room;
    if (!room || room.mode !== 'private' || room.hostId !== meta.user.id || room.started) return;
    if (!Number.isInteger(capacity) || capacity < 2 || capacity > 6) return;
    if (capacity < room.players.length) return send(meta.ws, {
      type: 'error',
      message: 'Kapasite mevcut oyuncu sayısından az olamaz.'
    });
    room.capacity = capacity;
    this.broadcast(room, {
      type: 'room',
      room: this.roomInfo(room)
    });
  }
  leave(meta) {
    const room = meta.room;
    if (room) {
      room.leftPlayers.add(meta.user.id);
      const s = room.started ? room.state : null;
      if (s && s.status === 'playing') {
        const p = s.players.find(x => x.id === meta.user.id);
        if (p && isActive(p)) {
          p.out = true;
          p.online = false;
          p.bot = false;
          p.tokens = p.tokens.map(() => -1);
          const events = [{
            t: 'left',
            seat: p.seat,
            name: p.name
          }];
          const wasTurn = s.turn === p.seat;
          events.push(...finalizeIfNeeded(s));
          if (s.status === 'playing' && wasTurn) {
            clearTimeout(room.timer);
            clearTimeout(room.turnTimer);
            s.phase = 'roll';
            s.dice = null;
            endTurn(s, false);
          }
          this.broadcast(room, {
            type: 'state',
            state: this.view(room),
            events
          });
          if (s.status === 'finished') this.finish(room);else if (wasTurn) this.beginTurn(room);
        }
      }
    }
    this.detach(meta);
    send(meta.ws, {
      type: 'screen',
      screen: 'home'
    });
  }
  rematch(meta) {
    const room = meta.room;
    if (!room) return this.quick(meta);
    const seats = [...room.players];
    const mode = room.mode;
    const fill = room.fillBots;
    const host = room.hostId;
    this.broadcast(room, {
      type: 'screen',
      screen: 'lobby'
    });
    this.destroy(room);
    const next = this.createRoom(mode === 'quick' ? 'private' : mode, meta.user, {
      fillBots: fill,
      fast: room.fast,
      capacity: room.capacity
    });
    next.hostId = host;
    for (const s of seats) {
      const m = s.meta;
      if (!m || m.ws.readyState !== 1) continue;
      m.room = next;
      next.players.push({
        user: s.user,
        bot: false,
        meta: m
      });
      next.metas.set(s.user.id, m);
    }
    if (!next.players.length) {
      next.players.push({
        user: meta.user,
        bot: false,
        meta
      });
      next.metas.set(meta.user.id, meta);
      meta.room = next;
    }
    this.broadcast(next, {
      type: 'room',
      room: this.roomInfo(next)
    });
    next.startTimer = setTimeout(() => this.startGame(next), 1200);
  }
  startGame(room) {
    if (room.started) return;
    clearTimeout(room.startTimer);
    const seats = room.players.slice(0, room.capacity).map(p => ({
      id: p.user.id,
      name: p.user.name,
      avatar: p.user.photo,
      bot: false,
      online: p.meta?.ws.readyState === 1,
      premium: !!p.user.premium
    }));
    let n = 0;
    while (seats.length < room.capacity && (room.fillBots || seats.length < 2)) {
      seats.push({
        id: `bot_${room.code}_${n}`,
        name: BOT_NAMES[n % BOT_NAMES.length],
        avatar: '',
        bot: true,
        online: true,
        premium: false
      });
      n++;
    }
    room.state = createState(seats, {
      mode: room.mode,
      tokenCount: room.fast ? 2 : 4
    });
    room.started = true;
    room.over = false;
    this.broadcast(room, {
      type: 'screen',
      screen: 'game'
    });
    this.broadcast(room, {
      type: 'room',
      room: this.roomInfo(room)
    });
    this.broadcast(room, {
      type: 'state',
      state: this.view(room),
      events: [{
        t: 'start'
      }]
    });
    this.beginTurn(room, true);
  }
  view(room) {
    const state = publicState(room.state, {
      code: room.code,
      startedAt: room.state.startedAt,
      serverNow: Date.now(),
      turnEndsAt: room.turnEndsAt || 0,
      you: null
    });
    state.players = state.players.map(p => ({
      ...p,
      coins: p.bot ? p.coins ?? 0 : this.store.get?.(p.id)?.coins ?? 0
    }));
    return state;
  }
  isAuto(room) {
    const p = room.state.players[room.state.turn];
    return !!(p && (p.out || p.bot || !p.online));
  }
  beginTurn(room, first = false) {
    if (!room.state || room.state.status !== 'playing') return;
    clearTimeout(room.turnTimer);
    clearTimeout(room.timer);
    if (!isActive(room.state.players[room.state.turn])) endTurn(room.state, false);
    const seat = room.state.turn;
    room.turnEndsAt = Date.now() + TURN_MS;
    this.broadcast(room, {
      type: 'state',
      state: this.view(room),
      events: first ? [{
        t: 'start',
        seat
      }] : [{
        t: 'turn',
        seat
      }]
    });
    if (this.isAuto(room)) {
      room.timer = setTimeout(() => this.doRoll(room, seat, true), 380);
    } else {
      room.turnTimer = setTimeout(() => this.autoHuman(room, seat), TURN_MS + 250);
    }
  }
  doRoll(room, seat, auto = false) {
    const s = room.state;
    if (!s || s.status !== 'playing' || s.phase !== 'roll' || s.turn !== seat) return;
    clearTimeout(room.turnTimer);
    const res = performRoll(s);
    if (res.autoPass || !res.moves.length) {
      s.phase = 'animating';
      this.broadcast(room, {
        type: 'state',
        state: this.view(room),
        events: res.events
      });
      room.timer = setTimeout(() => this.advance(room, false), DICE_ROLL_MS + 80);
      return;
    }
    s.phase = 'move';
    this.broadcast(room, {
      type: 'state',
      state: this.view(room),
      events: res.events
    });
    if (auto) {
      room.timer = setTimeout(() => {
        if (room.state !== s || s.phase !== 'move' || s.turn !== seat) return;
        const t = pickBotMove(s, seat);
        if (t != null) this.doMove(room, seat, t);
      }, DICE_ROLL_MS + 120);
    } else {
      room.turnTimer = setTimeout(() => this.autoHuman(room, seat), Math.max(2200, (room.turnEndsAt || Date.now()) - Date.now()));
    }
  }
  doMove(room, seat, token) {
    const s = room.state;
    if (!s || s.status !== 'playing' || s.phase !== 'move' || s.turn !== seat) return;
    if (!legalMoves(s, seat).includes(token)) return;
    clearTimeout(room.turnTimer);
    clearTimeout(room.timer);
    const events = performMove(s, seat, token);
    const extra = extraTurn(s, events);
    s.phase = 'animating';
    this.broadcast(room, {
      type: 'state',
      state: this.view(room),
      events
    });
    const mv = events.find(e => e.t === 'move');
    const duration = Math.min(1350, 380 + (mv?.path.length || 1) * 78);
    if (s.status === 'finished') {
      room.timer = setTimeout(() => this.finish(room), duration + 380);
    } else {
      room.timer = setTimeout(() => this.advance(room, extra), duration + 210);
    }
  }
  advance(room, extra) {
    if (!room.state || room.state.status !== 'playing') return;
    endTurn(room.state, extra);
    this.beginTurn(room);
  }
  autoHuman(room, seat) {
    const s = room.state;
    if (!s || s.turn !== seat || s.status !== 'playing') return;
    if (s.phase === 'roll') this.doRoll(room, seat, true);else if (s.phase === 'move') {
      const t = pickBotMove(s, seat);
      if (t != null) this.doMove(room, seat, t);
    }
  }
  humanRoll(meta) {
    const room = meta.room;
    if (!room || !room.state || !meta.user) return;
    const seat = room.state.players.findIndex(p => p.id === meta.user.id && !p.bot);
    if (seat < 0 || !isActive(room.state.players[seat])) return;
    if (this.isAuto(room)) return;
    this.doRoll(room, seat, false);
  }
  humanMove(meta, token) {
    const room = meta.room;
    if (!room || !room.state || !meta.user || !Number.isInteger(token)) return;
    const seat = room.state.players.findIndex(p => p.id === meta.user.id && !p.bot);
    if (seat < 0 || !isActive(room.state.players[seat]) || this.isAuto(room)) return;
    this.doMove(room, seat, token);
  }
  finish(room) {
    if (room.over) return;
    room.over = true;
    const s = room.state;
    const winner = s.players[s.winner] || s.rankOrder[0];
    const humans = s.players.filter(p => !p.bot);
    const rankings = s.rankOrder.map(r => ({
      ...r
    }));
    for (const p of s.players) {
      if (p.out && !rankings.some(r => r.seat === p.seat)) {
        rankings.push({
          seat: p.seat,
          rank: rankings.length + 1,
          reason: 'left',
          name: p.name,
          bot: p.bot
        });
      }
    }
    const rewards = {};
    for (const p of humans) {
      const rank = p.rank ?? rankings.find(r => r.seat === p.seat)?.rank ?? 4;
      const won = rank === 1;
      const beforeRating = this.store.get(p.id)?.rating ?? 0;
      const r = this.store.result(p.id, {
        won,
        captures: p.captures,
        vsHumans: humans.length > 1
      });
      rewards[p.id] = {
        won,
        rank,
        coins: won ? 120 : 25,
        rating: r?.rating ?? 0,
        points: (r?.rating ?? beforeRating) - beforeRating,
        wins: r?.wins ?? 0
      };
      const m = room.metas.get(p.id);
      if (m) send(m.ws, {
        type: 'profile',
        profile: r
      });
    }
    this.store.logMatch({
      code: room.code,
      mode: room.mode,
      winner: winner?.name,
      seats: s.players.map(p => p.name)
    });
    this.broadcast(room, {
      type: 'over',
      code: room.code,
      winner: s.winner,
      winnerName: winner?.name || '',
      winnerBot: !!winner?.bot,
      rankings,
      rewards,
      stats: {
        round: s.round,
        duration: Date.now() - s.startedAt
      }
    });
    room.cleanupTimer = setTimeout(() => {
      if (![...room.metas.values()].some(m => m.ws.readyState === 1)) this.destroy(room);
    }, 300000);
  }
  gift(meta, msg) {
    return handleGift.call(this, meta, msg);
  }
  chat(meta, msg) {
    const room = meta.room;
    if (!room) return;
    let text = '';
    if (typeof msg.text === 'string') {
      text = msg.text.replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 140);
    } else if (Number.isInteger(msg.index) && msg.index >= 0 && msg.index < PHRASES.length) {
      text = PHRASES[msg.index];
    }
    if (!text) return;
    if (Date.now() - meta.lastChat < 700) return;
    meta.lastChat = Date.now();
    const seat = room.state?.players.find(p => p.id === meta.user.id)?.seat ?? -1;
    this.broadcast(room, {
      type: 'chat',
      name: meta.user.name,
      userId: meta.user.id,
      text,
      seat,
      at: Date.now()
    });
  }
  roomInfo(room, youId) {
    const source = room.state ? room.state.players.map(p => ({
      id: p.id,
      name: p.name,
      avatar: p.avatar,
      bot: p.bot,
      online: p.online,
      premium: p.premium
    })) : room.players.map(p => ({
      id: p.user.id,
      name: p.user.name,
      avatar: p.user.photo,
      bot: false,
      online: p.meta?.ws.readyState === 1,
      premium: !!p.user.premium
    }));
    return {
      code: room.code,
      mode: room.mode,
      hostId: room.hostId,
      started: room.started,
      fillBots: room.fillBots,
      fast: room.fast,
      capacity: room.capacity,
      players: source,
      you: youId || null
    };
  }
  broadcast(room, payload) {
    if (!room) return;
    for (const meta of room.metas.values()) {
      if (room.leftPlayers?.has(meta.user?.id)) continue;
      if (payload.type === 'room') send(meta.ws, {
        ...payload,
        room: this.roomInfo(room, meta.user?.id)
      });else if (payload.type === 'state') send(meta.ws, {
        ...payload,
        state: {
          ...payload.state,
          you: meta.user?.id || null
        }
      });else send(meta.ws, payload);
    }
  }
  disconnect(meta) {
    this.metaByWs.delete(meta.ws);
    this.detach(meta);
  }
  botCreateRoom(user) {
    const room = this.createRoom('private', user, {
      fillBots: true
    });
    room.players.push({
      user,
      bot: false,
      meta: null
    });
    setTimeout(() => {
      if (!room.started && room.players.length === 1) this.destroy(room);
    }, 900000);
    return room.code;
  }
  stats() {
    return {
      rooms: this.rooms.size,
      online: this.metaByWs.size,
      playing: [...this.rooms.values()].filter(r => r.started && !r.over).length
    };
  }
}
