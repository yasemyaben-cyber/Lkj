export function purchaseGiftTransfer(id, {
  requestId,
  fingerprint,
  price,
  recipientId,
  recipientIsBot = false,
  at = Date.now()
}) {
  const sender = this._row(id);
  if (!sender) return {
    ok: false,
    message: 'Hesap bulunamadı.'
  };
  const prior = (sender.giftReceipts || []).find(r => r.id === requestId);
  if (prior) return prior.fingerprint === fingerprint ? {
    ok: true,
    duplicate: true,
    profile: this.profile(sender),
    recipientProfile: prior.recipientId && this._row(prior.recipientId) ? this.profile(this._row(prior.recipientId)) : undefined,
    credited: prior.amount || 0
  } : {
    ok: false,
    message: 'Bu işlem kimliği başka bir hediye için kullanılmış.'
  };
  if (!Number.isSafeInteger(price) || price <= 0) return {
    ok: false,
    message: 'Geçersiz hediye.'
  };
  const credited = Math.floor(price / 2);
  if (!recipientId || recipientId === id) return {
    ok: false,
    message: 'Geçerli bir alıcı seç.'
  };
  const receiver = recipientIsBot ? null : this._row(recipientId);
  if (!recipientIsBot && !receiver) return {
    ok: false,
    message: 'Alıcı hesabı bulunamadı.'
  };
  if (at - (sender.lastGiftAt || 0) < 1600) return {
    ok: false,
    message: 'Yeni hediye için biraz bekle.'
  };
  if (!Number.isSafeInteger(sender.coins) || sender.coins < price) return {
    ok: false,
    message: 'Bu hediye için yeterli jetonun yok.'
  };
  if (receiver && (!Number.isSafeInteger(receiver.coins) || !Number.isSafeInteger(receiver.coins + credited))) return {
    ok: false,
    message: 'Alıcı bakiyesi güncellenemedi.'
  };
  const before = {
      coins: sender.coins,
      lastGiftAt: sender.lastGiftAt,
      giftReceipts: sender.giftReceipts
    },
    receiverCoins = receiver?.coins;
  sender.coins -= price;
  if (receiver) receiver.coins += credited;
  sender.lastGiftAt = at;
  sender.giftReceipts = [...(sender.giftReceipts || []).filter(r => at - r.at < 180000), {
    id: requestId,
    fingerprint,
    at,
    recipientId: receiver?.id || null,
    amount: credited,
    spent: price
  }].slice(-256);
  if ((/^tg_\d+$/.test(id) || receiver && /^tg_\d+$/.test(receiver.id)) && !this.flush()) {
    Object.assign(sender, before);
    if (receiver) receiver.coins = receiverCoins;
    return {
      ok: false,
      message: 'Hediye kaydedilemedi. Jetonlar değişmedi.'
    };
  }
  return {
    ok: true,
    duplicate: false,
    profile: this.profile(sender),
    recipientProfile: receiver ? this.profile(receiver) : undefined,
    credited
  };
}
