export const REACTIONS = Object.freeze(['happy', 'cool', 'laugh', 'heart']);
export function createReactionHandler() {
  return function reaction(meta, msg) {
    const room = meta.room,
      s = room?.state,
      kind = msg.kind;
    if (!meta.authed || !meta.user || !room?.started || room.over || s?.status !== 'playing' || !REACTIONS.includes(kind)) return false;
    const player = s.players.find(p => p.id === meta.user.id && !p.bot && !p.out && p.online !== false);
    if (!player) return false;
    const at = Date.now();
    if (at - (meta.lastReactionAt || 0) < 900) return false;
    meta.lastReactionAt = at;
    this.broadcast(room, {
      type: 'reaction',
      id: `reaction_${player.id}_${at}`,
      code: room.code,
      userId: player.id,
      seat: player.seat,
      kind,
      at
    });
    return true;
  };
}
