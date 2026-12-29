# Ludora · Railway kurulumu

## 1. Projeyi deploy et
- Railway'de **New Project → Deploy from GitHub repo** (ya da `railway up` ile CLI).
- Railway `Dockerfile` ve `railway.json` dosyalarını otomatik kullanır.

## 2. Ortam değişkenleri (Variables)
| Değişken | Değer |
|---|---|
| `BOT_TOKEN` | BotFather token'ın (zorunlu) |
| `BOT_USERNAME` | Botunun kullanıcı adı, @ olmadan (örn. `LudooApp`) |
| `DATA_DIR` | `/app/data` |

`APP_URL` yazmana gerek yok. Railway'de **Settings → Networking → Generate Domain** ile
bir domain oluşturduğunda sunucu bunu `RAILWAY_PUBLIC_DOMAIN` üzerinden otomatik alır.
Özel domain kullanacaksan `APP_URL=https://...` olarak elle yaz.

## 3. Kalıcı veri (Volume) — önemli
Oyuncu verileri `DATA_DIR` içindeki `store.json` dosyasında tutulur. Volume bağlamazsan her
deploy'da sıfırlanır.
- **Settings → Volumes → New Volume**, Mount Path: `/app/data`

## 4. Telegram webhook
Sunucu açılışta webhook'u kendisi kurar. Logda şunu görmelisin:
`[webhook] Telegram webhook kuruldu.`
Kurulmazsa önce `APP_URL`'in (ya da domain'in) doğru olduğunu kontrol et.

## 5. BotFather ayarları
- Mini App URL'i: `https://<railway-domain>` (BotFather → Bot Settings → Menu Button / Web App)

## 6. Kontrol
`https://<railway-domain>/api/health` adresi `{"ok": true, ...}` döndürmeli.
Botuna `/start` yaz.
