import React, { memo, useEffect, useRef, useState } from 'react';
import { DICE_ROLL_MS } from '../../server/game.js';
const PIPS = {
  1: [[50, 50]],
  2: [[28, 28], [72, 72]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[28, 26], [72, 26], [28, 50], [72, 50], [28, 74], [72, 74]]
};
const FACES = [[1, 'front'], [6, 'back'], [3, 'right'], [4, 'left'], [2, 'top'], [5, 'bottom']];
const ROT = {
  1: {
    x: 0,
    y: 0
  },
  2: {
    x: -90,
    y: 0
  },
  3: {
    x: 0,
    y: -90
  },
  4: {
    x: 0,
    y: 90
  },
  5: {
    x: 90,
    y: 0
  },
  6: {
    x: 0,
    y: -180
  }
};
function nextAngle(current, target) {
  const full = current + 360 * 3;
  const remainder = (full % 360 + 360) % 360;
  return full + ((target - remainder + 540) % 360 - 180);
}
export default memo(function Dice({
  value = 1,
  rollSeq = 0,
  size = 44,
  dim = false
}) {
  const face = Math.max(1, Math.min(6, Number(value) || 1));
  const initial = ROT[face];
  const [rot, setRot] = useState(initial);
  const rotation = useRef(initial);
  const lastSeq = useRef(rollSeq);
  const [rolling, setRolling] = useState(false);
  useEffect(() => {
    if (rollSeq === lastSeq.current) return;
    lastSeq.current = rollSeq;
    const target = ROT[face];
    const next = {
      x: nextAngle(rotation.current.x, target.x),
      y: nextAngle(rotation.current.y, target.y)
    };
    rotation.current = next;
    setRot(next);
    setRolling(true);
    const timer = setTimeout(() => setRolling(false), DICE_ROLL_MS);
    return () => clearTimeout(timer);
  }, [rollSeq, face]);
  const busy = rolling || rollSeq !== lastSeq.current;
  return <div className={`dice-scene dice-three-d ${busy ? 'is-rolling' : ''} ${dim ? 'is-dim' : ''}`} style={{
    '--ds': `${size}px`,
    '--half': `${size / 2}px`,
    '--roll-ms': `${DICE_ROLL_MS}ms`
  }} role="img" aria-label={busy ? 'Zar atılıyor' : `Zar: ${face}`} aria-busy={busy} data-result={face}>
    <div className="dice-shadow" />
    <div className="dice-tilt"><div className="dice-bounce"><div className="dice-cube" style={{
          transform: `rotateX(${rot.x}deg) rotateY(${rot.y}deg)`
        }}>
      {FACES.map(([number, cls]) => <div key={cls} className={`dice-face face-${cls}`} data-face={number}>
        <span className="dice-face-gloss" />
        {PIPS[number].map(([x, y], i) => <span key={i} className={`pip ${number === 1 ? 'pip-single' : ''}`} style={{
              left: `${x}%`,
              top: `${y}%`
            }} />)}
      </div>)}
    </div></div></div>
    <div className="dice-landing" />
  </div>;
});
