export const SIX_UNIT = .76;
const H = 1.5 * SIX_UNIT;
export const SIX_INNER_EDGE = H * Math.sqrt(3);
export const SIX_INNER = SIX_INNER_EDGE + SIX_UNIT / 2;
export const SIX_OUTER = SIX_INNER + SIX_UNIT * 5;
export const armPoint = (seat, r, t = 0) => {
  const a = -Math.PI / 2 + seat * Math.PI / 3;
  return [7 + Math.cos(a) * r - Math.sin(a) * t, 7 + Math.sin(a) * r + Math.cos(a) * t];
};
export const SIX_TRACK = Array.from({
  length: 6
}, (_, s) => [...Array.from({
  length: 6
}, (_, k) => armPoint(s, SIX_INNER + k * SIX_UNIT, -SIX_UNIT)), armPoint(s, SIX_OUTER), ...Array.from({
  length: 6
}, (_, k) => armPoint(s, SIX_OUTER - k * SIX_UNIT, SIX_UNIT))]).flat();
export const SIX_YARDS = Array.from({
  length: 6
}, (_, s) => [armPoint(s, SIX_INNER_EDGE, H), armPoint(s, SIX_OUTER + SIX_UNIT / 2, H), armPoint((s + 1) % 6, SIX_OUTER + SIX_UNIT / 2, -H)]);
const mix = (pts, w) => [0, 1].map(axis => pts.reduce((sum, p, i) => sum + p[axis] * w[i], 0));
export function sixDefinitions(colors) {
  return colors.map((p, s) => {
    const triangle = SIX_YARDS[s];
    const yard = [[.50, .25, .25], [.23, .56, .21], [.23, .21, .56], [.15, .425, .425]].map(w => mix(triangle, w));
    return {
      ...p,
      start: s * 13 + 7,
      yard,
      yard2: [yard[0], yard[3]],
      yardTriangle: triangle,
      home: Array.from({
        length: 6
      }, (_, k) => armPoint(s, SIX_OUTER - (k + 1) * SIX_UNIT))
    };
  });
}
