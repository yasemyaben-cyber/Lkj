import React, { useState, useEffect, useRef } from 'react';
import Icon, { CrownMark } from './Icons.jsx';
import { COLOR_DEFS as PLAYER_DEFS } from '../../server/game.js';
import { LEAGUES, leagueFor } from '../lib/league.js';
import { openLink } from '../lib/telegram.js';
const initials = (name = '') => {
  const safe = /[A-Za-z0-9\u00C0-\u024F]/u;
  return String(name).trim().split(/\s+/).map(w => Array.from(w).find(ch => safe.test(ch)) || '').filter(Boolean).slice(0, 2).join('').toUpperCase();
};
export function Avatar({
  name,
  photo,
  color = '#f4c96b',
  size = 40,
  premium = false
}) {
  const [broken, setBroken] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const imageRef = useRef(null);
  useEffect(() => {
    setBroken(false);
    setLoaded(Boolean(imageRef.current?.complete && imageRef.current?.naturalWidth));
  }, [photo]);
  return <span className="avatar" style={{
    '--av': color,
    width: size,
    height: size,
    fontSize: size
  }}>
      <b>{initials(name) || 'Ş'}</b>
      {photo && !broken && <img ref={imageRef} src={photo} alt="" referrerPolicy="no-referrer" style={{
      opacity: loaded ? 1 : 0
    }} onLoad={() => setLoaded(true)} onError={() => setBroken(true)} />}
      {premium && <i className="avatar-premium"><Icon name="crown" size={11} strokeWidth={2} /></i>}
    </span>;
}
export function MenuButton({
  onClick
}) {
  return <button type="button" className="round-btn menu-trigger" onClick={onClick} aria-label="Menü">
      <Icon name="menu" size={20} />
    </button>;
}
export function GoldButton({
  children,
  icon,
  onClick,
  disabled,
  variant = 'gold',
  className = ''
}) {
  return <button type="button" className={`btn btn-${variant} ${className}`} disabled={disabled} onClick={onClick}>
      <span className="btn-shine" />
      {icon && <Icon name={icon} size={18} />}
      <span>{children}</span>
      {variant === 'gold' && <Icon name="arrow" size={16} className="btn-arrow" />}
    </button>;
}
export function ModeCard({
  icon,
  title,
  desc,
  onClick,
  accent = '#f4c96b',
  tag
}) {
  return <button type="button" className="mode-card" onClick={onClick} style={{
    '--mc': accent
  }}>
      <span className="mode-icon"><Icon name={icon} size={24} /></span>
      <span className="mode-copy"><b>{title}</b><small>{desc}</small></span>
      <span className="mode-go"><Icon name="arrow" size={17} /></span>
      {tag && <span className="mode-tag">{tag}</span>}
    </button>;
}
export function HomeScreen({
  user,
  profile,
  onPlay,
  onJoin,
  onNav,
  onDaily,
  dailyState,
  netStatus,
  onMenu,
  onSoon
}) {
  const [modesOpen, setModesOpen] = useState(false);
  const p = profile || {},
    games = p.games || 0,
    level = Math.floor(games / 10) + 1;
  const claimed = Boolean(p.lastDaily && Date.now() - p.lastDaily < 86400000) || dailyState?.ok === true || dailyState?.ok === false;
  const league = leagueFor(p.rating || 0);
  return <div className="screen ludora-home reference-home">
    <header className="ludora-home-header">
      <button className="ludora-profile" onClick={() => onNav('profile')} aria-label="Profilim">
        <Avatar name={user?.name} photo={user?.photo || '/reference/avatar-cat.webp'} premium={user?.premium} size={58} />
        <span><b>{user?.name || 'Misafir'} <Icon name="crown" size={16} /></b><small>Sv. {level}<i className="ludora-level"><em style={{
                width: `${Math.max(4, games % 10 * 10)}%`
              }} /></i></small></span>
      </button>
      <div className="ludora-balances">
        <button onClick={onDaily} className="ludora-currency" aria-label="Günlük altın ödülü"><img src="/reference/icon-coins.png" alt="" /><b>{(p.coins || 0).toLocaleString('tr-TR')}</b><Icon name={claimed ? 'check' : 'plus'} size={21} /></button>
        <button onClick={() => onNav('leaderboard')} className="ludora-currency league-currency" aria-label="Ludora Ligi"><Icon name="trophy" size={25} /><b>{p.rating || 0}</b><small>{league.name}</small></button>
        <button className="ludora-round" onClick={() => onSoon('Ayarlar')} aria-label="Ayarlar"><img src="/reference/icon-gear.png" alt="" /></button>
      </div>
    </header>
    <section className="ludora-home-art" aria-label="LUDORA — Kraliyet Ludo">
      <img src="/reference/home.webp" alt="LUDORA — Ay ışığındaki kalede altın taç ve üç boyutlu Ludo tahtası" fetchPriority="high" />
    </section>
    <nav className="ludora-main-actions" aria-label="Oyun modları">
      <button onClick={() => onPlay('create')}><img src="/reference/icon-friends.png" alt="" /><span>Maç Oluştur</span></button>
      <button className="ludora-quick" onClick={() => onPlay('quick')}><img src="/reference/icon-play.png" alt="" /><span>Hızlı Oyun</span></button>
      <button onClick={() => onSoon('Turnuva')}><img src="/reference/icon-trophy.png" alt="" /><span>Turnuva</span></button>
      <button onClick={onJoin}><img src="/reference/icon-team.png" alt="" /><span>Arkadaşlarınla<small>Oyna</small></span></button>
    </nav>
    <div className={`ludora-home-extras ${modesOpen ? 'is-open' : ''}`}>
      <button onClick={() => onNav('leaderboard')}><Icon name="shield" /><span><b>Ludora Ligi</b><small>{league.name} · {p.rating || 0} puan</small></span><Icon name="arrow" size={17} /></button>
      <button onClick={() => onPlay('bots')}><Icon name="bot" /><span><b>Botlara Karşı</b><small>Antrenman yap</small></span></button>
      <button onClick={() => onPlay('local')}><Icon name="grid" /><span><b>Aynı Cihazda</b><small>Birlikte oyna</small></span></button>
      <button onClick={onDaily} disabled={claimed}><Icon name="gift" /><span><b>Günlük Ödül</b><small>{claimed ? 'Ödül alındı' : 'Altınını al'}</small></span></button>
    </div>
    <footer className="ludora-home-footer"><span><i className={netStatus === 'online' ? 'online' : ''} />{netStatus === 'online' ? 'Sunucuya bağlı' : 'Bağlanılıyor…'}</span><button onClick={() => setModesOpen(v => !v)}>Diğer modlar</button><button onClick={onMenu}>Menü</button><a href="https://t.me/Vaykoo" onClick={e => {
        e.preventDefault();
        openLink('https://t.me/Vaykoo');
      }}>Geliştirici @Vaykoo</a></footer>
  </div>;
}
function PageIntro({
  label,
  title,
  text,
  icon = 'crown'
}) {
  return <section className="page-intro"><div className="page-intro-copy"><small>{label}</small><h1>{title}</h1><p>{text}</p></div><span className="page-intro-icon"><Icon name={icon} size={44} strokeWidth={1.2} /></span></section>;
}
export function LobbyScreen({
  room,
  myId,
  onStart,
  onLeave,
  onToggleBots,
  onSetCapacity,
  onShare,
  onCopyInvite,
  inviteLink,
  onToast,
  onMenu
}) {
  const isHost = room?.hostId === myId;
  const seats = Array.from({
    length: room?.capacity || 4
  }, (_, i) => room?.players?.[i] || null);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      onToast?.('Oda kodu kopyalandı.');
    } catch {
      onToast?.('Kod: ' + room.code);
    }
  };
  return <div className="screen lobby-screen royal-page lobby-page">
      <div className="topbar">
        <button className="round-btn" onClick={onLeave} aria-label="Geri"><Icon name="back" size={20} /></button>
        <div className="topbar-title"><b>Özel Oda</b><small>{room?.mode === 'quick' ? 'Hızlı eşleşme' : 'Arkadaşlarınla maç'}</small></div>
        <span className="live-dot"><i />BEKLENİYOR</span>
        <MenuButton onClick={onMenu} />
      </div>

      <div className="code-card glass">
        <span className="card-eyebrow">MASA SENİN</span><h2 className="room-heading">Dostlarını topla.</h2>
        <small>Paylaş, katılsınlar, birlikte başlayın.</small>
        <div className="code-value">{room?.code?.split('').map((c, i) => <span key={i}>{c}</span>)}</div>
        <div className="code-actions">
          <button type="button" onClick={copy}><Icon name="copy" size={16} /> Kopyala</button>
          <button type="button" onClick={onShare}><Icon name="share" size={16} /> Davet et</button>
        </div>
        <div className="invite-row">
          <span title={inviteLink}>{inviteLink}</span>
          <button type="button" onClick={onCopyInvite} aria-label="Davet bağlantısını kopyala"><Icon name="copy" size={15} /></button>
        </div>
        <p>Arkadaşın bağlantıya dokunsun, doğrudan bu odaya gelsin. İstersen kodu "Odaya Katıl" ile de girebilir.</p>
      </div>

      <div className="section-head"><span>Oturma düzeni</span><i /><em>{room?.players?.length || 0}/{room?.capacity || 4}</em></div>
      <div className="seat-list">
        {seats.map((s, i) => {
        const def = PLAYER_DEFS[i];
        return <div key={i} className={`seat glass ${s ? 'filled' : 'empty'}`} style={{
          '--sc': def.color
        }}>
              <span className="seat-color"><i /></span>
              {s ? <Avatar name={s.name} photo={s.avatar} color={def.color} size={40} premium={s.premium} /> : <span className="empty-seat-avatar"><Icon name="user" size={23} /></span>}
              <div className="seat-copy">
                <b>{s ? s.name : 'Boş koltuk'}</b>
                <small>{s ? s.bot ? 'Bot rakip' : s.id === room?.hostId ? 'Ev sahibi' : 'Oyuncu' : room?.fillBots ? 'Bot yerleşecek' : 'Oyuncu bekleniyor'}</small>
              </div>
              {s?.bot ? <Icon name="bot" size={18} /> : s ? <Icon name="check" size={18} /> : <Icon name="clock" size={17} />}
            </div>;
      })}
      </div>

      {isHost && <>
          <button type="button" className="toggle-row glass" role="switch" aria-checked={!!room?.fillBots} onClick={onToggleBots}>
            <span><Icon name="bot" size={19} /><b>Boş koltuklara bot</b></span>
            <span className={`switch ${room?.fillBots ? 'on' : ''}`}><i /></span>
          </button>
          {room?.mode === 'private' && <div className="capacity-card glass">
            <div><Icon name="user" size={19} /><b>Oyuncu sayısı</b><small>Standart oyun · 4 piyon</small></div>
            <div className="capacity-options" role="group" aria-label="Oda kapasitesi">{[2, 3, 4, 5, 6].map(n => <button type="button" key={n} aria-pressed={(room?.capacity || 4) === n} disabled={n < (room?.players?.length || 0)} onClick={() => onSetCapacity(n)}>{n}<small>kişilik</small></button>)}</div>
          </div>}

        </>}

      <div className="lobby-foot">
        {isHost ? <GoldButton icon="bolt" onClick={onStart}>Maçı Başlat</GoldButton> : <div className="waiting-note"><span className="spinner" /> Ev sahibinin başlatmasını bekliyoruz</div>}
      </div>
    </div>;
}
export function LeaderboardScreen({
  rows,
  myId,
  onNav,
  onMenu,
  profile
}) {
  const podium = rows.slice(0, 3);
  const rest = rows.slice(3);
  return <div className="screen list-screen royal-page league-page">
      <div className="topbar">
        <button className="round-btn" onClick={() => onNav('home')} aria-label="Geri"><Icon name="back" size={20} /></button>
        <div className="topbar-title"><b>Ludora Ligi</b><small>Gerçek oyuncular · en çok taç giyenler</small></div>
        <div className="header-actions"><Icon name="trophy" size={22} className="gold-ink" /><MenuButton onClick={onMenu} /></div>
      </div>

      <PageIntro label="LUDORA LİGİ" title="Tahtın sahipleri." text="Her zafer bir iz bırakır. Sıralamada yerini al." icon="trophy" />
      <section className="ludora-league-card"><Icon name="shield" size={38} /><div><small>SENİN LİGİN</small><h2 style={{
          color: leagueFor(profile?.rating || 0).color
        }}>{leagueFor(profile?.rating || 0).name}</h2><b>{profile?.rating || 0} puan</b></div><p>İnsan rakiplere karşı zafer <b>+26</b>, mağlubiyet <b>−14</b>. Puanın 0’ın altına düşmez. Bot ve yerel maçlar lig puanını etkilemez.</p></section>
      <div className="ludora-league-tiers">{LEAGUES.map(l => <span key={l.name} className={leagueFor(profile?.rating || 0).name === l.name ? 'selected' : ''} style={{
        '--tier': l.color
      }}><Icon name="shield" size={20} /><b>{l.name}</b><small>{l.min}+ puan</small></span>)}</div>
      <div className="section-head"><span>Şampiyonlar</span><i /><em>{rows.length} oyuncu</em></div>
      {podium.length > 0 && <div className="podium">
          {[podium[1], podium[0], podium[2]].map((r, idx) => r && <div key={r.id} className={`podium-col p${idx}`}>
              <span className="podium-crown">{idx === 1 ? <CrownMark size={34} glow /> : <Icon name="medal" size={22} />}</span>
              <Avatar name={r.name} photo={r.photo} premium={r.premium} size={idx === 1 ? 62 : 50} color={['#c0c6dc', '#f4c96b', '#d29a63'][idx]} />
              <b>{r.name}</b>
              <small>{r.rating} puan · {r.wins} zafer</small>
              <span className="podium-base">{idx === 1 ? 'I' : idx === 0 ? 'II' : 'III'}</span>
            </div>)}
        </div>}

      <div className="rank-list glass">
        {rows.length === 0 && <p className="empty-note">Lig henüz boş. İlk maçını oyna, tahtaya adını yazdır.<br /><i>Yalnızca maç yapmış Telegram oyuncuları listelenir.</i></p>}
        {rest.map(r => <div key={r.id} className={`rank-row ${r.id === myId ? 'me' : ''}`}>
            <span className="rank-no">{r.rank}</span>
            <Avatar name={r.name} photo={r.photo} premium={r.premium} size={36} />
            <div className="rank-copy"><b>{r.name}</b><small>{r.games} maç · {r.wins} zafer</small></div>
            <span className="rank-score">{r.rating}<small>puan</small></span>
          </div>)}
        {rows.length > 0 && rest.length === 0 && <p className="empty-note">İlk üç sıra yukarıda. Yeni rakipler bekleniyor.</p>}
      </div>
    </div>;
}
export function ProfileScreen({
  user,
  profile,
  soundOn,
  onToggleSound,
  onNav,
  onDaily,
  onMenu
}) {
  const p = profile || {};
  const badges = p.badges || [];
  const level = Math.floor((p.games || 0) / 10) + 1;
  const claimed = Boolean(p.lastDaily && Date.now() - p.lastDaily < 86400000);
  return <div className="screen list-screen royal-page profile-page">
      <div className="topbar">
        <button className="round-btn" onClick={() => onNav('home')} aria-label="Geri"><Icon name="back" size={20} /></button>
        <div className="topbar-title"><b>Profilim</b><small>Kraliyet kaydın</small></div>
        <div className="header-actions"><Icon name="shield" size={21} className="gold-ink" /><MenuButton onClick={onMenu} /></div>
      </div>

      <div className="profile-hero glass">
        <span className="card-eyebrow">SENİN HİKÂYEN</span>
        <div className="profile-ring"><Avatar name={user?.name} photo={user?.photo} premium={user?.premium} size={78} /></div>
        <h2>{user?.name}</h2>
        <p>{user?.premium ? 'Premium · Kraliyet Üyesi' : user?.username ? `@${user.username}` : 'Ludora Oyuncusu'}</p>
        <span className="profile-level">Seviye {level} <i /> {(p.games || 0) % 10}/10 maç</span>
        <p className="rating-explainer">Lig puanı 0’dan başlar. İnsan rakiplerle tamamlanan maçlarda zafer +26, mağlubiyet −14 puan; alt sınır 0. Bot ve yerel maçlar puan kazandırmaz.</p>
        <div className="profile-chips">
          <span><Icon name="coins" size={14} /> {p.coins ?? 0} altın</span>
          <span><Icon name="medal" size={14} /> {p.rating ?? 0} puan</span>
          <span><Icon name="trophy" size={14} /> {p.wins ?? 0} zafer</span>
        </div>
      </div>

      <div className="stat-grid">
        {[['Maç', p.games ?? 0, 'grid'], ['Zafer', p.wins ?? 0, 'trophy'], ['Yakalama', p.captures ?? 0, 'bolt'], ['En iyi seri', p.bestStreak ?? 0, 'flame']].map(([l, v, ic]) => <div className="stat-cell glass" key={l}><Icon name={ic} size={18} /><b>{v}</b><small>{l}</small></div>)}
      </div>

      <div className="section-head"><span>Rozetler</span><i /><em>{badges.length}</em></div>
      <div className="badge-row">
        {badges.length ? badges.map(b => <span key={b} className="badge"><Icon name="medal" size={15} />{b}</span>) : <div className="badge-empty"><Icon name="medal" size={28} /><div><b>İlk rozetin seni bekliyor</b><small>Maçlara katıl, başarılarını biriktir.</small></div></div>}
      </div>

      <div className="section-head"><span>Ayarlar</span><i /></div>
      <button type="button" className="toggle-row glass" role="switch" aria-checked={soundOn} onClick={onToggleSound}>
        <span><Icon name={soundOn ? 'sound' : 'mute'} size={19} /><b>Ses efektleri</b></span>
        <span className={`switch ${soundOn ? 'on' : ''}`}><i /></span>
      </button>
      <button type="button" className="toggle-row glass" onClick={onDaily} disabled={claimed}>
        <span><Icon name="gift" size={19} /><b>{claimed ? 'Günlük ödül alındı' : 'Günlük ödülünü al'}</b></span>
        <Icon name="arrow" size={17} />
      </button>

      <p className="credit">Ludora · Ludo Royale · Geliştirici @Vaykoo</p>
    </div>;
}
export function HowToScreen({
  onNav,
  onPlay,
  onMenu
}) {
  const rules = [['Altı ile çıkış', 'Piyonunu bahçeden çıkarmak için altı atmalısın. Altı atmak sana ekstra zar verir.'], ['Yakalama', 'Rakibin piyonuyla aynı hücreye gelirsen onu bahçesine gönderirsin ve yeniden atarsın.'], ['Güvenli hücreler', 'Yıldızlı hücrelerde ve kendi başlangıcında piyon yakalanmaz.'], ['Üç altı kuralı', 'Üçüncü altı oynanmaz ve sıra sonraki oyuncuya geçer.'], ['Eve giriş', 'Tam sayı gerekir. Fazla gelen zar o piyonu oynatamaz.'], ['Zafer', 'Özel odalarda 2–6 kişi oynayabilir. Standart oyunda 4 piyonunu ilk bitiren tacı alır. Oyun, son oyuncu kalana kadar sıralama için devam eder.']];
  return <div className="screen list-screen royal-page howto-page">
      <div className="topbar">
        <button className="round-btn" onClick={() => onNav('home')} aria-label="Geri"><Icon name="back" size={20} /></button>
        <div className="topbar-title"><b>Nasıl Oynanır</b><small>Kraliyet usulü Ludo</small></div>
        <div className="header-actions"><Icon name="help" size={21} className="gold-ink" /><MenuButton onClick={onMenu} /></div>
      </div>
      <PageIntro label="KÜÇÜK BİR REHBER" title="Bir zarla başlar." text="Kuralları öğren, doğru hamleyi seç, tacı kazan." icon="dice" />
      <div className="rules-list">
        {rules.map(([h, t], i) => <div className="rule glass" key={h}>
            <span className="rule-no">{String(i + 1).padStart(2, '0')}</span>
            <div><b>{h}</b><p>{t}</p></div>
          </div>)}
      </div>
      <GoldButton icon="bolt" onClick={onPlay} className="rules-cta">Hemen Oyna</GoldButton>
    </div>;
}
export function WinOverlay({
  over,
  game,
  mySeat,
  reward,
  localMode = false,
  onAgain,
  onHome,
  onLeaderboard
}) {
  const won = over?.winner === mySeat;
  const def = PLAYER_DEFS[over?.winner ?? 0];
  return <div className="win-overlay">
      <div className="confetti">
        {Array.from({
        length: 42
      }, (_, i) => <i key={i} style={{
        '--i': i,
        '--x': `${i * 37 % 100}%`,
        '--d': `${i % 7 * 0.35}s`,
        '--r': `${i * 53 % 360}deg`,
        '--c': ['#f4c96b', '#ff5470', '#25d9a2', '#5b8cff', '#fff1c4'][i % 5]
      }} />)}
      </div>
      <div className="win-card glass" style={{
      '--wc': def.color
    }}>
        <div className="win-crown"><CrownMark size={82} glow /></div>
        <small>{won ? 'Ludora' : 'Maç sona erdi'}</small>
        <h2>{won ? 'Taç Senin' : `${over?.winnerName || 'Rakip'} Kazandı`}</h2>
        <p>{won ? 'İlk bitiren oldun, tacı sen aldın. Maç son oyuncuya kadar sürdü.' : 'Sıralama tamamlandı. Bir dahaki maç senin.'}</p>
        <div className="win-stats">
          <div><b>{over?.stats?.round ?? '—'}</b><small>Tur</small></div>
          <i />
          <div><b>{Math.round((over?.stats?.duration ?? 0) / 1000)} sn</b><small>Süre</small></div>
          <i />
          <div><b>{localMode ? '—' : won ? '+120' : '+25'}</b><small>{localMode ? 'Yerel maç' : 'Altın'}</small></div>
        </div>
        {!localMode && reward && <p className="win-rating">Lig puanı <b>{reward.rating}</b> <span>{reward.points > 0 ? '+' : ''}{reward.points ?? 0} puan</span></p>}
        {over?.rankings?.length > 0 && <div className="win-rankings">
            <span className="win-rank-title">SIRALAMA</span>
            {over.rankings.map(r => <div key={`${r.seat}-${r.rank}`} className={`win-rank-row ${r.seat === mySeat ? 'me' : ''} ${r.rank === 1 ? 'champ' : ''}`}>
                <b>{r.rank}</b>
                <span>{r.name}{r.reason === 'left' ? ' · ayrıldı' : r.reason === 'last' ? ' · son kalan' : ''}</span>
                {r.rank === 1 && <Icon name="crown" size={15} />}
              </div>)}
          </div>}
        <div className="win-actions">
          <GoldButton icon="refresh" onClick={onAgain}>Tekrar Oyna</GoldButton>
          <div className="win-secondary">
            <button type="button" onClick={onLeaderboard}><Icon name="trophy" size={16} /> Lig</button>
            <button type="button" onClick={onHome}><Icon name="home" size={16} /> Ana Menü</button>
          </div>
        </div>
      </div>
    </div>;
}
export function Toast({
  message
}) {
  if (!message) return null;
  return <div className="toast" role="status" aria-live="polite"><Icon name="spark" size={16} />{message}</div>;
}
