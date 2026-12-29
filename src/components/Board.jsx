import React, { memo, useLayoutEffect, useRef, lazy, Suspense } from 'react';
import { finishPosition } from '../lib/finish-layout.js';
import { COLOR_DEFS as PLAYER_DEFS, SIX_DEFS, CELL, maxProgress } from '../../server/game.js';
const ReferenceBoard = lazy(() => import('./ReferenceBoard.jsx'));
const Board3D = lazy(() => import('./Board3D.jsx'));
const C = CELL;
const S = C * 15;
const pos = n => `${(n + 0.5) / 15 * 100}%`;
const BRASS = '#c6a063';
export const Pawn = memo(function Pawn({
  colorKey = 'red'
}) {
  return <img className="pawn-svg pawn-refined" src={`/pawn-modern-${colorKey}.webp`} alt="" draggable="false" />;
});
function TokenLayer({
  tokens,
  movable,
  onTokenClick,
  containerRef
}) {
  useLayoutEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    root.querySelectorAll('[data-token]').forEach(el => {
      el.style.removeProperty('--ix');
      el.style.removeProperty('--iy');
      el.classList.remove('is-walking');
      delete el.dataset.walking;
    });
  }, [tokens, containerRef]);
  return <div className="token-layer">
      {tokens.filter(t => !t.finished).map(t => {
      const p = PLAYER_DEFS[t.seat];
      const canMove = movable.includes(t.key);
      return <button key={t.key} data-token={t.key} type="button" aria-label={`${p.name} piyon ${t.token + 1}${t.finished ? " · eve ulaştı" : ""}`} className={`token ${canMove ? 'is-movable' : ''} ${t.finished ? 'is-finished' : ''} ${t.stacked ? 'is-stacked' : ''} ${t.inYard ? 'in-yard' : ''}`} style={{
        '--gx': (t.x + (t.ox || 0)).toFixed(3),
        '--gy': (t.y + (t.oy || 0)).toFixed(3),
        '--pc': p.color,
        '--pl': p.light,
        '--pd': p.dark,
        zIndex: t.z || 1
      }} disabled={!canMove} onClick={() => canMove && onTokenClick?.(t.token)}>
            <span className="token-shadow" />
            <span className="token-ring" />
            <Pawn colorKey={p.key} />
            {t.finished && <span className="token-crown" />}
          </button>;
    })}
    </div>;
}
function LegacyBoard({
  activeSeat = 0,
  tokens,
  movable = [],
  onTokenClick,
  fx = [],
  tokenCount = 4,
  containerRef,
  centerContent,
  players = []
}) {
  const localRef = useRef(null);
  const ref = containerRef || localRef;
  const six = players.length > 4;
  const variant = six ? players.length === 5 ? '5' : '6' : tokenCount === 2 ? 2 : 4;
  const boardAsset = six ? `board-six-arm-${variant}` : `board-modern-${variant}`;
  const yard = activeSeat >= 0 ? (six ? SIX_DEFS : PLAYER_DEFS)[activeSeat]?.yardRect : null;
  const activeStyle = yard ? {
    left: `${(yard[0] * C + 7) / S * 100}%`,
    top: `${(yard[1] * C + 7) / S * 100}%`,
    width: `${(yard[2] * C - 14) / S * 100}%`,
    height: `${(yard[3] * C - 14) / S * 100}%`
  } : null;
  return <div className={`board-holder ${six ? 'six-board' : ''}`}>
      <div className="board-mat" />
      <div className="board-frame" ref={ref}>
        <span className="frame-corner fc-tl"><i /></span>
        <span className="frame-corner fc-tr"><i /></span>
        <span className="frame-corner fc-bl"><i /></span>
        <span className="frame-corner fc-br"><i /></span>
        <span className="frame-plate">LUDORA · ROYAL LUDO</span>
        <div className="board-wrap">
          <img className="board-img" src={`/${six ? boardAsset : 'board-reference-' + (tokenCount === 2 ? 2 : 4)}.webp?v=play-v5`} alt="Ludo tahtası" draggable="false" onError={e => {
          const el = e.currentTarget;
          if (!el.dataset.fallback) {
            el.dataset.fallback = '1';
            el.src = `/${boardAsset}.jpg`;
          }
        }} />
          {<Suspense fallback={null}><Board3D tokens={tokens} movable={movable} containerRef={ref} variant={six ? players.length : tokenCount === 2 ? 2 : 4} /></Suspense>}
          {!six && activeStyle && <span className="yard-active" style={activeStyle} />}
          {six && SIX_DEFS[activeSeat] && <span className="six-yard-active" style={{
          '--yard-color': SIX_DEFS[activeSeat].color,
          clipPath: `polygon(${SIX_DEFS[activeSeat].yardTriangle.map(([x, y]) => `${(x + .5) / 15 * 100}% ${(y + .5) / 15 * 100}%`).join(',')})`
        }} />}
          
          <TokenLayer tokens={tokens} movable={movable} onTokenClick={onTokenClick} containerRef={ref} />
          <div className="completed-layer" aria-label="Eve ulaşan piyonlar">
            {players.map((player, seat) => {
            if (player.out) return null;
            const completed = player.tokens.map((progress, i) => progress === maxProgress(players.length) ? i : -1).filter(i => i >= 0);
            if (!completed.length) return null;
            const def = PLAYER_DEFS[seat];
            return completed.map(i => {
              const {
                cx,
                cy
              } = finishPosition(seat, i, tokenCount, players.length);
              return <span key={`${seat}:${i}`} className="center-finished-piece" data-finished={`${seat}:${i}`} style={{
                left: `${cx / 15 * 100}%`,
                top: `${cy / 15 * 100}%`
              }} aria-label={`${def.name} piyon ${i + 1} · eve ulaştı`}>
                  <Pawn colorKey={def.key} />
                </span>;
            });
          })}
          </div>
          {centerContent}
          <div className="fx-layer">
            {fx.map(f => <div key={f.id} className={`fx fx-${f.type}`} style={{
            left: pos(f.x),
            top: pos(f.y),
            '--fc': f.color || BRASS
          }}>
                <span /><span /><span />
              </div>)}
          </div>
        </div>
      </div>
    </div>;
}
export default function Board(props) {
  return props.players.length > 4 || props.game?.boardVersion !== 'reference-zip-v1' ? <LegacyBoard {...props} /> : <Suspense fallback={<div className="zip-loading">3D tahta hazırlanıyor…</div>}><ReferenceBoard {...props} /></Suspense>;
}
