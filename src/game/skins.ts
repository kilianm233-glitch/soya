import { PlayerSkinId } from './types';

export interface PlayerSkinDef {
  id: PlayerSkinId;
  nameUz: string;
  descUz: string;
  priceCoins: number;
  coatTop: string;
  coatMid: string;
  coatBot: string;
  collar: string;
  scarf: string;
  pants: string;
  shoes: string;
  shoeSole: string;
  skin: string;
  skinShade: string;
  hair: string;
  eyeIris: string;
  backpack?: string;
  accent?: string;
}

export const PLAYER_SKINS: PlayerSkinDef[] = [
  {
    id: 'classic',
    nameUz: 'Oddiy Sayohatchi',
    descUz: "Moviy kurtka va iliq sharfli sayohatchi",
    priceCoins: 0,
    coatTop: '#2563eb',
    coatMid: '#1d4ed8',
    coatBot: '#1e3a8a',
    collar: '#93c5fd',
    scarf: '#f59e0b',
    pants: '#334155',
    shoes: '#78350f',
    shoeSole: '#e2e8f0',
    skin: '#f4c7a1',
    skinShade: '#dca47c',
    hair: '#3b2417',
    eyeIris: '#1e293b',
    accent: '#60a5fa',
  },
  {
    id: 'crimson',
    nameUz: 'Olovrang Qahramon',
    descUz: "Qizil sport kurtkasi va oq krossovkalar",
    priceCoins: 5,
    coatTop: '#ef4444',
    coatMid: '#dc2626',
    coatBot: '#991b1b',
    collar: '#fecaca',
    scarf: '#facc15',
    pants: '#1e293b',
    shoes: '#f8fafc',
    shoeSole: '#dc2626',
    skin: '#f6cca8',
    skinShade: '#dda67e',
    hair: '#18181b',
    eyeIris: '#27272a',
    accent: '#fca5a5',
  },
  {
    id: 'forest',
    nameUz: "O'rmon Rengeri",
    descUz: "Yashil safar kiyimi va sayohat ryukzagi",
    priceCoins: 10,
    coatTop: '#10b981',
    coatMid: '#059669',
    coatBot: '#065f46',
    collar: '#a7f3d0',
    scarf: '#fb923c',
    pants: '#57534e',
    shoes: '#451a03',
    shoeSole: '#d6d3d1',
    skin: '#f1c29a',
    skinShade: '#d59f75',
    hair: '#6b3416',
    eyeIris: '#14532d',
    backpack: '#92400e',
    accent: '#6ee7b7',
  },
  {
    id: 'sunlight',
    nameUz: 'Quyosh Ritsari',
    descUz: "Oltin-sariq kurtka va havorang sharf",
    priceCoins: 15,
    coatTop: '#f59e0b',
    coatMid: '#d97706',
    coatBot: '#b45309',
    collar: '#fde68a',
    scarf: '#0ea5e9',
    pants: '#374151',
    shoes: '#dc2626',
    shoeSole: '#fef3c7',
    skin: '#f7d1b0',
    skinShade: '#e0ad86',
    hair: '#a16207',
    eyeIris: '#0369a1',
    accent: '#fcd34d',
  },
  {
    id: 'ocean',
    nameUz: 'Moviy Shamol',
    descUz: "Turkuaz shamolovka va yorqin etiklar",
    priceCoins: 22,
    coatTop: '#06b6d4',
    coatMid: '#0891b2',
    coatBot: '#155e75',
    collar: '#cffafe',
    scarf: '#f43f5e',
    pants: '#475569',
    shoes: '#ea580c',
    shoeSole: '#f8fafc',
    skin: '#eec098',
    skinShade: '#d19d74',
    hair: '#0f172a',
    eyeIris: '#0f766e',
    backpack: '#1e293b',
    accent: '#67e8f9',
  },
  {
    id: 'royal',
    nameUz: 'Zafar Shohzoda',
    descUz: "Binafsha-oltin libos va shohona sharf",
    priceCoins: 30,
    coatTop: '#8b5cf6',
    coatMid: '#7c3aed',
    coatBot: '#4c1d95',
    collar: '#fde047',
    scarf: '#e11d48',
    pants: '#1e1b4b',
    shoes: '#ca8a04',
    shoeSole: '#fef08a',
    skin: '#f5caa5',
    skinShade: '#d9a47d',
    hair: '#e2e8f0',
    eyeIris: '#4c1d95',
    backpack: '#a855f7',
    accent: '#fde047',
  },
];

export function getSkinDef(skinId: PlayerSkinId): PlayerSkinDef {
  return PLAYER_SKINS.find((s) => s.id === skinId) || PLAYER_SKINS[0];
}
