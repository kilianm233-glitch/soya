import {
  BackgroundGiant,
  BackgroundGiantKind,
  BackgroundMotif,
  BearTrap,
  Checkpoint,
  CollapseBridge,
  ColossalMonsterKind,
  Crusher,
  DifficultyMode,
  DimensionTheme,
  ElectricPool,
  ExitStyle,
  FlickerLight,
  Gate,
  Ladder,
  Lever,
  LightShaft,
  MonsterCategory,
  MonsterVariant,
  MovingPlatform,
  PathwayGiant,
  Pendulum,
  PressurePlate,
  PropStructure,
  PushBox,
  PushObjectKind,
  QuestZone,
  RealmProfile,
  RelicItem,
  RockPickup,
  SawBlade,
  ShadowSpot,
  ShadowSpotStyle,
  SlopeRamp,
  SolidBlock,
  SpikePit,
} from './types';

function pickPushProp(
  rng: () => number,
  safeLevel: number,
  seg: number,
  preferHeavy = false
): { kind: PushObjectKind; material: 'wood' | 'iron'; w: number; h: number; labelUz: string } {
  const pool: { kind: PushObjectKind; material: 'wood' | 'iron'; w: number; h: number; labelUz: string }[] = preferHeavy
    ? [
        { kind: 'mine_cart', material: 'iron', w: 66, h: 48, labelUz: 'Temir arava' },
        { kind: 'stone_boulder', material: 'iron', w: 54, h: 52, labelUz: 'Bahaybat tosh' },
        { kind: 'corpse_cage', material: 'iron', w: 54, h: 54, labelUz: 'Temir qafas' },
        { kind: 'spike_weight', material: 'iron', w: 52, h: 52, labelUz: "Og'ir yuk" },
        { kind: 'iron_crate', material: 'iron', w: 52, h: 52, labelUz: 'Temir quti' },
      ]
    : [
        { kind: 'mine_cart', material: 'iron', w: 66, h: 48, labelUz: 'Arava' },
        { kind: 'log_roller', material: 'wood', w: 58, h: 46, labelUz: "Dumaloq g'o'la" },
        { kind: 'stone_boulder', material: 'iron', w: 52, h: 50, labelUz: 'Katta tosh' },
        { kind: 'corpse_cage', material: 'iron', w: 54, h: 52, labelUz: 'Temir qafas' },
        { kind: 'wood_crate', material: 'wood', w: 50, h: 48, labelUz: "Yog'och quti" },
        { kind: 'spike_weight', material: 'iron', w: 50, h: 50, labelUz: 'Yuk bloki' },
        { kind: 'iron_crate', material: 'iron', w: 52, h: 52, labelUz: 'Temir quti' },
      ];
  const idx = (safeLevel * 3 + seg * 2 + Math.floor(rng() * pool.length)) % pool.length;
  return pool[idx];
}

export const TOTAL_LEVELS = 500;

export const BG_GIANT_KINDS: BackgroundGiantKind[] = [
  'eldritch_spider',
  'ribbed_titan',
  'horned_stag_horror',
  'sky_wyrm',
  'colossal_rex',
  'sauropod_phantom',
  'multi_limbed_crawler',
  'winged_nightmare',
  'centipede_arch',
  'watcher_monolith',
];

export const REALM_PROFILES: Record<DifficultyMode, RealmProfile> = {
  Easy: {
    mode: 'Easy',
    realmNameUz: 'Tumanli Soyalar Olamı',
    descUz: 'Sovuq zulmat · Sekin mahluqlar · Keng soyalar',
    skyTint: [1, 2, 4],
    fogTint: [0, 0, 0],
    rimColor: 'rgba(190, 210, 232, 0.28)',
    eyeAccent: '#f2f7ff',
    darknessDelta: -0.015,
    fogStrength: 0,
    speedMult: 0.78,
    pauseMult: 1.32,
    detectMult: 0.85,
    trapMult: 0.82,
  },
  Normal: {
    mode: 'Normal',
    realmNameUz: "O'lik O'rmon va Xarobalar",
    descUz: 'Qop-qora zulmat · Fonar nuri · Muvozanatli dahshat',
    skyTint: [0, 0, 0],
    fogTint: [0, 0, 0],
    rimColor: 'rgba(205, 215, 228, 0.24)',
    eyeAccent: '#ffffff',
    darknessDelta: 0,
    fogStrength: 0,
    speedMult: 1.0,
    pauseMult: 1.0,
    detectMult: 1.0,
    trapMult: 1.0,
  },
  Hard: {
    mode: 'Hard',
    realmNameUz: 'Qonli Kabus Jarligi',
    descUz: 'Zulmat qa’ri · Qonli ko‘zlar · Tajovuzkor yirtqichlar',
    skyTint: [2, 0, 0],
    fogTint: [0, 0, 0],
    rimColor: 'rgba(230, 180, 185, 0.24)',
    eyeAccent: '#ffdbdb',
    darknessDelta: 0.015,
    fogStrength: 0,
    speedMult: 1.24,
    pauseMult: 0.68,
    detectMult: 1.22,
    trapMult: 1.24,
  },
};

export const LIGHT_REALM_PROFILES: Record<DifficultyMode, { realmNameUz: string; descUz: string }> = {
  Easy: {
    realmNameUz: "Quyoshli O'tloq Vodiy",
    descUz: 'Moviy osmon · Qushlar sayrashi · Tinch sayohat',
  },
  Normal: {
    realmNameUz: "Oltin Tog' va Yashil Bog'lar",
    descUz: "Charog'on kun · Go'zal manzaralar · Tabiat olami",
  },
  Hard: {
    realmNameUz: 'Baland Qoyalar va Shamolli Dovon',
    descUz: "Keng cho'qqilar · Tezkor hayvonlar · Qiziqarli sinov",
  },
};

export const LIGHT_DIMENSION_NAMES: Record<string, string> = {
  foggy_woods: "Qushlar sayragan yashil o'rmon",
  industrial_ruins: "Qadimiy tosh ko'prikli shaharcha",
  spider_caverns: 'Salqin sharshara va gullagan dara',
  underwater_abyss: "Shaffof moviy ko'l sohili",
  nightmare_realm: 'Kamalakli bulutlar vodiysi',
  shattered_catacombs: "Oltin quyoshli tog' yo'lagi",
  ashen_wasteland: 'Issiq qumli oltin dasht',
  eldritch_spire: "Osmonbo'yi yashil cho'qqi",
};

export function getLightRealmInfo(mode: DifficultyMode): { realmNameUz: string; descUz: string } {
  return LIGHT_REALM_PROFILES[mode];
}

export function getLightDimensionName(dimensionId: string): string {
  return LIGHT_DIMENSION_NAMES[dimensionId] || "Quyoshli yashil vodiy";
}

export interface GeneratedLevel {
  levelNumber: number;
  difficulty: DifficultyMode;
  realm: RealmProfile;
  dimension: DimensionTheme;
  isBossLevel: boolean;
  worldWidth: number;
  worldHeight: number;
  spawnX: number;
  spawnY: number;
  exitX: number;
  exitY: number;
  exitStyle: ExitStyle;
  solids: SolidBlock[];
  slopes: SlopeRamp[];
  ladders: Ladder[];
  crushers: Crusher[];
  electricPools: ElectricPool[];
  bridges: CollapseBridge[];
  boxes: PushBox[];
  traps: BearTrap[];
  spikes: SpikePit[];
  platforms: MovingPlatform[];
  saws: SawBlade[];
  pendulums: Pendulum[];
  levers: Lever[];
  plates: PressurePlate[];
  gates: Gate[];
  shadows: ShadowSpot[];
  flickerLights: FlickerLight[];
  relics: RelicItem[];
  rocks: RockPickup[];
  backgroundGiants: BackgroundGiant[];
  pathwayGiants: PathwayGiant[];
  checkpoints: Checkpoint[];
  questZones: QuestZone[];
  lightShafts: LightShaft[];
  structures: PropStructure[];
}

const DIMENSIONS: DimensionTheme[] = [
  {
    id: 'foggy_woods',
    nameUz: "La'natlangan qorong'i o'rmon",
    skyTop: [6, 9, 13],
    skyMid: [20, 25, 32],
    skyBot: [6, 8, 11],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'dust',
    darknessAlpha: 0.838,
  },
  {
    id: 'industrial_ruins',
    nameUz: 'Tashlandiq zavod xarobalari',
    skyTop: [7, 8, 11],
    skyMid: [22, 23, 28],
    skyBot: [6, 6, 9],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'ash',
    darknessAlpha: 0.844,
  },
  {
    id: 'spider_caverns',
    nameUz: "Bahaybat o'rgimchak g'ori",
    skyTop: [5, 6, 10],
    skyMid: [18, 20, 28],
    skyBot: [5, 5, 8],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'spores',
    darknessAlpha: 0.85,
  },
  {
    id: 'underwater_abyss',
    nameUz: 'Tubsiz suv osti jarligi',
    skyTop: [5, 9, 15],
    skyMid: [15, 24, 35],
    skyBot: [5, 8, 12],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'bubbles',
    darknessAlpha: 0.844,
  },
  {
    id: 'nightmare_realm',
    nameUz: 'Soyalar kabus olami',
    skyTop: [6, 6, 10],
    skyMid: [19, 19, 27],
    skyBot: [5, 5, 7],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'static',
    darknessAlpha: 0.855,
  },
  {
    id: 'shattered_catacombs',
    nameUz: 'Vayron yerosti yo‘llari',
    skyTop: [7, 7, 9],
    skyMid: [21, 21, 25],
    skyBot: [6, 6, 8],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'dust',
    darknessAlpha: 0.844,
  },
  {
    id: 'ashen_wasteland',
    nameUz: "Kul bosgan o'lik cho'l",
    skyTop: [8, 8, 11],
    skyMid: [24, 24, 29],
    skyBot: [7, 7, 9],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'ash',
    darknessAlpha: 0.835,
  },
  {
    id: 'eldritch_spire',
    nameUz: "Noma'lum zulmat minorasi",
    skyTop: [5, 6, 10],
    skyMid: [18, 20, 28],
    skyBot: [5, 5, 8],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    particleType: 'static',
    darknessAlpha: 0.858,
  },
];

interface MonsterTemplate {
  kind: ColossalMonsterKind;
  category: MonsterCategory;
  nameUz: string;
  bossNameUz: string;
  width: number;
  height: number;
  reachHeight: number;
}

const MONSTER_ROSTER: MonsterTemplate[] = [
  { kind: 'titan_giant', category: 'giant', nameUz: 'Ulkan zulmat devi', bossNameUz: 'Qadimgi Titan Dev', width: 140, height: 320, reachHeight: 165 },
  { kind: 'bone_colossus', category: 'giant', nameUz: 'Ulkan suyak dev', bossNameUz: 'Suyak Imperatori', width: 125, height: 300, reachHeight: 158 },
  { kind: 'armored_juggernaut', category: 'giant', nameUz: 'Zirhli temir dev', bossNameUz: 'Temir Qo‘rg‘on Devi', width: 155, height: 295, reachHeight: 155 },
  { kind: 'giant_spider', category: 'insect', nameUz: "Bahaybat o'rgimchak", bossNameUz: "O'rgimchaklar Qirolichasi", width: 154, height: 205, reachHeight: 132 },
  { kind: 'towering_centipede', category: 'insect', nameUz: 'Ulkan qirqoyoq', bossNameUz: 'Zulmat Qirqoyog‘i', width: 285, height: 160, reachHeight: 118 },
  { kind: 'giant_scorpion', category: 'insect', nameUz: 'Dahshatli ulkan chayon', bossNameUz: 'Zaharli Chayon Shohi', width: 210, height: 215, reachHeight: 142 },
  { kind: 'winged_locust', category: 'insect', nameUz: 'Qanotli chigirtka mahluq', bossNameUz: 'Qanotli Vabo Qiroli', width: 190, height: 210, reachHeight: 148 },
  { kind: 'mantis_horror', category: 'insect', nameUz: 'Tig‘li beshiktervatar', bossNameUz: 'Qilichli Hasharot Bossi', width: 160, height: 240, reachHeight: 146 },
  { kind: 'shadow_wolf', category: 'animal', nameUz: "Dahshatli soya bo'risi", bossNameUz: "Qonxo'r Soya Bo'risi", width: 175, height: 185, reachHeight: 126 },
  { kind: 'abyssal_bear', category: 'animal', nameUz: 'Ulkan zulmat ayig‘i', bossNameUz: 'Tubsizlik Ayiq Yirtqichi', width: 195, height: 225, reachHeight: 144 },
  { kind: 'colossal_serpent', category: 'animal', nameUz: 'Bahaybat qora ilon', bossNameUz: 'Zulmat Ajdar Iloni', width: 310, height: 165, reachHeight: 122 },
  { kind: 'abyssal_leviathan', category: 'animal', nameUz: 'Tubsizlik leviafani', bossNameUz: 'Tubsizlik Hukmdori', width: 295, height: 180, reachHeight: 138 },
  { kind: 'shadow_trex', category: 'dinosaur', nameUz: 'Bahaybat T-Rex dinozavri', bossNameUz: 'Qadimgi Tirannozavr Boss', width: 245, height: 275, reachHeight: 158 },
  { kind: 'raptor_alpha', category: 'dinosaur', nameUz: 'Yirtqich velotsiraptor', bossNameUz: 'Qora Raptor Sardori', width: 195, height: 185, reachHeight: 128 },
  { kind: 'spined_spinosaurus', category: 'dinosaur', nameUz: 'Tikanli spinozavr', bossNameUz: 'Zulmat Spinozavri', width: 265, height: 260, reachHeight: 156 },
  { kind: 'armored_ankylo', category: 'dinosaur', nameUz: 'Zirhli ankilozavr', bossNameUz: 'Temir Ankilozavr', width: 220, height: 175, reachHeight: 120 },
  { kind: 'eldritch_eye_horror', category: 'eldritch', nameUz: "Ko'zli kabus", bossNameUz: 'Kabuslar Ko‘zi', width: 180, height: 225, reachHeight: 148 },
];

function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clampByte(v: number): number {
  return Math.max(0, Math.min(255, Math.round(v)));
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

function applyRealmToDimension(base: DimensionTheme, realm: RealmProfile, level: number): DimensionTheme {
  const [sr, sg, sb] = realm.skyTint;
  const darkStep = Math.min(0.012, (level - 1) * 0.0005);
  return {
    ...base,
    skyTop: [clampByte(base.skyTop[0] + sr), clampByte(base.skyTop[1] + sg), clampByte(base.skyTop[2] + sb)],
    skyMid: [clampByte(base.skyMid[0] + sr), clampByte(base.skyMid[1] + sg), clampByte(base.skyMid[2] + sb)],
    skyBot: [clampByte(base.skyBot[0] + sr), clampByte(base.skyBot[1] + sg), clampByte(base.skyBot[2] + sb)],
    fogColor: '0, 0, 0',
    fogAlpha: 0,
    darknessAlpha: Math.max(0.81, Math.min(0.88, base.darknessAlpha + realm.darknessDelta + darkStep)),
  };
}

function createVariant(rng: () => number, level: number, realm: RealmProfile, isBoss: boolean): MonsterVariant {
  const gaits: MonsterVariant['gaitStyle'][] = ['stalk', 'lunge', 'prowl', 'heavy'];
  const tailModes: MonsterVariant['tailMode'][] = ['none', 'whip', 'stinger', 'club', 'tentacles'];
  const headStyles: MonsterVariant['headStyle'][] = ['standard', 'crowned', 'splitjaw', 'antlered', 'proboscis'];
  const horrorEyePalette =
    realm.mode === 'Hard'
      ? ['#ff2a2a', '#ff5940', '#ffd8d8', '#ff8585', '#ff1454']
      : realm.mode === 'Easy'
        ? ['#e6f2ff', '#ffffff', '#ffd6a5', '#ff8888', '#cfe8ff']
        : ['#ffffff', '#ffe6c7', '#ff6464', '#d9ecff', '#ff9e7d'];
  const tailRoll = rng();
  const tailMode: MonsterVariant['tailMode'] =
    tailRoll < 0.2 && !isBoss ? 'none' : tailModes[1 + Math.floor(rng() * (tailModes.length - 1))];
  return {
    spineCount: 4 + Math.floor(rng() * 7) + (isBoss ? 3 : 0),
    hornLength: 14 + Math.floor(rng() * 34) + Math.min(26, Math.floor(level / 16)),
    eyeCount: 2 + Math.floor(rng() * 7) + (isBoss ? 3 : 0),
    eyeColor: horrorEyePalette[Math.floor(rng() * horrorEyePalette.length)] || realm.eyeAccent,
    gaitStyle: gaits[Math.floor(rng() * gaits.length)],
    crestSeed: rng(),
    extraLimbs: rng() < 0.25 && !isBoss ? 0 : 1 + Math.floor(rng() * 4),
    wingSpan: rng() < (isBoss ? 0.55 : 0.34) ? 55 + Math.floor(rng() * 75) : 0,
    tailMode,
    headStyle: headStyles[Math.floor(rng() * headStyles.length)],
    auraTendrils: rng() < 0.22 ? 0 : 2 + Math.floor(rng() * 6),
    bodyWidthMult: 0.86 + rng() * 0.32,
    bodyHeightMult: 0.88 + rng() * 0.3,
  };
}

function buildInfiniteMonsterName(
  template: MonsterTemplate,
  variant: MonsterVariant,
  rng: () => number,
  isBoss: boolean
): string {
  const prefixes = [
    'Zulmat',
    "Qonxo'r",
    'Suyakli',
    'Soyaviy',
    'Tubsizlik',
    'Kabus',
    'Zaharli',
    'Temir-tish',
    'Dahshatli',
    'Qarg‘ishli',
    'Yirtqich',
    'Ko‘zli',
    'Qora',
    'Jahannam',
  ];
  const traitTags: string[] = [];
  if (variant.wingSpan > 0) traitTags.push('Qanotli');
  if (variant.headStyle === 'antlered') traitTags.push('Shoxdor');
  else if (variant.headStyle === 'splitjaw') traitTags.push("Qo'shjag'li");
  else if (variant.headStyle === 'crowned') traitTags.push('Tojli');
  else if (variant.headStyle === 'proboscis') traitTags.push('Xartumli');
  if (variant.tailMode === 'stinger') traitTags.push('Nayzali');
  else if (variant.tailMode === 'tentacles') traitTags.push('Chirmoviqli');
  if (variant.extraLimbs >= 3) traitTags.push("Ko'poyoqli");
  else if (variant.eyeCount >= 6) traitTags.push("Ko'pko'z");

  const prefix = prefixes[Math.floor(rng() * prefixes.length)];
  const trait = traitTags.length > 0 ? traitTags[Math.floor(rng() * traitTags.length)] + ' ' : '';
  const base = isBoss ? template.bossNameUz : template.nameUz;
  return `${prefix} ${trait}${base}`;
}

export function generateProceduralLevel(
  levelNumber: number,
  difficulty: DifficultyMode
): GeneratedLevel {
  const safeLevel = Math.max(1, Math.min(TOTAL_LEVELS, levelNumber));
  const isBossLevel = safeLevel % 10 === 0;
  const isFinalBoss = safeLevel === TOTAL_LEVELS;
  const realm = REALM_PROFILES[difficulty];
  const rng = createRng(safeLevel * 7919 + 104729 + (difficulty === 'Hard' ? 313 : difficulty === 'Easy' ? 17 : 0));

  const dimIndex =
    safeLevel <= DIMENSIONS.length
      ? (safeLevel - 1) % DIMENSIONS.length
      : Math.floor((safeLevel - 1 + rng() * 3) % DIMENSIONS.length);
  const rawDim = isFinalBoss ? DIMENSIONS[7] : DIMENSIONS[dimIndex];
  const dimension = applyRealmToDimension(rawDim, realm, safeLevel);

  const earlyEase = safeLevel <= 5 ? 0.66 + (safeLevel - 1) * 0.06 : 1.0;
  const earlyRamp = Math.min(1, Math.max(0, safeLevel - 5) / 24);
  const midRamp = Math.min(1, Math.max(0, safeLevel - 5) / 140);
  const longRamp = Math.min(1, Math.max(0, safeLevel - 5) / 420);
  const escalation = earlyRamp * 0.35 + midRamp * 0.35 + longRamp * 0.3;

  const monsterSpeedMult = realm.speedMult * (1 + earlyRamp * 0.32 + midRamp * 0.34 + longRamp * 0.38);
  const monsterPauseMult = Math.max(0.24, realm.pauseMult * (1 - earlyRamp * 0.25 - midRamp * 0.22 - longRamp * 0.16));
  const monsterDetectMult = realm.detectMult * (1 + earlyRamp * 0.18 + midRamp * 0.18 + longRamp * 0.22);
  const trapSpeedMult = realm.trapMult * earlyEase * (1 + earlyRamp * 0.28 + midRamp * 0.32 + longRamp * 0.34);

  const hillScale = (difficulty === 'Easy' ? 0.74 : difficulty === 'Hard' ? 1.32 : 1.0) * (safeLevel <= 5 ? 0.74 + (safeLevel - 1) * 0.055 : 1.0);
  const chasmScale = (difficulty === 'Easy' ? 0.78 : difficulty === 'Hard' ? 1.28 : 1.0) * (safeLevel <= 5 ? 0.78 + (safeLevel - 1) * 0.045 : 1.0);
  const abyssRopeCount =
    difficulty === 'Easy'
      ? 1
      : difficulty === 'Normal'
        ? safeLevel >= 6
          ? 2
          : 1
        : safeLevel >= 6
          ? 3
          : safeLevel >= 4
            ? 2
            : 1;

  const solids: SolidBlock[] = [];
  const slopes: SlopeRamp[] = [];
  const ladders: Ladder[] = [];
  const crushers: Crusher[] = [];
  const electricPools: ElectricPool[] = [];
  const bridges: CollapseBridge[] = [];
  const boxes: PushBox[] = [];
  const traps: BearTrap[] = [];
  const spikes: SpikePit[] = [];
  const platforms: MovingPlatform[] = [];
  const saws: SawBlade[] = [];
  const pendulums: Pendulum[] = [];
  const levers: Lever[] = [];
  const plates: PressurePlate[] = [];
  const gates: Gate[] = [];
  const shadows: ShadowSpot[] = [];
  const flickerLights: FlickerLight[] = [];
  const relics: RelicItem[] = [];
  const rocks: RockPickup[] = [];
  const backgroundGiants: BackgroundGiant[] = [];
  const pathwayGiants: PathwayGiant[] = [];
  const checkpoints: Checkpoint[] = [];
  const questZones: QuestZone[] = [];
  const lightShafts: LightShaft[] = [];

  const BASE_GROUND_Y = 520;
  let curGroundY = BASE_GROUND_Y;
  const ABOVE_SHADOW_STYLES: ShadowSpotStyle[] = [
    'hollow',
    'bramble',
    'pillar',
    'crate_stack',
    'bone_rib',
    'iron_pipe',
    'hanging_shroud',
  ];
  const UNDERGROUND_SHADOW_STYLES: ShadowSpotStyle[] = ['dugout', 'crypt', 'grave_niche'];
  const FLOOR_STYLE: SolidBlock['style'] =
    dimension.id === 'industrial_ruins' || dimension.id === 'shattered_catacombs'
      ? 'stone'
      : 'earth';

  solids.push({ id: 'wall-left', x: -80, y: -450, w: 80, h: 1700, style: FLOOR_STYLE });

  solids.push({ id: 'spawn-ground', x: 0, y: curGroundY, w: 380, h: 650, style: FLOOR_STYLE });
  checkpoints.push({ id: 'cp-start', x: 110, y: curGroundY, reached: true });
  rocks.push({ id: 'rock-spawn', x: 255, y: curGroundY, collected: false });
  lightShafts.push({ x: 185, width: 120, angle: 0.11, intensity: 0.065 });

  let cursorX = 380;
  const regularSegments = isBossLevel
    ? safeLevel >= 30
      ? 4
      : 3
    : safeLevel <= 2
      ? 3
      : safeLevel <= 5
        ? 4
        : 5;

  // 19 completely distinct obstacle archetypes (including hilly valleys, lethal climb-down cliffs & swinging rope abyss)
  const allArchetypes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
  const prevLevelAnchor = (safeLevel - 1) % allArchetypes.length;
  const rotatedPool = [
    ...allArchetypes.slice(prevLevelAnchor),
    ...allArchetypes.slice(0, prevLevelAnchor),
  ];
  const shuffledObstacles = shuffleWithRng(rotatedPool, rng);

  // Category-per-round monster rotation for levels 6..500: Devlar -> Hayvonlar -> Dinozavrlar -> Mahluqlar
  const ROUND_FAMILIES: MonsterCategory[] = ['giant', 'animal', 'dinosaur', 'insect'];
  const roundFamily: MonsterCategory = ROUND_FAMILIES[(Math.max(6, safeLevel) - 6) % 4];
  const categoryRoster = MONSTER_ROSTER.filter((m) =>
    roundFamily === 'insect'
      ? m.category === 'insect' || m.category === 'eldritch'
      : m.category === roundFamily
  );
  const shuffledMonsters = shuffleWithRng(categoryRoster, rng);
  const maxMonstersThisLevel = safeLevel <= 5 ? 0 : isBossLevel ? 4 : 5;
  let spawnedRegularMonsters = 0;

  for (let seg = 0; seg < regularSegments; seg++) {
    // Dramatic difficulty-scaled sloped mountain climbs, deep sloped valleys, or bottomless rope-spanned chasms (zero bare vertical step walls!)
    if (seg > 0 || safeLevel >= 1) {
      const wantAbyssChasm = (seg === 1 && safeLevel >= 2) || rng() > 0.72;
      if (!wantAbyssChasm) {
        const slopeW = Math.round((205 + Math.floor(rng() * 120)) * (0.92 + hillScale * 0.14));
        const dirUp = curGroundY > 560 ? true : curGroundY < 330 ? false : rng() > 0.46;
        const baseDelta = 96 + Math.floor(rng() * 88) + Math.floor(escalation * 45);
        const delta = Math.round(baseDelta * hillScale) * (dirUp ? -1 : 1);
        const nextY = Math.max(195, Math.min(725, curGroundY + delta));
        if (Math.abs(nextY - curGroundY) >= 32) {
          slopes.push({
            id: `slope-pre-${seg}`,
            x1: cursorX,
            y1: curGroundY,
            x2: cursorX + slopeW,
            y2: nextY,
            style: FLOOR_STYLE,
          });
          solids.push({
            id: `slope-base-${seg}`,
            x: cursorX,
            y: Math.max(curGroundY, nextY) + 18,
            w: slopeW,
            h: 1100,
            style: FLOOR_STYLE,
          });
          if (rng() > 0.45) {
            rocks.push({
              id: `rock-slope-${seg}`,
              x: cursorX + Math.round(slopeW * 0.5),
              y: (curGroundY + nextY) * 0.5,
              collected: false,
            });
          }
          curGroundY = nextY;
          cursorX += slopeW;
        }
      } else {
        // Bottomless deep canyon chasm crossed via chained swinging ropes (scales with Easy/Normal/Hard & level!)
        const ropeCount = abyssRopeCount;
        const gapW = Math.round((185 + ropeCount * 115 + Math.floor(rng() * 40)) * chasmScale);
        const nextY = Math.max(220, Math.min(680, curGroundY + (rng() > 0.5 ? -36 : 36)));
        solids.push({ id: `abyss-pre-l-${seg}`, x: cursorX, y: curGroundY, w: 96, h: 1200, style: FLOOR_STYLE });
        const pitStart = cursorX + 96;
        for (let r = 0; r < ropeCount; r++) {
          const rx = pitStart + Math.round((gapW * (r + 1)) / (ropeCount + 1));
          const topBase = Math.min(curGroundY, nextY);
          ladders.push({
            id: `rope-abyss-pre-${seg}-${r}`,
            x: rx,
            yTop: topBase - 255,
            yBottom: Math.max(curGroundY, nextY) - 24,
            w: 36,
            kind: 'rope',
            angle: (r % 2 === 0 ? 1 : -1) * (0.14 + escalation * 0.08),
            angularVel: 0,
          });
        }
        solids.push({ id: `abyss-pre-r-${seg}`, x: pitStart + gapW, y: nextY, w: 96, h: 1200, style: FLOOR_STYLE });
        cursorX = pitStart + gapW + 96;
        curGroundY = nextY;
      }
    }

    const segY = curGroundY;
    let obsType = shuffledObstacles[seg % shuffledObstacles.length];
    if (safeLevel === 1 && seg === 0) obsType = 16;
    if (safeLevel === 1 && seg === 1) obsType = 0;
    if (safeLevel === 1 && seg === 2) obsType = 18;
    if (safeLevel === 2 && seg === 0) obsType = 2;
    if (safeLevel === 2 && seg === 1) obsType = 17;
    if (safeLevel === 3 && seg === 0) obsType = 11;
    if (safeLevel === 4 && seg === 0) obsType = 12;
    if (safeLevel === 5 && seg === 0) obsType = 9;

    // Per-segment geometric mutations so even the same archetype looks & plays differently across levels
    const mutWidth = Math.round((rng() - 0.5) * 70);
    const mutHeight = Math.round(rng() * 34);
    const mutSpeed = 0.88 + rng() * 0.34;
    const mirrorFlag = rng() > 0.5;

    // --- PART 1: NON-REPEATING OBSTACLE ARCHITECTURE (19 ARCHETYPES) ---
    if (obsType === 0) {
      // 0: Crate/Cart/Boulder vs Breakable & Pullable Spike Barricade + Sloped Mountain Ascent
      const stepH = Math.round((105 + Math.floor(rng() * 38)) * hillScale);
      const floorW = 410 + Math.max(0, mutWidth);
      const prop = pickPushProp(rng, safeLevel, seg);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: `Topshiriq: ${prop.labelUz} bilan tikanlarni buzing yoki tortib olib, qiyalikdan chiqing`,
        hintUz: `${prop.labelUz}ni tikanlarga suring (E) yoki tikan to‘siqning o‘zini E bilan tortib oling`,
      });
      solids.push({ id: `obs0-fl-${seg}`, x: cursorX, y: segY, w: floorW, h: 1100, style: FLOOR_STYLE });
      rocks.push({ id: `rock-obs0-${seg}`, x: cursorX + 46, y: segY, collected: false });
      boxes.push({
        id: `box-obs0-${seg}`,
        x: cursorX + 108 + Math.floor(rng() * 24),
        y: segY - prop.h,
        w: prop.w,
        h: prop.h,
        vx: 0,
        vy: 0,
        initialX: cursorX + 108,
        initialY: segY - prop.h,
        grounded: true,
        material: prop.material,
        kind: prop.kind,
        wheelAngle: 0,
        ridingPlatformId: null,
      });
      const spikeX = cursorX + 245;
      spikes.push({
        id: `spike-obs0-brk-${seg}`,
        x: spikeX,
        y: segY - 24,
        w: 62,
        h: 24,
        breakable: true,
        pullable: true,
        broken: false,
        initialX: spikeX,
      });
      cursorX += floorW;
      const topY = Math.max(210, segY - stepH);
      const rampW = Math.round(165 + hillScale * 40);
      slopes.push({ id: `obs0-ramp-${seg}`, x1: cursorX, y1: segY, x2: cursorX + rampW, y2: topY, style: FLOOR_STYLE });
      solids.push({ id: `obs0-rbase-${seg}`, x: cursorX, y: segY + 18, w: rampW, h: 1100, style: FLOOR_STYLE });
      solids.push({ id: `obs0-cl-${seg}`, x: cursorX + rampW, y: topY, w: 155, h: 1100, style: FLOOR_STYLE });
      if (seg === 0 || rng() > 0.55) {
        relics.push({ id: `relic-obs0-${seg}`, x: cursorX + rampW + 76, y: topY, collected: false, amount: 1 });
      }
      curGroundY = topY;
      cursorX += rampW + 155;
    } else if (obsType === 1) {
      // 1: Bottomless Deep Abyss Chasm + Horizontal moving ferry platform (+ overhead pendulum)
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Tubsiz jarlikdan platforma orqali o'ting",
        hintUz: 'Platforma yaqinlashishini kuting va sakrang',
      });
      solids.push({ id: `obs1-ld-${seg}`, x: cursorX, y: segY, w: 92, h: 1200, style: FLOOR_STYLE });
      cursorX += 92;
      const chasmW = Math.round((310 + Math.floor(rng() * 90)) * chasmScale);
      platforms.push({
        id: `plat-obs1-${seg}`,
        x: cursorX + 16,
        y: segY - (mirrorFlag ? 16 : 0),
        w: Math.max(82, 114 - Math.floor(escalation * 18) - (difficulty === 'Hard' ? 12 : 0)),
        h: 22,
        startX: cursorX + 16,
        startY: segY - (mirrorFlag ? 16 : 0),
        endX: cursorX + chasmW - 120,
        endY: segY - (mirrorFlag ? 16 : 0),
        speed: (0.76 + rng() * 0.34) * trapSpeedMult * mutSpeed,
        phase: rng() * Math.PI,
        dx: 0,
        dy: 0,
        active: true,
      });
      if (safeLevel >= 4) {
        pendulums.push({
          id: `pen-obs1-${seg}`,
          pivotX: cursorX + chasmW * 0.5,
          pivotY: segY - 355,
          length: 260,
          bobRadius: 21,
          maxAngle: 0.62,
          speed: 1.45 * trapSpeedMult,
          phase: rng() * Math.PI,
          currentAngle: 0,
          bobX: cursorX + chasmW * 0.5,
          bobY: segY - 95,
        });
      }
      cursorX += chasmW;
      solids.push({ id: `obs1-rd-${seg}`, x: cursorX, y: segY, w: 92, h: 1200, style: FLOOR_STYLE });
      cursorX += 92;
    } else if (obsType === 2) {
      // 2: Low ruin ceiling + Bear traps & Breakable/Pullable Spikes cleared by Cart/Boulder/Crate
      const trapCount = difficulty === 'Hard' ? 4 : safeLevel >= 6 ? 3 : 2;
      const floorW = 485 + trapCount * 28;
      const prop = pickPushProp(rng, safeLevel, seg + 1);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: `Topshiriq: ${prop.labelUz} yordamida qopqon va tikanlarni yoping`,
        hintUz: `${prop.labelUz}ni E bilan suring, tikan to‘siqni esa E bilan orqaga tortishingiz ham mumkin`,
      });
      solids.push({ id: `obs2-fl-${seg}`, x: cursorX, y: segY, w: floorW, h: 1100, style: FLOOR_STYLE });
      rocks.push({ id: `rock-obs2-${seg}`, x: cursorX + 38, y: segY, collected: false });
      boxes.push({
        id: `box-obs2-${seg}`,
        x: cursorX + 74,
        y: segY - prop.h,
        w: prop.w,
        h: prop.h,
        vx: 0,
        vy: 0,
        initialX: cursorX + 74,
        initialY: segY - prop.h,
        grounded: true,
        material: prop.material,
        kind: prop.kind,
        wheelAngle: 0,
        ridingPlatformId: null,
      });
      solids.push({ id: `obs2-ce-${seg}`, x: cursorX + 185, y: segY - 265, w: 220 + (trapCount - 2) * 48, h: 152, style: 'ruin' });
      for (let t = 0; t < trapCount; t++) {
        traps.push({
          id: `trap-obs2-${seg}-${t}`,
          x: cursorX + 195 + t * 56,
          y: segY,
          w: 40,
          h: 16,
          triggered: false,
          disarmedByBox: false,
          snapTimer: 0,
        });
      }
      const spX = cursorX + 205 + trapCount * 56;
      spikes.push({
        id: `spike-obs2-brk-${seg}`,
        x: spX,
        y: segY - 24,
        w: 56,
        h: 24,
        breakable: true,
        pullable: true,
        broken: false,
        initialX: spX,
      });
      cursorX += floorW;
    } else if (obsType === 3) {
      // 3: Swinging pendulum + Elevated ladder lever to open gate
      const ledgeH = 82 + mutHeight;
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: 'Topshiriq: Richagni tortib, temir darvozani oching',
        hintUz: 'Mayatnik ostidan o‘tib, yuqoridagi richagda E bosing',
      });
      solids.push({ id: `obs3-fl-${seg}`, x: cursorX, y: segY, w: 500, h: 480, style: 'stone' });
      pendulums.push({
        id: `pen-obs3-${seg}`,
        pivotX: cursorX + 145,
        pivotY: segY - 325,
        length: 278,
        bobRadius: 24,
        maxAngle: 0.72,
        speed: (1.6 + rng() * 0.4) * trapSpeedMult,
        phase: rng() * Math.PI,
        currentAngle: 0,
        bobX: cursorX + 145,
        bobY: segY - 47,
      });
      solids.push({ id: `obs3-pl-${seg}`, x: cursorX + 245, y: segY - ledgeH, w: 145, h: 24, style: 'wood' });
      ladders.push({ id: `lad-obs3-${seg}`, x: cursorX + 260, yTop: segY - ledgeH, yBottom: segY, w: 28, kind: 'ladder' });
      const gateId = `gate-obs3-${seg}`;
      levers.push({ id: `lever-obs3-${seg}`, x: cursorX + 332, y: segY - ledgeH, activated: false, targetIds: [gateId] });
      solids.push({ id: `obs3-ln-${seg}`, x: cursorX + 435, y: segY - 400, w: 46, h: 240, style: 'ruin' });
      gates.push({ id: gateId, x: cursorX + 444, y: segY - 160, w: 28, h: 160, openOffsetY: -155, currentOffsetY: 0, isOpen: false });
      cursorX += 500;
    } else if (obsType === 4) {
      // 4: Multi-axis spinning saw blades
      const floorW = 440 + Math.max(0, mutWidth);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Aylanuvchi arralardan o'ting",
        hintUz: 'Ritmik harakatni kuzatib sakrang yoki ostidan o‘ting',
      });
      solids.push({ id: `obs4-fl-${seg}`, x: cursorX, y: segY, w: floorW, h: 480, style: 'stone' });
      saws.push(
        {
          id: `saw-obs4a-${seg}`,
          cx: cursorX + 135,
          cy: segY - 6,
          radius: 25,
          startX: cursorX + 80,
          startY: segY - 6,
          endX: cursorX + 205,
          endY: segY - 6,
          speed: (1.45 + rng() * 0.45) * trapSpeedMult,
          phase: rng() * Math.PI,
          angle: 0,
        },
        {
          id: `saw-obs4b-${seg}`,
          cx: cursorX + 315,
          cy: segY - 80,
          radius: 26,
          startX: cursorX + 315,
          startY: segY - 134,
          endX: cursorX + 315,
          endY: segY - 16,
          speed: (1.55 + rng() * 0.45) * trapSpeedMult,
          phase: rng() * Math.PI,
          angle: 0,
        }
      );
      if (safeLevel >= 7) {
        saws.push({
          id: `saw-obs4c-${seg}`,
          cx: cursorX + floorW - 45,
          cy: segY - 5,
          radius: 20,
          startX: cursorX + floorW - 75,
          startY: segY - 5,
          endX: cursorX + floorW - 22,
          endY: segY - 5,
          speed: 1.9 * trapSpeedMult,
          phase: 1.2,
          angle: 0,
        });
      }
      cursorX += floorW;
    } else if (obsType === 5) {
      // 5: Tall climbing ladder & rope shaft over spike pit
      const topY = segY - (165 + mutHeight);
      const pitW = 260 + Math.max(0, mutWidth);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: 'Topshiriq: Narvondan yuqoriga chiqing',
        hintUz: 'Narvon oldida W/↑ bosing, yuqoridan o‘tib arqondan tushing',
      });
      solids.push({ id: `obs5-l-${seg}`, x: cursorX, y: segY, w: 120, h: 480, style: FLOOR_STYLE });
      solids.push({ id: `obs5-pit-${seg}`, x: cursorX + 120, y: segY + 115, w: pitW, h: 365, style: FLOOR_STYLE });
      spikes.push({ id: `spike-obs5-${seg}`, x: cursorX + 124, y: segY + 89, w: pitW - 8, h: 26 });
      solids.push({ id: `obs5-r-${seg}`, x: cursorX + 120 + pitW, y: segY, w: 120, h: 480, style: FLOOR_STYLE });

      solids.push({ id: `obs5-top-${seg}`, x: cursorX + 75, y: topY, w: pitW + 90, h: 24, style: 'wood' });
      ladders.push(
        { id: `lad-up-${seg}`, x: cursorX + 52, yTop: topY, yBottom: segY, w: 30, kind: mirrorFlag && safeLevel > 1 ? 'rope' : 'ladder' },
        { id: `rope-dn-${seg}`, x: cursorX + 120 + pitW + 68, yTop: topY, yBottom: segY, w: 28, kind: 'rope' }
      );
      if (safeLevel >= 4) {
        traps.push({
          id: `trap-obs5-top-${seg}`,
          x: cursorX + 185,
          y: topY,
          w: 36,
          h: 14,
          triggered: false,
          disarmedByBox: false,
          snapTimer: 0,
        });
      }
      if (seg === 0 || rng() > 0.6) {
        relics.push({ id: `relic-obs5-${seg}`, x: cursorX + 120 + pitW * 0.5, y: topY, collected: false, amount: 1 });
      }
      cursorX += 240 + pitW;
    } else if (obsType === 6) {
      // 6: Staggered crushing hydraulic presses (2 or 3 pistons)
      const count = safeLevel >= 8 ? 3 : 2;
      const floorW = count === 3 ? 590 : 460;
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Mexanik presslar ostidan o'ting",
        hintUz: 'Press ko‘tarilishini kuting va tezda yugurib o‘ting',
      });
      solids.push({ id: `obs6-fl-${seg}`, x: cursorX, y: segY, w: floorW, h: 480, style: 'stone' });
      for (let c = 0; c < count; c++) {
        crushers.push({
          id: `crush-${seg}-${c}`,
          x: cursorX + 95 + c * 165,
          yTop: segY - 370,
          w: 78,
          restY: segY - 125,
          slamY: segY,
          currentBottomY: segY - 125,
          phase: c * ((Math.PI * 2) / count),
          cycleSpeed: (1.68 + rng() * 0.45 + c * 0.08) * trapSpeedMult,
          slammedThisCycle: false,
        });
      }
      cursorX += floorW;
    } else if (obsType === 7) {
      // 7: Electrified water pool + overhead ladder lever shutoff
      const poolW = 230 + Math.floor(rng() * 75);
      const ledgeY = segY - (122 + Math.floor(rng() * 20));
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Elektrlangan suvdan ehtiyot bo'ling",
        hintUz: 'Tok o‘chishini kuting yoki narvondan chiqib richag bilan o‘chiring',
      });
      solids.push({ id: `obs7-l-${seg}`, x: cursorX, y: segY, w: 120, h: 480, style: 'stone' });
      const poolId = `elec-${seg}`;
      solids.push({ id: `obs7-b-${seg}`, x: cursorX + 120, y: segY + 34, w: poolW, h: 446, style: 'stone' });
      electricPools.push({
        id: poolId,
        x: cursorX + 120,
        y: segY + 4,
        w: poolW,
        h: 30,
        phase: rng() * Math.PI,
        cycleSpeed: 1.55 * trapSpeedMult,
        isLive: true,
        disabled: false,
      });
      solids.push({ id: `obs7-r-${seg}`, x: cursorX + 120 + poolW, y: segY, w: 110, h: 480, style: 'stone' });
      solids.push({ id: `obs7-lg-${seg}`, x: cursorX + 95, y: ledgeY, w: 165, h: 22, style: 'ruin' });
      ladders.push({ id: `lad-obs7-${seg}`, x: cursorX + 74, yTop: ledgeY, yBottom: segY, w: 28, kind: 'ladder' });
      levers.push({ id: `lev-obs7-${seg}`, x: cursorX + 205, y: ledgeY, activated: false, targetIds: [poolId] });
      cursorX += 230 + poolW;
    } else if (obsType === 8) {
      // 8: Collapsing timber bridges chain over bottomless abyss chasm
      const planks = difficulty === 'Hard' ? 4 : 3;
      const bridgeTotal = planks * 118 + 6;
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Tubsiz jarlik ustidagi qulayotgan ko'priklardan tez o'ting",
        hintUz: 'To‘xtamasdan yuguring va sakrang, taxtalar sinadi!',
      });
      solids.push({ id: `obs8-l-${seg}`, x: cursorX, y: segY, w: 90, h: 1200, style: FLOOR_STYLE });
      cursorX += 90;
      for (let b = 0; b < planks; b++) {
        bridges.push({
          id: `br-${seg}-${b}`,
          x: cursorX + 6 + b * 118,
          y: segY,
          w: 110,
          h: 18,
          state: 'intact',
          timer: 0,
        });
      }
      cursorX += bridgeTotal;
      solids.push({ id: `obs8-r-${seg}`, x: cursorX, y: segY, w: 90, h: 1200, style: FLOOR_STYLE });
      cursorX += 90;
    } else if (obsType === 9) {
      // 9: Two-Tier Vertical Shaft + Mid-Air Hanging Rope Traverse over bottomless chasm
      const tier1Y = segY - 125;
      const tier2Y = segY - 215;
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Ikki qavatli shaxtadan arqonlar orqali o'ting",
        hintUz: 'Narvondan chiqing, o‘rtadagi arqonga sakrab osiling',
      });
      solids.push({ id: `obs9-l-${seg}`, x: cursorX, y: segY, w: 120, h: 1200, style: 'stone' });
      solids.push({ id: `obs9-r-${seg}`, x: cursorX + 440, y: segY, w: 120, h: 1200, style: 'stone' });

      solids.push({ id: `obs9-t1-${seg}`, x: cursorX + 85, y: tier1Y, w: 105, h: 22, style: 'wood' });
      solids.push({ id: `obs9-t2-${seg}`, x: cursorX + 325, y: tier2Y, w: 150, h: 22, style: 'wood' });
      ladders.push(
        { id: `lad-obs9-a-${seg}`, x: cursorX + 68, yTop: tier1Y, yBottom: segY, w: 28, kind: 'ladder' },
        { id: `rope-obs9-m-${seg}`, x: cursorX + 255, yTop: tier2Y - 10, yBottom: tier1Y + 25, w: 32, kind: 'rope' },
        { id: `lad-obs9-b-${seg}`, x: cursorX + 492, yTop: tier2Y, yBottom: segY, w: 28, kind: 'rope' }
      );
      relics.push({ id: `relic-obs9-${seg}`, x: cursorX + 390, y: tier2Y, collected: false, amount: 1 });
      cursorX += 560;
    } else if (obsType === 10) {
      // 10: Counterweight Pressure Plate + Heavy Prop Hold + Pendulum Gate
      const prop = pickPushProp(rng, safeLevel, seg + 2, true);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: `Topshiriq: ${prop.labelUz}ni tugma ustiga qo'yib darvozani oching`,
        hintUz: `${prop.labelUz}ni bosim plitasiga suring va mayatnikdan o‘tib ketavering`,
      });
      solids.push({ id: `obs10-fl-${seg}`, x: cursorX, y: segY, w: 530, h: 1100, style: 'stone' });
      boxes.push({
        id: `box-obs10-${seg}`,
        x: cursorX + 75,
        y: segY - prop.h,
        w: prop.w,
        h: prop.h,
        vx: 0,
        vy: 0,
        initialX: cursorX + 75,
        initialY: segY - prop.h,
        grounded: true,
        material: prop.material,
        kind: prop.kind,
        wheelAngle: 0,
        ridingPlatformId: null,
      });
      const gateId = `gate-obs10-${seg}`;
      plates.push({
        id: `plate-obs10-${seg}`,
        x: cursorX + 195,
        y: segY,
        w: 58,
        pressed: false,
        latch: false,
        targetIds: [gateId],
      });
      pendulums.push({
        id: `pen-obs10-${seg}`,
        pivotX: cursorX + 335,
        pivotY: segY - 325,
        length: 276,
        bobRadius: 23,
        maxAngle: 0.68,
        speed: 1.7 * trapSpeedMult,
        phase: rng() * Math.PI,
        currentAngle: 0,
        bobX: cursorX + 335,
        bobY: segY - 49,
      });
      solids.push({ id: `obs10-ln-${seg}`, x: cursorX + 450, y: segY - 400, w: 48, h: 240, style: 'ruin' });
      gates.push({ id: gateId, x: cursorX + 459, y: segY - 160, w: 30, h: 160, openOffsetY: -155, currentOffsetY: 0, isOpen: false });
      cursorX += 520;
    } else if (obsType === 11) {
      // 11: Stepping Stone Pillars Across Bottomless Chasm + Alternating Pendulum Blades
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Tubsiz jarlik ustidagi ustunlardan sakrab o'ting",
        hintUz: 'Ritmik sakrang va mayatniklar orasida to‘xtab turing',
      });
      solids.push({ id: `obs11-l-${seg}`, x: cursorX, y: segY, w: 92, h: 1200, style: 'stone' });
      cursorX += 92;
      const pitW = Math.round(410 * chasmScale);
      solids.push({ id: `obs11-p1-${seg}`, x: cursorX + Math.round(pitW * 0.2), y: segY - 22, w: 68, h: 1200, style: 'ruin' });
      solids.push({ id: `obs11-p2-${seg}`, x: cursorX + Math.round(pitW * 0.6), y: segY - 38, w: 68, h: 1200, style: 'ruin' });
      pendulums.push(
        {
          id: `pen-obs11a-${seg}`,
          pivotX: cursorX + Math.round(pitW * 0.45),
          pivotY: segY - 345,
          length: 265,
          bobRadius: 21,
          maxAngle: 0.65,
          speed: 1.55 * trapSpeedMult,
          phase: 0,
          currentAngle: 0,
          bobX: cursorX + Math.round(pitW * 0.45),
          bobY: segY - 80,
        },
        {
          id: `pen-obs11b-${seg}`,
          pivotX: cursorX + Math.round(pitW * 0.84),
          pivotY: segY - 345,
          length: 265,
          bobRadius: 21,
          maxAngle: 0.65,
          speed: 1.55 * trapSpeedMult,
          phase: Math.PI,
          currentAngle: 0,
          bobX: cursorX + Math.round(pitW * 0.84),
          bobY: segY - 80,
        }
      );
      cursorX += pitW;
      solids.push({ id: `obs11-r-${seg}`, x: cursorX, y: segY, w: 92, h: 1200, style: 'stone' });
      cursorX += 92;
    } else if (obsType === 12) {
      // 12: Wide Continuous Electric Water Pool + Overhead Cable Platform
      const poolW = 360 + Math.floor(rng() * 60);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Elektr suv ustidagi harakatlanuvchi platformadan o'ting",
        hintUz: 'Suv doimiy tokda — faqat harakatlanuvchi platformada yuring',
      });
      solids.push({ id: `obs12-l-${seg}`, x: cursorX, y: segY, w: 110, h: 1100, style: 'stone' });
      solids.push({ id: `obs12-b-${seg}`, x: cursorX + 110, y: segY + 34, w: poolW, h: 1066, style: 'stone' });
      electricPools.push({
        id: `elec-obs12-${seg}`,
        x: cursorX + 110,
        y: segY + 4,
        w: poolW,
        h: 30,
        phase: 0,
        cycleSpeed: 0,
        isLive: true,
        disabled: false,
      });
      platforms.push({
        id: `plat-obs12-${seg}`,
        x: cursorX + 125,
        y: segY - 58,
        w: 96,
        h: 20,
        startX: cursorX + 125,
        startY: segY - 58,
        endX: cursorX + 110 + poolW - 115,
        endY: segY - 58,
        speed: 0.85 * trapSpeedMult,
        phase: rng() * Math.PI,
        dx: 0,
        dy: 0,
        active: true,
      });
      solids.push({ id: `obs12-r-${seg}`, x: cursorX + 110 + poolW, y: segY, w: 100, h: 1100, style: 'stone' });
      cursorX += 210 + poolW;
    } else if (obsType === 13) {
      // 13: Vertical Elevator Lift + High Catwalk Saw Gauntlet + Rope Descent over Deep Abyss
      const topY = segY - 175;
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: 'Topshiriq: Lift platforma bilan yuqoriga chiqib, arqondan tushing',
        hintUz: 'Liftga chiqing, arra ustidan sakrang va jarlik chetidagi arqondan tushing',
      });
      solids.push({ id: `obs13-l-${seg}`, x: cursorX, y: segY, w: 110, h: 1200, style: 'stone' });
      platforms.push({
        id: `plat-obs13-${seg}`,
        x: cursorX + 120,
        y: segY - 10,
        w: 88,
        h: 20,
        startX: cursorX + 120,
        startY: segY - 10,
        endX: cursorX + 120,
        endY: topY + 6,
        speed: 0.85 * trapSpeedMult,
        phase: 0,
        dx: 0,
        dy: 0,
        active: true,
      });
      solids.push({ id: `obs13-cat-${seg}`, x: cursorX + 215, y: topY, w: 235, h: 24, style: 'ruin' });
      saws.push({
        id: `saw-obs13-${seg}`,
        cx: cursorX + 335,
        cy: topY - 4,
        radius: 22,
        startX: cursorX + 245,
        startY: topY - 4,
        endX: cursorX + 415,
        endY: topY - 4,
        speed: 1.55 * trapSpeedMult,
        phase: rng() * Math.PI,
        angle: 0,
      });
      solids.push({ id: `obs13-r-${seg}`, x: cursorX + 450, y: segY, w: 110, h: 1200, style: 'stone' });
      ladders.push({ id: `rope-obs13-${seg}`, x: cursorX + 468, yTop: topY, yBottom: segY, w: 28, kind: 'rope' });
      cursorX += 560;
    } else if (obsType === 14) {
      // 14: Collapsing Bridge + Swinging Pendulum Gauntlet over Bottomless Abyss
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Tubsiz jarlik ustida qulayotgan ko'prikdan yuguring",
        hintUz: 'Mayatnik chetga ketishi bilan to‘xtamay yuguring!',
      });
      solids.push({ id: `obs14-l-${seg}`, x: cursorX, y: segY, w: 90, h: 1200, style: FLOOR_STYLE });
      cursorX += 90;
      const bridgeTotal = 365;
      for (let b = 0; b < 3; b++) {
        bridges.push({
          id: `br-obs14-${seg}-${b}`,
          x: cursorX + 6 + b * 120,
          y: segY,
          w: 112,
          h: 18,
          state: 'intact',
          timer: 0,
        });
      }
      pendulums.push({
        id: `pen-obs14-${seg}`,
        pivotX: cursorX + bridgeTotal * 0.5,
        pivotY: segY - 340,
        length: 280,
        bobRadius: 23,
        maxAngle: 0.7,
        speed: 1.5 * trapSpeedMult,
        phase: rng() * Math.PI,
        currentAngle: 0,
        bobX: cursorX + bridgeTotal * 0.5,
        bobY: segY - 60,
      });
      cursorX += bridgeTotal;
      solids.push({ id: `obs14-r-${seg}`, x: cursorX, y: segY, w: 90, h: 1200, style: FLOOR_STYLE });
      cursorX += 90;
    } else if (obsType === 15) {
      // 15: Split High/Low Route — Crusher+Trap below OR Rope-to-Rope high traverse with Relic
      const highY = segY - 165;
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Pastki press yoki yuqori arqon yo'lidan o'ting",
        hintUz: 'Yuqori yo‘lda yashirin yodgorlik bor; pastda press va qopqonlar',
      });
      solids.push({ id: `obs15-fl-${seg}`, x: cursorX, y: segY, w: 480, h: 1100, style: 'stone' });
      crushers.push({
        id: `crush-obs15-${seg}`,
        x: cursorX + 195,
        yTop: segY - 225,
        w: 84,
        restY: segY - 115,
        slamY: segY,
        currentBottomY: segY - 115,
        phase: 0,
        cycleSpeed: 1.75 * trapSpeedMult,
        slammedThisCycle: false,
      });
      traps.push(
        { id: `trap-obs15a-${seg}`, x: cursorX + 115, y: segY, w: 40, h: 16, triggered: false, disarmedByBox: false, snapTimer: 0 },
        { id: `trap-obs15b-${seg}`, x: cursorX + 335, y: segY, w: 40, h: 16, triggered: false, disarmedByBox: false, snapTimer: 0 }
      );
      solids.push({ id: `obs15-hi-l-${seg}`, x: cursorX + 60, y: highY, w: 120, h: 22, style: 'wood' });
      solids.push({ id: `obs15-hi-r-${seg}`, x: cursorX + 290, y: highY, w: 130, h: 22, style: 'wood' });
      ladders.push(
        { id: `lad-obs15-a-${seg}`, x: cursorX + 42, yTop: highY, yBottom: segY, w: 28, kind: 'ladder' },
        { id: `rope-obs15-mid-${seg}`, x: cursorX + 235, yTop: highY - 40, yBottom: highY + 55, w: 30, kind: 'rope' },
        { id: `rope-obs15-b-${seg}`, x: cursorX + 436, yTop: highY, yBottom: segY, w: 28, kind: 'rope' }
      );
      relics.push({ id: `relic-obs15-${seg}`, x: cursorX + 355, y: highY, collected: false, amount: 1 });
      cursorX += 480;
    } else if (obsType === 16) {
      // 16: Towering Sloped Mountain Peak -> Deep Sloped Valley -> Steep Uphill Scramble Out
      const peakY = Math.max(195, segY - Math.round((135 + Math.floor(rng() * 55)) * hillScale));
      const valleyY = Math.min(720, segY + Math.round((115 + Math.floor(rng() * 45)) * hillScale));
      const ridgeW = Math.round(215 * (0.9 + hillScale * 0.14));
      const downW = Math.round(240 * (0.9 + hillScale * 0.14));
      const upW = Math.round(220 * (0.9 + hillScale * 0.14));
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Baland qiya tog‘dan tirmashib chiqing va chuqur vodiydan o‘ting",
        hintUz: 'Qiyalikdan qo‘l va oyoqlar bilan tirmashib chiqing va tushishda ehtiyot bo‘ling',
      });
      slopes.push(
        { id: `obs16-up1-${seg}`, x1: cursorX, y1: segY, x2: cursorX + ridgeW, y2: peakY, style: FLOOR_STYLE },
        { id: `obs16-dn-${seg}`, x1: cursorX + ridgeW + 46, y1: peakY, x2: cursorX + ridgeW + 46 + downW, y2: valleyY, style: FLOOR_STYLE },
        { id: `obs16-up2-${seg}`, x1: cursorX + ridgeW + 46 + downW + 104, y1: valleyY, x2: cursorX + ridgeW + 46 + downW + 104 + upW, y2: segY, style: FLOOR_STYLE }
      );
      solids.push(
        { id: `obs16-base1-${seg}`, x: cursorX, y: Math.max(segY, peakY) + 18, w: ridgeW, h: 1100, style: FLOOR_STYLE },
        { id: `obs16-crest-${seg}`, x: cursorX + ridgeW, y: peakY, w: 46, h: 1100, style: FLOOR_STYLE },
        { id: `obs16-base2-${seg}`, x: cursorX + ridgeW + 46, y: valleyY + 18, w: downW, h: 1100, style: FLOOR_STYLE },
        { id: `obs16-hol-${seg}`, x: cursorX + ridgeW + 46 + downW, y: valleyY, w: 104, h: 1100, style: FLOOR_STYLE },
        { id: `obs16-base3-${seg}`, x: cursorX + ridgeW + 46 + downW + 104, y: valleyY + 18, w: upW, h: 1100, style: FLOOR_STYLE }
      );
      spikes.push({
        id: `spike-obs16-${seg}`,
        x: cursorX + ridgeW + 46 + downW + 12,
        y: valleyY - 22,
        w: 80,
        h: 22,
        breakable: false,
        pullable: false,
      });
      if (safeLevel >= 2) {
        traps.push({
          id: `trap-obs16-${seg}`,
          x: cursorX + ridgeW + 84,
          y: peakY + ((valleyY - peakY) * 38) / downW,
          w: 34,
          h: 14,
          triggered: false,
          disarmedByBox: false,
          snapTimer: 0,
        });
      }
      cursorX += ridgeW + 46 + downW + 104 + upW;
    } else if (obsType === 17) {
      // 17: Tall Sloped Mountain Ascent -> Vertical Cliff with Hanging Swinging Rope Descent!
      const cliffTopY = Math.max(210, segY - Math.round((130 + Math.floor(rng() * 40)) * hillScale));
      const abyssFloorY = Math.min(705, cliffTopY + Math.round(215 * hillScale));
      const rampW = Math.round(185 * (0.9 + hillScale * 0.14));
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: "Topshiriq: Baland qiyalikdan chiqib, arqon bilan pastga tushing!",
        hintUz: 'Tik jarlik chetidagi arqonga sakrab ushlang (W/S) va pastga tushing',
      });
      slopes.push({ id: `obs17-ramp-${seg}`, x1: cursorX, y1: segY, x2: cursorX + rampW, y2: cliffTopY, style: FLOOR_STYLE });
      solids.push({ id: `obs17-rbase-${seg}`, x: cursorX, y: Math.max(segY, cliffTopY) + 18, w: rampW, h: 1100, style: FLOOR_STYLE });
      solids.push({ id: `obs17-top-${seg}`, x: cursorX + rampW, y: cliffTopY, w: 112, h: 1200, style: FLOOR_STYLE });
      const ropeGap = Math.round(128 * chasmScale);
      ladders.push({
        id: `rope-obs17-dn-${seg}`,
        x: cursorX + rampW + 112 + Math.round(ropeGap * 0.52),
        yTop: cliffTopY - 95,
        yBottom: abyssFloorY - 26,
        w: 34,
        kind: 'rope',
        angle: -0.1,
        angularVel: 0,
      });
      solids.push({ id: `obs17-bot-${seg}`, x: cursorX + rampW + 112 + ropeGap, y: abyssFloorY, w: 210, h: 1100, style: FLOOR_STYLE });
      relics.push({ id: `relic-obs17-${seg}`, x: cursorX + rampW + 56, y: cliffTopY, collected: false, amount: 1 });
      curGroundY = abyssFloorY;
      cursorX += rampW + 112 + ropeGap + 210;
    } else {
      // 18: Bottomless LIMBO Swinging Rope Abyss (depth hidden in pitch darkness, 1..3 chained ropes by difficulty)
      const ropeCount = abyssRopeCount;
      const pitW = Math.round((210 + ropeCount * 125 + Math.floor(rng() * 45)) * chasmScale);
      questZones.push({
        id: `q-obs-${seg}`,
        triggerX: Math.max(0, cursorX - 90),
        objectiveUz: 'Topshiriq: Tubsiz jarlik ustidagi arqonlarga osilib o‘ting',
        hintUz: 'Arqonga sakrab W bilan ushlang · A/D bilan tebraning · Space bilan sakrang',
      });
      solids.push({ id: `obs18-l-${seg}`, x: cursorX, y: segY, w: 105, h: 1250, style: FLOOR_STYLE });
      const pitStart = cursorX + 105;
      for (let r = 0; r < ropeCount; r++) {
        const rx = pitStart + Math.round((pitW * (r + 1)) / (ropeCount + 1));
        ladders.push({
          id: `rope-obs18-${seg}-${r}`,
          x: rx,
          yTop: segY - 265,
          yBottom: segY - 26,
          w: 36,
          kind: 'rope',
          angle: (r % 2 === 0 ? 1 : -1) * (0.14 + escalation * 0.08),
          angularVel: 0,
        });
      }
      solids.push({ id: `obs18-r-${seg}`, x: pitStart + pitW, y: segY, w: 105, h: 1250, style: FLOOR_STYLE });
      relics.push({ id: `relic-obs18-${seg}`, x: pitStart + Math.round(pitW * 0.5), y: segY - 78, collected: false, amount: 1 });
      cursorX = pitStart + pitW + 105;
    }

    // --- PART 2: UNIQUE COLOSSAL CREATURE ZONE WITH VARIED ABOVE-GROUND & UNDERGROUND HIDING SPOTS ---
    const zoneY = curGroundY;
    const zoneStartX = cursorX;
    const zoneWidth = 620 + Math.floor(rng() * 75);

    const shadowWidth = Math.max(66, 94 - Math.floor(escalation * 20));
    const undergroundDepth = 62;
    const rawSpots = [
      zoneStartX + 82 + Math.floor(rng() * 18),
      zoneStartX + Math.floor(zoneWidth * 0.45),
      zoneStartX + zoneWidth - 118,
    ];

    const shuffledAbove = shuffleWithRng(ABOVE_SHADOW_STYLES, rng);
    const shuffledUnder = shuffleWithRng(UNDERGROUND_SHADOW_STYLES, rng);
    const undergroundSlotA = (seg + safeLevel) % 3;
    const undergroundSlotB = (seg + safeLevel + 1) % 3;
    const trenches: { x: number; w: number; style: ShadowSpotStyle }[] = [];

    rawSpots.forEach((sx, idx) => {
      const makeUnderground =
        idx === undergroundSlotA || (idx === undergroundSlotB && (safeLevel + seg) % 2 === 0);
      if (makeUnderground) {
        const ugW = 94;
        const ugStyle = shuffledUnder[(seg + idx) % shuffledUnder.length];
        trenches.push({ x: sx, w: ugW, style: ugStyle });
        shadows.push({
          id: `sh-${seg}-${idx}`,
          x: sx,
          y: zoneY + undergroundDepth,
          w: ugW,
          h: undergroundDepth + 12,
          style: ugStyle,
          isUnderground: true,
          depth: undergroundDepth,
        });
      } else {
        shadows.push({
          id: `sh-${seg}-${idx}`,
          x: sx,
          y: zoneY,
          w: shadowWidth,
          h: 78,
          style: shuffledAbove[(seg * 2 + idx) % shuffledAbove.length],
          isUnderground: false,
        });
      }
    });

    let floorCur = zoneStartX;
    trenches.sort((a, b) => a.x - b.x);
    trenches.forEach((tr, tIdx) => {
      if (tr.x > floorCur) {
        solids.push({
          id: `mon-floor-${seg}-pre-${tIdx}`,
          x: floorCur,
          y: zoneY,
          w: tr.x - floorCur,
          h: 480,
          style: FLOOR_STYLE,
        });
      }
      solids.push({
        id: `mon-ug-floor-${seg}-${tIdx}`,
        x: tr.x,
        y: zoneY + undergroundDepth,
        w: tr.w,
        h: 480 - undergroundDepth,
        style: 'stone',
      });
      solids.push({
        id: `mon-ug-roof-${seg}-${tIdx}`,
        x: tr.x + 44,
        y: zoneY - 2,
        w: tr.w - 44,
        h: 10,
        style: tr.style === 'dugout' ? 'wood' : 'ruin',
      });
      floorCur = tr.x + tr.w;
    });
    if (floorCur < zoneStartX + zoneWidth) {
      solids.push({
        id: `mon-floor-${seg}-end`,
        x: floorCur,
        y: zoneY,
        w: zoneStartX + zoneWidth - floorCur,
        h: 480,
        style: FLOOR_STYLE,
      });
    }

    if (seg % 2 === 0) {
      lightShafts.push({
        x: zoneStartX + zoneWidth * 0.42,
        width: 125 + Math.floor(rng() * 45),
        angle: 0.08 + (rng() - 0.5) * 0.06,
        intensity: 0.085 + rng() * 0.04,
      });
    }

    checkpoints.push({ id: `cp-mon-${seg}`, x: zoneStartX + 24, y: zoneY, reached: false });
    rocks.push({ id: `rock-mon-${seg}`, x: zoneStartX + 48, y: zoneY, collected: false });

    const safeSurfaceX = (candidateX: number): number => {
      for (const tr of trenches) {
        if (candidateX >= tr.x - 24 && candidateX <= tr.x + tr.w + 24) {
          return Math.min(zoneStartX + zoneWidth - 45, tr.x + tr.w + 26);
        }
      }
      return candidateX;
    };

    if (seg === regularSegments - 1 && !isBossLevel) {
      relics.push({
        id: `relic-mon-${seg}`,
        x: safeSurfaceX(zoneStartX + zoneWidth * 0.62),
        y: zoneY,
        collected: false,
        amount: 1,
      });
    }

    const hasOverheadRafter = (safeLevel + seg) % 2 === 1;
    if (hasOverheadRafter) {
      const rafterY = zoneY - (195 + Math.floor(rng() * 28));
      solids.push({
        id: `rafter-${seg}`,
        x: zoneStartX + 110,
        y: rafterY,
        w: zoneWidth - 220,
        h: 22,
        style: 'wood',
      });
      ladders.push(
        { id: `lad-mon-a-${seg}`, x: zoneStartX + 94, yTop: rafterY, yBottom: zoneY, w: 28, kind: 'ladder' },
        { id: `lad-mon-b-${seg}`, x: zoneStartX + zoneWidth - 94, yTop: rafterY, yBottom: zoneY, w: 28, kind: 'rope' }
      );
    }

    if (safeLevel <= 5) {
      // Levels 1..5: NO monsters! Instead spawn an interactive Cart/Boulder/Crate + Breakable & Pullable Spikes + Traps Gauntlet!
      const gProp = pickPushProp(rng, safeLevel, seg + 4);
      const trapCount = difficulty === 'Easy' ? 1 : difficulty === 'Hard' ? 3 : 2;
      const startBoxX = safeSurfaceX(zoneStartX + 95);
      boxes.push({
        id: `box-gauntlet-${seg}`,
        x: startBoxX,
        y: zoneY - gProp.h,
        w: gProp.w,
        h: gProp.h,
        vx: 0,
        vy: 0,
        initialX: startBoxX,
        initialY: zoneY - gProp.h,
        grounded: true,
        material: gProp.material,
        kind: gProp.kind,
        wheelAngle: 0,
        ridingPlatformId: null,
      });

      const brkSpikeX = safeSurfaceX(zoneStartX + 205);
      if (!trenches.some((tr) => brkSpikeX + 56 >= tr.x - 10 && brkSpikeX <= tr.x + tr.w + 10)) {
        spikes.push({
          id: `spike-gauntlet-brk-${seg}`,
          x: brkSpikeX,
          y: zoneY - 24,
          w: 56,
          h: 24,
          breakable: true,
          pullable: true,
          broken: false,
          initialX: brkSpikeX,
        });
      }

      for (let gt = 0; gt < trapCount; gt++) {
        const tX = safeSurfaceX(zoneStartX + 295 + gt * 84);
        if (!trenches.some((tr) => tX + 42 >= tr.x - 10 && tX <= tr.x + tr.w + 10)) {
          traps.push({
            id: `trap-gauntlet-${seg}-${gt}`,
            x: tX,
            y: zoneY,
            w: 42,
            h: 16,
            triggered: false,
            disarmedByBox: false,
            snapTimer: 0,
          });
        }
      }

      if ((safeLevel + seg) % 2 === 0) {
        pendulums.push({
          id: `pen-gauntlet-${seg}`,
          pivotX: zoneStartX + zoneWidth * 0.72,
          pivotY: zoneY - 330,
          length: 272,
          bobRadius: 21,
          maxAngle: 0.65,
          speed: (1.42 + rng() * 0.35) * trapSpeedMult,
          phase: rng() * Math.PI,
          currentAngle: 0,
          bobX: zoneStartX + zoneWidth * 0.72,
          bobY: zoneY - 58,
        });
      }

      questZones.push({
        id: `q-gauntlet-${seg}`,
        triggerX: zoneStartX + 5,
        objectiveUz: `Topshiriq: ${gProp.labelUz} bilan tikanlarni buzing yoki E bilan tortib oling`,
        hintUz: `${gProp.labelUz}ni E bilan suring — tikan va qopqonlarni sindiradi!`,
      });
    } else {
      if ((seg + safeLevel) % 2 === 0) {
        const monProp = pickPushProp(rng, safeLevel, seg + 5);
        const mBoxX = safeSurfaceX(zoneStartX + 108);
        if (!trenches.some((tr) => mBoxX + monProp.w >= tr.x - 10 && mBoxX <= tr.x + tr.w + 10)) {
          boxes.push({
            id: `box-mon-${seg}`,
            x: mBoxX,
            y: zoneY - monProp.h,
            w: monProp.w,
            h: monProp.h,
            vx: 0,
            vy: 0,
            initialX: mBoxX,
            initialY: zoneY - monProp.h,
            grounded: true,
            material: monProp.material,
            kind: monProp.kind,
            wheelAngle: 0,
            ridingPlatformId: null,
          });
        }
        const mSpikeX = safeSurfaceX(zoneStartX + 215);
        if (!trenches.some((tr) => mSpikeX + 54 >= tr.x - 10 && mSpikeX <= tr.x + tr.w + 10)) {
          spikes.push({
            id: `spike-mon-brk-${seg}`,
            x: mSpikeX,
            y: zoneY - 24,
            w: 54,
            h: 24,
            breakable: true,
            pullable: true,
            broken: false,
            initialX: mSpikeX,
          });
        }
      }
      if (safeLevel >= 6 && (seg + safeLevel) % 2 === 0) {
        const trapX = safeSurfaceX(zoneStartX + 195 + Math.floor(rng() * 35));
        if (!trenches.some((tr) => trapX + 42 >= tr.x - 10 && trapX <= tr.x + tr.w + 10)) {
          traps.push({
            id: `trap-mon-${seg}`,
            x: trapX,
            y: zoneY,
            w: 40,
            h: 16,
            triggered: false,
            disarmedByBox: false,
            snapTimer: 0,
          });
        }
      }

      if (spawnedRegularMonsters < maxMonstersThisLevel) {
        spawnedRegularMonsters++;
        const mTemplate = shuffledMonsters[seg % shuffledMonsters.length] || MONSTER_ROSTER[0];
        const variant = createVariant(rng, safeLevel, realm, false);
        const dynamicName = buildInfiniteMonsterName(mTemplate, variant, rng, false);

        const patrolMinX = zoneStartX + 125;
        const patrolMaxX = zoneStartX + zoneWidth - 105;
        const baseSpeed = (variant.gaitStyle === 'lunge' ? 98 : 78) + rng() * 24;

        pathwayGiants.push({
          id: `pg-${seg}`,
          kind: mTemplate.kind,
          category: mTemplate.category,
          nameUz: dynamicName,
          isBoss: false,
          scale: 1 + escalation * 0.18 + (rng() - 0.5) * 0.1,
          variant,
          x: patrolMaxX - 25,
          y: zoneY,
          minX: patrolMinX,
          maxX: patrolMaxX,
          speed: baseSpeed * monsterSpeedMult,
          dir: -1,
          pauseTimer: 0.65 * monsterPauseMult,
          stridePhase: rng() * Math.PI * 2,
          bodyWidth: mTemplate.width * variant.bodyWidthMult,
          bodyHeight: mTemplate.height * variant.bodyHeightMult,
          detectRange: (132 + rng() * 20) * monsterDetectMult,
          reachHeight: mTemplate.reachHeight,
          stepSoundTimer: 0,
          voiceSoundTimer: 1.2 + rng() * 2.0,
          investigateX: null,
          investigateTimer: 0,
        });

        const isDino = mTemplate.category === 'dinosaur';
        questZones.push({
          id: `q-mon-${seg}`,
          triggerX: zoneStartX + 5,
          objectiveUz: hasOverheadRafter
            ? 'Topshiriq: Narvondan yuqoriga chiqing yoki soyada yashirining'
            : isDino
              ? "Topshiriq: Tosh otib dinozavrni chalg'iting"
              : "Topshiriq: Soyada yashirining va mahluq o'tishini kuting",
          hintUz: `${dynamicName} · S yashirinish · F tosh otish`,
        });
      }
    }

    cursorX += zoneWidth;
  }

  // --- COLOSSAL BOSS CHAMBER ON EVERY 10TH LEVEL ---
  if (isBossLevel) {
    const bossY = curGroundY;
    const bossStartX = cursorX;
    const bossWidth = isFinalBoss ? 940 : 820;

    const bossUgX = bossStartX + 185;
    const bossUgW = 94;
    const bossUgDepth = 62;
    solids.push({ id: 'boss-floor-pre', x: bossStartX, y: bossY, w: bossUgX - bossStartX, h: 480, style: 'stone' });
    solids.push({ id: 'boss-ug-floor', x: bossUgX, y: bossY + bossUgDepth, w: bossUgW, h: 480 - bossUgDepth, style: 'stone' });
    solids.push({ id: 'boss-ug-roof', x: bossUgX + 44, y: bossY - 2, w: bossUgW - 44, h: 10, style: 'ruin' });
    solids.push({
      id: 'boss-floor-post',
      x: bossUgX + bossUgW,
      y: bossY,
      w: bossStartX + bossWidth - (bossUgX + bossUgW),
      h: 480,
      style: 'stone',
    });

    checkpoints.push({ id: 'cp-boss', x: bossStartX + 26, y: bossY, reached: false });

    rocks.push(
      { id: 'rock-boss-1', x: bossStartX + 58, y: bossY, collected: false },
      { id: 'rock-boss-2', x: bossStartX + 312, y: bossY, collected: false },
      { id: 'rock-boss-3', x: bossStartX + 530, y: bossY, collected: false }
    );

    relics.push({
      id: 'relic-boss',
      x: bossStartX + bossWidth * 0.5,
      y: bossY,
      collected: false,
      amount: isFinalBoss ? 5 : 2,
    });

    const bossCatwalkY = bossY - 195;
    solids.push({ id: 'boss-catwalk', x: bossStartX + 380, y: bossCatwalkY, w: 280, h: 24, style: 'ruin' });
    ladders.push({ id: 'boss-ladder', x: bossStartX + 365, yTop: bossCatwalkY, yBottom: bossY, w: 30, kind: 'ladder' });

    shadows.push(
      { id: 'sh-boss-0', x: bossStartX + 82, y: bossY, w: 84, h: 82, style: 'bone_rib', isUnderground: false },
      {
        id: 'sh-boss-ug',
        x: bossUgX,
        y: bossY + bossUgDepth,
        w: bossUgW,
        h: bossUgDepth + 12,
        style: 'crypt',
        isUnderground: true,
        depth: bossUgDepth,
      },
      { id: 'sh-boss-2', x: bossStartX + 575, y: bossY, w: 86, h: 84, style: 'iron_pipe', isUnderground: false }
    );
    if (isFinalBoss) {
      shadows.push({
        id: 'sh-boss-3',
        x: bossStartX + 755,
        y: bossY,
        w: 84,
        h: 84,
        style: 'hanging_shroud',
        isUnderground: false,
      });
    }

    lightShafts.push({
      x: bossStartX + 390,
      width: 130,
      angle: 0.08,
      intensity: 0.065,
    });

    const bossGateX = bossStartX + bossWidth - 52;
    solids.push({ id: 'boss-gate-lintel', x: bossGateX - 9, y: bossY - 460, w: 48, h: 300, style: 'ruin' });
    gates.push({
      id: 'gate-boss',
      x: bossGateX,
      y: bossY - 160,
      w: 30,
      h: 160,
      openOffsetY: -156,
      currentOffsetY: 0,
      isOpen: false,
    });
    levers.push({
      id: 'lever-boss',
      x: bossStartX + 595,
      y: bossCatwalkY,
      activated: false,
      targetIds: ['gate-boss'],
    });

    const bossRoster =
      shuffledMonsters[Math.floor((safeLevel / 10 - 1) % shuffledMonsters.length)] ||
      MONSTER_ROSTER[Math.floor((safeLevel / 10 - 1) % MONSTER_ROSTER.length)];
    const bossKind: ColossalMonsterKind = isFinalBoss ? 'final_sovereign' : bossRoster.kind;
    const bossVariant = createVariant(rng, safeLevel, realm, true);
    const bossName = isFinalBoss
      ? "Zulmatning So'nggi Xudosi"
      : `${safeLevel}-bosqich Bossi · ${buildInfiniteMonsterName(bossRoster, bossVariant, rng, true)}`;

    pathwayGiants.push({
      id: 'pg-boss',
      kind: bossKind,
      category: isFinalBoss ? 'eldritch' : bossRoster.category,
      nameUz: bossName,
      isBoss: true,
      scale: isFinalBoss ? 1.65 : 1.36,
      variant: bossVariant,
      x: bossStartX + bossWidth - 155,
      y: bossY,
      minX: bossStartX + 145,
      maxX: bossStartX + bossWidth - 140,
      speed: (isFinalBoss ? 116 : 94) * monsterSpeedMult,
      dir: -1,
      pauseTimer: 0.75 * monsterPauseMult,
      stridePhase: 0,
      bodyWidth: (isFinalBoss ? 255 : bossRoster.width * 1.36) * bossVariant.bodyWidthMult,
      bodyHeight: (isFinalBoss ? 370 : bossRoster.height * 1.36) * bossVariant.bodyHeightMult,
      detectRange: (isFinalBoss ? 186 : 162) * monsterDetectMult,
      reachHeight: isFinalBoss ? 175 : bossRoster.reachHeight * 1.12,
      stepSoundTimer: 0,
      voiceSoundTimer: 1.0,
      investigateX: null,
      investigateTimer: 0,
    });

    questZones.push({
      id: 'q-boss',
      triggerX: bossStartX + 5,
      objectiveUz: isFinalBoss
        ? "Topshiriq: 500-bosqich Yakuniy Bossidan o'ting!"
        : `Topshiriq: ${safeLevel}-bosqich Bossidan o'ting`,
      hintUz: "F bilan tosh otib Bossni chalg'iting, narvonga chiqib E bilan richagni torting",
    });

    cursorX += bossWidth;
  }

  // --- VARIED EXIT SANCTUARY (High climb-up shrines, low abyss descents, portal arches, lifts) ---
  const exitStyles: ExitStyle[] = ['portal_arch', 'cliff_beacon', 'abyss_descent', 'ancient_lift', 'monolith_shrine'];
  const exitStyle: ExitStyle = isFinalBoss
    ? 'monolith_shrine'
    : exitStyles[(safeLevel + Math.floor(rng() * exitStyles.length)) % exitStyles.length];

  let exitX = cursorX + 190;
  let exitY = curGroundY;

  if (exitStyle === 'cliff_beacon' || exitStyle === 'monolith_shrine') {
    const climbH = Math.round((135 + Math.floor(rng() * 55)) * hillScale);
    const topExitY = Math.max(200, curGroundY - climbH);
    const rampW = Math.round(235 * (0.9 + hillScale * 0.12));
    slopes.push({ id: 'exit-ramp-up', x1: cursorX, y1: curGroundY, x2: cursorX + rampW, y2: topExitY, style: FLOOR_STYLE });
    solids.push({ id: 'exit-ramp-base', x: cursorX, y: Math.max(curGroundY, topExitY) + 18, w: rampW, h: 1100, style: FLOOR_STYLE });
    solids.push({ id: 'exit-ground', x: cursorX + rampW, y: topExitY, w: 260, h: 1150, style: 'ruin' });
    exitX = cursorX + rampW + 130;
    exitY = topExitY;
    cursorX += rampW + 260;
  } else if (exitStyle === 'abyss_descent') {
    const dropH = Math.round(165 * hillScale);
    const botY = Math.min(700, curGroundY + dropH);
    const slopeW = 240;
    slopes.push({ id: 'exit-ramp-dn', x1: cursorX, y1: curGroundY, x2: cursorX + slopeW, y2: botY, style: FLOOR_STYLE });
    solids.push({ id: 'exit-dn-base', x: cursorX, y: botY + 18, w: slopeW, h: 1000, style: FLOOR_STYLE });
    solids.push({ id: 'exit-ground', x: cursorX + slopeW, y: botY, w: 260, h: 1000, style: 'stone' });
    exitX = cursorX + slopeW + 135;
    exitY = botY;
    cursorX += slopeW + 260;
  } else if (exitStyle === 'ancient_lift') {
    const highY = Math.max(220, curGroundY - Math.round(145 * hillScale));
    solids.push({ id: 'exit-pre', x: cursorX, y: curGroundY, w: 110, h: 1100, style: 'stone' });
    solids.push({ id: 'exit-ground', x: cursorX + 195, y: highY, w: 265, h: 1150, style: 'ruin' });
    ladders.push({ id: 'exit-lift-rope', x: cursorX + 150, yTop: highY - 120, yBottom: curGroundY - 22, w: 32, kind: 'rope' });
    exitX = cursorX + 328;
    exitY = highY;
    cursorX += 460;
  } else {
    solids.push({ id: 'exit-ground', x: cursorX, y: curGroundY, w: 360, h: 1100, style: FLOOR_STYLE });
    exitX = cursorX + 190;
    exitY = curGroundY;
    cursorX += 360;
  }

  lightShafts.push({ x: exitX - 10, width: 220, angle: 0.08, intensity: 0.22 });
  questZones.push({
    id: 'q-exit',
    triggerX: exitX - 310,
    objectiveUz:
      safeLevel === TOTAL_LEVELS
        ? "Topshiriq: Yakuniy yorug'likka chiqing!"
        : exitStyle === 'abyss_descent'
          ? "Topshiriq: Pastdagi najot darvozasiga tirmashib tushing"
          : exitStyle === 'cliff_beacon' || exitStyle === 'monolith_shrine' || exitStyle === 'ancient_lift'
            ? "Topshiriq: Tepalikdagi yorug'lik mayoqiga chiqing"
            : "Topshiriq: Keyingi bosqich darvozasiga o'ting",
    hintUz: "O'ng tomondagi najot nuriga kiring",
  });

  const worldWidth = cursorX;
  solids.push({ id: 'wall-right', x: worldWidth - 40, y: -450, w: 80, h: 1700, style: FLOOR_STYLE });

  const bgEyeColors =
    difficulty === 'Hard'
      ? ['rgba(255, 65, 65, 0.92)', 'rgba(255, 195, 195, 0.85)', 'rgba(255, 120, 60, 0.88)']
      : ['rgba(240, 248, 255, 0.88)', 'rgba(255, 220, 180, 0.84)', 'rgba(200, 235, 255, 0.85)'];

  const bgCount = 5 + (safeLevel % 3);
  for (let b = 0; b < bgCount; b++) {
    const span = worldWidth / bgCount;
    const minX = b * span * 0.44 + 60;
    const maxX = minX + 1080;
    const kindIdx = (safeLevel * 3 + b * 4 + Math.floor(rng() * BG_GIANT_KINDS.length)) % BG_GIANT_KINDS.length;
    backgroundGiants.push({
      id: `bg-giant-${b}`,
      x: minX + rng() * 580,
      y: 555 + (rng() - 0.5) * 32,
      parallax: 0.24 + (b % 4) * 0.075,
      height: 350 + rng() * 210,
      kind: BG_GIANT_KINDS[kindIdx],
      speed: 20 + rng() * 20 + escalation * 12,
      minX,
      maxX,
      dir: b % 2 === 0 ? 1 : -1,
      stridePhase: rng() * Math.PI * 2,
      seed: rng(),
      eyeCount: 2 + Math.floor(rng() * 7),
      eyeColor: bgEyeColors[b % bgEyeColors.length],
      hornSpread: 24 + Math.floor(rng() * 55),
      tendrilCount: rng() < 0.25 ? 0 : 2 + Math.floor(rng() * 5),
      hasWings: rng() < 0.42,
    });
  }

  const structures = generateDimensionStructures(worldWidth, rng, safeLevel);

  return {
    levelNumber: safeLevel,
    difficulty,
    realm,
    dimension,
    isBossLevel,
    worldWidth,
    worldHeight: 1250,
    spawnX: 110,
    spawnY: BASE_GROUND_Y - 52,
    exitX,
    exitY,
    exitStyle,
    solids,
    slopes,
    ladders,
    crushers,
    electricPools,
    bridges,
    boxes,
    traps,
    spikes,
    platforms,
    saws,
    pendulums,
    levers,
    plates,
    gates,
    shadows,
    flickerLights,
    relics,
    rocks,
    backgroundGiants,
    pathwayGiants,
    checkpoints,
    questZones,
    lightShafts,
    structures,
  };
}

function generateDimensionStructures(worldWidth: number, rng: () => number, levelOffset = 1): PropStructure[] {
  const motifs: BackgroundMotif[] = [
    'trees',
    'cranes',
    'cages',
    'monoliths',
    'ribs',
    'stalactites',
    'cathedral',
    'spires',
  ];
  const pickMotif = (x: number, offset: number): BackgroundMotif => {
    const zoneIdx = Math.floor((Math.max(0, x) + offset) / 340);
    return motifs[(zoneIdx + levelOffset * 3 + Math.floor(rng() * 3)) % motifs.length];
  };

  const list: PropStructure[] = [];
  const farCount = Math.ceil(worldWidth / 85);
  for (let i = 0; i < farCount; i++) {
    const x = -180 + i * 85 + rng() * 42;
    list.push({
      x,
      y: 625,
      height: 340 + rng() * 280,
      width: 12 + rng() * 18,
      layer: 'far',
      seed: rng(),
      motif: pickMotif(x, 0),
    });
  }
  const midCount = Math.ceil(worldWidth / 135);
  for (let i = 0; i < midCount; i++) {
    const x = -100 + i * 135 + rng() * 60;
    list.push({
      x,
      y: 625,
      height: 380 + rng() * 300,
      width: 20 + rng() * 24,
      layer: 'mid',
      seed: rng(),
      motif: pickMotif(x, 180),
    });
  }
  const nearCount = Math.ceil(worldWidth / 310);
  for (let i = 0; i < nearCount; i++) {
    const x = 90 + i * 310 + rng() * 120;
    list.push({
      x,
      y: 635,
      height: 470 + rng() * 280,
      width: 38 + rng() * 26,
      layer: 'near',
      seed: rng(),
      motif: pickMotif(x, 90),
    });
  }
  return list;
}
