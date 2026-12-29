import { PawnState, PlayerColor } from './types';
export const TILE_SIZE = 1.0;
export const BOARD_TOP_Y = 0.24;
export const TRACK_COORDS: [number, number][] = [[6, 13], [6, 12], [6, 11], [6, 10], [6, 9], [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8], [0, 7], [0, 6], [1, 6], [2, 6], [3, 6], [4, 6], [5, 6], [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0], [7, 0], [8, 0], [8, 1], [8, 2], [8, 3], [8, 4], [8, 5], [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6], [14, 7], [14, 8], [13, 8], [12, 8], [11, 8], [10, 8], [9, 8], [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14], [7, 14], [6, 14]];
export const PLAYER_START_INDEX: Record<PlayerColor, number> = {
  red: 0,
  blue: 13,
  yellow: 26,
  green: 39
};
export const SAFE_TRACK_INDICES = new Set<number>([0, 8, 13, 21, 26, 34, 39, 47]);
export const STAR_ONLY_INDICES = new Set<number>([8, 21, 34, 47]);
export const HOME_COLUMN_COORDS: Record<PlayerColor, [number, number][]> = {
  red: [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
  blue: [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
  yellow: [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
  green: [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]]
};
export const YARD_SLOT_GRID: Record<PlayerColor, [number, number][]> = {
  red: [[1.65, 10.65], [3.35, 10.65], [1.65, 12.35], [3.35, 12.35]],
  blue: [[1.65, 1.65], [3.35, 1.65], [1.65, 3.35], [3.35, 3.35]],
  yellow: [[10.65, 1.65], [12.35, 1.65], [10.65, 3.35], [12.35, 3.35]],
  green: [[10.65, 10.65], [12.35, 10.65], [10.65, 12.35], [12.35, 12.35]]
};
export const HOME_SHRINE_GRID: Record<PlayerColor, [number, number][]> = {
  red: [[6.55, 8.05], [7.0, 8.12], [7.45, 8.05], [7.0, 7.62]],
  blue: [[5.95, 6.55], [5.88, 7.0], [5.95, 7.45], [6.38, 7.0]],
  yellow: [[6.55, 5.95], [7.0, 5.88], [7.45, 5.95], [7.0, 6.38]],
  green: [[8.05, 6.55], [8.12, 7.0], [8.05, 7.45], [7.62, 7.0]]
};
export const PLAYER_CORNER_GRID: Record<PlayerColor, [number, number]> = {
  red: [2.5, 11.5],
  blue: [2.5, 2.5],
  yellow: [11.5, 2.5],
  green: [11.5, 11.5]
};
export function gridToWorld(gx: number, gz: number): {
  x: number;
  z: number;
} {
  return {
    x: (gx - 7) * TILE_SIZE,
    z: (gz - 7) * TILE_SIZE
  };
}
export function getTrackIndex(color: PlayerColor, progress: number): number | null {
  if (progress < 0 || progress > 50) return null;
  return (PLAYER_START_INDEX[color] + progress) % 52;
}
export function getProgressWorldCenter(color: PlayerColor, progress: number, slotIndex: number): {
  x: number;
  y: number;
  z: number;
} {
  if (progress < 0) {
    const [gx, gz] = YARD_SLOT_GRID[color][slotIndex];
    const p = gridToWorld(gx, gz);
    return {
      x: p.x,
      y: BOARD_TOP_Y + 0.08,
      z: p.z
    };
  }
  if (progress <= 50) {
    const idx = (PLAYER_START_INDEX[color] + progress) % 52;
    const [gx, gz] = TRACK_COORDS[idx];
    const p = gridToWorld(gx, gz);
    return {
      x: p.x,
      y: BOARD_TOP_Y,
      z: p.z
    };
  }
  if (progress <= 55) {
    const [gx, gz] = HOME_COLUMN_COORDS[color][progress - 51];
    const p = gridToWorld(gx, gz);
    return {
      x: p.x,
      y: BOARD_TOP_Y + 0.02,
      z: p.z
    };
  }
  const [gx, gz] = HOME_SHRINE_GRID[color][slotIndex];
  const p = gridToWorld(gx, gz);
  return {
    x: p.x,
    y: BOARD_TOP_Y + 0.14,
    z: p.z
  };
}
export function getPawnRestTransform(pawn: PawnState, allPawns: PawnState[]): {
  x: number;
  y: number;
  z: number;
  scale: number;
} {
  const base = getProgressWorldCenter(pawn.color, pawn.progress, pawn.slotIndex);
  if (pawn.progress < 0) {
    return {
      ...base,
      scale: 1.0
    };
  }
  if (pawn.progress >= 56) {
    return {
      ...base,
      scale: 0.78
    };
  }
  const trackIdx = getTrackIndex(pawn.color, pawn.progress);
  const peers = allPawns.filter(other => {
    if (other.progress < 0 || other.progress >= 56) return false;
    if (trackIdx !== null) {
      return getTrackIndex(other.color, other.progress) === trackIdx;
    }
    return other.color === pawn.color && other.progress === pawn.progress;
  });
  if (peers.length <= 1) {
    return {
      ...base,
      scale: 1.0
    };
  }
  const orderIdx = peers.findIndex(p => p.id === pawn.id);
  const spread = peers.length === 2 ? 0.21 : 0.23;
  const angle = orderIdx / peers.length * Math.PI * 2 + Math.PI * 0.25;
  return {
    x: base.x + Math.cos(angle) * spread,
    y: base.y,
    z: base.z + Math.sin(angle) * spread,
    scale: peers.length === 2 ? 0.86 : 0.76
  };
}
