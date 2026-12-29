let ctx = null;
let enabled = true;
let unlocked = false;
try {
  enabled = localStorage.getItem('sahzar_sound') !== 'off';
} catch {}
if (typeof window !== 'undefined') {
  const unlock = () => {
    unlocked = true;
    try {
      if (ctx && ctx.state === 'suspended') ctx.resume();
    } catch {}
  };
  window.addEventListener('pointerdown', unlock, {
    passive: true
  });
  window.addEventListener('touchstart', unlock, {
    passive: true
  });
  window.addEventListener('keydown', unlock);
}
function ac() {
  if (!enabled || !unlocked) return null;
  try {
    if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}
function tone({
  freq = 440,
  to = freq,
  dur = 0.12,
  type = 'sine',
  gain = 0.07,
  delay = 0,
  attack = 0.008
}) {
  const c = ac();
  if (!c) return;
  const t0 = c.currentTime + delay;
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (to !== freq) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(gain, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g);
  g.connect(c.destination);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}
function noise({
  dur = 0.16,
  gain = 0.045,
  delay = 0
}) {
  const c = ac();
  if (!c) return;
  const len = Math.floor(c.sampleRate * dur);
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = c.createBufferSource();
  src.buffer = buf;
  const f = c.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = 1500;
  f.Q.value = 0.8;
  const g = c.createGain();
  g.gain.setValueAtTime(gain, c.currentTime + delay);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
  src.connect(f);
  f.connect(g);
  g.connect(c.destination);
  src.start(c.currentTime + delay);
}
export const sound = {
  get enabled() {
    return enabled;
  },
  toggle() {
    enabled = !enabled;
    try {
      localStorage.setItem('sahzar_sound', enabled ? 'on' : 'off');
    } catch {}
    if (enabled) sound.click();
    return enabled;
  },
  click() {
    tone({
      freq: 620,
      to: 880,
      dur: 0.07,
      type: 'triangle',
      gain: 0.035
    });
  },
  back() {
    tone({
      freq: 420,
      to: 280,
      dur: 0.09,
      type: 'sine',
      gain: 0.03
    });
  },
  roll() {
    for (let i = 0; i < 5; i++) noise({
      dur: 0.05,
      gain: 0.05,
      delay: i * 0.075
    });
  },
  move() {
    tone({
      freq: 520,
      to: 700,
      dur: 0.075,
      type: 'triangle',
      gain: 0.04
    });
  },
  hop(i = 0) {
    tone({
      freq: 460 + i % 5 * 55,
      dur: 0.045,
      type: 'sine',
      gain: 0.022
    });
  },
  six() {
    [660, 880, 1100].forEach((f, i) => tone({
      freq: f,
      dur: 0.13,
      type: 'triangle',
      gain: 0.05,
      delay: i * 0.07
    }));
  },
  capture() {
    noise({
      dur: 0.22,
      gain: 0.07
    });
    tone({
      freq: 260,
      to: 90,
      dur: 0.28,
      type: 'sawtooth',
      gain: 0.05
    });
  },
  home() {
    [523, 659, 784].forEach((f, i) => tone({
      freq: f,
      dur: 0.2,
      gain: 0.045,
      delay: i * 0.08
    }));
  },
  coin() {
    [880, 1320, 1760].forEach((f, i) => tone({
      freq: f,
      dur: 0.11,
      type: 'sine',
      gain: 0.04,
      delay: i * 0.06
    }));
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone({
      freq: f,
      dur: 0.42,
      type: 'triangle',
      gain: 0.055,
      delay: i * 0.12
    }));
  },
  lose() {
    [392, 330, 262].forEach((f, i) => tone({
      freq: f,
      dur: 0.3,
      type: 'sine',
      gain: 0.04,
      delay: i * 0.13
    }));
  },
  turn() {
    tone({
      freq: 700,
      to: 940,
      dur: 0.1,
      type: 'sine',
      gain: 0.028
    });
  },
  join() {
    [440, 587].forEach((f, i) => tone({
      freq: f,
      dur: 0.14,
      gain: 0.035,
      delay: i * 0.08
    }));
  }
};
