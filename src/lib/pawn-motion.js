export const PAWN_LEAN = .58;
export const PAWN_STEP_MS = 145;
export function samplePawnStep(motion, now, reduced = false) {
  const u = Math.max(0, Math.min(1, (now - motion.start) / motion.duration));
  const ease = u * u * (3 - 2 * u);
  const arc = reduced ? 0 : Math.sin(Math.PI * u);
  return {
    x: motion.fromX + (motion.toX - motion.fromX) * ease,
    y: motion.fromY + (motion.toY - motion.fromY) * ease,
    hop: motion.walk ? arc * .24 : 0,
    rock: motion.walk && !reduced ? Math.sin(2 * Math.PI * u) * .045 : 0,
    landing: motion.walk && !reduced && u > .72 ? Math.sin((u - .72) / .28 * Math.PI) * .035 : 0,
    done: u >= 1
  };
}
