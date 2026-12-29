import crypto from 'node:crypto';
export function validateInitData(initData, botToken, maxAgeSec = 86400) {
  if (!initData || !botToken) return null;
  try {
    const params = new URLSearchParams(initData);
    const hash = params.get('hash');
    if (!hash || !/^[0-9a-f]{64}$/i.test(hash)) return null;
    params.delete('hash');
    const dataCheckString = [...params.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([k, v]) => `${k}=${v}`).join('\n');
    const secret = crypto.createHmac('sha256', 'WebAppData').update(botToken).digest();
    const calculated = crypto.createHmac('sha256', secret).update(dataCheckString).digest('hex');
    if (!crypto.timingSafeEqual(Buffer.from(calculated, 'hex'), Buffer.from(hash, 'hex'))) return null;
    const authDate = Number(params.get('auth_date') || 0);
    if (!authDate || Date.now() / 1000 - authDate > maxAgeSec) return null;
    let user = {};
    try {
      user = JSON.parse(params.get('user') || '{}');
    } catch {}
    if (!user.id) return null;
    return {
      id: `tg_${user.id}`,
      rawId: user.id,
      name: [user.first_name, user.last_name].filter(Boolean).join(' ') || 'Oyuncu',
      username: user.username || '',
      photo: user.photo_url || '',
      premium: !!user.is_premium,
      language: user.language_code || 'tr',
      startParam: params.get('start_param') || '',
      authDate
    };
  } catch {
    return null;
  }
}
export function demoUser(req) {
  let key = 'demo';
  try {
    const q = new URL(req?.url || '', 'http://x').searchParams;
    key = q.get('demo') || q.get('key') || 'demo';
  } catch {}
  const suffix = [...key].reduce((a, c) => a * 31 + c.charCodeAt(0) >>> 0, 7).toString(36);
  return {
    id: `demo_${suffix}`,
    rawId: 0,
    name: key === 'demo' ? 'Misafir Oyuncu' : key.slice(0, 18),
    username: '',
    photo: '',
    premium: true,
    language: 'tr',
    startParam: '',
    authDate: Math.floor(Date.now() / 1000),
    isDemo: true
  };
}
export function userFromRequest(req, botToken) {
  const header = req.headers.authorization || '';
  const initData = header.startsWith('tma ') ? header.slice(4) : req.query?.initData || '';
  const verified = validateInitData(initData, botToken);
  return verified || demoUser(req);
}
export function webhookSecret(token) {
  return crypto.createHash('sha256').update(`sahzar:${token}`).digest('hex').slice(0, 32);
}
