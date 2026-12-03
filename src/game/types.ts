export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'LEVEL_TRANSITION' | 'VICTORY';

export type DifficultyMode = 'Easy' | 'Normal' | 'Hard';

export type LightingMode = 'dark' | 'light';

export type PlayerSkinId = 'classic' | 'crimson' | 'forest' | 'sunlight' | 'ocean' | 'royal';

export type DimensionId =
  | 'foggy_woods'
  | 'industrial_ruins'
  | 'spider_caverns'
  | 'underwater_abyss'
  | 'nightmare_realm'
  | 'shattered_catacombs'
  | 'ashen_wasteland'
  | 'eldritch_spire';

export interface RealmProfile {
  mode: DifficultyMode;
  realmNameUz: string;
  descUz: string;
  skyTint: [number, number, number];
  fogTint: [number, number, number];
  rimColor: string;
  eyeAccent: string;
  darknessDelta: number;
  fogStrength: number;
  speedMult: number;
  pauseMult: number;
  detectMult: number;
  trapMult: number;
}

export interface DimensionTheme {
  id: DimensionId;
  nameUz: string;
  skyTop: [number, number, number];
  skyMid: [number, number, number];
  skyBot: [number, number, number];
  fogColor: string;
  fogAlpha: number;
  particleType: 'dust' | 'ash' | 'bubbles' | 'spores' | 'static';
  darknessAlpha: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface SolidBlock extends Rect {
  id: string;
  style?: 'earth' | 'wood' | 'stone' | 'ruin';
}

export interface SlopeRamp {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  style?: 'earth' | 'wood' | 'stone' | 'ruin';
}

export type ExitStyle =
  | 'portal_arch'
  | 'cliff_beacon'
  | 'abyss_descent'
  | 'ancient_lift'
  | 'monolith_shrine';

export interface Ladder {
  id: string;
  x: number; // anchor X
  yTop: number;
  yBottom: number;
  w: number;
  kind: 'ladder' | 'rope';
  angle?: number;
  angularVel?: number;
  creakTimer?: number;
}

export interface Crusher {
  id: string;
  x: number;
  yTop: number; // housing top
  w: number;
  restY: number; // bottom when retracted
  slamY: number; // bottom when slammed down
  currentBottomY: number;
  phase: number;
  cycleSpeed: number;
  slammedThisCycle: boolean;
}

export interface ElectricPool {
  id: string;
  x: number;
  y: number; // surface Y
  w: number;
  h: number;
  phase: number;
  cycleSpeed: number;
  isLive: boolean;
  disabled: boolean; // can be shut off by lever
}

export interface CollapseBridge {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  state: 'intact' | 'shaking' | 'fallen';
  timer: number;
}

export type PushObjectKind =
  | 'wood_crate'
  | 'iron_crate'
  | 'mine_cart'
  | 'stone_boulder'
  | 'log_roller'
  | 'corpse_cage'
  | 'spike_weight';

export interface PushBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  initialX: number;
  initialY: number;
  grounded: boolean;
  material: 'wood' | 'iron';
  kind?: PushObjectKind;
  wheelAngle?: number;
  ridingPlatformId: string | null;
}

export interface BearTrap {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  triggered: boolean;
  disarmedByBox: boolean;
  snapTimer: number;
}

export interface SpikePit extends Rect {
  id: string;
  breakable?: boolean;
  pullable?: boolean;
  broken?: boolean;
  initialX?: number;
}

export interface MovingPlatform {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  phase: number;
  dx: number;
  dy: number;
  active: boolean;
}

export interface SawBlade {
  id: string;
  cx: number;
  cy: number;
  radius: number;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  speed: number;
  phase: number;
  angle: number;
}

export interface Pendulum {
  id: string;
  pivotX: number;
  pivotY: number;
  length: number;
  bobRadius: number;
  maxAngle: number;
  speed: number;
  phase: number;
  currentAngle: number;
  bobX: number;
  bobY: number;
}

export interface Lever {
  id: string;
  x: number;
  y: number;
  activated: boolean;
  targetIds: string[];
}

export interface PressurePlate {
  id: string;
  x: number;
  y: number;
  w: number;
  pressed: boolean;
  latch?: boolean;
  targetIds: string[];
}

export interface Gate {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  openOffsetY: number;
  currentOffsetY: number;
  isOpen: boolean;
}

export type ShadowSpotStyle =
  | 'hollow'
  | 'bramble'
  | 'pillar'
  | 'dugout'
  | 'crypt'
  | 'crate_stack'
  | 'bone_rib'
  | 'iron_pipe'
  | 'hanging_shroud'
  | 'grave_niche';

export interface ShadowSpot {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  style: ShadowSpotStyle;
  isUnderground?: boolean;
  depth?: number;
}

export interface FlickerLight {
  id: string;
  x: number;
  y: number;
  radius: number;
  seed: number;
  intensity: number;
  isFlickering: boolean;
}

export interface RelicItem {
  id: string;
  x: number;
  y: number; // ground surface Y
  collected: boolean;
  amount: number;
  isDroppedStack?: boolean;
}

export interface RockPickup {
  id: string;
  x: number;
  y: number;
  collected: boolean;
}

export interface ThrownRock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  landed: boolean;
  life: number;
  emittedSound: boolean;
}

export interface SoundRipple {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
}

export type ColossalMonsterKind =
  // Giants (Devlar)
  | 'titan_giant'
  | 'bone_colossus'
  | 'armored_juggernaut'
  // Giant Insects (Hasharotlar)
  | 'giant_spider'
  | 'towering_centipede'
  | 'giant_scorpion'
  | 'winged_locust'
  | 'mantis_horror'
  // Monstrous Animals (Hayvonlar)
  | 'shadow_wolf'
  | 'abyssal_bear'
  | 'colossal_serpent'
  | 'abyssal_leviathan'
  // Dinosaurs (Dinozavrlar)
  | 'shadow_trex'
  | 'raptor_alpha'
  | 'spined_spinosaurus'
  | 'armored_ankylo'
  // Eldritch & Final Boss
  | 'eldritch_eye_horror'
  | 'final_sovereign';

export type MonsterCategory = 'giant' | 'insect' | 'animal' | 'dinosaur' | 'eldritch';

export interface MonsterVariant {
  spineCount: number;
  hornLength: number;
  eyeCount: number;
  eyeColor: string;
  gaitStyle: 'stalk' | 'lunge' | 'prowl' | 'heavy';
  crestSeed: number;
  extraLimbs: number;
  wingSpan: number;
  tailMode: 'none' | 'whip' | 'stinger' | 'club' | 'tentacles';
  headStyle: 'standard' | 'crowned' | 'splitjaw' | 'antlered' | 'proboscis';
  auraTendrils: number;
  bodyWidthMult: number;
  bodyHeightMult: number;
}

export type BackgroundGiantKind =
  | 'eldritch_spider'
  | 'ribbed_titan'
  | 'horned_stag_horror'
  | 'sky_wyrm'
  | 'colossal_rex'
  | 'sauropod_phantom'
  | 'multi_limbed_crawler'
  | 'winged_nightmare'
  | 'centipede_arch'
  | 'watcher_monolith';

export interface BackgroundGiant {
  id: string;
  x: number;
  y: number;
  parallax: number;
  height: number;
  kind: BackgroundGiantKind;
  speed: number;
  minX: number;
  maxX: number;
  dir: 1 | -1;
  stridePhase: number;
  seed: number;
  eyeCount: number;
  eyeColor: string;
  hornSpread?: number;
  tendrilCount?: number;
  hasWings?: boolean;
}

export interface PathwayGiant {
  id: string;
  kind: ColossalMonsterKind;
  category: MonsterCategory;
  nameUz: string;
  isBoss: boolean;
  scale: number;
  variant: MonsterVariant;
  x: number;
  y: number;
  minX: number;
  maxX: number;
  speed: number;
  dir: 1 | -1;
  pauseTimer: number;
  stridePhase: number;
  bodyWidth: number;
  bodyHeight: number;
  detectRange: number;
  reachHeight: number;
  stepSoundTimer: number;
  voiceSoundTimer: number;
  investigateX: number | null;
  investigateTimer: number;
}

export interface Checkpoint {
  id: string;
  x: number;
  y: number;
  reached: boolean;
}

export interface QuestZone {
  id: string;
  triggerX: number;
  objectiveUz: string;
  hintUz: string;
}

export interface LightShaft {
  x: number;
  width: number;
  angle: number;
  intensity: number;
}

export type BackgroundMotif =
  | 'trees'
  | 'cranes'
  | 'cages'
  | 'monoliths'
  | 'ribs'
  | 'stalactites'
  | 'cathedral'
  | 'spires';

export interface PropStructure {
  x: number;
  y: number;
  height: number;
  width: number;
  layer: 'far' | 'mid' | 'near';
  seed: number;
  motif?: BackgroundMotif;
}

export interface LedgeGrabState {
  side: 1 | -1; // direction facing the wall/ledge
  edgeX: number;
  edgeY: number;
  mode: 'hang' | 'climb_up' | 'climb_down';
  progress: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
}

export type PlayerDeathMode =
  | 'ragdoll'
  | 'impaled_spike'
  | 'impaled_blade'
  | 'bear_trap'
  | 'crushed'
  | 'electrocuted'
  | 'mauled';

export type CoopRole = 'none' | 'host' | 'guest';

export type CoopStatus = 'idle' | 'creating' | 'waiting' | 'joining' | 'connected' | 'error';

export interface PlayerState {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  slopeAngle: number;
  renderSlopeAngle: number;
  peakAirY: number;
  stumbleTimer: number;
  ledgeGrab: LedgeGrabState | null;
  climbingLadderId: string | null;
  ropeDist: number;
  climbCycle: number;
  coyoteTimer: number;
  jumpBufferTimer: number;
  crouching: boolean;
  inShadowZone: boolean;
  hiddenInShadow: boolean;
  pushingDir: -1 | 0 | 1;
  grabbingBoxId: string | null;
  grabbingSpikeId: string | null;
  ridingPlatformId: string | null;
  walkCycle: number;
  blinkTimer: number;
  isBlinking: boolean;
  squashX: number;
  squashY: number;
  dead: boolean;
  deathTimer: number;
  deathMaxTimer: number;
  deathCause: string;
  deathMode: PlayerDeathMode;
  deathAngle: number;
  deathAngularVel: number;
  deathPinX: number;
  deathPinY: number;
  stepSoundTimer: number;
  flashlightOn: boolean;
  flashlightAngle: number;
}

export interface RemotePlayerState {
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  grounded: boolean;
  slopeAngle: number;
  renderSlopeAngle: number;
  crouching: boolean;
  climbingLadderId: string | null;
  ropeDist: number;
  climbCycle: number;
  ledgeGrab: LedgeGrabState | null;
  hiddenInShadow: boolean;
  pushingDir: -1 | 0 | 1;
  grabbingBoxId: string | null;
  grabbingSpikeId: string | null;
  stumbleTimer: number;
  walkCycle: number;
  squashX: number;
  squashY: number;
  dead: boolean;
  deathMode: PlayerDeathMode;
  deathAngle: number;
  deathPinX: number;
  deathPinY: number;
  flashlightOn: boolean;
  flashlightAngle: number;
  isBlinking: boolean;
  skinId: PlayerSkinId;
}

export interface CoopBoxSnapshot {
  id: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  wheelAngle?: number;
}

export interface CoopMonsterSnapshot {
  id: string;
  x: number;
  dir: 1 | -1;
  pauseTimer: number;
  stridePhase: number;
  investigateX: number | null;
  investigateTimer: number;
}

export interface CoopWorldSnapshot {
  levelNumber: number;
  difficulty: DifficultyMode;
  lightingMode: LightingMode;
  phase: GamePhase;
  host: RemotePlayerState;
  boxes: CoopBoxSnapshot[];
  levers: boolean[];
  plates: boolean[];
  gates: { isOpen: boolean; currentOffsetY: number }[];
  bridges: { state: 'intact' | 'shaking' | 'fallen'; timer: number }[];
  platforms: { x: number; y: number; phase: number; active: boolean }[];
  relics: boolean[];
  rocks: boolean[];
  traps: { triggered: boolean; disarmedByBox: boolean }[];
  spikes: { x: number; broken?: boolean }[];
  monsters: CoopMonsterSnapshot[];
  activeCheckpointIndex: number;
  deaths: number;
  playTime: number;
}

export type CoopEvent =
  | { type: 'LEVER'; index: number }
  | { type: 'COLLECT_RELIC'; index: number }
  | { type: 'COLLECT_ROCK'; index: number }
  | { type: 'THROW_ROCK'; x: number; y: number; vx: number; vy: number }
  | { type: 'PUSH_BOX'; id: string; x: number; vx: number; wheelAngle?: number }
  | { type: 'PULL_SPIKE'; id: string; x: number }
  | { type: 'CHECKPOINT'; index: number }
  | { type: 'EXIT_LEVEL'; levelNumber: number }
  | { type: 'RESPAWN' }
  | { type: 'LIGHTING_MODE'; mode: LightingMode };

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
  color: string;
  gravity: number;
}

export interface DustMote {
  x: number;
  y: number;
  radius: number;
  vx: number;
  vy: number;
  alpha: number;
  phase: number;
}

export interface HudSnapshot {
  levelNumber: number;
  totalLevels: number;
  difficulty: DifficultyMode;
  realmNameUz: string;
  dimensionNameUz: string;
  objectiveUz: string;
  hintUz: string;
  deaths: number;
  elapsedSeconds: number;
  relicsCount: number;
  droppedRelicsHere: number;
  rocksCount: number;
  isBossLevel: boolean;
  nearbyPromptUz: string | null;
  isHidden: boolean;
  dangerLevel: number;
  nearbyMonsterNameUz: string | null;
  flashlightOn: boolean;
  lightingMode: LightingMode;
  skinId: PlayerSkinId;
  coopCode: string | null;
  coopRole: CoopRole;
  coopPartnerConnected: boolean;
}
