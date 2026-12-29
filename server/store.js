import fs from 'node:fs';
import path from 'node:path';
import { purchaseGiftTransfer } from './gift-transfer.js';
const DAY = 86400000;
const isRealUser = u => /^tg_\d+$/.test(String(u?.id || ''));
export class Store {
  constructor(dir) {
    this.dir = path.resolve(dir || './data');
    this.file = path.join(this.dir, 'store.json');
    this.data = {
      users: {},
      matches: []
    };
    this.demoUsers = new Map();
    this._timer = null;
    this.purged = 0;
    try {
      fs.mkdirSync(this.dir, {
        recursive: true
      });
      if (fs.existsSync(this.file)) {
        const parsed = JSON.parse(fs.readFileSync(this.file, 'utf8'));
        if (parsed && typeof parsed === 'object') {
          this.data = {
            users: parsed.users || {},
            matches: parsed.matches || [],
            adminGrants: parsed.adminGrants || {}
          };
        }
      }
    } catch (e) {
      console.warn('[store] okunamadı, sıfırdan başlıyor:', e.message);
    }
    this.migrateRatings();
    this.purged = this.purgeFakes();
    if (this.purged) console.log(`[store] ${this.purged} sahte/boş hesap temizlendi.`);
  }
  defaults(u) {
    return {
      id: u.id,
      name: u.name,
      username: u.username || '',
      photo: u.photo || '',
      premium: !!u.premium,
      coins: 250,
      rating: 0,
      ratingVersion: 2,
      wins: 0,
      games: 0,
      captures: 0,
      streak: 0,
      bestStreak: 0,
      lastDaily: 0,
      badges: ['Kraliyet Üyesi'],
      createdAt: Date.now(),
      lastSeen: Date.now()
    };
  }
  migrateRatings() {
    let changed = false;
    for (const row of Object.values(this.data.users)) {
      if (row.ratingVersion === 2) continue;
      row.rating = row.games > 0 ? Math.max(0, (Number(row.rating) || 1000) - 1000) : 0;
      row.ratingVersion = 2;
      changed = true;
    }
    if (changed) this.flush();
  }
  purchaseGift(id, options) {
    return purchaseGiftTransfer.call(this, id, options);
  }
  purgeFakes() {
    let n = 0;
    for (const [id, u] of Object.entries(this.data.users)) {
      if (!isRealUser(u)) {
        delete this.data.users[id];
        n++;
      }
    }
    if (n) this.flush();
    return n;
  }
  _bag(real) {
    return real ? this.data.users : this.demoUsers;
  }
  _row(id) {
    return this.data.users[id] || this.demoUsers.get(id) || null;
  }
  get(id) {
    return this._row(id);
  }
  profile(row) {
    const {
      giftReceipts,
      lastGiftAt,
      ...publicRow
    } = row;
    return publicRow;
  }
  touch(u) {
    const real = isRealUser(u);
    const bag = this._bag(real);
    let row = real ? bag[u.id] : bag.get(u.id);
    if (!row) {
      row = this.defaults(u);
      if (real) bag[u.id] = row;else bag.set(u.id, row);
    }
    row.name = u.name || row.name;
    row.username = u.username || row.username;
    row.photo = u.photo || row.photo;
    if (u.premium) row.premium = true;
    row.lastSeen = Date.now();
    if (real) this.save();
    return this.profile(row);
  }
  daily(id) {
    const row = this._row(id);
    if (!row) return null;
    const now = Date.now();
    if (now - (row.lastDaily || 0) < DAY) {
      return {
        ok: false,
        left: DAY - (now - row.lastDaily),
        coins: row.coins
      };
    }
    const consecutive = now - (row.lastDaily || 0) < DAY * 2;
    row.streak = consecutive ? Math.min(row.streak + 1, 7) : 1;
    row.bestStreak = Math.max(row.bestStreak || 0, row.streak);
    const reward = 100 + row.streak * 25 + (row.premium ? 50 : 0);
    row.coins += reward;
    row.lastDaily = now;
    if (row.streak >= 3 && !row.badges.includes('Sadakat')) row.badges.push('Sadakat');
    this.save();
    return {
      ok: true,
      reward,
      streak: row.streak,
      coins: row.coins
    };
  }
  result(id, {
    won,
    captures = 0,
    vsHumans = false
  }) {
    const row = this._row(id);
    if (!row) return null;
    row.games++;
    if (won) {
      row.wins++;
      row.coins += 120;
      row.streak = Math.max(row.streak, 0);
    } else {
      row.coins += 25;
    }
    row.captures += captures;
    if (vsHumans) row.rating = Math.max(0, row.rating + (won ? 26 : -14));
    if (row.wins >= 1 && !row.badges.includes('İlk Zafer')) row.badges.push('İlk Zafer');
    if (row.wins >= 10 && !row.badges.includes('Efsane')) row.badges.push('Efsane');
    if (row.captures >= 25 && !row.badges.includes('Avcı')) row.badges.push('Avcı');
    this.save();
    return this.profile(row);
  }
  leaderboard(limit = 20) {
    return Object.values(this.data.users).filter(u => isRealUser(u) && (u.games > 0 || u.wins > 0)).sort((a, b) => b.rating - a.rating || b.wins - a.wins || b.coins - a.coins).slice(0, limit).map((u, i) => ({
      rank: i + 1,
      id: u.id,
      name: u.name,
      username: u.username,
      photo: u.photo,
      premium: u.premium,
      wins: u.wins,
      games: u.games,
      rating: u.rating,
      coins: u.coins
    }));
  }
  logMatch(m) {
    this.data.matches.unshift({
      ...m,
      at: Date.now()
    });
    this.data.matches = this.data.matches.slice(0, 100);
    this.save();
  }
  flush() {
    clearTimeout(this._timer);
    try {
      const tmp = `${this.file}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(this.data, null, 2));
      fs.renameSync(tmp, this.file);
      return true;
    } catch (e) {
      console.warn('[store] yazılamadı:', e.message);
      return false;
    }
  }
  save() {
    clearTimeout(this._timer);
    this._timer = setTimeout(() => this.flush(), 250);
  }
}
