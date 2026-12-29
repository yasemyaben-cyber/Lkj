let tg = null;
export function initTelegram() {
  const w = window;
  if (!w.Telegram) w.Telegram = {};
  if (w.Telegram.WebApp) {
    tg = w.Telegram.WebApp;
  } else {
    tg = {
      initData: '',
      initDataUnsafe: {},
      themeParams: {},
      colorScheme: 'dark',
      platform: 'web',
      version: '8.0',
      isExpanded: true,
      ready() {},
      expand() {},
      setHeaderColor() {},
      setBackgroundColor() {},
      setBottomBarColor() {},
      enableClosingConfirmation() {},
      disableVerticalSwipes() {},
      onEvent() {},
      offEvent() {},
      close() {},
      isVersionAtLeast() {
        return false;
      },
      showAlert(t) {
        window.alert(t);
      },
      showConfirm(t, cb) {
        cb(window.confirm(t));
      },
      openLink(u) {
        window.open(u, '_blank', 'noopener');
      },
      openTelegramLink(u) {
        window.open(u, '_blank', 'noopener');
      },
      HapticFeedback: {
        impactOccurred() {},
        notificationOccurred() {},
        selectionChanged() {}
      },
      CloudStorage: {
        getItem(k, cb) {
          try {
            cb(null, localStorage.getItem('tg_' + k));
          } catch {
            cb('err', null);
          }
        },
        setItem(k, v, cb) {
          try {
            localStorage.setItem('tg_' + k, v);
            cb(null, true);
          } catch {
            cb('err', false);
          }
        }
      },
      MainButton: {
        hide() {},
        show() {},
        setText() {},
        onClick() {},
        offClick() {},
        showProgress() {},
        hideProgress() {}
      },
      BackButton: {
        hide() {},
        show() {},
        onClick() {},
        offClick() {}
      },
      __shim: true
    };
    w.Telegram.WebApp = tg;
  }
  try {
    tg.ready?.();
    tg.expand?.();
    tg.setHeaderColor?.('#0a0918');
    tg.setBackgroundColor?.('#0a0918');
    tg.setBottomBarColor?.('#0a0918');
    tg.enableClosingConfirmation?.();
    tg.disableVerticalSwipes?.();
  } catch {}
  document.documentElement.dataset.tg = tg.__shim ? 'shim' : 'real';
  return tg;
}
export const TG = () => tg;
export const initData = () => tg?.initData || '';
export const isTelegram = () => !!tg && !tg.__shim && (!!tg.initData || !!tg.initDataUnsafe?.user || typeof tg.platform === 'string' && !['web', 'unknown', ''].includes(tg.platform));
export function startParam() {
  let q = null;
  try {
    q = new URLSearchParams(location.search);
  } catch {}
  const raw = [tg?.initDataUnsafe?.start_param, q?.get('startapp'), q?.get('tgWebAppStartParam'), q?.get('code'), q?.get('room'), q?.get('start')];
  for (const c of raw) {
    const v = String(c || '').trim().replace(/^startapp[=_]?/i, '').toUpperCase();
    if (/^[A-Z0-9]{5}$/.test(v)) return v;
  }
  return '';
}
export function openTelegramUrl(url) {
  try {
    if (isTelegram() && tg?.openTelegramLink) {
      tg.openTelegramLink(url);
      return;
    }
  } catch {}
  try {
    if (tg?.openLink) {
      tg.openLink(url);
      return;
    }
  } catch {}
  try {
    window.open(url, '_blank', 'noopener');
  } catch {}
}
export function haptic(kind = 'light') {
  try {
    tg?.HapticFeedback?.impactOccurred?.(kind);
  } catch {}
}
export function notify(kind = 'success') {
  try {
    tg?.HapticFeedback?.notificationOccurred?.(kind);
  } catch {}
}
export function selection() {
  try {
    tg?.HapticFeedback?.selectionChanged?.();
  } catch {}
}
export function openLink(url) {
  try {
    tg?.openLink?.(url);
  } catch {
    window.open(url, '_blank', 'noopener');
  }
}
export function demoKey() {
  try {
    let k = localStorage.getItem('sahzar_demo_key');
    if (!k) {
      k = 'Oyuncu' + Math.random().toString(36).slice(2, 6);
      localStorage.setItem('sahzar_demo_key', k);
    }
    return k;
  } catch {
    return 'demo';
  }
}
export function tgUser() {
  const u = tg?.initDataUnsafe?.user;
  if (!u) return null;
  return {
    name: [u.first_name, u.last_name].filter(Boolean).join(' ') || 'Oyuncu',
    username: u.username || '',
    photo: u.photo_url || '',
    premium: !!u.is_premium
  };
}
