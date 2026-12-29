import { BotDifficulty, HighScoreEntry, PawnSkinId, PersistentProfile } from './types';
const STORAGE_KEY = 'kraliyet_ludo_3d_profile_v1';
const DEFAULT_HIGH_SCORES: HighScoreEntry[] = [{
  id: 'seed-1',
  score: 4250,
  rank: 1,
  captures: 6,
  gifts: 5,
  difficulty: 'master',
  botCount: 3,
  dateLabel: 'Salon Rekoru',
  isSeed: true
}, {
  id: 'seed-2',
  score: 3180,
  rank: 1,
  captures: 4,
  gifts: 3,
  difficulty: 'normal',
  botCount: 3,
  dateLabel: 'Salon Rekoru',
  isSeed: true
}, {
  id: 'seed-3',
  score: 2150,
  rank: 2,
  captures: 2,
  gifts: 2,
  difficulty: 'easy',
  botCount: 3,
  dateLabel: 'Salon Rekoru',
  isSeed: true
}];
export function createDefaultProfile(): PersistentProfile {
  return {
    coins: 0,
    unlockedSkins: ['royal_marble'],
    selectedSkin: 'royal_marble',
    giftMeter: 0,
    pendingChests: 0,
    welcomeGiftClaimed: false,
    totalWins: 0,
    totalCaptures: 0,
    totalGiftsOpened: 0,
    highScores: [...DEFAULT_HIGH_SCORES]
  };
}
export function loadProfile(): PersistentProfile {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultProfile();
    const parsed = JSON.parse(raw) as Partial<PersistentProfile>;
    const defaults = createDefaultProfile();
    return {
      ...defaults,
      ...parsed,
      unlockedSkins: Array.isArray(parsed.unlockedSkins) && parsed.unlockedSkins.length > 0 ? parsed.unlockedSkins as PawnSkinId[] : defaults.unlockedSkins,
      highScores: Array.isArray(parsed.highScores) && parsed.highScores.length > 0 ? parsed.highScores : defaults.highScores
    };
  } catch {
    return createDefaultProfile();
  }
}
export function saveProfile(profile: PersistentProfile): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {}
}
export function recordHighScore(profile: PersistentProfile, entry: {
  score: number;
  rank: number;
  captures: number;
  gifts: number;
  difficulty: BotDifficulty;
  botCount: number;
}): {
  nextProfile: PersistentProfile;
  isNewRecord: boolean;
} {
  const previousBest = profile.highScores.reduce((max, h) => Math.max(max, h.score), 0);
  const isNewRecord = entry.score > previousBest;
  const now = new Date();
  const dateLabel = now.toLocaleDateString('tr-TR', {
    day: '2-digit',
    month: 'short'
  });
  const newItem: HighScoreEntry = {
    id: `run-${Date.now()}`,
    score: entry.score,
    rank: entry.rank,
    captures: entry.captures,
    gifts: entry.gifts,
    difficulty: entry.difficulty,
    botCount: entry.botCount,
    dateLabel,
    isSeed: false
  };
  const merged = [...profile.highScores, newItem].sort((a, b) => b.score - a.score).slice(0, 8);
  const nextProfile: PersistentProfile = {
    ...profile,
    highScores: merged
  };
  saveProfile(nextProfile);
  return {
    nextProfile,
    isNewRecord
  };
}
