import { webhookSecret } from './telegram.js';
const RULES = ['Altı gelmeden piyonu bahçeden çıkaramazsın.', 'Altı atmak, rakip yakalamak ve eve piyon sokmak ekstra zar verir.', 'Üst üste üç altı atarsan tur yanar.', 'Yıldızlı hücrelerde piyon yakalanmaz.', 'Tam sayı gereklidir: fazla gelen zar piyonu oynatamaz.', 'Dört piyonunu eve sokan oyuncu tacı alır.'].join('\n');
export function createBot({
  token,
  appUrl,
  store,
  manager,
  botUsername
}) {
  const api = async (method, body = {}) => {
    if (!token) return {
      ok: false,
      description: 'BOT_TOKEN yok'
    };
    try {
      const r = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(body)
      });
      return await r.json();
    } catch (e) {
      console.warn('[bot] API hatası:', method, e.message);
      return {
        ok: false
      };
    }
  };
  const playKeyboard = (start = '') => ({
    inline_keyboard: [[{
      text: 'Oyunu Aç',
      web_app: {
        url: start ? `${appUrl}?startapp=${start}` : appUrl
      }
    }], [{
      text: 'Lig',
      callback_data: 'lig'
    }, {
      text: 'Profilim',
      callback_data: 'profil'
    }, {
      text: 'Özel Oda',
      callback_data: 'oda'
    }], [{
      text: 'Nasıl Oynanır',
      callback_data: 'yardim'
    }]]
  });
  const inviteLink = c => `https://t.me/${botUsername}?start=${c}`;
  const shareLink = c => `https://t.me/share/url?url=${encodeURIComponent(inviteLink(c))}` + `&text=${encodeURIComponent(`Ludora · Ludo Royale — ${c} odasına katıl!`)}`;
  const roomKeyboard = c => ({
    inline_keyboard: [[{
      text: 'Odaya Katıl',
      web_app: {
        url: `${appUrl}?startapp=${c}`
      }
    }], [{
      text: 'Arkadaşına Gönder',
      url: shareLink(c)
    }], [{
      text: 'Uygulamayı Aç',
      web_app: {
        url: appUrl
      }
    }]]
  });
  const send = (chatId, text, extra = {}) => api('sendMessage', {
    chat_id: chatId,
    text,
    parse_mode: 'HTML',
    disable_web_page_preview: true,
    ...extra
  });
  const userOf = from => ({
    id: `tg_${from.id}`,
    name: [from.first_name, from.last_name].filter(Boolean).join(' ') || 'Oyuncu',
    username: from.username || '',
    photo: '',
    premium: !!from.is_premium
  });
  const leaderboardText = () => {
    const rows = store.leaderboard(8);
    if (!rows.length) return 'Lig henüz boş. İlk maçını oyna, tahtaya adını yazdır.\n<i>Yalnızca maç yapmış gerçek oyuncular listelenir.</i>';
    const medal = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII'];
    return ['<b>Ludora Ligi</b>', '', ...rows.map((r, i) => `${medal[i] || i + 1}. <b>${escapeHtml(r.name)}</b> — ${r.wins} zafer · ${r.rating} puan`)].join('\n');
  };
  const profileText = u => {
    const p = store.touch(u);
    return [`<b>${escapeHtml(p.name)}</b>${p.premium ? ' · Premium' : ''}`, '', `Zafer: <b>${p.wins}</b>  ·  Maç: ${p.games}`, `Puan: <b>${p.rating}</b>  ·  Altın: ${p.coins}`, `Yakalama: ${p.captures}  ·  Seri: ${p.streak}`, `Rozetler: ${escapeHtml((p.badges || []).join(', ') || '—')}`].join('\n');
  };
  async function handleUpdate(update) {
    try {
      if (update.callback_query) {
        const cq = update.callback_query;
        const u = userOf(cq.from);
        await api('answerCallbackQuery', {
          callback_query_id: cq.id
        });
        if (cq.data === 'lig') await send(cq.message.chat.id, leaderboardText(), {
          reply_markup: playKeyboard()
        });else if (cq.data === 'profil') await send(cq.message.chat.id, profileText(u), {
          reply_markup: playKeyboard()
        });else if (cq.data === 'yardim') await send(cq.message.chat.id, `<b>Ludora Kuralları</b>\n\n${escapeHtml(RULES)}`, {
          reply_markup: playKeyboard()
        });else if (cq.data === 'oda') {
          const c = manager.botCreateRoom(u);
          store.touch(u);
          await send(cq.message.chat.id, `<b>Özel odan hazır.</b>\n\nOda kodu: <code>${c}</code>\n\nArkadaşına aşağıdaki bağlantıyı gönder, doğrudan odaya gelsin.`, {
            reply_markup: {
              inline_keyboard: [[{
                text: 'Odaya Gir',
                web_app: {
                  url: `${appUrl}?startapp=${c}`
                }
              }], [{
                text: 'Arkadaşına Gönder',
                url: shareLink(c)
              }]]
            }
          });
        }
        return;
      }
      const m = update.message;
      if (!m || !m.text) return;
      const chatId = m.chat.id;
      const from = m.from;
      const u = userOf(from);
      const [cmd, arg] = m.text.split(/\s+/);
      const command = (cmd || '').split('@')[0].toLowerCase();
      const startParam = (m.text.match(/^\/start\s+(\S+)/) || [])[1] || '';
      store.touch(u);
      switch (command) {
        case '/start':
          {
            const raw = String(arg || startParam || '');
            const deep = raw.replace(/^startapp[=_]?/i, '').toUpperCase();
            if (/^[A-Z0-9]{5}$/.test(deep)) {
              await send(chatId, `<b>Sana bir oda daveti geldi.</b>\n\n` + `Oda kodu: <code>${deep}</code>\n\n` + `Düğmeye dokun, doğrudan odaya katıl. Maç başladıysa koltuğun hazır, ` + `başlamadıysa lobide ev sahibini beklersin.\n\n` + `<i>Davet geçici değil ama bir kez çıktıktan sonra aynı odaya dönemezsin.</i>`, {
                reply_markup: roomKeyboard(deep)
              });
            } else {
              await send(chatId, `<b>Ludora · Ludo Royale</b>\n\n` + `Kraliyet tahtasında zar at, rakibini yakala, tacı giy.\n\n` + `Canlı maç · özel odalar · lig sıralaması · günlük ödül\n` + `<i>Geliştirici @Vaykoo</i>`, {
                reply_markup: playKeyboard()
              });
            }
            break;
          }
        case '/oyna':
        case '/play':
          await send(chatId, 'Hazırsan tahtaya geç.', {
            reply_markup: playKeyboard()
          });
          break;
        case '/oda':
          {
            const c = manager.botCreateRoom(u);
            await send(chatId, `<b>Özel odan hazır</b>\n\nOda kodu: <code>${c}</code>\n\n` + `Arkadaşların kodu uygulamaya girerek ya da bağlantıya tıklayarak katılabilir.`, {
              reply_markup: {
                inline_keyboard: [[{
                  text: 'Odaya Gir',
                  web_app: {
                    url: `${appUrl}?startapp=${c}`
                  }
                }], [{
                  text: 'Arkadaşına Gönder',
                  url: shareLink(c)
                }]]
              }
            });
            break;
          }
        case '/lig':
          await send(chatId, leaderboardText(), {
            reply_markup: playKeyboard()
          });
          break;
        case '/profil':
          await send(chatId, profileText(u), {
            reply_markup: playKeyboard()
          });
          break;
        case '/yardim':
        case '/help':
          await send(chatId, `<b>Ludora Kuralları</b>\n\n${escapeHtml(RULES)}\n\nKomutlar: /oyna /oda /lig /profil /yardim`, {
            reply_markup: playKeyboard()
          });
          break;
        default:
          await send(chatId, 'Zarlar hazır. Oynamak için aşağıdaki düğmeye dokun.', {
            reply_markup: playKeyboard()
          });
      }
    } catch (e) {
      console.warn('[bot] update işlenemedi:', e.message);
    }
  }
  return {
    handleUpdate,
    api,
    playKeyboard,
    secret: webhookSecret(token)
  };
}
function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, c => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[c]);
}
