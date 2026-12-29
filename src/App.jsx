import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import Board, { Pawn } from './components/Board.jsx';
import Dice from './components/Dice.jsx';
import { PAWN_STEP_MS } from './lib/pawn-motion.js';
import { finishPosition } from './lib/finish-layout.js';
import { captureMessages } from './lib/game-messages.js';
import Icon, { CrownMark } from './components/Icons.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import PlayerPanel from './components/PlayerPanel.jsx';
import GiftPanel, { GiftFlight } from './components/GiftPanel.jsx';
import { giftById } from '../server/gifts.js';
import { HomeScreen, LobbyScreen, LeaderboardScreen, ProfileScreen, HowToScreen, WinOverlay, Toast, Avatar, MenuButton } from './components/Screens.jsx';
import MenuSheet from './components/MenuSheet.jsx';
import { createSocket, api } from './lib/net.js';
import { startParam, haptic, notify, openTelegramUrl, isTelegram, TG } from './lib/telegram.js';
import { sound } from './lib/sound.js';
import { COLOR_DEFS as PLAYER_DEFS, maxProgress, DICE_ROLL_MS, cellFor, legalMoves, createState, performRoll, performMove, extraTurn, endTurn, publicState } from '../server/game.js';
const sleep = ms => new Promise(r => setTimeout(r, ms));
function visualCellFor(seat, progress, token, count, players) {
  if (progress >= 0 || players > 4) return cellFor(seat, progress, token, count, players);
  const yard = PLAYER_DEFS[seat].yardRect;
  const idx = count === 2 ? token === 0 ? 0 : 3 : token;
  return {
    x: yard[0] + 1.5 + idx % 2 * 2,
    y: yard[1] + 1.5 + Math.floor(idx / 2) * 2
  };
}
function TurnClock({
  startedAt,
  serverNow,
  finished
}) {
  const [elapsed, setElapsed] = useState(0);
  const origin = useRef(startedAt || Date.now());
  useEffect(() => {
    if (startedAt) origin.current = startedAt;
    const offset = serverNow ? serverNow - Date.now() : 0;
    const tick = () => setElapsed(Math.max(0, Math.floor((Date.now() + offset - origin.current) / 1000)));
    tick();
    if (finished) return;
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [startedAt, serverNow, finished]);
  const h = Math.floor(elapsed / 3600),
    m = Math.floor(elapsed % 3600 / 60),
    s = elapsed % 60;
  return <span className="ludora-clock" aria-label="Oyun süresi"><img className="approved-metric-art" src="/reference/approved-clock.png" alt="" /><span><b>{h ? String(h).padStart(2, '0') + ':' : ''}{String(m).padStart(2, '0')}:{String(s).padStart(2, '0')}</b><small>Maç süresi</small></span></span>;
}
function computeTokens(g, overrides = new Map(), stack = true) {
  if (!g) return [];
  const out = [];
  const groups = new Map();
  g.players.forEach((p, seat) => {
    if (p.out) return;
    p.tokens.forEach((prog, token) => {
      const key = `${seat}:${token}`;
      const finished = prog === maxProgress(g.players.length) && !overrides.has(key);
      const count = g.tokenCount || 4;
      const finish = finishPosition(seat, token, count, g.players.length);
      const c = finished ? {
        x: finish.cx - .5,
        y: finish.cy - .5
      } : overrides.get(key) || visualCellFor(seat, prog, token, count, g.players.length);
      const t = {
        key,
        seat,
        token,
        x: c.x,
        y: c.y,
        finished,
        inYard: prog < 0,
        z: 10 + Math.round(c.y * 10),
        ox: 0,
        oy: 0
      };
      out.push(t);
      if (stack) {
        const gk = `${Math.round(c.x * 2)},${Math.round(c.y * 2)}`;
        if (!groups.has(gk)) groups.set(gk, []);
        groups.get(gk).push(t);
      }
    });
  });
  if (stack) {
    const offsets = [[-0.15, -0.15], [0.15, -0.15], [-0.15, 0.15], [0.15, 0.15]];
    for (const arr of groups.values()) {
      if (arr.length < 2) continue;
      arr.forEach((t, i) => {
        t.ox = offsets[i % 4][0];
        t.oy = offsets[i % 4][1];
        t.z += i + 1;
        t.stacked = true;
      });
    }
  }
  return out;
}
export default function App() {
  const [screen, setScreen] = useState('home');
  useEffect(() => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: 'instant'
    });
  }, [screen]);
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [config, setConfig] = useState({
    phrases: [],
    botUsername: 'LudooApp',
    turnMs: 25000,
    appUrl: ''
  });
  const [leaderboard, setLeaderboard] = useState([]);
  const [room, setRoom] = useState(null);
  const [game, setGame] = useState(null);
  const [tokens, setTokens] = useState([]);
  const [animating, setAnimating] = useState(false);
  const [fx, setFx] = useState([]);
  const [toast, setToast] = useState('');
  const [over, setOver] = useState(null);
  const [chatLog, setChatLog] = useState([]);
  const [chatOpen, setChatOpen] = useState(false);
  const [reactions, setReactions] = useState({});
  const reactionTimers = useRef(new Map()),
    lastReaction = useRef(0);
  useEffect(() => () => {
    for (const timer of reactionTimers.current.values()) clearTimeout(timer);
  }, []);
  function showReaction(msg) {
    if (!['happy', 'cool', 'laugh', 'heart'].includes(msg.kind) || !Number.isInteger(msg.seat)) return;
    clearTimeout(reactionTimers.current.get(msg.seat));
    setReactions(prev => ({
      ...prev,
      [msg.seat]: {
        id: msg.id || String(Date.now()),
        kind: msg.kind
      }
    }));
    reactionTimers.current.set(msg.seat, setTimeout(() => {
      setReactions(prev => {
        const next = {
          ...prev
        };
        delete next[msg.seat];
        return next;
      });
      reactionTimers.current.delete(msg.seat);
    }, 3000));
  }
  function sendReaction(kind) {
    const now = Date.now();
    if (now - lastReaction.current < 950) return;
    lastReaction.current = now;
    if (localRef.current) {
      showReaction({
        seat: localRef.current.turn,
        kind,
        id: String(now)
      });
      return;
    }
    if (net.current?.ready) net.current.send({
      type: 'reaction',
      kind
    });
  }
  const [giftOpen, setGiftOpen] = useState(false),
    [giftTarget, setGiftTarget] = useState(null);
  const [giftPending, setGiftPending] = useState(false),
    [giftFlights, setGiftFlights] = useState([]);
  const pendingGift = useRef(null),
    giftOrigin = useRef(null),
    giftTimer = useRef(null),
    seenGifts = useRef(new Set());
  const removeGift = useCallback(id => setGiftFlights(xs => xs.filter(x => x.id !== id)), []);
  useEffect(() => () => clearTimeout(giftTimer.current), []);
  useEffect(() => {
    if (screen !== 'game') {
      setGiftOpen(false);
      setGiftFlights([]);
      for (const timer of reactionTimers.current.values()) clearTimeout(timer);
      reactionTimers.current.clear();
      setReactions({});
    }
  }, [screen]);
  const [status, setStatus] = useState('connecting');
  const [localMode, setLocalMode] = useState(false);
  const [dailyState, setDailyState] = useState(null);
  const [soundOn, setSoundOn] = useState(sound.enabled);
  const [rollSeq, setRollSeq] = useState(0);
  const [lastDice, setLastDice] = useState(1);
  const [diceRolling, setDiceRolling] = useState(false);
  const diceTimer = useRef(null);
  const diceBusy = useRef(false);
  const lastRollClick = useRef(0);
  useEffect(() => () => clearTimeout(diceTimer.current), []);
  const [showJoin, setShowJoin] = useState(false);
  const [joinCode, setJoinCode] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [confirmLeave, setConfirmLeave] = useState(false);
  const [soon, setSoon] = useState('');
  const net = useRef(null);
  const handlerRef = useRef(() => {});
  const stateRef = useRef(null);
  const displayRef = useRef([]);
  const animRef = useRef(0);
  const localRef = useRef(null);
  const boardRef = useRef(null);
  const toastTimer = useRef(null);
  const leaveIntent = useRef(null);
  const ignoringRoom = useRef(false);
  const showToast = useCallback(message => {
    setToast(message);
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2600);
  }, []);
  const pushChat = useCallback(entry => {
    setChatLog(l => [...l.slice(-45), {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    }]);
  }, []);
  const addFx = useCallback((type, x, y, color) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setFx(f => [...f, {
      id,
      type,
      x,
      y,
      color
    }]);
    setTimeout(() => setFx(f => f.filter(e => e.id !== id)), 1000);
  }, []);
  const refreshMe = useCallback(() => api('/api/me').then(d => {
    if (d.user) setUser(d.user);
    if (d.profile) setProfile(d.profile);
    if (d.leaderboard) setLeaderboard(d.leaderboard);
  }).catch(() => {}), []);
  async function animateMove(ev, g, id) {
    setAnimating(true);
    const root = boardRef.current;
    const key = `${ev.seat}:${ev.token}`;
    const el = root?.querySelector(`[data-token="${key}"]`);
    const setCell = (node, x, y) => {
      if (!node) return;
      node.style.setProperty('--ix', Number(x).toFixed(3));
      node.style.setProperty('--iy', Number(y).toFixed(3));
    };
    el?.classList.remove('in-yard');
    if (el) el.dataset.walking = '1';
    el?.classList.add('is-walking');
    const path = (ev.path || []).map((step, i, steps) => {
      if (!ev.finished || i !== steps.length - 1) return step;
      const {
        cx,
        cy
      } = finishPosition(ev.seat, ev.token, g.tokenCount || 4, g.players.length);
      return {
        x: cx - .5,
        y: cy - .5
      };
    });
    haptic('light');
    sound.move();
    for (let i = 0; i < path.length; i++) {
      if (animRef.current !== id) {
        el?.classList.remove('is-walking');
        if (el) delete el.dataset.walking;
        setAnimating(false);
        return;
      }
      setCell(el, path[i].x, path[i].y);
      el?.querySelector('.pawn-svg')?.getAnimations().filter(a => a.id === 'pawn-step').forEach(a => a.cancel());
      if (el && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const art = el.querySelector('.pawn-svg');
        const base = art ? getComputedStyle(art).transform : 'none';
        art?.animate([{
          transform: base,
          translate: '0 0'
        }, {
          transform: base,
          translate: '0 -5px',
          offset: .42
        }, {
          transform: base,
          translate: '0 0'
        }], {
          duration: PAWN_STEP_MS,
          easing: 'cubic-bezier(.2,.65,.35,1)',
          id: 'pawn-step'
        });
      }
      if (i % 2 === 0) sound.hop(i);
      await sleep(PAWN_STEP_MS);
    }
    if (animRef.current !== id) {
      el?.classList.remove('is-walking');
      if (el) delete el.dataset.walking;
      setAnimating(false);
      return;
    }
    if (ev.capture?.length) {
      sound.capture();
      for (const c of ev.capture) {
        addFx('capture', c.cell[0], c.cell[1], PLAYER_DEFS[ev.seat].color);
        const node = root?.querySelector(`[data-token="${c.seat}:${c.token}"]`);
        const yard = visualCellFor(c.seat, -1, c.token, g.tokenCount || 4, g.players.length);
        setCell(node, yard.x, yard.y);
      }
      await sleep(150);
    }
    if (animRef.current !== id) {
      el?.classList.remove('is-walking');
      if (el) delete el.dataset.walking;
      setAnimating(false);
      return;
    }
    if (ev.finished) {
      sound.home();
      const last = path[path.length - 1] || {
        x: 7,
        y: 7
      };
      addFx('finish', last.x, last.y, '#e2c88f');
    }
    const final = computeTokens(g, new Map(), true);
    displayRef.current = final;
    setTokens(final);
    el?.classList.remove('is-walking');
    if (el) delete el.dataset.walking;
    setAnimating(false);
  }
  function applyState(g, evs = []) {
    if (!g) return;
    stateRef.current = g;
    setGame(g);
    let hasMove = false;
    const nameOf = seat => g.players?.[seat]?.name || 'Oyuncu';
    for (const ev of evs) {
      if (ev.t === 'start') {
        clearTimeout(toastTimer.current);
        setToast('');
        animRef.current++;
        setAnimating(false);
        setOver(null);
        setChatLog([]);
        const t = computeTokens(g, new Map(), true);
        displayRef.current = t;
        setTokens(t);
        pushChat({
          system: true,
          text: 'Maç başladı. İyi şanslar.',
          kind: 'info'
        });
      }
      if (ev.t === 'roll') {
        clearTimeout(diceTimer.current);
        diceBusy.current = true;
        setDiceRolling(true);
        diceTimer.current = setTimeout(() => {
          diceBusy.current = false;
          setDiceRolling(false);
        }, DICE_ROLL_MS);
        setLastDice(ev.dice);
        setRollSeq(n => n + 1);
        sound.roll();
        if (ev.dice === 6) setTimeout(() => {
          sound.six();
          addFx('six', 7, 7, '#e2c88f');
        }, 620);
      }
      if (ev.t === 'move') {
        hasMove = true;
        if (ev.capture?.length) captureMessages(ev, g.players).forEach(pushChat);else if (ev.finished) pushChat({
          system: true,
          text: `${nameOf(ev.seat)} bir piyonu eve soktu`,
          kind: 'home'
        });
        animateMove(ev, g, ++animRef.current);
      }
      if (ev.t === 'turn') {
        sound.turn();
        clearTimeout(toastTimer.current);
        setToast('');
      }
      if (ev.t === 'rank') {
        pushChat({
          system: true,
          text: `${ev.name} ${ev.rank}. sırayı aldı`,
          kind: ev.rank === 1 ? 'home' : 'info'
        });
        if (ev.rank === 1 && g.status === 'playing') showToast(`${ev.name} bitirdi · maç devam ediyor`);
        if (ev.rank === 1) sound.win();
      }
      if (ev.t === 'left') {
        showToast(`${ev.name} oyundan ayrıldı`);
        pushChat({
          system: true,
          text: `${ev.name} oyundan ayrıldı`,
          kind: 'info'
        });
      }
      if (ev.t === 'sixOut') {
        showToast('Üst üste üç altı — tur yandı');
        pushChat({
          system: true,
          text: 'Üst üste üç altı, tur yandı',
          kind: 'capture'
        });
        notify('error');
      }
      if (ev.t === 'noMoves') showToast('Oynanabilir hamle yok');
      if (ev.t === 'rejoin') {
        showToast(`${ev.name} yeniden bağlandı`);
        pushChat({
          system: true,
          text: `${ev.name} yeniden bağlandı`,
          kind: 'info'
        });
      }
      if (ev.t === 'win') {
        pushChat({
          system: true,
          text: `${nameOf(ev.seat)} tacı kazandı`,
          kind: 'home'
        });
        notify('success');
      }
    }
    if (!hasMove && !evs.some(e => e.t === 'start')) {
      const t = computeTokens(g, new Map(), true);
      displayRef.current = t;
      setTokens(t);
    }
  }
  function handleMessage(msg) {
    if (ignoringRoom.current && ['state', 'room', 'over', 'chat', 'gift', 'wallets', 'reaction'].includes(msg.type)) return;
    switch (msg.type) {
      case 'hello':
        setUser(msg.user);
        setProfile(msg.profile);
        if (msg.config) setConfig(c => ({
          ...c,
          ...msg.config
        }));
        if (msg.profile) sound.join();
        break;
      case 'profile':
        if (msg.profile) setProfile(msg.profile);
        break;
      case 'room':
        setRoom(msg.room);
        break;
      case 'state':
        applyState(msg.state, msg.events);
        break;
      case 'screen':
        setScreen(msg.screen);
        break;
      case 'over':
        {
          if (msg.code && msg.code !== stateRef.current?.code) break;
          setOver(msg);
          const mine = stateRef.current?.players?.findIndex(p => p.id === user?.id) ?? -1;
          if (msg.winner === mine) sound.win();else sound.lose();
          notify(msg.winner === mine ? 'success' : 'error');
          refreshMe();
          break;
        }
      case 'reaction':
        if (msg.code === stateRef.current?.code) showReaction(msg);
        break;
      case 'wallets':
        {
          if (msg.code !== stateRef.current?.code) break;
          const apply = g => g ? {
            ...g,
            players: g.players.map(p => Number.isSafeInteger(msg.wallets?.[p.id]) ? {
              ...p,
              coins: msg.wallets[p.id]
            } : p)
          } : g;
          stateRef.current = apply(stateRef.current);
          setGame(apply);
          break;
        }
      case 'giftResult':
        if (msg.profile) setProfile(msg.profile);
        if (pendingGift.current?.requestId === msg.requestId) {
          clearTimeout(giftTimer.current);
          setGiftPending(false);
          if (msg.ok) {
            pendingGift.current = null;
            setGiftOpen(false);
            if (msg.duplicate) showToast('Bu hediye zaten gönderildi; tekrar altın düşülmedi.');
          } else {
            pendingGift.current = null;
            showToast(msg.message || 'Hediye gönderilemedi.');
          }
        }
        break;
      case 'gift':
        {
          const gift = giftById(msg.giftId);
          if (!gift || msg.code !== stateRef.current?.code || seenGifts.current.has(msg.id)) break;
          seenGifts.current.add(msg.id);
          if (seenGifts.current.size > 150) seenGifts.current.delete(seenGifts.current.values().next().value);
          setGiftFlights(xs => [...xs.slice(-2), {
            ...msg,
            mine: msg.fromId === user?.id,
            origin: msg.fromId === user?.id ? giftOrigin.current : null
          }]);
          pushChat({
            system: true,
            text: `${msg.fromName}, ${msg.toName} için ${gift.name} gönderdi.${msg.credited ? ` +${msg.credited} jeton` : ''}`,
            at: msg.at
          });
          haptic('light');
          break;
        }
      case 'chat':
        pushChat({
          name: msg.name,
          text: msg.text,
          seat: msg.seat,
          userId: msg.userId,
          at: msg.at,
          system: false
        });
        break;
      case 'toast':
        showToast(msg.message);
        break;
      case 'error':
        showToast(msg.message || 'Bir sorun oluştu');
        notify('error');
        break;
      default:
        break;
    }
  }
  handlerRef.current = handleMessage;
  useEffect(() => {
    const s = createSocket({
      onMessage: m => handlerRef.current(m),
      onStatus: setStatus
    });
    net.current = s;
    api('/api/me').then(d => {
      if (d.user) setUser(d.user);
      if (d.profile) setProfile(d.profile);
      if (d.leaderboard) setLeaderboard(d.leaderboard);
    }).catch(() => {});
    const sp = startParam();
    if (sp) {
      setJoinCode(sp);
      showToast(`${sp} odasına katılınıyor…`);
    }
    return () => s.close();
  }, []);
  function localStart() {
    const s = createState(PLAYER_DEFS.slice(0, 4).map((p, i) => ({
      id: `local${i}`,
      name: `Oyuncu ${i + 1}`,
      bot: false,
      online: true
    })), {
      mode: 'local',
      tokenCount: 4
    });
    localRef.current = s;
    setLocalMode(true);
    setRoom({
      code: 'YEREL',
      mode: 'local',
      hostId: 'local0',
      fillBots: false,
      players: s.players.map(p => ({
        id: p.id,
        name: p.name,
        bot: false
      }))
    });
    setScreen('game');
    setOver(null);
    setChatLog([]);
    setChatOpen(false);
    applyState(publicState(s, {
      code: 'YEREL',
      turnEndsAt: 0,
      you: 'local0'
    }), [{
      t: 'start'
    }]);
  }
  function localPush(evs) {
    const s = localRef.current;
    if (s) applyState(publicState(s, {
      code: 'YEREL',
      turnEndsAt: 0
    }), evs);
  }
  function localRoll() {
    const s = localRef.current;
    if (!s || s.phase !== 'roll' || s.status !== 'playing') return;
    const res = performRoll(s);
    if (res.autoPass || !res.moves.length) {
      s.phase = 'animating';
      localPush(res.events);
      setTimeout(() => {
        if (localRef.current !== s) return;
        endTurn(s, false);
        localPush([{
          t: 'turn',
          seat: s.turn
        }]);
      }, DICE_ROLL_MS + 80);
    } else {
      s.phase = 'move';
      localPush(res.events);
    }
  }
  function localMove(token) {
    const s = localRef.current;
    if (!s || s.phase !== 'move' || !legalMoves(s, s.turn).includes(token)) return;
    const events = performMove(s, s.turn, token);
    const extra = extraTurn(s, events);
    s.phase = 'animating';
    localPush(events);
    const dur = Math.min(1350, 380 + events[0].path.length * 78);
    if (s.status === 'finished') {
      setTimeout(() => {
        if (localRef.current !== s) return;
        setOver({
          winner: s.winner,
          winnerName: s.rankOrder[0]?.name || s.players[s.winner]?.name || '',
          rankings: s.rankOrder.map(r => ({
            ...r
          })),
          stats: {
            round: s.round,
            duration: Date.now() - s.startedAt
          },
          rewards: {}
        });
      }, dur + 380);
    } else {
      setTimeout(() => {
        if (localRef.current !== s) return;
        endTurn(s, extra);
        localPush([{
          t: 'turn',
          seat: s.turn
        }]);
      }, dur + 210);
    }
  }
  const send = obj => net.current?.send(obj);
  function startMatch(mode) {
    ignoringRoom.current = false;
    sound.click();
    haptic('medium');
    setOver(null);
    setChatLog([]);
    setChatOpen(false);
    if (mode === 'local') {
      localStart();
      return;
    }
    setLocalMode(false);
    if (mode === 'quick') send({
      type: 'quick'
    });else if (mode === 'create') send({
      type: 'create',
      fillBots: true
    });else if (mode === 'bots') send({
      type: 'solo'
    });
  }
  function onPlay(mode) {
    if (room || localRef.current) requestLeave(() => startMatch(mode));else startMatch(mode);
  }
  function onNav(to) {
    sound.back();
    setMenuOpen(false);
    if (to === 'leaderboard') api('/api/leaderboard').then(d => setLeaderboard(d.rows || [])).catch(() => {});
    setScreen(to);
  }
  async function onDaily() {
    sound.click();
    haptic('medium');
    try {
      const r = await api('/api/daily', {
        method: 'POST'
      });
      setDailyState(r);
      if (r.ok) {
        sound.coin();
        notify('success');
        showToast(`+${r.reward} altın · ${r.streak} günlük seri`);
      } else showToast('Bugünkü ödül zaten alındı');
      refreshMe();
    } catch {
      showToast('Şu anda alınamıyor');
    }
  }
  const inviteLink = () => `https://t.me/${config.botUsername || 'LudooApp'}?start=${room?.code || ''}`;
  function onShare() {
    if (!room) return;
    const link = inviteLink();
    const share = `https://t.me/share/url?url=${encodeURIComponent(link)}` + `&text=${encodeURIComponent(`Ludora · Ludo Royale — ${room.code} odasına katıl!`)}`;
    openTelegramUrl(share);
  }
  function openGift(targetId = null) {
    if (localRef.current || stateRef.current?.status !== 'playing') return;
    const first = stateRef.current.players.find(p => p.id !== user?.id && !p.out && (p.bot || p.online !== false));
    setGiftTarget(targetId || first?.id || null);
    setGiftOpen(true);
    sound.click();
  }
  function sendGift(giftId, targetId) {
    if (giftPending || status !== 'online') return;
    const prev = pendingGift.current;
    const same = prev && prev.giftId === giftId && prev.targetId === targetId && Date.now() - Number(prev.requestId.split('_')[0]) < 115000;
    const request = same ? prev : {
      type: 'gift',
      giftId,
      targetId,
      requestId: `${Date.now()}_${crypto.randomUUID?.() || Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2)}`
    };
    if (prev?.sending) return;
    const {
      sending,
      ...wire
    } = request;
    if (!net.current?.send(wire)) {
      showToast('Bağlantı yok. Altının harcanmadı.');
      return;
    }
    const source = document.querySelector('.gift-selection>img')?.getBoundingClientRect();
    giftOrigin.current = source ? {
      x: source.x + source.width / 2,
      y: source.y + source.height / 2
    } : null;
    pendingGift.current = {
      ...wire,
      sending: true
    };
    setGiftPending(true);
    clearTimeout(giftTimer.current);
    giftTimer.current = setTimeout(() => {
      if (pendingGift.current?.requestId !== wire.requestId) return;
      pendingGift.current.sending = false;
      setGiftPending(false);
      showToast('Yanıt gecikti. Tekrar Gönder aynı işlemi sorgular; iki kez ücret alınmaz.');
    }, 8000);
  }
  function onCopyInvite() {
    if (!room) return;
    const link = inviteLink();
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(link).then(() => showToast('Davet bağlantısı kopyalandı.')).catch(() => showToast(link));
    } else showToast(link);
  }
  function requestLeave(after) {
    sound.back();
    const inRoom = !!(room || localRef.current || screen === 'lobby' || screen === 'game');
    setMenuOpen(false);
    if (inRoom) {
      leaveIntent.current = typeof after === 'function' ? after : null;
      setConfirmLeave(true);
    } else {
      if (typeof after === 'function') after();else doLeave();
    }
  }
  function cancelLeave() {
    leaveIntent.current = null;
    setConfirmLeave(false);
  }
  function doLeave() {
    const after = leaveIntent.current;
    leaveIntent.current = null;
    ignoringRoom.current = true;
    stateRef.current = null;
    animRef.current++;
    if (!localRef.current) send({
      type: 'leave'
    });
    localRef.current = null;
    setLocalMode(false);
    setOver(null);
    setGame(null);
    setRoom(null);
    setTokens([]);
    displayRef.current = [];
    setChatLog([]);
    setChatOpen(false);
    setConfirmLeave(false);
    setMenuOpen(false);
    setScreen('home');
    if (after) setTimeout(after, 60);
  }
  function onAgain() {
    sound.click();
    setOver(null);
    setChatLog([]);
    if (localMode) localStart();else send({
      type: 'rematch'
    });
  }
  function onRoll() {
    if (!canRoll || diceBusy.current || Date.now() - lastRollClick.current < 350) return;
    lastRollClick.current = Date.now();
    sound.click();
    haptic('medium');
    if (localMode) localRoll();else send({
      type: 'roll'
    });
  }
  const toggleChat = useCallback(() => {
    sound.click();
    setChatOpen(o => !o);
  }, []);
  const onTokenClick = useCallback(token => {
    if (diceBusy.current) return;
    sound.click();
    haptic('medium');
    if (localRef.current) localMove(token);else net.current?.send({
      type: 'move',
      token
    });
  }, []);
  const lastChatSent = useRef(0);
  function onSendChat(text, quick, idx) {
    if (localRef.current || !net.current?.ready || navigator.onLine === false) return false;
    const now = Date.now();
    if (now - lastChatSent.current < 750) return false;
    const ok = net.current.send(quick ? {
      type: 'chat',
      index: Number.isInteger(idx) ? idx : 0
    } : {
      type: 'chat',
      text
    });
    if (ok) lastChatSent.current = now;
    return ok;
  }
  function onJoin() {
    const c = joinCode.trim().toUpperCase();
    if (c.length !== 5) {
      showToast('Oda kodu 5 karakter olmalı');
      return;
    }
    ignoringRoom.current = false;
    sound.click();
    setShowJoin(false);
    setLocalMode(false);
    send({
      type: 'join',
      code: c
    });
  }
  const mySeat = useMemo(() => {
    if (!game || !user) return -1;
    if (localMode) return game.turn;
    return game.players.findIndex(p => p.id === user.id);
  }, [game, user, localMode]);
  const myTurn = !!game && game.turn === mySeat && game.status === 'playing';
  const canRoll = myTurn && game.phase === 'roll' && !animating && !diceRolling && !over;
  const movable = useMemo(() => myTurn && game.phase === 'move' && !animating && !diceRolling && !over ? legalMoves(game, game.turn).map(i => `${game.turn}:${i}`) : [], [game, myTurn, animating, diceRolling, over]);
  const activeDef = PLAYER_DEFS[game?.boardVersion === 'reference-zip-v1' ? [3, 2, 1, 0][game?.turn ?? 0] : game?.turn ?? 0] || PLAYER_DEFS[0];
  const activeColor = activeDef.color;
  const displayDice = game?.dice || lastDice;
  const phrases = config.phrases?.length ? config.phrases : ['İyi şanslar', 'Harika hamle', 'Tebrikler', 'Bir dahakine'];
  const activeName = game?.players?.[game.turn]?.name || '';
  const winSeat = over ? over.winner : -1;
  const turnText = over ? 'Maç sona erdi' : diceRolling ? 'Zar atılıyor…' : animating ? 'Piyon ilerliyor…' : game?.phase === 'move' && myTurn ? 'Bir piyon seç' : game?.phase === 'move' ? `${activeName} hamlesini yapıyor` : myTurn ? 'Zar atma sırası sende' : `${activeName} düşünüyor`;
  useEffect(() => {
    const onKey = e => {
      if (e.key === 'Escape') {
        if (soon) setSoon('');else if (giftOpen) setGiftOpen(false);else if (showJoin) setShowJoin(false);else if (confirmLeave) cancelLeave();else if (menuOpen) setMenuOpen(false);
        return;
      }
      if (!canRoll || giftOpen || menuOpen || confirmLeave || showJoin || over || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target;
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (e.key.toLowerCase() === 'z' || e.key === ' ' && !target?.closest?.('button,a')) {
        e.preventDefault();
        onRoll();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [canRoll, giftOpen, menuOpen, confirmLeave, showJoin, over, localMode, soon]);
  return <div className={`app ${screen === 'game' ? 'in-game' : ''} ${screen === 'lobby' ? 'in-lobby' : ''} ${screen === 'home' ? 'in-home' : ''}`}>
      <div className="app-bg" />

      {screen === 'home' && <HomeScreen user={user} profile={profile} netStatus={status} dailyState={dailyState} onPlay={onPlay} onJoin={() => {
      sound.click();
      setShowJoin(true);
    }} onNav={onNav} onDaily={onDaily} onMenu={() => setMenuOpen(true)} onSoon={setSoon} />}
      {screen === 'lobby' && <LobbyScreen room={room} myId={user?.id} onStart={() => {
      sound.click();
      send({
        type: 'start'
      });
    }} onLeave={requestLeave} onToggleBots={() => {
      sound.click();
      send({
        type: 'toggleBots'
      });
    }} onSetCapacity={capacity => {
      sound.click();
      send({
        type: 'setCapacity',
        capacity
      });
    }} onShare={onShare} onCopyInvite={onCopyInvite} inviteLink={inviteLink()} onToast={showToast} onMenu={() => setMenuOpen(true)} />}
      {screen === 'leaderboard' && <LeaderboardScreen profile={profile} rows={leaderboard} myId={user?.id} onNav={onNav} onMenu={() => setMenuOpen(true)} />}
      {screen === 'profile' && <ProfileScreen user={user} profile={profile} soundOn={soundOn} onToggleSound={() => setSoundOn(sound.toggle())} onNav={onNav} onDaily={onDaily} onMenu={() => setMenuOpen(true)} />}
      {screen === 'howto' && <HowToScreen onNav={onNav} onPlay={() => onPlay('quick')} onMenu={() => setMenuOpen(true)} />}

      {screen === 'game' && game && <div className={`screen game-screen reference-game ${game.players.length > 4 ? 'six-game' : ''}`} style={{
      '--active': activeColor
    }}>
          <header className="game-head">
            <TurnClock startedAt={game.startedAt} serverNow={game.serverNow} finished={game.status !== 'playing'} />
            <button className="ludora-game-rating" onClick={() => onNav('leaderboard')} aria-label="Lig sıralaması"><img className="approved-metric-art" src="/reference/approved-trophy.png" alt="" /><span><b>{profile?.rating ?? 0}</b><small>Sıralama</small></span></button>
            <div className="ludora-game-tools"><button className="ludora-round" onClick={() => setSoundOn(sound.toggle())} aria-label={soundOn ? 'Sesi kapat' : 'Sesi aç'}><Icon name={soundOn ? 'sound' : 'mute'} /></button><button className="ludora-round" onClick={() => setSoon('Ayarlar')} aria-label="Ayarlar"><Icon name="gear" /></button></div>
          </header>

          <PlayerPanel reactions={reactions} game={game} myId={user?.id} mySeat={mySeat} localMode={localMode} giftOpen={giftOpen} giftTarget={giftTarget} onGift={openGift} coins={profile?.coins ?? 0} />

          <div className="board-stage">
            <Board game={game} onRoll={onRoll} canRoll={canRoll} rollSeq={rollSeq} displayDice={displayDice} activeSeat={game.turn} tokens={tokens} movable={movable} players={game.players} onTokenClick={onTokenClick} fx={fx} tokenCount={game.tokenCount || 4} containerRef={boardRef} centerContent={<span className="ludora-board-crown"><img src="/reference/approved-crown.png" alt="" /></span>} />
          </div>

          <section className="tray">
            <div className="tray-head">
              <span className="tray-swatch" />
              <div className="tray-turn"><b>{activeName}</b><span className={toast ? 'is-notice' : ''}>{toast || turnText}</span></div>
              {game.sixStreak > 0 && <span className="tray-streak">{game.sixStreak}. altı</span>}
              <div className="turn-timer" key={`${game.turnNo}-${game.turn}`}>
                <i style={{
              '--dur': `${config.turnMs || 25000}ms`
            }} />
              </div>
            </div>
            <button type="button" className={`ludora-dice-pedestal ${canRoll ? 'can-roll' : ''}`} disabled={!canRoll} onClick={onRoll} aria-label={canRoll ? 'Zar at' : `Zar: ${displayDice}`}><span className="ludora-dice-ring" /><span className="royal-dice-platform" aria-hidden="true" /><Dice value={displayDice} rollSeq={rollSeq} size={66} dim={!myTurn} /></button>
            <div className="tray-row">
              <div className="tray-action">
                {game.phase === 'move' && myTurn && !diceRolling ? <div className="choose">
                    <span className="choose-label">Oynanabilir piyon · {movable.length}</span>
                    <div className="choose-row">
                      {movable.map(k => <button type="button" key={k} onClick={() => onTokenClick(Number(k.split(':')[1]))} aria-label="Piyonu oynat" style={{
                  '--pc': activeColor,
                  '--pl': activeDef.light,
                  '--pd': activeDef.dark
                }}>
                          <Pawn colorKey={activeDef.key} />
                        </button>)}
                    </div>
                  </div> : <button type="button" className="roll-btn" disabled={!canRoll} onClick={onRoll}>
                    <Icon name="dice" size={19} />
                    <b>{canRoll ? 'Zar at' : diceRolling ? 'Zar atılıyor…' : game.phase === 'move' ? 'Hamle bekleniyor' : animating || game.phase === 'animating' ? 'Zar düşüyor…' : 'Sıra değil'}</b>
                    <span className="roll-key">Z</span>
                  </button>}
              </div>
            </div>

          </section>

          <div className="ludora-game-social"><ChatPanel open={chatOpen} onToggle={toggleChat} messages={chatLog} phrases={phrases} onSend={onSendChat} myId={user?.id} disabled={!!localRef.current} online={status === 'online'} chatKey={room?.code || game?.code || 'local'} /><div className="reference-reactions" aria-label="Hızlı tepkiler">{['happy', 'cool', 'laugh', 'heart'].map((name, i) => <button key={name} type="button" aria-label={['İyi şanslar', 'Harika hamle', 'Güzel oyun', 'Tebrikler'][i]} onClick={() => sendReaction(name)}><img src={`/reference/reaction-${name}.webp`} alt="" /></button>)}</div><button className="ludora-social-gift" onClick={() => localMode ? showToast('Hediyeler çevrimiçi maçlarda kullanılabilir.') : openGift()} aria-label="Hediye gönder"><img src="/reference/reaction-gift.webp" alt="" /></button></div>
        </div>}

      {giftOpen && screen === 'game' && game && <GiftPanel players={game.players} myId={user?.id} initialTarget={giftTarget} coins={profile?.coins ?? 0} online={status === 'online'} pending={giftPending} onTargetChange={setGiftTarget} onClose={() => setGiftOpen(false)} onSend={sendGift} />}
      {giftFlights.map(event => <GiftFlight key={event.id} event={event} onDone={removeGift} />)}

      {soon === 'Ayarlar' && screen === 'game' ? <div className="modal-backdrop" onClick={() => setSoon('')}><section className="ludora-soon" role="dialog" aria-modal="true" aria-label="Oyun ayarları" onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSoon('')} aria-label="Kapat"><Icon name="close" /></button><Icon name="gear" size={40} /><h2>Ayarlar</h2><button className="btn btn-gold" onClick={() => setSoundOn(sound.toggle())}>{soundOn ? 'Sesi kapat' : 'Sesi aç'}</button><button className="btn leave-danger" onClick={() => {
          setSoon('');
          requestLeave();
        }}>Oyundan çık</button></section></div> : soon && <div className="modal-backdrop" onClick={() => setSoon('')}><section className="ludora-soon" role="dialog" aria-modal="true" aria-label={soon} onClick={e => e.stopPropagation()}><button className="modal-close" onClick={() => setSoon('')} aria-label="Kapat"><Icon name="close" /></button><CrownMark size={70} /><small>LUDORA</small><h2>{soon}</h2><b>Yakında</b><p>{soon === 'Turnuva' ? 'Büyük rekabet için hazırlan. Turnuvalar yakında burada.' : 'Yeni kişiselleştirme seçenekleri üzerinde çalışıyoruz.'}</p><button className="btn btn-gold" onClick={() => setSoon('')}>Tamam</button></section></div>}


      {showJoin && <div className="modal-backdrop" onClick={() => setShowJoin(false)}>
          <div className="join-modal" role="dialog" aria-modal="true" aria-label="Odaya katıl" onClick={e => e.stopPropagation()}>
            <button className="modal-close" aria-label="Pencereyi kapat" onClick={() => setShowJoin(false)}><Icon name="close" size={18} /></button>
            <CrownMark size={40} />
            <h3>Odaya katıl</h3>
            <p>Arkadaşının verdiği beş karakterlik kodu gir.</p>
            <input aria-label="Oda kodu" value={joinCode} maxLength={5} placeholder="ABCDE" onChange={e => setJoinCode(e.target.value.toUpperCase())} onKeyDown={e => e.key === 'Enter' && onJoin()} autoFocus />
            <button type="button" className="btn btn-primary" onClick={onJoin}>Katıl <Icon name="arrow" size={16} /></button>
          </div>
        </div>}

      {over && <WinOverlay over={over} reward={over.rewards?.[user?.id]} localMode={localMode} mySeat={localMode ? winSeat : mySeat} onAgain={onAgain} onHome={doLeave} onLeaderboard={() => {
      setOver(null);
      doLeave();
      onNav('leaderboard');
    }} />}

      <MenuSheet open={menuOpen} onClose={() => setMenuOpen(false)} user={user} currentCode={room?.code} localGame={!!localRef.current} onGameScreen={screen === 'game' || screen === 'lobby'} onNav={onNav} onBackToGame={() => {
      sound.click();
      setMenuOpen(false);
      setScreen(game ? 'game' : 'lobby');
    }} onLeave={requestLeave} onLeaveLocal={requestLeave} soundOn={soundOn} onToggleSound={() => setSoundOn(sound.toggle())} onCloseApp={isTelegram() ? () => TG()?.close?.() : null} />

      {confirmLeave && <div className="modal-backdrop" onClick={cancelLeave}>
          <div className="leave-modal" onClick={e => e.stopPropagation()} role="alertdialog" aria-label="Odadan çık">
            <button type="button" className="modal-close" onClick={cancelLeave} aria-label="Vazgeç"><Icon name="close" size={18} /></button>
            <span className="leave-mark"><Icon name="exit" size={26} /></span>
            <h3>Odadan mı çıkıyorsun?</h3>
            <p>
              Çıkarsan bu odadaki <b>koltuğun kapanır</b> ve aynı odaya bir daha giremezsin.
              Maç başladıysa piyonların kaldırılır; yerine bot geçmez. Bu maça geri
              dönemezsin, ancak yeni bir odaya katılabilirsin.
            </p>
            <div className="leave-code">Oda kodu <b>{room?.code || game?.code || 'YEREL'}</b></div>
            <button type="button" className="btn btn-primary" onClick={cancelLeave}>Odada kal</button>
            <button type="button" className="btn btn-ghost leave-danger" onClick={doLeave}>Evet, çıkmak istiyorum</button>
          </div>
        </div>}

      {}
      <Toast message={screen === 'game' ? '' : toast} />

      {screen !== 'game' && screen !== 'lobby' && screen !== 'home' && <nav className="bottom-nav">
          <button className={screen === 'home' ? 'on' : ''} onClick={() => onNav('home')}><Icon name="home" size={20} /><span>Ana sayfa</span></button>
          <button className={screen === 'leaderboard' ? 'on' : ''} onClick={() => onNav('leaderboard')}><Icon name="trophy" size={20} /><span>Lig</span></button>
          <button className={screen === 'howto' ? 'on' : ''} onClick={() => onNav('howto')}><Icon name="help" size={20} /><span>Nasıl Oynanır</span></button>
          <button className={screen === 'profile' ? 'on' : ''} onClick={() => onNav('profile')}><Icon name="user" size={20} /><span>Profil</span></button>
        </nav>}
    </div>;
}
