import React from 'react';
import { Avatar } from './Screens.jsx';
import Icon from './Icons.jsx';
import { COLOR_DEFS, maxProgress } from '../../server/game.js';
export default function PlayerPanel({
  game,
  myId,
  mySeat,
  localMode,
  giftOpen,
  giftTarget,
  onGift,
  coins = 0,
  reactions = {}
}) {
  const finish = maxProgress(game.players.length);
  return <section className="seats player-panel" aria-label="Masadaki oyuncular">
  <header className="player-panel-heading"><h2>Masadaki Oyuncular</h2><span>{game.players.filter(p => !p.out).length} oyuncu</span></header>
  <div className="player-panel-list">
   {game.players.map((p, seat) => {
        const def = COLOR_DEFS[game.boardVersion !== 'reference-zip-v1' ? seat : [3, 2, 1, 0][seat]],
          active = game.turn === seat && game.status === 'playing' && !p.out && !p.rank;
        const mine = localMode ? mySeat === seat : p.id === myId;
        const status = p.out ? 'Ayrıldı' : p.rank ? `${p.rank}. oldu` : p.online === false && !p.bot ? 'Çevrimdışı' : mine ? active ? 'Sen · Sıra sende' : 'Sen · Sıra bekliyor' : p.bot ? active ? 'Bot · Sıra onda' : 'Bot' : active ? 'Sıra onda' : 'Sıra bekliyor';
        const canGift = false;
        return <article key={p.id || seat} data-gift-seat={seat} className={`plate player-row ${active ? 'active' : ''} ${mine ? 'mine' : ''} ${p.out ? 'has-left' : ''} ${canGift ? 'has-gift' : ''} ${giftOpen && giftTarget === p.id ? 'gift-targeted' : ''}`} style={{
          '--pc': def.color,
          '--pl': def.light,
          '--pd': def.dark
        }} aria-label={`${p.name}, ${status}, ${p.finished}/${p.tokens.length} piyon`}>
     <span className="player-medallion"><Avatar name={p.name} photo={p.avatar || `/reference/avatar-${['cat', 'panda', 'shadow', 'wolf', 'cat', 'panda'][seat]}.webp`} color={def.color} size={40} /><i className="player-team-dot" />{reactions[seat] && <span key={reactions[seat].id} className="profile-reaction" role="status" aria-label="Oyuncu tepkisi"><img src={`/reference/reaction-${reactions[seat].kind}.webp`} alt="" /></span>}</span>
     <div className="plate-copy player-identity"><b title={p.name}>{p.name}</b><small title={status}>{status}</small></div>
     <div className="player-progress" aria-label={`${p.finished}/${p.tokens.length} piyon eve ulaştı`}><span className="reference-player-coins"><img src="/reference/icon-coins.png" alt="" />{p.bot ? (p.coins ?? 0).toLocaleString('tr-TR') : localMode ? `${p.finished}/${p.tokens.length}` : (mine ? coins : p.coins ?? 0).toLocaleString('tr-TR')}</span><span className="plate-score">{p.finished}<i>/{p.tokens.length}</i></span><div className="plate-dots">{p.tokens.map((t, i) => <i key={i} title={`Piyon ${i + 1}: ${t === finish ? 'Eve ulaştı' : t >= 0 ? 'Yolda' : 'Yuvada'}`} className={t === finish ? 'done' : t >= 0 ? 'out' : ''} />)}</div></div>
     {canGift && <div className="player-accessory"><button className="plate-gift" type="button" disabled={p.online === false && !p.bot} title={p.online === false && !p.bot ? 'Oyuncu çevrimdışı' : `${p.name} için hediye gönder`} aria-label={`${p.name} için hediye gönder`} onClick={() => onGift(p.id)}><Icon name="gift" size={19} /></button></div>}
    </article>;
      })}
  </div>
 </section>;
}
