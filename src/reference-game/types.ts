export type PlayerColor = 'red' | 'blue' | 'yellow' | 'green';
export type BotDifficulty = 'easy' | 'normal' | 'master';
export type GamePhase = 'menu' | 'playing' | 'paused' | 'gameover';
export type TurnSubPhase = 'waiting_roll' | 'rolling_dice' | 'selecting_pawn' | 'animating_move' | 'bot_thinking';
export type CameraPreset = 'royal' | 'top' | 'action';
export type PawnSkinId = 'royal_marble' | 'crystal_gem' | 'imperial_gold' | 'neon_galaxy' | 'ottoman_emerald';
export type GiftPowerUpId = 'golden_dice' | 'shield' | 'turbo' | 'freeze';
export type GiftTier = 'emerald' | 'sapphire' | 'gold' | 'legendary';
export type ThrowGiftId = 'rose' | 'crown' | 'confetti' | 'coffee' | 'lightning';
export type SigilId = 'crown' | 'compass' | 'crest' | 'lion';
export type MarkId = 'crown' | 'compass' | 'crest' | 'lion' | 'dice' | 'shield' | 'rocket' | 'frost' | 'rose' | 'coffee' | 'confetti' | 'bolt' | 'coin' | 'gift' | 'gem' | 'home' | 'pawn' | 'trophy' | 'chest' | 'swords' | 'spark';
export interface PawnSkinMeta {
  id: PawnSkinId;
  name: string;
  subtitle: string;
  rarity: 'Klasik' | 'Nadir' | 'Epik' | 'Efsanevi';
  previewGradient: string;
  price: number;
}
export const PAWN_SKINS: PawnSkinMeta[] = [{
  id: 'royal_marble',
  name: 'Kraliyet Mermeri',
  subtitle: 'Parlak lake gövde ve fırçalanmış altın taç',
  rarity: 'Klasik',
  previewGradient: 'from-rose-500 via-amber-400 to-rose-700',
  price: 0
}, {
  id: 'crystal_gem',
  name: 'Kristal Elmas',
  subtitle: 'Işıl ışıl yontulmuş kristal prizma ve iç parıltı',
  rarity: 'Nadir',
  previewGradient: 'from-cyan-300 via-sky-500 to-indigo-700',
  price: 350
}, {
  id: 'imperial_gold',
  name: 'Altın İmparator',
  subtitle: '24 ayar som altın gövde ve yakut taç işlemeleri',
  rarity: 'Epik',
  previewGradient: 'from-amber-200 via-yellow-500 to-amber-800',
  price: 550
}, {
  id: 'ottoman_emerald',
  name: 'Saray Zümrüdü',
  subtitle: 'Osmanlı saray çinisi parlaklığı ve çift altın bilezik',
  rarity: 'Epik',
  previewGradient: 'from-emerald-300 via-teal-500 to-emerald-900',
  price: 650
}, {
  id: 'neon_galaxy',
  name: 'Kozmik Galaksi',
  subtitle: 'Obsidyen çekirdek ve dönen yıldız halkası',
  rarity: 'Efsanevi',
  previewGradient: 'from-fuchsia-400 via-violet-600 to-cyan-400',
  price: 900
}];
export interface PowerUpMeta {
  id: GiftPowerUpId;
  name: string;
  shortName: string;
  description: string;
  mark: MarkId;
  accent: string;
}
export const POWER_UP_CATALOG: Record<GiftPowerUpId, PowerUpMeta> = {
  golden_dice: {
    id: 'golden_dice',
    name: 'Altın Zar',
    shortName: 'Altın 6',
    description: 'Bir sonraki zar atışında garantili 6 gelir!',
    mark: 'dice',
    accent: 'from-amber-400 to-yellow-600'
  },
  shield: {
    id: 'shield',
    name: 'Kraliyet Kalkanı',
    shortName: 'Kalkan',
    description: 'En öndeki piyonunu 2 tur boyunca yakalanmaktan korur.',
    mark: 'shield',
    accent: 'from-sky-400 to-blue-600'
  },
  turbo: {
    id: 'turbo',
    name: 'Roket İtici',
    shortName: 'Turbo +3',
    description: 'Zarına ekstra +3 adım turbo hız ekler!',
    mark: 'rocket',
    accent: 'from-orange-400 to-rose-600'
  },
  freeze: {
    id: 'freeze',
    name: 'Buz Fırtınası',
    shortName: 'Dondur',
    description: 'En öndeki rakip botun bir sonraki turunu dondurur.',
    mark: 'frost',
    accent: 'from-cyan-300 to-indigo-500'
  }
};
export interface ThrowGiftMeta {
  id: ThrowGiftId;
  name: string;
  shortName: string;
  mark: MarkId;
  cost: number;
  bonusScore: number;
  colorHex: number;
  botReactions: string[];
}
export const THROW_GIFTS: ThrowGiftMeta[] = [{
  id: 'rose',
  name: 'Kraliyet Gülü',
  shortName: 'Gül',
  mark: 'rose',
  cost: 25,
  bonusScore: 40,
  colorHex: 0xf43f5e,
  botReactions: ['Çok naziksin!', 'Vay be, teşekkürler!', 'Gül için sağ ol!']
}, {
  id: 'coffee',
  name: 'Türk Kahvesi',
  shortName: 'Kahve',
  mark: 'coffee',
  cost: 35,
  bonusScore: 55,
  colorHex: 0xd97706,
  botReactions: ['Kırk yıl hatırı var!', 'Eline sağlık!', 'Tam vaktinde!']
}, {
  id: 'confetti',
  name: 'Konfeti Bombası',
  shortName: 'Konfeti',
  mark: 'confetti',
  cost: 50,
  bonusScore: 80,
  colorHex: 0xa855f7,
  botReactions: ['Parti başladı!', 'Şov yapıyorsun!', 'Harika hareket!']
}, {
  id: 'crown',
  name: 'Altın Taç',
  shortName: 'Taç',
  mark: 'crown',
  cost: 75,
  bonusScore: 120,
  colorHex: 0xfbbf24,
  botReactions: ['Saygılar kral!', 'Tahtı hak ettin!', 'İnanılmaz!']
}, {
  id: 'lightning',
  name: 'Şaka Şimşeği',
  shortName: 'Şimşek',
  mark: 'bolt',
  cost: 60,
  bonusScore: 90,
  colorHex: 0x38bdf8,
  botReactions: ['Eyvah çarpıldım!', 'Bekle sen, sıram gelsin!', 'Ah! Güzel atış!']
}];
export interface PlayerConfig {
  color: PlayerColor;
  name: string;
  avatar: SigilId;
  isBot: boolean;
  active: boolean;
  hex: number;
  cssHex: string;
  darkHex: number;
  lightCss: string;
}
export interface PawnState {
  id: string;
  color: PlayerColor;
  slotIndex: number;
  progress: number;
  shieldTurns: number;
}
export interface BoardGiftState {
  id: string;
  trackIndex: number;
  tier: GiftTier;
}
export interface LegalMoveOption {
  pawnId: string;
  slotIndex: number;
  fromProgress: number;
  toProgress: number;
  willCapture: boolean;
  willCollectGift: boolean;
  willReachHome: boolean;
  willEnterSafe: boolean;
  isDeploy: boolean;
}
export interface PlayerHudState {
  color: PlayerColor;
  name: string;
  avatar: SigilId;
  isBot: boolean;
  active: boolean;
  finishedCount: number;
  captures: number;
  giftsCollected: number;
  score: number;
  frozenTurns: number;
  finishRank: number | null;
  speechBubble: string | null;
}
export interface GiftBannerEvent {
  id: number;
  collectorName: string;
  isHuman: boolean;
  title: string;
  subtitle: string;
  mark: MarkId;
  tier: GiftTier;
}
export interface FloatingScorePopup {
  id: number;
  screenX: number;
  screenY: number;
  text: string;
  accent: 'gold' | 'crimson' | 'emerald' | 'cyan';
  mark?: MarkId;
}
export interface HighScoreEntry {
  id: string;
  score: number;
  rank: number;
  captures: number;
  gifts: number;
  difficulty: BotDifficulty;
  botCount: number;
  dateLabel: string;
  isSeed?: boolean;
}
export interface PersistentProfile {
  coins: number;
  unlockedSkins: PawnSkinId[];
  selectedSkin: PawnSkinId;
  giftMeter: number;
  pendingChests: number;
  welcomeGiftClaimed: boolean;
  totalWins: number;
  totalCaptures: number;
  totalGiftsOpened: number;
  highScores: HighScoreEntry[];
}
export interface HudSnapshot {
  phase: GamePhase;
  subPhase: TurnSubPhase;
  currentTurnColor: PlayerColor;
  diceValue: number;
  effectiveDiceSteps: number;
  bonusRollPending: boolean;
  consecutiveSixes: number;
  players: PlayerHudState[];
  legalMoves: LegalMoveOption[];
  selectedMoveIndex: number;
  humanScore: number;
  comboCount: number;
  inventory: Record<GiftPowerUpId, number>;
  armedGoldenDice: boolean;
  armedTurbo: boolean;
  cameraPreset: CameraPreset;
  muted: boolean;
  autoMoveSingle: boolean;
  botCount: number;
  difficulty: BotDifficulty;
  giftBanner: GiftBannerEvent | null;
  floatingPopups: FloatingScorePopup[];
  profile: PersistentProfile;
  matchStats: {
    turns: number;
    humanRank: number | null;
    isNewHighScore: boolean;
    earnedCoins: number;
  };
}
export const PLAYER_META: Record<PlayerColor, Omit<PlayerConfig, 'active' | 'isBot'>> = {
  red: {
    color: 'red',
    name: 'Sen',
    avatar: 'crown',
    hex: 0xe11d48,
    cssHex: '#e11d48',
    darkHex: 0x881337,
    lightCss: '#fda4af'
  },
  blue: {
    color: 'blue',
    name: 'Kaptan Emir',
    avatar: 'compass',
    hex: 0x2563eb,
    cssHex: '#2563eb',
    darkHex: 0x1e3a8a,
    lightCss: '#93c5fd'
  },
  yellow: {
    color: 'yellow',
    name: 'Prenses Leyla',
    avatar: 'crest',
    hex: 0xf59e0b,
    cssHex: '#f59e0b',
    darkHex: 0x92400e,
    lightCss: '#fde68a'
  },
  green: {
    color: 'green',
    name: 'Usta Kaan',
    avatar: 'lion',
    hex: 0x10b981,
    cssHex: '#10b981',
    darkHex: 0x065f46,
    lightCss: '#6ee7b7'
  }
};
export const COLOR_ORDER: PlayerColor[] = ['red', 'blue', 'yellow', 'green'];
