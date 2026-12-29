import React, { useEffect, useRef, useState } from 'react';
import { LudoEngine } from '../reference-game/ludoEngine';
function ViewIcon({
  type
}) {
  const shapes = {
    reset: <><path d="M4 9a8 8 0 1 1 0 6M4 4v5h5" /></>,
    expand: <path d="M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5" />,
    collapse: <path d="M4 9h5V4m11 5h-5V4M9 20v-5H4m11 5v-5h5" />,
    top: <><path d="m12 3 9 5-9 5-9-5 9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" /></>
  };
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[type]}</svg>;
}
export default function ReferenceBoard({
  game,
  movable,
  onTokenClick,
  onRoll,
  canRoll,
  rollSeq,
  displayDice,
  containerRef
}) {
  const host = useRef(null),
    engine = useRef(null),
    latest = useRef(null);
  const [error, setError] = useState(''),
    [zoom, setZoom] = useState(100),
    [expanded, setExpanded] = useState(false),
    [top, setTop] = useState(false),
    [ready, setReady] = useState(false);
  latest.current = {
    game,
    movable,
    rollSeq,
    dice: displayDice,
    canRoll,
    canMove: movable.length > 0,
    onTokenClick,
    onRoll
  };
  useEffect(() => {
    let e,
      alive = true;
    try {
      e = new LudoEngine(host.current, () => {}, {
        actions: {
          roll: () => latest.current.onRoll(),
          move: i => latest.current.onTokenClick(i)
        },
        state: latest.current
      });
      engine.current = e;
      e.ready.then(() => {
        if (alive) setReady(true);
      }).catch(() => {
        if (alive) setError('3D tahta hazırlanamadı. Lütfen yeniden deneyin.');
      });
    } catch (err) {
      setError('3D tahta açılamadı. WebGL destekli bir tarayıcıyla tekrar deneyin.');
      console.error(err);
    }
    const sync = setInterval(() => {
      if (e && alive) {
        const value = e.getBoardZoom();
        setZoom(prev => prev === value ? prev : value);
      }
    }, 400);
    return () => {
      alive = false;
      clearInterval(sync);
      engine.current = null;
      e?.dispose();
    };
  }, []);
  useEffect(() => {
    engine.current?.receiveNetwork(latest.current);
  }, [game, movable, rollSeq, canRoll, displayDice]);
  useEffect(() => {
    if (!expanded) return;
    const close = e => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        setExpanded(false);
      }
    };
    const prior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', close, true);
    return () => {
      document.body.style.overflow = prior;
      window.removeEventListener('keydown', close, true);
    };
  }, [expanded]);
  const changeZoom = d => {
    if (engine.current) setZoom(engine.current.zoomBoard(d));
  };
  const reset = () => {
    engine.current?.resetCamera();
    setZoom(100);
  };
  return <div className={`zip-board-shell ${expanded ? 'is-expanded' : ''} ${ready ? 'is-ready' : 'is-preparing'}`} ref={containerRef}>
   <div className="zip-board-canvas" ref={host} />{!ready && !error && <div className="zip-preparing" role="status"><i /><span>Tahta hazırlanıyor…</span></div>}{error && <div role="alert" className="zip-board-error">{error}</div>}
   <div className="zip-view-tools" role="toolbar" aria-label="Tahta görünümü">
    <div className="zip-tool-group"><button type="button" onClick={() => changeZoom(-1)} disabled={zoom <= 65} aria-label="Tahtayı uzaklaştır" title="Uzaklaştır">−</button><output aria-label="Yakınlaştırma oranı">{zoom}%</output><button type="button" onClick={() => changeZoom(1)} disabled={zoom >= 143} aria-label="Tahtayı yakınlaştır" title="Yakınlaştır">+</button></div>
    <div className="zip-tool-group"><button type="button" onClick={() => {
          const next = !top;
          setTop(next);
          engine.current?.setBoardView(next);
          setZoom(100);
        }} aria-pressed={top} aria-label={top ? 'Üç boyutlu görünüm' : 'Üstten görünüm'} title={top ? '3D görünüm' : 'Üstten görünüm'}><ViewIcon type="top" /></button><button type="button" onClick={reset} aria-label="Kamerayı sıfırla" title="Kamerayı sıfırla"><ViewIcon type="reset" /></button><button type="button" onClick={() => setExpanded(v => !v)} aria-expanded={expanded} aria-label={expanded ? 'Normal görünüme dön' : 'Tahtayı geniş aç'} title={expanded ? 'Küçült' : 'Geniş aç'}><ViewIcon type={expanded ? 'collapse' : 'expand'} /></button></div>
   </div>
   <span className="zip-board-hint">{expanded ? 'Geniş görünüm · ' : 'Sürükle: çevir · '}İki parmak: yakınlaştır{canRoll ? ' · Sıra sende: zara dokun' : ''}</span>
   {expanded && <div className="zip-expanded-status"><i style={{
        background: ['#3698ff', '#ffbd34', '#56d332', '#ef253c'][game.turn]
      }} />{game.players[game.turn]?.name}{canRoll && <button type="button" onClick={onRoll}>Zar at</button>}{movable.map(k => <button type="button" key={k} onClick={() => onTokenClick(Number(k.split(':')[1]))}>Piyon {Number(k.split(':')[1]) + 1}</button>)}</div>}
   <div className="zip-board-accessible">{game.players.flatMap(p => p.tokens.map((_, i) => <button key={`${p.seat}:${i}`} disabled={!movable.includes(`${p.seat}:${i}`)} onClick={() => onTokenClick(i)} aria-label={`${p.name} piyon ${i + 1}`} />))}</div>
 </div>;
}
