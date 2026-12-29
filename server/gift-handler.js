export function createGiftHandler(catalog) {
  const send = (ws, payload) => {
    try {
      if (ws?.readyState === 1) ws.send(JSON.stringify(payload));
    } catch {}
  };
  return function gift(meta, msg) {
    const requestId = typeof msg.requestId === 'string' ? msg.requestId.slice(0, 90) : '';
    const reply = extra => send(meta.ws, {
        type: 'giftResult',
        requestId,
        ...extra
      }),
      stamp = Number(requestId.split('_')[0]);
    if (!/^\d{13}_[a-zA-Z0-9-]{8,60}$/.test(requestId) || Date.now() - stamp > 120000 || stamp > Date.now() + 10000) return reply({
      ok: false,
      message: 'İşlem süresi doldu; paneli yeniden aç.'
    });
    const room = meta.room,
      s = room?.state,
      gift = catalog.find(g => g.id === msg.giftId);
    if (!room || !room.started || room.over || s?.status !== 'playing' || !gift) return reply({
      ok: false,
      message: 'Hediye yalnızca devam eden maçta gönderilebilir.'
    });
    const from = s.players.find(p => p.id === meta.user.id && !p.bot && !p.out),
      to = s.players.find(p => p.id === msg.targetId && !p.out && (p.bot || p.online !== false));
    if (!from || !to || from.id === to.id) return reply({
      ok: false,
      message: 'Geçerli bir rakip seç.'
    });
    const result = this.store.purchaseGift(from.id, {
      requestId,
      fingerprint: `${room.code}:${to.id}:${gift.id}`,
      price: gift.price,
      recipientId: to.id,
      recipientIsBot: !!to.bot
    });
    const {
      recipientProfile: privateRecipientProfile,
      ...publicResult
    } = result;
    reply(publicResult);
    if (!result.ok || result.duplicate) return;
    from.coins = result.profile.coins;
    to.coins = to.bot ? (Number.isSafeInteger(to.coins) ? to.coins : 0) + result.credited : result.recipientProfile.coins;
    const wallets = {
      [from.id]: from.coins,
      [to.id]: to.coins
    };
    for (const r of this.rooms.values()) {
      if (r.state) for (const p of r.state.players) if (!p.bot && wallets[p.id] !== undefined) p.coins = wallets[p.id];
      const visible = Object.fromEntries(Object.entries(wallets).filter(([id]) => r.state?.players.some(p => p.id === id && (!p.bot || r === room))));
      if (Object.keys(visible).length) this.broadcast(r, {
        type: 'wallets',
        code: r.code,
        wallets: visible
      });
    }
    const profiles = new Map([[from.id, result.profile], ...(result.recipientProfile ? [[to.id, result.recipientProfile]] : [])]);
    const notified = new Set();
    for (const m of [...this.metaByWs.values(), ...room.metas.values()]) if (m.user && profiles.has(m.user.id) && !notified.has(m.ws)) {
      notified.add(m.ws);
      send(m.ws, {
        type: 'profile',
        profile: profiles.get(m.user.id)
      });
    }
    this.broadcast(room, {
      type: 'gift',
      id: `${from.id}:${requestId}`,
      code: room.code,
      giftId: gift.id,
      fromId: from.id,
      toId: to.id,
      fromSeat: from.seat,
      toSeat: to.seat,
      fromName: from.name,
      toName: to.name,
      credited: result.credited,
      at: Date.now()
    });
  };
}
