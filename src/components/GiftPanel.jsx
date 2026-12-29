import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icons.jsx';
import { Avatar } from './Screens.jsx';
import { COLOR_DEFS } from '../../server/game.js';
import { GIFTS, giftById } from '../../server/gifts.js';
export default function GiftPanel({
  players,
  myId,
  initialTarget,
  coins,
  online,
  pending,
  onClose,
  onSend,
  onTargetChange
}) {
  const opponents = players.filter(p => p.id !== myId && !p.out && (p.bot || p.online !== false));
  const [target, setTarget] = useState(initialTarget || opponents[0]?.id || '');
  const [giftId, setGiftId] = useState('rose');
  const gift = giftById(giftId),
    recipient = opponents.find(p => p.id === target);
  const recipientName = recipient?.name || 'Oyuncu';
  const lastVowel = (recipientName.toLocaleLowerCase('tr-TR').match(/[aeıioöuü]/g) || ['e']).at(-1);
  const suffix = `${/[aeıioöuü]$/i.test(recipientName) ? 'y' : ''}${/[aıou]/.test(lastVowel) ? 'a' : 'e'}`;
  const sendLabel = `${recipientName}’${suffix} gönder`;
  const closeRef = useRef(null),
    recipientStrip = useRef(null);
  useEffect(() => {
    const strip = recipientStrip.current,
      selected = strip?.querySelector('[aria-pressed="true"]');
    if (strip && selected) {
      const left = selected.offsetLeft - strip.offsetLeft;
      strip.scrollLeft = left - (strip.clientWidth - selected.offsetWidth) / 2;
    }
  }, [recipient?.id]);
  useEffect(() => {
    const prev = document.activeElement,
      overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      prev?.focus?.();
    };
  }, []);
  const keydown = e => {
    if (e.key !== 'Tab') return;
    const els = [...e.currentTarget.querySelectorAll('button:not(:disabled),select:not(:disabled)')];
    if (e.shiftKey && document.activeElement === els[0]) {
      e.preventDefault();
      els.at(-1)?.focus();
    } else if (!e.shiftKey && document.activeElement === els.at(-1)) {
      e.preventDefault();
      els[0]?.focus();
    }
  };
  return createPortal(<div className="gift-backdrop gift-redesign" onClick={onClose}>
  <section className="gift-panel" role="dialog" aria-modal="true" aria-label="Hediye Gönder" onKeyDown={keydown} onClick={e => e.stopPropagation()}>
   <span className="gift-handle" />
   <div className="gift-panel-top"><h2>Hediyeler</h2><span className="gift-wallet"><Icon name="coins" size={15} /><b>{coins}</b><small>altın</small></span><button ref={closeRef} className="gift-close" onClick={onClose} aria-label="Hediye panelini kapat"><Icon name="close" size={17} /></button></div>
   <div ref={recipientStrip} className="gift-recipients" role="group" aria-label="Hediye alıcısı">
    {opponents.map(p => <button key={p.id} type="button" className={`gift-recipient-chip ${recipient?.id === p.id ? 'chosen' : ''}`} aria-label={`${p.name}${p.bot ? ' (Bot)' : ''} alıcı seç`} aria-pressed={recipient?.id === p.id} disabled={pending} onClick={() => {
          setTarget(p.id);
          onTargetChange?.(p.id);
        }}>
     <span className="gift-recipient-portrait"><Avatar name={p.name} photo={p.avatar} size={44} color={COLOR_DEFS[p.seat]?.color || '#bca575'} />{recipient?.id === p.id && <i><Icon name="check" size={9} /></i>}</span><b>{p.name}</b>{p.bot && <small>Bot</small>}
    </button>)}
    {!opponents.length && <p className="gift-no-recipient">Uygun rakip yok.</p>}
   </div>
   <div className="gift-catalog">{GIFTS.map(g => <button key={g.id} type="button" className={`gift-card ${giftId === g.id ? 'selected' : ''} ${g.price > coins ? 'unaffordable' : ''}`} disabled={pending} aria-pressed={giftId === g.id} aria-label={`${g.name}, ${g.price} jeton`} onClick={() => setGiftId(g.id)}>
    {giftId === g.id && <span className="gift-check"><Icon name="check" size={12} /></span>}<img src={`/gifts/${g.id}.webp`} alt="" draggable="false" /><b>{g.name}</b><span className="gift-price"><Icon name="coins" size={12} />{g.price}</span>
   </button>)}</div>
   <div className="gift-footer">
    <p className="gift-status" role="status">{!online ? 'Bağlantı bekleniyor. Altının harcanmadı.' : !recipient ? 'Bir rakip seç.' : coins < gift.price ? 'Bu hediye için yeterli jetonın yok.' : ''}</p>
    <div className="gift-confirmation"><div className="gift-selection"><img src={`/gifts/${gift.id}.webp`} alt="" /><div><b>{gift.name}<span> · {gift.price} jeton</span></b><small>Alıcı +{Math.floor(gift.price / 2)} jeton · Kalan: <strong>{Math.max(0, coins - gift.price)} jeton</strong></small></div></div>
    <button type="button" className="gift-send" disabled={pending || !online || !recipient || coins < gift.price} onClick={() => onSend(gift.id, recipient.id)} title={recipient ? `${recipient.name} için ${gift.name} gönder` : undefined}>{pending ? 'Gönderiliyor…' : <><span>{sendLabel}</span><Icon name="arrow" size={16} /></>}</button></div>
   </div>
  </section>
 </div>, document.body);
}
export function GiftFlight({
  event,
  onDone
}) {
  const el = useRef(null),
    [arrival, setArrival] = useState(false),
    done = useRef(onDone);
  done.current = onDone;
  const gift = giftById(event.giftId);
  const [position] = useState(() => {
    const to = document.querySelector(`[data-gift-seat="${event.toSeat}"]`)?.getBoundingClientRect();
    const from = document.querySelector(`[data-gift-seat="${event.fromSeat}"]`)?.getBoundingClientRect();
    const trigger = document.querySelector('.ludora-social-gift')?.getBoundingClientRect();
    const source = event.mine ? event.origin ? {
      x: event.origin.x,
      y: event.origin.y,
      width: 0,
      height: 0
    } : trigger || from : from;
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    return {
      sx: clamp(source ? source.x + source.width / 2 : innerWidth / 2, 40, innerWidth - 40),
      sy: clamp(source ? source.y + source.height / 2 : innerHeight * .7, 60, innerHeight - 80),
      tx: clamp(to ? to.x + to.width / 2 : innerWidth / 2, 60, innerWidth - 60),
      ty: clamp(to ? to.y + to.height / 2 : 90, 70, innerHeight - 100)
    };
  });
  useEffect(() => {
    if (!gift) {
      done.current(event.id);
      return;
    }
    const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const {
      sx,
      sy,
      tx,
      ty
    } = position;
    const anim = el.current.animate([{
      transform: `translate(${sx - 40}px,${sy - 40}px) scale(.45) rotate(-14deg)`,
      opacity: 0
    }, {
      transform: `translate(${sx - 40}px,${sy - 70}px) scale(1) rotate(-8deg)`,
      opacity: 1,
      offset: .15
    }, {
      transform: `translate(${(sx + tx) / 2 - 40}px,${Math.min(sy, ty) - 90}px) scale(1.15) rotate(8deg)`,
      opacity: 1,
      offset: .55
    }, {
      transform: `translate(${tx - 40}px,${ty - 40}px) scale(.8) rotate(0deg)`,
      opacity: 1
    }], {
      duration: reduced ? 100 : 1150,
      easing: 'cubic-bezier(.22,.65,.35,1)',
      fill: 'forwards'
    });
    anim.onfinish = () => setArrival(true);
    const timer = setTimeout(() => done.current(event.id), reduced ? 1300 : 2900);
    return () => {
      clearTimeout(timer);
      anim.cancel();
    };
  }, [event.id]);
  if (!gift) return null;
  return createPortal(<div className={`gift-fx gift-fx-${gift.effect}`} aria-hidden="true">
  <div ref={el} className={`gift-flying ${arrival ? 'landed' : ''}`}><img src={`/gifts/${gift.id}.webp`} alt="" /><i /><i /><i /></div>
  {arrival && <div className="gift-arrival" style={{
      left: position.tx,
      top: position.ty
    }}><span className="gift-impact" />{Array.from({
        length: 12
      }, (_, i) => <i className="gift-particle" key={i} style={{
        '--angle': `${i * 30}deg`,
        '--distance': `${35 + i % 3 * 12}px`,
        '--delay': `${i % 3 * 45}ms`
      }} />)}<div className="gift-caption">{event.toName}<small>{gift.name} · {event.fromName}</small></div></div>}
 </div>, document.body);
}
