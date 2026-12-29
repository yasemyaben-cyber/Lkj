import React from 'react';
import Icon, { CrownMark } from './Icons.jsx';
export default function MenuSheet({
  open,
  onClose,
  user,
  currentCode,
  localGame,
  onGameScreen,
  onNav,
  onLeave,
  onLeaveLocal,
  onBackToGame,
  soundOn,
  onToggleSound,
  onCloseApp
}) {
  if (!open) return null;
  const inRoom = !!currentCode || !!localGame;
  return <div className="menu-backdrop" onClick={onClose}>
      <aside className="menu-sheet" onClick={e => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="Menü">
        <header className="menu-head">
          <div className="menu-brand">
            <CrownMark size={30} />
            <div><b>Ludora</b><small>Ludo Royale</small></div>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Menüyü kapat"><Icon name="close" size={17} /></button>
        </header>

        <div className="menu-user">
          <span className="menu-avatar">{(Array.from(user?.name || '').find(c => /[A-Za-z0-9\u00C0-\u024F]/u.test(c)) || 'Ş').toUpperCase()}</span>
          <div><b>{user?.name || 'Misafir Oyuncu'}</b><small>{user?.premium ? 'Premium · Kraliyet Üyesi' : 'Ludora Oyuncusu'}</small></div>
          <Icon name="shield" size={17} />
        </div>

        <section className="menu-section">
          <div className="menu-label"><span>GEZİNME</span></div>
          <nav className="menu-links">
            {inRoom && !onGameScreen && <button type="button" className="menu-back-game" onClick={onBackToGame}>
                <Icon name="dice" size={18} /> Maça dön <Icon name="arrow" size={15} />
              </button>}
            <button type="button" onClick={() => onNav('home')}><Icon name="home" size={18} /> Ana sayfa <Icon name="arrow" size={15} /></button>
            <button type="button" onClick={() => onNav('leaderboard')}><Icon name="trophy" size={18} /> Ludora Ligi <Icon name="arrow" size={15} /></button>
            <button type="button" onClick={() => onNav('profile')}><Icon name="user" size={18} /> Profilim <Icon name="arrow" size={15} /></button>
            <button type="button" onClick={() => onNav('howto')}><Icon name="help" size={18} /> Nasıl Oynanır <Icon name="arrow" size={15} /></button>
            <button type="button" role="switch" aria-checked={soundOn} onClick={onToggleSound}><Icon name={soundOn ? 'sound' : 'mute'} size={18} /> Ses {soundOn ? 'açık' : 'kapalı'} <span className="menu-switch"><i className={soundOn ? 'on' : ''} /></span></button>
          </nav>
        </section>

        <footer className="menu-foot">
          {inRoom && <button type="button" className="menu-leave" onClick={localGame ? onLeaveLocal : onLeave}>
              <Icon name="exit" size={17} /> Odadan çık
            </button>}
          {onCloseApp && <button type="button" className="menu-close-app" onClick={onCloseApp}>Uygulamayı kapat</button>}
          <p>Geliştirici <b>@Vaykoo</b> · v1.0</p>
        </footer>
      </aside>
    </div>;
}
