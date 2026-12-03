import { BackgroundGiant, LightingMode, PathwayGiant } from './types';

export interface EyeLightSource {
  screenX: number;
  screenY: number;
  radius: number;
  color: string;
  slit: boolean;
  angle: number;
  glowRadius: number;
  intensity: number;
  isBackground: boolean;
  isPlayer?: boolean;
}

export interface MonsterRenderContext {
  worldTime: number;
  rimColor: string;
  playerX: number;
  playerY: number;
  camX: number;
  camY: number;
  shakeX: number;
  shakeY: number;
  eyeLights: EyeLightSource[];
  lightingMode: LightingMode;
  levelNumber?: number;
}

export type DaylightAnimalKind =
  | 'wolf'
  | 'bear'
  | 'tiger'
  | 'lion'
  | 'elephant'
  | 'stag'
  | 'boar'
  | 'fox'
  | 'dino_green'
  | 'tortoise';

export interface DaylightAnimalInfo {
  kind: DaylightAnimalKind;
  nameUz: string;
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

const DAYLIGHT_ANIMALS: DaylightAnimalInfo[] = [
  { kind: 'wolf', nameUz: "Kulrang o'rmon bo'risi", primaryColor: '#64748b', secondaryColor: '#e2e8f0', accentColor: '#334155' },
  { kind: 'bear', nameUz: "Qo'ng'ir ayiq", primaryColor: '#7c4a2d', secondaryColor: '#d6a87c', accentColor: '#4a2a18' },
  { kind: 'tiger', nameUz: "Malla yo'lbars", primaryColor: '#ea580c', secondaryColor: '#fef3c7', accentColor: '#1e1b18' },
  { kind: 'lion', nameUz: 'Oltin sher', primaryColor: '#eab308', secondaryColor: '#fef08a', accentColor: '#9a3412' },
  { kind: 'elephant', nameUz: 'Kulrang fil', primaryColor: '#6b7c93', secondaryColor: '#cbd5e1', accentColor: '#f8fafc' },
  { kind: 'stag', nameUz: "Shoxdor bug'u", primaryColor: '#b45309', secondaryColor: '#fde68a', accentColor: '#78350f' },
  { kind: 'boar', nameUz: "Yovvoyi to'ng'iz", primaryColor: '#854d0e', secondaryColor: '#d6b48c', accentColor: '#422006' },
  { kind: 'fox', nameUz: 'Qizil tulki', primaryColor: '#f97316', secondaryColor: '#fff7ed', accentColor: '#7c2d12' },
  { kind: 'dino_green', nameUz: 'Yashil dinozavr', primaryColor: '#16a34a', secondaryColor: '#bbf7d0', accentColor: '#15803d' },
  { kind: 'tortoise', nameUz: 'Rangli toshbaqa', primaryColor: '#0d9488', secondaryColor: '#f59e0b', accentColor: '#115e59' },
];

export function getDaylightAnimalInfo(g: PathwayGiant, levelNumber = 1): DaylightAnimalInfo {
  const seedHash = Math.floor((g.variant?.crestSeed ?? 0.3) * 17) + (g.id.charCodeAt(g.id.length - 1) || 0);
  const idx = Math.abs((levelNumber - 1) * 3 + seedHash) % DAYLIGHT_ANIMALS.length;
  const base = DAYLIGHT_ANIMALS[idx];
  return {
    ...base,
    nameUz: g.isBoss ? `Katta ${base.nameUz}` : base.nameUz,
  };
}

let activeMonsterCtx: CanvasRenderingContext2D | null = null;
let activeIsLight = false;

function toScreen(
  worldX: number,
  worldY: number,
  rc: MonsterRenderContext
): { sx: number; sy: number } {
  return {
    sx: worldX - rc.camX + rc.shakeX,
    sy: worldY - rc.camY + rc.shakeY,
  };
}

function makeMuscleGrad(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  highlight = '#191e27',
  core = '#030305'
): CanvasGradient {
  const g = ctx.createRadialGradient(x - r * 0.22, y - r * 0.28, r * 0.08, x, y, r);
  if (activeIsLight) {
    g.addColorStop(0, '#50565c');
    g.addColorStop(0.55, '#333940');
    g.addColorStop(1, '#22272c');
  } else {
    g.addColorStop(0, highlight);
    g.addColorStop(0.55, '#07080c');
    g.addColorStop(1, core);
  }
  return g;
}

function pushWorldEye(
  wx: number,
  wy: number,
  radius: number,
  color: string,
  slit: boolean,
  angle: number,
  glowRadius: number,
  intensity: number,
  rc: MonsterRenderContext,
  scale = 1,
  pivotX = 0,
  pivotY = 0
): void {
  if (rc.lightingMode === 'light' && activeMonsterCtx) {
    const c = activeMonsterCtx;
    const er = Math.max(2.2, radius * 1.05);
    c.save();
    c.translate(wx, wy);
    c.fillStyle = '#ece6d8';
    c.beginPath();
    c.ellipse(0, 0, er * 1.25, er * 0.95, 0, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(30, 34, 38, 0.55)';
    c.lineWidth = 0.8;
    c.stroke();

    const lookDir = rc.playerX >= pivotX ? 0.22 : -0.22;
    c.fillStyle = '#1b1e23';
    c.beginPath();
    c.arc(lookDir * er, 0, er * 0.52, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = '#ffffff';
    c.beginPath();
    c.arc(lookDir * er - er * 0.16, -er * 0.2, Math.max(0.7, er * 0.18), 0, Math.PI * 2);
    c.fill();
    c.restore();
    return;
  }

  const scaledX = pivotX + (wx - pivotX) * scale;
  const scaledY = pivotY + (wy - pivotY) * scale;
  const { sx, sy } = toScreen(scaledX, scaledY, rc);
  const trackAngle = angle + Math.atan2(rc.playerY - scaledY, rc.playerX - scaledX) * 0.08;
  rc.eyeLights.push({
    screenX: sx,
    screenY: sy,
    radius: radius * scale,
    color,
    slit,
    angle: trackAngle,
    glowRadius: glowRadius * scale,
    intensity,
    isBackground: false,
  });
}

function drawEyeSocket(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  rim: string
): void {
  if (activeIsLight) {
    ctx.save();
    ctx.fillStyle = 'rgba(28, 32, 36, 0.55)';
    ctx.beginPath();
    ctx.ellipse(x, y, r * 1.45, r * 1.15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.fillStyle = '#010102';
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.85, r * 1.45, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.8;
  for (let v = 0; v < 5; v++) {
    const a = (v / 5) * Math.PI * 2 + 0.4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 1.0);
    ctx.lineTo(x + Math.cos(a + 0.15) * r * 2.5, y + Math.sin(a + 0.15) * r * 2.2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawJointedLimb(
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  w1: number,
  w2: number,
  rim: string,
  clawDir = 1
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Upper muscular bone segment
  const grad = ctx.createLinearGradient(x0, y0, x1, y1);
  if (activeIsLight) {
    grad.addColorStop(0, '#444a50');
    grad.addColorStop(1, '#272c31');
  } else {
    grad.addColorStop(0, '#12161e');
    grad.addColorStop(1, '#030305');
  }
  ctx.strokeStyle = grad;
  ctx.lineWidth = w1;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.stroke();

  // Lower sinewy limb
  ctx.strokeStyle = activeIsLight ? '#2c3136' : '#040507';
  ctx.lineWidth = w2;
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  // Exposed bone spur / joint knuckle at knee/elbow
  ctx.fillStyle = activeIsLight ? '#383e45' : '#0e1118';
  ctx.strokeStyle = rim;
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(x1, y1, w2 * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!activeIsLight) {
    // Anatomical tendon highlights & stretched sinew chords
    ctx.strokeStyle = rim;
    ctx.lineWidth = Math.max(0.85, w2 * 0.14);
    ctx.beginPath();
    ctx.moveTo(x0, y0 - w1 * 0.25);
    ctx.lineTo(x1, y1 - w2 * 0.22);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    // Secondary inner tendon strand across joint
    ctx.strokeStyle = 'rgba(200, 212, 228, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo((x0 + x1) * 0.5, (y0 + y1) * 0.5);
    ctx.quadraticCurveTo(x1 - clawDir * w2 * 0.6, y1, (x1 + x2) * 0.5, (y1 + y2) * 0.5);
    ctx.stroke();
  }

  // Foot / claws
  const clawEnd = activeIsLight ? 0 : 1;
  for (let c = -clawEnd; c <= clawEnd; c++) {
    const tipX = x2 + clawDir * (activeIsLight ? 6 : 9 + c * 3.2);
    const tipY = y2 + 2.5;
    ctx.fillStyle = activeIsLight ? '#23272b' : '#020203';
    ctx.beginPath();
    ctx.moveTo(x2, y2 - 1);
    ctx.quadraticCurveTo(x2 + clawDir * 4, y2 - 3.5, tipX, tipY);
    ctx.lineTo(x2 + clawDir * (2.5 + c * 1.5), y2 + 1.5);
    ctx.closePath();
    ctx.fill();

    if (!activeIsLight) {
      ctx.strokeStyle = 'rgba(220, 228, 240, 0.55)';
      ctx.lineWidth = 0.75;
      ctx.beginPath();
      ctx.moveTo(x2 + clawDir * 3, y2 - 1.5);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawRibcage(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  w: number,
  h: number,
  dir: 1 | -1,
  count: number,
  rim: string
): void {
  if (activeIsLight) return;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const ry = cy - h * 0.42 + t * h * 0.84;
    const rw = w * (0.68 + Math.sin(t * Math.PI) * 0.34);

    // Dark recessed cavity behind rib
    ctx.strokeStyle = '#010102';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx - dir * rw * 0.42, ry - 4);
    ctx.quadraticCurveTo(cx + dir * rw * 0.64, ry + 4, cx + dir * rw * 0.14, ry + 12);
    ctx.stroke();

    // Pale exposed bone ridge
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.65;
    ctx.beginPath();
    ctx.moveTo(cx - dir * rw * 0.42, ry - 5);
    ctx.quadraticCurveTo(cx + dir * rw * 0.62, ry + 3, cx + dir * rw * 0.14, ry + 11);
    ctx.stroke();
  }
  ctx.restore();
}

function drawTatteredFlesh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  count: number,
  worldTime: number,
  seed = 0
): void {
  if (activeIsLight) return;
  ctx.save();
  ctx.fillStyle = '#030305';
  ctx.strokeStyle = 'rgba(175, 188, 206, 0.18)';
  ctx.lineWidth = 0.8;
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) - 0.5 : 0;
    const sx = x + t * width;
    const len = 14 + ((i * 11 + Math.floor(seed * 20)) % 18);
    const sway = Math.sin(worldTime * 3.4 + i * 1.5 + seed) * 3.5;
    ctx.beginPath();
    ctx.moveTo(sx - 2.5, y);
    ctx.quadraticCurveTo(sx + sway * 0.5, y + len * 0.55, sx + sway, y + len);
    ctx.lineTo(sx + 2.5, y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

function drawSalivaStrands(
  ctx: CanvasRenderingContext2D,
  jawX: number,
  jawY: number,
  dir: 1 | -1,
  worldTime: number,
  count = 3
): void {
  if (activeIsLight) return;
  ctx.save();
  for (let i = 0; i < count; i++) {
    const sx = jawX + dir * (3 + i * 6.5);
    const len = 12 + ((Math.sin(worldTime * 3.6 + i * 1.9) + 1) * 0.5) * 18;
    ctx.strokeStyle = 'rgba(225, 236, 250, 0.48)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(sx, jawY);
    ctx.quadraticCurveTo(
      sx + Math.sin(worldTime * 4.2 + i) * 2.5,
      jawY + len * 0.55,
      sx,
      jawY + len
    );
    ctx.stroke();

    ctx.fillStyle = 'rgba(242, 248, 255, 0.66)';
    ctx.beginPath();
    ctx.arc(sx, jawY + len, 1.5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawJaggedTeeth(
  ctx: CanvasRenderingContext2D,
  startX: number,
  y: number,
  dir: 1 | -1,
  count: number,
  spacing: number,
  length: number,
  pointDown: boolean
): void {
  ctx.save();
  const s = pointDown ? 1 : -1;
  if (!activeIsLight) {
    // Subtle dark wet gum line
    ctx.strokeStyle = 'rgba(130, 32, 38, 0.45)';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(startX - dir * 2, y);
    ctx.lineTo(startX + dir * (count - 0.5) * spacing, y);
    ctx.stroke();
  }

  for (let i = 0; i < count; i++) {
    const tx = startX + dir * i * spacing;
    const h = (activeIsLight ? length * 0.65 : length) * (0.78 + ((i * 7) % 3) * 0.22);
    ctx.fillStyle = activeIsLight ? 'rgba(235, 232, 222, 0.9)' : 'rgba(232, 238, 246, 0.84)';
    ctx.beginPath();
    ctx.moveTo(tx - 1.9, y);
    ctx.lineTo(tx + dir * 0.9, y + s * h);
    ctx.lineTo(tx + 2.3, y);
    ctx.closePath();
    ctx.fill();

    // Inner back-row needle fang
    if (i < count - 1) {
      const bx = tx + dir * spacing * 0.5;
      ctx.fillStyle = 'rgba(180, 190, 206, 0.52)';
      ctx.beginPath();
      ctx.moveTo(bx - 1.2, y);
      ctx.lineTo(bx + dir * 0.4, y + s * h * 0.7);
      ctx.lineTo(bx + 1.4, y);
      ctx.closePath();
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawForkedTongue(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  dir: 1 | -1,
  worldTime: number,
  len = 20
): void {
  const flick = Math.sin(worldTime * 11) * 4;
  ctx.save();
  ctx.strokeStyle = 'rgba(115, 28, 34, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.quadraticCurveTo(x + dir * len * 0.55, y + flick, x + dir * len, y + 3 + flick * 0.6);
  ctx.stroke();

  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(x + dir * len, y + 3 + flick * 0.6);
  ctx.lineTo(x + dir * (len + 6), y - 2 + flick);
  ctx.moveTo(x + dir * len, y + 3 + flick * 0.6);
  ctx.lineTo(x + dir * (len + 6), y + 7 + flick);
  ctx.stroke();
  ctx.restore();
}

export function renderUltraRealisticMonster(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const isLight = rc.lightingMode === 'light';
  if (isLight) {
    renderDaylightWildAnimal(ctx, g, rc);
    return;
  }

  activeMonsterCtx = ctx;
  activeIsLight = false;

  const breathe = Math.sin(rc.worldTime * 2.7 + g.stridePhase * 0.2) * 3.8;
  const distToPlayer = Math.abs(rc.playerX - g.x);
  const nearPlayer = distToPlayer < 460;
  const stalkFactor = nearPlayer ? Math.max(0, 1 - distToPlayer / 460) : 0;
  const headTwitch = nearPlayer
    ? Math.sin(rc.worldTime * 19) * (0.055 + stalkFactor * 0.04) + Math.cos(rc.worldTime * 31) * 0.028
    : Math.sin(rc.worldTime * 3.5) * 0.015;

  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(g.scale * (1 + stalkFactor * 0.03), g.scale * (1 - stalkFactor * 0.015));
  if (stalkFactor > 0.15) {
    ctx.rotate(g.dir * stalkFactor * 0.045);
  }
  ctx.translate(-g.x, -g.y);

  drawPathwayMonsterBackMutations(ctx, g, rc, breathe);

  switch (g.kind) {
    case 'titan_giant':
      drawTitanGiant(ctx, g, rc, breathe, headTwitch);
      break;
    case 'bone_colossus':
      drawBoneColossus(ctx, g, rc, breathe, headTwitch);
      break;
    case 'armored_juggernaut':
      drawArmoredJuggernaut(ctx, g, rc, breathe);
      break;
    case 'giant_spider':
      drawGiantSpider(ctx, g, rc, breathe, headTwitch);
      break;
    case 'towering_centipede':
      drawToweringCentipede(ctx, g, rc);
      break;
    case 'giant_scorpion':
      drawGiantScorpion(ctx, g, rc, breathe);
      break;
    case 'winged_locust':
      drawWingedLocust(ctx, g, rc);
      break;
    case 'mantis_horror':
      drawMantisHorror(ctx, g, rc, headTwitch);
      break;
    case 'shadow_wolf':
      drawShadowWolf(ctx, g, rc, breathe, headTwitch);
      break;
    case 'abyssal_bear':
      drawAbyssalBear(ctx, g, rc, breathe);
      break;
    case 'colossal_serpent':
      drawColossalSerpent(ctx, g, rc);
      break;
    case 'abyssal_leviathan':
      drawAbyssalLeviathan(ctx, g, rc);
      break;
    case 'shadow_trex':
      drawShadowTRex(ctx, g, rc, breathe, headTwitch);
      break;
    case 'raptor_alpha':
      drawRaptorAlpha(ctx, g, rc, breathe, headTwitch);
      break;
    case 'spined_spinosaurus':
      drawSpinedSpinosaurus(ctx, g, rc, breathe);
      break;
    case 'armored_ankylo':
      drawArmoredAnkylo(ctx, g, rc, breathe);
      break;
    case 'eldritch_eye_horror':
      drawEldritchEyeHorror(ctx, g, rc);
      break;
    case 'final_sovereign':
      drawFinalSovereign(ctx, g, rc);
      break;
  }

  if (!isLight) {
    drawPathwayMonsterFrontMutations(ctx, g, rc, breathe);
  }

  if (g.investigateX !== null) {
    ctx.fillStyle = isLight ? 'rgba(30, 35, 42, 0.85)' : 'rgba(255, 255, 255, 0.9)';
    ctx.font = 'bold 17px "Cinzel", serif';
    ctx.textAlign = 'center';
    ctx.fillText('!', g.x, g.y - 242);
  }

  ctx.restore();
  activeMonsterCtx = null;
  activeIsLight = false;
}

function drawPathwayMonsterBackMutations(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const v = g.variant;
  const seed = v.crestSeed || 0.3;
  const bh = g.bodyHeight / Math.max(0.6, g.scale);
  const bw = g.bodyWidth / Math.max(0.6, g.scale);
  const coreY = g.y - bh * 0.56 + breathe * 0.5;

  // Procedural tattered membrane wings (bat/dragon/moth style)
  if ((v.wingSpan || 0) > 0) {
    const span = v.wingSpan;
    const flap = Math.sin(rc.worldTime * 3.1 + seed * 9) * 28;
    ctx.save();
    ctx.fillStyle = '#040507';
    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 1.4;
    for (const side of [-1, 1]) {
      const wx = g.x - g.dir * 12 + side * 8;
      const wy = coreY - bh * 0.12;
      ctx.beginPath();
      ctx.moveTo(wx, wy);
      ctx.quadraticCurveTo(
        wx + side * span * 0.52,
        wy - span * 0.65 - flap,
        wx + side * span,
        wy - span * 0.22 - flap * 0.7
      );
      ctx.lineTo(wx + side * span * 0.74, wy + 24);
      ctx.lineTo(wx + side * span * 0.45, wy + 12);
      ctx.lineTo(wx + side * span * 0.2, wy + 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // Procedural tail mutation behind torso
  if (v.tailMode && v.tailMode !== 'none') {
    const tailBaseX = g.x - g.dir * bw * 0.26;
    const tailBaseY = g.y - bh * 0.35;
    const wag = Math.sin(rc.worldTime * 2.6 + seed * 12) * 24;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#030305';
    if (v.tailMode === 'tentacles') {
      for (let t = 0; t < 3; t++) {
        ctx.lineWidth = 5.5 - t;
        ctx.beginPath();
        ctx.moveTo(tailBaseX, tailBaseY);
        ctx.bezierCurveTo(
          tailBaseX - g.dir * (65 + t * 18),
          tailBaseY - 30 + t * 24 + wag,
          tailBaseX - g.dir * (110 + t * 20),
          tailBaseY + 28 - t * 18 - wag,
          tailBaseX - g.dir * (140 + t * 18),
          tailBaseY - 12 + wag * 0.8
        );
        ctx.stroke();
      }
    } else {
      const tipX = tailBaseX - g.dir * (125 + seed * 45);
      const tipY = tailBaseY - (v.tailMode === 'stinger' ? 92 : 20) + wag * 0.7;
      ctx.lineWidth = v.tailMode === 'club' ? 11 : 7;
      ctx.beginPath();
      ctx.moveTo(tailBaseX, tailBaseY);
      ctx.quadraticCurveTo(tailBaseX - g.dir * 75, tailBaseY + 26, tipX, tipY);
      ctx.stroke();
      ctx.strokeStyle = rc.rimColor;
      ctx.lineWidth = 1.1;
      ctx.stroke();

      if (v.tailMode === 'club') {
        ctx.fillStyle = '#07080c';
        ctx.beginPath();
        ctx.ellipse(tipX, tipY, 16, 12, 0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (v.tailMode === 'stinger') {
        ctx.fillStyle = '#12151d';
        ctx.beginPath();
        ctx.moveTo(tipX, tipY - 5);
        ctx.lineTo(tipX + g.dir * 26, tipY - 18);
        ctx.lineTo(tipX + 4, tipY + 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }
}

function drawPathwayMonsterFrontMutations(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const v = g.variant;
  const seed = v.crestSeed || 0.3;
  const bh = g.bodyHeight / Math.max(0.6, g.scale);
  const bw = g.bodyWidth / Math.max(0.6, g.scale);
  const shoulderY = g.y - bh * 0.65 + breathe * 0.4;

  // Extra grasping limbs protruding from ribcage/flanks
  if ((v.extraLimbs || 0) > 0) {
    const count = Math.min(4, v.extraLimbs);
    for (let i = 0; i < count; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const reach = Math.sin(g.stridePhase * 1.3 + i * 1.7) * 18;
      const sx = g.x + side * bw * 0.14;
      const sy = shoulderY + i * 16;
      const ex = sx + g.dir * (38 + seed * 24) + side * 14;
      const ey = sy + 28 + reach * 0.5;
      const hx = ex + g.dir * 24 + reach * 0.3;
      const hy = ey + 34;
      drawJointedLimb(ctx, sx, sy, ex, ey, hx, hy, 7.5, 4.5, rc.rimColor, g.dir);
    }
  }

  // Dorsal jagged spines & pulsating shadow barbs for lifelike horror silhouette
  const dorsalCount = Math.min(7, Math.max(3, v.spineCount));
  ctx.save();
  ctx.fillStyle = '#030305';
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 0.9;
  for (let s = 0; s < dorsalCount; s++) {
    const t = s / Math.max(1, dorsalCount - 1) - 0.5;
    const sx = g.x - g.dir * (10 + t * bw * 0.34);
    const sy = shoulderY - 6 + Math.abs(t) * 16;
    const h = 14 + (s % 2) * 9 + Math.sin(rc.worldTime * 4.5 + s) * 2.2;
    ctx.beginPath();
    ctx.moveTo(sx - 4, sy);
    ctx.lineTo(sx - g.dir * 8, sy - h);
    ctx.lineTo(sx + 4, sy + 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // Head/Crown asymmetrical horror protrusions & writhing aura tendrils
  if ((v.auraTendrils || 0) > 0) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let t = 0; t < v.auraTendrils; t++) {
      const ang = (t / v.auraTendrils) * Math.PI - Math.PI;
      const sway = Math.sin(rc.worldTime * 4.1 + t * 1.4 + seed * 6) * 16;
      const bx = g.x + Math.cos(ang) * bw * 0.16;
      const by = shoulderY - 12;
      ctx.strokeStyle = '#030305';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      ctx.moveTo(bx, by);
      ctx.quadraticCurveTo(bx + sway, by - 40, bx + sway * 1.5, by - 72 - (t % 2) * 18);
      ctx.stroke();
      ctx.strokeStyle = rc.rimColor;
      ctx.lineWidth = 0.95;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Extra head antlers / splitjaw spikes / crown horns
  if (v.headStyle && v.headStyle !== 'standard') {
    const hx = g.x + g.dir * bw * 0.22;
    const hy = g.y - bh * 0.82 + breathe * 0.3;
    ctx.save();
    ctx.strokeStyle = '#040507';
    ctx.lineCap = 'round';
    if (v.headStyle === 'antlered' || v.headStyle === 'crowned') {
      const branches = v.headStyle === 'antlered' ? 3 : 4;
      for (let b = 0; b < branches; b++) {
        const bx = hx - g.dir * (4 + b * 6);
        const by = hy - 10;
        const tx = bx - g.dir * (18 + b * 10);
        const ty = by - (28 + (b % 2) * 20 + v.hornLength * 0.45);
        ctx.lineWidth = 4.2;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx - g.dir * 8, by - 22, tx, ty);
        ctx.stroke();
        ctx.strokeStyle = rc.rimColor;
        ctx.lineWidth = 0.9;
        ctx.stroke();
        ctx.strokeStyle = '#040507';
      }
    } else if (v.headStyle === 'proboscis') {
      const flick = Math.sin(rc.worldTime * 5 + seed * 8) * 9;
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.moveTo(hx + g.dir * 10, hy + 8);
      ctx.quadraticCurveTo(hx + g.dir * 38, hy + 18 + flick, hx + g.dir * 52, hy + 34 + flick);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Extra asymmetric parasitic eye cluster near torso/shoulder
  if (v.eyeCount > 4) {
    const extras = Math.min(4, v.eyeCount - 4);
    for (let e = 0; e < extras; e++) {
      const ex = g.x + g.dir * (12 + ((e * 13) % 24)) - 10 + (e % 2) * 14;
      const ey = shoulderY - 18 + e * 11;
      pushWorldEye(ex, ey, 2.2 + (e % 2) * 0.7, v.eyeColor, true, 0.2, 22, 0.85, rc, g.scale, g.x, g.y);
    }
  }
}

function drawTitanGiant(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number,
  headTwitch: number
): void {
  const s = Math.sin(g.stridePhase);
  const c = Math.cos(g.stridePhase);
  const stride = s * 34;
  const bob = Math.abs(c) * 11;
  const hipY = g.y - 148 - bob;
  const headX = g.x + g.dir * 30;
  const headY = hipY - 138 + breathe * 0.5;

  drawJointedLimb(ctx, g.x - 16, hipY, g.x - 22 + stride * 0.45, hipY + 72, g.x - 14 + stride, g.y, 24, 17, rc.rimColor, g.dir);
  drawJointedLimb(ctx, g.x + 16, hipY, g.x + 10 - stride * 0.45, hipY + 72, g.x + 18 - stride, g.y, 24, 17, rc.rimColor, g.dir);

  // Sculpted hunched torso with exposed dorsal vertebrae & tattered flesh
  ctx.fillStyle = makeMuscleGrad(ctx, g.x, hipY - 70, 88);
  ctx.beginPath();
  ctx.ellipse(g.x, hipY - 70, 52 + breathe * 0.8, 84, g.dir * 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  drawTatteredFlesh(ctx, g.x - g.dir * 12, hipY - 10, 48, 5, rc.worldTime, g.variant.crestSeed);

  for (let v = 0; v < 7; v++) {
    const vy = hipY - 134 + v * 19;
    const vx = g.x - g.dir * (40 - v * 2);
    ctx.fillStyle = '#090b10';
    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.lineTo(vx - g.dir * (20 + (v % 2) * 9), vy - 9);
    ctx.lineTo(vx, vy + 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  drawRibcage(ctx, g.x + g.dir * 6, hipY - 75, 44, 76, g.dir, 6, 'rgba(215, 224, 238, 0.32)');

  const armSwing = -stride * 0.55;
  drawJointedLimb(ctx, g.x + g.dir * 22, hipY - 110, g.x + g.dir * 44 + armSwing * 0.5, hipY - 40, g.x + g.dir * 52 + armSwing, g.y - 12, 16, 11, rc.rimColor, g.dir);
  drawJointedLimb(ctx, g.x + g.dir * 14, hipY - 106, g.x + g.dir * 34 - armSwing * 0.4, hipY - 42, g.x + g.dir * 38 - armSwing * 0.7, g.y - 16, 14, 10, rc.rimColor, g.dir);

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTwitch);

  const jawDrop = 10 + Math.abs(Math.sin(rc.worldTime * 3.4)) * 13;
  // Dark crimson-black interior gullet
  ctx.fillStyle = 'rgba(55, 8, 12, 0.92)';
  ctx.beginPath();
  ctx.moveTo(-g.dir * 4, 8);
  ctx.lineTo(g.dir * 24, 10);
  ctx.lineTo(g.dir * 22, 16 + jawDrop);
  ctx.lineTo(-g.dir * 4, 20 + jawDrop * 0.5);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = makeMuscleGrad(ctx, 0, 0, 32);
  ctx.beginPath();
  ctx.ellipse(0, 0, 29, 24, g.dir * 0.14, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1;
  ctx.stroke();

  // Unhinged lower mandible
  ctx.fillStyle = '#050608';
  ctx.beginPath();
  ctx.moveTo(-g.dir * 10, 12);
  ctx.lineTo(g.dir * 24, 14 + jawDrop);
  ctx.lineTo(-g.dir * 8, 30 + jawDrop * 0.5);
  ctx.closePath();
  ctx.fill();

  drawJaggedTeeth(ctx, g.dir * 2, 10, g.dir, 6, 4.2, 6.8, true);
  drawJaggedTeeth(ctx, g.dir * 3, 15 + jawDrop * 0.85, g.dir, 5, 4.2, 5.2, false);
  drawSalivaStrands(ctx, g.dir * 6, 16 + jawDrop * 0.6, g.dir, rc.worldTime, 3);

  for (let i = 0; i < Math.min(4, g.variant.spineCount); i++) {
    ctx.fillStyle = '#040507';
    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(-10 + i * 7, -21);
    ctx.lineTo(-g.dir * 16 + i * 9, -24 - g.variant.hornLength);
    ctx.lineTo(-2 + i * 7, -21);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  drawEyeSocket(ctx, g.dir * 15, -4, 4.4, rc.rimColor);
  drawEyeSocket(ctx, g.dir * 5, -8, 2.7, rc.rimColor);
  ctx.restore();

  pushWorldEye(headX + g.dir * 15, headY - 4, 4.2, g.variant.eyeColor, true, g.dir * -0.15, 32, 0.98, rc, g.scale, g.x, g.y);
  pushWorldEye(headX + g.dir * 5, headY - 8, 2.6, g.variant.eyeColor, true, g.dir * -0.15, 20, 0.8, rc, g.scale, g.x, g.y);
}

function drawBoneColossus(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number,
  headTwitch: number
): void {
  const stride = Math.sin(g.stridePhase) * 30;
  const bob = Math.abs(Math.cos(g.stridePhase)) * 10;
  const hipY = g.y - 138 - bob;
  const headX = g.x + g.dir * 28;
  const headY = hipY - 134 + breathe * 0.4;

  drawJointedLimb(ctx, g.x - 14, hipY, g.x - 18 + stride * 0.5, hipY + 65, g.x - 10 + stride, g.y, 17, 12, 'rgba(225, 232, 245, 0.38)', g.dir);
  drawJointedLimb(ctx, g.x + 14, hipY, g.x + 10 - stride * 0.5, hipY + 65, g.x + 18 - stride, g.y, 17, 12, 'rgba(225, 232, 245, 0.38)', g.dir);

  ctx.fillStyle = makeMuscleGrad(ctx, g.x + g.dir * 8, hipY - 62, 76, '#1b202a');
  ctx.beginPath();
  ctx.ellipse(g.x + g.dir * 8, hipY - 62, 42 + breathe * 0.6, 76, g.dir * 0.24, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, g.x + g.dir * 10, hipY - 66, 48, 88, g.dir, 7, 'rgba(232, 238, 250, 0.46)');
  drawTatteredFlesh(ctx, g.x + g.dir * 6, hipY - 10, 38, 4, rc.worldTime, g.variant.crestSeed);

  for (let i = 0; i < 6; i++) {
    const sy = hipY - 120 + i * 21;
    const sx = g.x - g.dir * (24 - i * 2);
    ctx.fillStyle = '#090b10';
    ctx.strokeStyle = 'rgba(220, 228, 240, 0.35)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx - g.dir * 28, sy - 13);
    ctx.lineTo(sx, sy + 10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  drawJointedLimb(ctx, g.x + g.dir * 20, hipY - 98, g.x + g.dir * 42, hipY - 40, g.x + g.dir * 48 - stride * 0.5, g.y - 20, 12, 8, 'rgba(225, 232, 245, 0.38)', g.dir);

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTwitch);
  ctx.fillStyle = makeMuscleGrad(ctx, 0, 0, 30, '#1e2430');
  ctx.beginPath();
  ctx.ellipse(0, 0, 26, 29, g.dir * 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(230, 238, 250, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Cracked skull suture lines
  ctx.beginPath();
  ctx.moveTo(-6, -24);
  ctx.lineTo(2, -10);
  ctx.lineTo(-4, 2);
  ctx.stroke();

  const jawSnap = Math.abs(Math.sin(rc.worldTime * 5.5)) * 7;
  drawJaggedTeeth(ctx, g.dir * 3, 14, g.dir, 6, 3.8, 6.5, true);
  drawJaggedTeeth(ctx, g.dir * 3, 21 + jawSnap, g.dir, 5, 3.8, 4.8, false);
  drawSalivaStrands(ctx, g.dir * 6, 18 + jawSnap * 0.5, g.dir, rc.worldTime, 2);

  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.moveTo(-8, -22);
  ctx.lineTo(-g.dir * 18, -58);
  ctx.lineTo(6, -22);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  drawEyeSocket(ctx, g.dir * 10, -3, 3.5, 'rgba(225, 234, 248, 0.45)');
  drawEyeSocket(ctx, g.dir * 18, -2, 3.2, 'rgba(225, 234, 248, 0.45)');
  ctx.restore();

  pushWorldEye(headX + g.dir * 10, headY - 3, 3.4, g.variant.eyeColor, true, 0, 24, 0.94, rc, g.scale, g.x, g.y);
  pushWorldEye(headX + g.dir * 18, headY - 2, 3.1, g.variant.eyeColor, true, 0, 22, 0.9, rc, g.scale, g.x, g.y);
}

function drawArmoredJuggernaut(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const stride = Math.sin(g.stridePhase) * 24;
  const hipY = g.y - 132;
  const headX = g.x + g.dir * 20;
  const headY = hipY - 126;

  drawJointedLimb(ctx, g.x - 18, hipY, g.x - 20 + stride * 0.4, hipY + 62, g.x - 16 + stride * 0.7, g.y, 24, 20, rc.rimColor, g.dir);
  drawJointedLimb(ctx, g.x + 18, hipY, g.x + 16 - stride * 0.4, hipY + 62, g.x + 20 - stride * 0.7, g.y, 24, 20, rc.rimColor, g.dir);

  ctx.fillStyle = makeMuscleGrad(ctx, g.x, hipY - 56, 78, '#1c212b');
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(g.x - 58 - breathe * 0.4, hipY - 112);
  ctx.lineTo(g.x + 58 + breathe * 0.4, hipY - 112);
  ctx.lineTo(g.x + 40, hipY);
  ctx.lineTo(g.x - 40, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Battle scars & rivets across chest plate
  ctx.strokeStyle = 'rgba(215, 225, 240, 0.25)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(g.x - 32, hipY - 88);
  ctx.lineTo(g.x + 24, hipY - 38);
  ctx.moveTo(g.x + 28, hipY - 94);
  ctx.lineTo(g.x - 16, hipY - 46);
  ctx.stroke();

  for (const side of [-1, 1]) {
    ctx.fillStyle = '#07080c';
    ctx.strokeStyle = rc.rimColor;
    ctx.beginPath();
    ctx.arc(g.x + side * 48, hipY - 105, 22, Math.PI, 0);
    ctx.fill();
    ctx.stroke();
    // Shoulder spikes
    ctx.beginPath();
    ctx.moveTo(g.x + side * 42, hipY - 124);
    ctx.lineTo(g.x + side * 62, hipY - 150);
    ctx.lineTo(g.x + side * 56, hipY - 118);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // Slotted iron cage helmet with glowing eyes inside
  ctx.fillStyle = '#050609';
  ctx.fillRect(headX - 24, headY - 26, 48, 42);
  ctx.strokeRect(headX - 24, headY - 26, 48, 42);
  ctx.strokeStyle = 'rgba(200, 214, 232, 0.32)';
  for (let bar = -14; bar <= 14; bar += 7) {
    ctx.beginPath();
    ctx.moveTo(headX + bar, headY + 2);
    ctx.lineTo(headX + bar, headY + 14);
    ctx.stroke();
  }

  pushWorldEye(headX + g.dir * 10, headY - 6, 4.1, g.variant.eyeColor, true, 0, 34, 0.98, rc, g.scale, g.x, g.y);
  pushWorldEye(headX + g.dir * 17, headY - 6, 3.3, g.variant.eyeColor, true, 0, 26, 0.9, rc, g.scale, g.x, g.y);
}

function drawGiantSpider(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number,
  headTwitch: number
): void {
  const bodyX = g.x;
  const bodyY = g.y - 126 + Math.sin(g.stridePhase * 2) * 6;

  const legOffsets = [-68, -42, -18, 8, 28, 52, 68];
  legOffsets.forEach((ox, idx) => {
    const phase = g.stridePhase + idx * 1.1;
    const lift = Math.max(0, Math.sin(phase)) * 24;
    const footX = bodyX + ox * 1.48 + Math.cos(phase) * 20;
    const kneeX = bodyX + ox * 1.26;
    const kneeY = bodyY - 78 - (idx % 2) * 26;
    drawJointedLimb(ctx, bodyX + ox * 0.45, bodyY + 8, kneeX, kneeY, footX, g.y - lift, 9.5, 5.5, rc.rimColor, ox > 0 ? 1 : -1);
  });

  // Bulbous chitin abdomen with pulsing bristles & segmented plates
  ctx.fillStyle = makeMuscleGrad(ctx, bodyX - g.dir * 34, bodyY - 12, 54, '#1b2029');
  ctx.beginPath();
  ctx.ellipse(bodyX - g.dir * 34, bodyY - 12, 52 + breathe, 38 + breathe * 0.6, -g.dir * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Spiked chitin hairs on abdomen
  for (let h = -3; h <= 3; h++) {
    const hx = bodyX - g.dir * 34 + h * 11;
    ctx.beginPath();
    ctx.moveTo(hx, bodyY - 42);
    ctx.lineTo(hx - g.dir * 6, bodyY - 54);
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(bodyX + g.dir * 28, bodyY + 6);
  ctx.rotate(headTwitch);
  ctx.fillStyle = makeMuscleGrad(ctx, 0, 0, 32);
  ctx.beginPath();
  ctx.ellipse(0, 0, 31, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  const fangOpen = 5 + Math.abs(Math.sin(rc.worldTime * 6.8)) * 7;
  ctx.strokeStyle = '#030304';
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(g.dir * 24, 6);
  ctx.lineTo(g.dir * 44, 18 + fangOpen);
  ctx.moveTo(g.dir * 20, 12);
  ctx.lineTo(g.dir * 36, 26 + fangOpen);
  ctx.stroke();
  // Wet pale fang tips
  ctx.strokeStyle = 'rgba(235, 242, 255, 0.78)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(g.dir * 38, 14 + fangOpen * 0.7);
  ctx.lineTo(g.dir * 45, 20 + fangOpen);
  ctx.stroke();

  drawSalivaStrands(ctx, g.dir * 32, 18 + fangOpen, g.dir, rc.worldTime, 3);
  ctx.restore();

  const eyeBaseX = bodyX + g.dir * 42;
  const eyeBaseY = bodyY + 2;
  [
    [-4, -6, 3.1],
    [4, -5, 2.6],
    [0, 1, 3.8],
    [-6, 5, 2.2],
    [6, 5, 2.3],
    [-2, -11, 1.9],
    [4, 9, 2.0],
  ].forEach(([ex, ey, r]) => {
    pushWorldEye(eyeBaseX + ex * g.dir, eyeBaseY + ey, r, g.variant.eyeColor, false, 0, 20, 0.95, rc, g.scale, g.x, g.y);
  });
}

function drawToweringCentipede(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const headX = g.x + g.dir * 48;
  const headY = g.y - 72 + Math.sin(g.stridePhase) * 14;
  const segments = 12;

  for (let i = segments - 1; i >= 0; i--) {
    const segX = g.x - g.dir * (i * 23 - 48);
    const waveY = Math.sin(g.stridePhase - i * 0.55) * 16;
    const segY = g.y - 54 - (i < 3 ? (3 - i) * 11 : 0) + waveY;
    const rad = 23 - i * 0.75;
    const legKick = Math.sin(g.stridePhase * 1.9 - i * 0.9) * 14;

    drawJointedLimb(ctx, segX, segY + rad * 0.4, segX - 8 + legKick * 0.4, segY + rad + 12, segX - 10 + legKick, g.y, 5.5, 3.5, rc.rimColor, -1);
    drawJointedLimb(ctx, segX + 6, segY + rad * 0.4, segX + 10 - legKick * 0.4, segY + rad + 12, segX + 14 - legKick, g.y, 5.5, 3.5, rc.rimColor, 1);

    ctx.fillStyle = makeMuscleGrad(ctx, segX, segY, rad * 1.2, '#1a1f28');
    ctx.beginPath();
    ctx.ellipse(segX, segY, rad * 1.18, rad * 0.92, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(segX, segY, rad * 0.96, Math.PI * 1.05, Math.PI * 1.95);
    ctx.stroke();

    // Dorsal armor spike per segment
    ctx.fillStyle = '#07090d';
    ctx.beginPath();
    ctx.moveTo(segX - 4, segY - rad * 0.85);
    ctx.lineTo(segX - g.dir * 6, segY - rad * 1.35);
    ctx.lineTo(segX + 4, segY - rad * 0.85);
    ctx.fill();

    if (i % 2 === 1 && i < 8) {
      pushWorldEye(segX, segY - 4, 2.1, g.variant.eyeColor, true, 0, 14, 0.72, rc, g.scale, g.x, g.y);
    }
  }

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 6.5;
  ctx.beginPath();
  ctx.moveTo(headX + g.dir * 16, headY + 6);
  ctx.quadraticCurveTo(headX + g.dir * 52, headY - 10, headX + g.dir * 42, headY + 24);
  ctx.stroke();
  drawJaggedTeeth(ctx, headX + g.dir * 16, headY + 10, g.dir, 4, 4.5, 5, true);
  drawSalivaStrands(ctx, headX + g.dir * 26, headY + 14, g.dir, rc.worldTime, 3);

  pushWorldEye(headX + g.dir * 13, headY - 8, 3.8, g.variant.eyeColor, true, 0, 26, 0.98, rc, g.scale, g.x, g.y);
  pushWorldEye(headX + g.dir * 6, headY - 12, 2.6, g.variant.eyeColor, true, 0, 20, 0.88, rc, g.scale, g.x, g.y);
}

function drawGiantScorpion(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const bodyY = g.y - 74 + Math.sin(g.stridePhase * 2) * 5;
  const headX = g.x + g.dir * 54;

  [-38, -14, 12, 36].forEach((ox, idx) => {
    const lift = Math.max(0, Math.sin(g.stridePhase + idx * 1.4)) * 16;
    drawJointedLimb(ctx, g.x + ox, bodyY + 6, g.x + ox * 1.38, bodyY - 24, g.x + ox * 1.5, g.y - lift, 8, 5, rc.rimColor, ox > 0 ? 1 : -1);
  });

  ctx.fillStyle = makeMuscleGrad(ctx, g.x, bodyY, 62, '#1b2029');
  ctx.beginPath();
  ctx.ellipse(g.x, bodyY, 58 + breathe * 0.5, 28, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  const snap = Math.abs(Math.sin(rc.worldTime * 5.0)) * 0.45;
  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(headX, bodyY + 4);
  ctx.lineTo(headX + g.dir * 52, bodyY - 14);
  ctx.stroke();
  ctx.fillStyle = '#07090d';
  ctx.beginPath();
  ctx.arc(headX + g.dir * 58, bodyY - 18, 18, 0.3 + snap, Math.PI * 1.7 - snap);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const tailSway = Math.sin(g.stridePhase * 0.9) * 14;
  ctx.strokeStyle = '#050608';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 48, bodyY - 6);
  ctx.bezierCurveTo(
    g.x - g.dir * 108,
    bodyY - 98,
    g.x - g.dir * 20 + tailSway,
    bodyY - 170,
    g.x + g.dir * 30 + tailSway,
    bodyY - 116
  );
  ctx.stroke();

  // Razor venomous stinger needle
  ctx.fillStyle = 'rgba(230, 238, 250, 0.72)';
  ctx.beginPath();
  ctx.moveTo(g.x + g.dir * 26 + tailSway, bodyY - 118);
  ctx.lineTo(g.x + g.dir * 42 + tailSway, bodyY - 102);
  ctx.lineTo(g.x + g.dir * 32 + tailSway, bodyY - 110);
  ctx.closePath();
  ctx.fill();

  drawSalivaStrands(ctx, g.x + g.dir * 36 + tailSway, bodyY - 108, g.dir, rc.worldTime, 2);

  pushWorldEye(headX + g.dir * 12, bodyY - 8, 3.6, g.variant.eyeColor, true, 0, 26, 0.96, rc, g.scale, g.x, g.y);
  pushWorldEye(headX + g.dir * 5, bodyY - 11, 2.4, g.variant.eyeColor, true, 0, 18, 0.85, rc, g.scale, g.x, g.y);
}

function drawWingedLocust(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const hoverY = g.y - 116 + Math.sin(g.stridePhase * 1.8) * 18;
  const headX = g.x + g.dir * 56;
  const wingFlap = Math.sin(rc.worldTime * 36) * 34;

  // Translucent veined chitin wing
  ctx.save();
  ctx.fillStyle = 'rgba(18, 22, 28, 0.74)';
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(g.x - g.dir * 24, hoverY - 40 + wingFlap * 0.3, 68, 22, -g.dir * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 4, hoverY - 26);
  ctx.lineTo(g.x - g.dir * 68, hoverY - 52 + wingFlap * 0.3);
  ctx.stroke();
  ctx.restore();

  ctx.fillStyle = makeMuscleGrad(ctx, g.x - g.dir * 18, hoverY + 8, 56, '#1a1f28');
  ctx.beginPath();
  ctx.ellipse(g.x - g.dir * 18, hoverY + 8, 56, 23, g.dir * 0.16, 0, Math.PI * 2);
  ctx.fill();

  drawJointedLimb(ctx, g.x - g.dir * 12, hoverY + 12, g.x - g.dir * 48, hoverY - 26, g.x - g.dir * 28, g.y - 8, 9, 5, rc.rimColor, g.dir);

  ctx.fillStyle = makeMuscleGrad(ctx, headX, hoverY - 4, 24);
  ctx.beginPath();
  ctx.ellipse(headX, hoverY - 4, 23, 19, 0, 0, Math.PI * 2);
  ctx.fill();
  drawJaggedTeeth(ctx, headX + g.dir * 4, hoverY + 8, g.dir, 4, 4, 4.5, true);
  drawSalivaStrands(ctx, headX + g.dir * 10, hoverY + 12, g.dir, rc.worldTime, 2);

  pushWorldEye(headX + g.dir * 10, hoverY - 6, 5.4, g.variant.eyeColor, false, 0, 32, 0.98, rc, g.scale, g.x, g.y);
}

function drawMantisHorror(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  headTwitch: number
): void {
  const bodyY = g.y - 125 + Math.sin(g.stridePhase) * 8;
  const headX = g.x + g.dir * 38;
  const headY = bodyY - 82;
  const stride = Math.sin(g.stridePhase) * 24;

  [-32, -8, 18, 36].forEach((ox, idx) => {
    const s = idx % 2 === 0 ? stride : -stride;
    drawJointedLimb(ctx, g.x + ox, bodyY + 14, g.x + ox * 1.2 + s * 0.4, bodyY + 55, g.x + ox * 1.45 + s, g.y, 7.5, 4.5, rc.rimColor, ox > 0 ? 1 : -1);
  });

  ctx.strokeStyle = '#050609';
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 20, bodyY + 14);
  ctx.lineTo(headX - g.dir * 6, headY + 14);
  ctx.stroke();

  // Serrated scythe forelimbs with razor teeth
  drawJointedLimb(ctx, headX - g.dir * 4, headY + 24, headX + g.dir * 42, headY + 64, headX + g.dir * 10, bodyY + 20, 10, 6, 'rgba(225, 236, 250, 0.45)', -g.dir);

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTwitch * 1.6);
  ctx.fillStyle = makeMuscleGrad(ctx, 0, 0, 22, '#1d222c');
  ctx.beginPath();
  ctx.moveTo(-19, -12);
  ctx.lineTo(19, -12);
  ctx.lineTo(g.dir * 6, 18);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();
  drawSalivaStrands(ctx, g.dir * 5, 16, g.dir, rc.worldTime, 2);
  ctx.restore();

  pushWorldEye(headX + g.dir * 12, headY - 6, 4.4, g.variant.eyeColor, true, 0, 28, 0.98, rc, g.scale, g.x, g.y);
  pushWorldEye(headX - g.dir * 2, headY - 7, 3.1, g.variant.eyeColor, true, 0, 20, 0.85, rc, g.scale, g.x, g.y);
}

function drawShadowWolf(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number,
  headTwitch: number
): void {
  const bob = Math.abs(Math.sin(g.stridePhase)) * 10;
  const bodyY = g.y - 104 - bob;
  const headX = g.x + g.dir * 68;
  const headY = bodyY - 26;
  const stride = Math.sin(g.stridePhase) * 30;

  [-38, -20, 26, 42].forEach((ox, idx) => {
    const s = idx % 2 === 0 ? stride : -stride;
    drawJointedLimb(ctx, g.x + ox, bodyY + 20, g.x + ox + s * 0.5, g.y - 46, g.x + ox + s, g.y, 13, 8, rc.rimColor, g.dir);
  });

  ctx.fillStyle = makeMuscleGrad(ctx, g.x, bodyY, 70, '#191d26');
  ctx.beginPath();
  ctx.ellipse(g.x, bodyY, 66 + breathe * 0.6, 38, g.dir * 0.14, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, g.x + g.dir * 6, bodyY + 2, 44, 44, g.dir, 6, 'rgba(215, 224, 240, 0.32)');
  drawTatteredFlesh(ctx, g.x, bodyY + 24, 52, 4, rc.worldTime, g.variant.crestSeed);

  for (let i = -3; i <= 2; i++) {
    ctx.fillStyle = '#06070a';
    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(g.x + i * 16, bodyY - 30);
    ctx.lineTo(g.x + i * 16 - g.dir * 18, bodyY - 62);
    ctx.lineTo(g.x + i * 16 + 12, bodyY - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTwitch);
  const jawOpen = 6 + Math.abs(Math.sin(rc.worldTime * 4.5)) * 10;

  // Crimson inner maw
  ctx.fillStyle = 'rgba(60, 8, 12, 0.9)';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.lineTo(g.dir * 38, 4);
  ctx.lineTo(g.dir * 32, 22 + jawOpen * 0.6);
  ctx.lineTo(0, 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = makeMuscleGrad(ctx, 0, 0, 36);
  ctx.beginPath();
  ctx.moveTo(-g.dir * 20, -18);
  ctx.lineTo(g.dir * 42, -4);
  ctx.lineTo(g.dir * 14, 10);
  ctx.lineTo(g.dir * 36, 25 + jawOpen * 0.6);
  ctx.lineTo(-g.dir * 18, 22);
  ctx.closePath();
  ctx.fill();

  drawJaggedTeeth(ctx, g.dir * 10, 6, g.dir, 6, 4.8, 6.2, true);
  drawJaggedTeeth(ctx, g.dir * 11, 18 + jawOpen * 0.45, g.dir, 5, 4.6, 4.8, false);
  drawForkedTongue(ctx, g.dir * 12, 13 + jawOpen * 0.3, g.dir, rc.worldTime, 18);
  drawSalivaStrands(ctx, g.dir * 16, 16 + jawOpen * 0.4, g.dir, rc.worldTime, 3);

  ctx.fillStyle = '#040507';
  ctx.beginPath();
  ctx.moveTo(-g.dir * 12, -14);
  ctx.lineTo(-g.dir * 24, -48);
  ctx.lineTo(0, -16);
  ctx.fill();
  drawEyeSocket(ctx, g.dir * 12, -5, 4.2, rc.rimColor);
  ctx.restore();

  pushWorldEye(headX + g.dir * 12, headY - 5, 4.3, g.variant.eyeColor, true, g.dir * -0.25, 30, 0.98, rc, g.scale, g.x, g.y);
}

function drawAbyssalBear(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const bob = Math.abs(Math.sin(g.stridePhase)) * 10;
  const bodyY = g.y - 116 - bob;
  const headX = g.x + g.dir * 70;
  const headY = bodyY - 18;
  const stride = Math.sin(g.stridePhase) * 26;

  [-44, -18, 22, 46].forEach((ox, idx) => {
    const s = idx % 2 === 0 ? stride : -stride;
    drawJointedLimb(ctx, g.x + ox, bodyY + 22, g.x + ox + s * 0.4, bodyY + 64, g.x + ox + s, g.y, 22, 15, rc.rimColor, g.dir);
  });

  ctx.fillStyle = makeMuscleGrad(ctx, g.x, bodyY, 80, '#191d27');
  ctx.beginPath();
  ctx.ellipse(g.x, bodyY, 78 + breathe, 54, g.dir * 0.08, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, g.x, bodyY + 4, 58, 54, g.dir, 6, 'rgba(218, 228, 244, 0.34)');
  drawTatteredFlesh(ctx, g.x, bodyY + 38, 64, 5, rc.worldTime, g.variant.crestSeed);

  for (let i = -2; i <= 2; i++) {
    ctx.fillStyle = '#07090d';
    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(g.x + i * 20 - 8, bodyY - 44);
    ctx.lineTo(g.x + i * 20, bodyY - 44 - g.variant.hornLength * 0.82);
    ctx.lineTo(g.x + i * 20 + 8, bodyY - 44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = makeMuscleGrad(ctx, headX, headY, 34);
  ctx.beginPath();
  ctx.arc(headX, headY, 32, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(headX + g.dir * 26, headY + 8, 17, 0, Math.PI * 2);
  ctx.fill();
  drawJaggedTeeth(ctx, headX + g.dir * 16, headY + 14, g.dir, 5, 4.4, 6.2, true);
  drawSalivaStrands(ctx, headX + g.dir * 20, headY + 20, g.dir, rc.worldTime, 3);
  drawEyeSocket(ctx, headX + g.dir * 14, headY - 6, 4.1, rc.rimColor);

  pushWorldEye(headX + g.dir * 14, headY - 6, 4.1, g.variant.eyeColor, true, 0, 30, 0.98, rc, g.scale, g.x, g.y);
}

function drawColossalSerpent(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const headX = g.x + g.dir * 88;
  const headY = g.y - 86 + Math.sin(g.stridePhase) * 14;

  ctx.strokeStyle = '#040507';
  ctx.lineCap = 'round';
  ctx.lineWidth = 34;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 155, g.y - 16);
  for (let i = 1; i <= 5; i++) {
    const sx = g.x - g.dir * (155 - i * 45);
    const sy = g.y - 24 - Math.abs(Math.sin(g.stridePhase - i * 0.9)) * 44;
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(headX, headY);
  ctx.stroke();

  // Sharp segmented dorsal scale ridge
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 155, g.y - 31);
  for (let i = 1; i <= 5; i++) {
    const sx = g.x - g.dir * (155 - i * 45);
    const sy = g.y - 39 - Math.abs(Math.sin(g.stridePhase - i * 0.9)) * 44;
    ctx.lineTo(sx, sy);
  }
  ctx.lineTo(headX, headY - 14);
  ctx.stroke();

  const jawDrop = 6 + Math.abs(Math.sin(rc.worldTime * 4)) * 8;
  ctx.fillStyle = 'rgba(65, 10, 14, 0.9)';
  ctx.beginPath();
  ctx.moveTo(headX, headY + 2);
  ctx.lineTo(headX + g.dir * 42, headY + 4);
  ctx.lineTo(headX + g.dir * 38, headY + 14 + jawDrop);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = makeMuscleGrad(ctx, headX + g.dir * 12, headY, 36);
  ctx.beginPath();
  ctx.ellipse(headX + g.dir * 12, headY, 35, 22, 0, 0, Math.PI * 2);
  ctx.fill();
  drawJaggedTeeth(ctx, headX + g.dir * 16, headY + 8, g.dir, 4, 6, 9, true);
  drawForkedTongue(ctx, headX + g.dir * 38, headY + 10, g.dir, rc.worldTime, 24);
  drawSalivaStrands(ctx, headX + g.dir * 22, headY + 12, g.dir, rc.worldTime, 3);
  drawEyeSocket(ctx, headX + g.dir * 18, headY - 6, 4.6, rc.rimColor);

  pushWorldEye(headX + g.dir * 18, headY - 6, 4.7, g.variant.eyeColor, true, 0, 32, 0.98, rc, g.scale, g.x, g.y);
}

function drawAbyssalLeviathan(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const hoverY = g.y - 106 + Math.sin(g.stridePhase * 0.9) * 14;
  const headX = g.x + g.dir * 84;

  ctx.fillStyle = '#030305';
  ctx.strokeStyle = '#040508';
  ctx.lineCap = 'round';
  ctx.lineWidth = 48;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 140, hoverY + Math.sin(g.stridePhase + 2) * 24);
  ctx.bezierCurveTo(
    g.x - g.dir * 55,
    hoverY - Math.cos(g.stridePhase) * 34,
    g.x + g.dir * 15,
    hoverY + Math.sin(g.stridePhase) * 34,
    headX,
    hoverY
  );
  ctx.stroke();

  ctx.lineWidth = 4.5;
  for (let t = -3; t <= 2; t++) {
    const tx = g.x + t * 34;
    const sway = Math.sin(g.stridePhase + t) * 18;
    ctx.beginPath();
    ctx.moveTo(tx, hoverY + 16);
    ctx.quadraticCurveTo(tx + sway, hoverY + 60, tx - sway * 0.5, g.y - 8);
    ctx.stroke();
  }

  ctx.fillStyle = makeMuscleGrad(ctx, headX + g.dir * 14, hoverY, 38);
  ctx.beginPath();
  ctx.ellipse(headX + g.dir * 14, hoverY, 37, 25, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.2;
  ctx.stroke();
  drawJaggedTeeth(ctx, headX + g.dir * 14, hoverY + 10, g.dir, 6, 4.8, 6.8, true);
  drawSalivaStrands(ctx, headX + g.dir * 20, hoverY + 14, g.dir, rc.worldTime, 3);
  drawEyeSocket(ctx, headX + g.dir * 22, hoverY - 6, 4.6, rc.rimColor);

  pushWorldEye(headX + g.dir * 22, hoverY - 6, 4.7, g.variant.eyeColor, true, 0, 34, 0.98, rc, g.scale, g.x, g.y);
  pushWorldEye(headX + g.dir * 8, hoverY - 10, 2.7, g.variant.eyeColor, true, 0, 20, 0.85, rc, g.scale, g.x, g.y);
}

function drawShadowTRex(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number,
  headTwitch: number
): void {
  const stride = Math.sin(g.stridePhase) * 34;
  const bob = Math.abs(Math.cos(g.stridePhase)) * 12;
  const hipY = g.y - 138 - bob;
  const headX = g.x + g.dir * 84;
  const headY = hipY - 82;

  drawJointedLimb(ctx, g.x - 14, hipY, g.x - 22 + stride * 0.55, g.y - 54, g.x - 10 + stride, g.y, 24, 15, rc.rimColor, g.dir);
  drawJointedLimb(ctx, g.x + 14, hipY, g.x + 6 - stride * 0.55, g.y - 54, g.x + 18 - stride, g.y, 24, 15, rc.rimColor, g.dir);

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 28;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 26, hipY - 12);
  ctx.quadraticCurveTo(
    g.x - g.dir * 115,
    hipY - 4 + Math.sin(g.stridePhase) * 14,
    g.x - g.dir * 178,
    hipY - 26 + Math.sin(g.stridePhase) * 20
  );
  ctx.stroke();

  ctx.fillStyle = makeMuscleGrad(ctx, g.x + g.dir * 14, hipY - 28, 62, '#1c212b');
  ctx.beginPath();
  ctx.ellipse(g.x + g.dir * 14, hipY - 28, 60 + breathe * 0.6, 42, g.dir * -0.25, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, g.x + g.dir * 14, hipY - 26, 46, 44, g.dir, 6, 'rgba(220, 230, 246, 0.36)');
  drawTatteredFlesh(ctx, g.x + g.dir * 8, hipY + 2, 48, 4, rc.worldTime, g.variant.crestSeed);

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(g.x + g.dir * 42, hipY - 14);
  ctx.lineTo(g.x + g.dir * 58, hipY + 4);
  ctx.stroke();

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTwitch);
  const jawOpen = 9 + Math.abs(Math.sin(rc.worldTime * 3.8)) * 16;

  // Crimson inner maw
  ctx.fillStyle = 'rgba(65, 8, 12, 0.92)';
  ctx.beginPath();
  ctx.moveTo(-g.dir * 18, 2);
  ctx.lineTo(g.dir * 42, 4);
  ctx.lineTo(g.dir * 38, 12 + jawOpen);
  ctx.lineTo(-g.dir * 20, 18);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = makeMuscleGrad(ctx, 0, -8, 46);
  ctx.beginPath();
  ctx.moveTo(-g.dir * 32, -26);
  ctx.lineTo(g.dir * 52, -16);
  ctx.lineTo(g.dir * 46, 4);
  ctx.lineTo(-g.dir * 20, 8);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.fillStyle = '#040507';
  ctx.beginPath();
  ctx.moveTo(-g.dir * 20, 8);
  ctx.lineTo(g.dir * 42, 10 + jawOpen);
  ctx.lineTo(-g.dir * 24, 24);
  ctx.closePath();
  ctx.fill();

  drawJaggedTeeth(ctx, g.dir * 4, 4, g.dir, 7, 6.2, 7.8, true);
  drawJaggedTeeth(ctx, g.dir * 6, 11 + jawOpen * 0.72, g.dir, 6, 6.2, 5.5, false);
  drawSalivaStrands(ctx, g.dir * 14, 12 + jawOpen * 0.5, g.dir, rc.worldTime, 4);
  drawEyeSocket(ctx, g.dir * 10, -10, 4.8, rc.rimColor);
  ctx.restore();

  pushWorldEye(headX + g.dir * 10, headY - 10, 4.9, g.variant.eyeColor, true, g.dir * -0.2, 34, 0.99, rc, g.scale, g.x, g.y);
}

function drawRaptorAlpha(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number,
  headTwitch: number
): void {
  const stride = Math.sin(g.stridePhase * 1.3) * 30;
  const bodyY = g.y - 98 - Math.abs(Math.sin(g.stridePhase)) * 10;
  const headX = g.x + g.dir * 66;
  const headY = bodyY - 46;

  drawJointedLimb(ctx, g.x - 10, bodyY + 12, g.x - 16 + stride * 0.5, g.y - 44, g.x - 10 + stride, g.y, 13, 8, rc.rimColor, g.dir);
  drawJointedLimb(ctx, g.x + 12, bodyY + 12, g.x + 6 - stride * 0.5, g.y - 44, g.x + 12 - stride, g.y, 13, 8, rc.rimColor, g.dir);

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 24, bodyY);
  ctx.lineTo(g.x - g.dir * 124, bodyY - 14);
  ctx.stroke();

  ctx.fillStyle = makeMuscleGrad(ctx, g.x + g.dir * 12, bodyY - 8, 44);
  ctx.beginPath();
  ctx.ellipse(g.x + g.dir * 12, bodyY - 8, 44 + breathe * 0.5, 22, g.dir * -0.22, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, g.x + g.dir * 10, bodyY - 6, 30, 26, g.dir, 4, rc.rimColor);

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(g.x + g.dir * 38, bodyY - 16);
  ctx.lineTo(headX, headY);
  ctx.stroke();

  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(headTwitch);
  ctx.fillStyle = makeMuscleGrad(ctx, g.dir * 14, 0, 28);
  ctx.beginPath();
  ctx.ellipse(g.dir * 14, 0, 28, 13, g.dir * 0.1, 0, Math.PI * 2);
  ctx.fill();
  drawJaggedTeeth(ctx, g.dir * 12, 8, g.dir, 6, 4.2, 5.2, true);
  drawSalivaStrands(ctx, g.dir * 18, 10, g.dir, rc.worldTime, 3);
  drawEyeSocket(ctx, g.dir * 18, -3, 3.6, rc.rimColor);
  ctx.restore();

  pushWorldEye(headX + g.dir * 18, headY - 3, 3.7, g.variant.eyeColor, true, 0, 26, 0.98, rc, g.scale, g.x, g.y);
}

function drawSpinedSpinosaurus(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const stride = Math.sin(g.stridePhase) * 28;
  const hipY = g.y - 122;
  const headX = g.x + g.dir * 88;
  const headY = hipY - 70;

  drawJointedLimb(ctx, g.x - 16, hipY, g.x - 18 + stride * 0.5, g.y - 50, g.x - 16 + stride, g.y, 20, 14, rc.rimColor, g.dir);
  drawJointedLimb(ctx, g.x + 16, hipY, g.x + 14 - stride * 0.5, g.y - 50, g.x + 16 - stride, g.y, 20, 14, rc.rimColor, g.dir);

  ctx.fillStyle = makeMuscleGrad(ctx, g.x, hipY - 18, 68, '#1a202a');
  ctx.beginPath();
  ctx.ellipse(g.x, hipY - 18, 66 + breathe * 0.7, 36, 0, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, g.x, hipY - 16, 48, 40, g.dir, 5, rc.rimColor);

  ctx.fillStyle = '#050609';
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(g.x - 48, hipY - 34);
  for (let s = 0; s < g.variant.spineCount + 3; s++) {
    const sx = g.x - 44 + s * 16;
    const sh = 65 + Math.sin((s / (g.variant.spineCount + 2)) * Math.PI) * 58;
    ctx.lineTo(sx, hipY - 34 - sh);
    ctx.lineTo(sx + 8, hipY - 40);
  }
  ctx.lineTo(g.x + 48, hipY - 30);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 52, hipY - 12);
  ctx.lineTo(g.x - g.dir * 168, hipY - 6);
  ctx.stroke();

  ctx.fillStyle = makeMuscleGrad(ctx, headX, headY, 44);
  ctx.beginPath();
  ctx.ellipse(headX, headY, 45, 16, g.dir * 0.08, 0, Math.PI * 2);
  ctx.fill();
  drawJaggedTeeth(ctx, headX + g.dir * 6, headY + 10, g.dir, 7, 5.2, 6, true);
  drawSalivaStrands(ctx, headX + g.dir * 20, headY + 12, g.dir, rc.worldTime, 3);
  drawEyeSocket(ctx, headX + g.dir * 8, headY - 5, 4.0, rc.rimColor);

  pushWorldEye(headX + g.dir * 8, headY - 5, 4.1, g.variant.eyeColor, true, 0, 28, 0.98, rc, g.scale, g.x, g.y);
}

function drawArmoredAnkylo(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext,
  breathe: number
): void {
  const stride = Math.sin(g.stridePhase) * 20;
  const bodyY = g.y - 72;
  const headX = g.x + g.dir * 72;

  [-42, -16, 18, 44].forEach((ox, idx) => {
    const s = idx % 2 === 0 ? stride : -stride;
    drawJointedLimb(ctx, g.x + ox, bodyY + 18, g.x + ox + s * 0.4, bodyY + 46, g.x + ox + s, g.y, 18, 12, rc.rimColor, g.dir);
  });

  ctx.fillStyle = makeMuscleGrad(ctx, g.x, bodyY, 72, '#1b2029');
  ctx.beginPath();
  ctx.ellipse(g.x, bodyY, 74 + breathe * 0.5, 43, 0, Math.PI, 0);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Armored shell osteoderm spikes
  for (let i = -3; i <= 3; i++) {
    const sx = g.x + i * 18;
    const sy = bodyY - 40 + Math.abs(i) * 5;
    ctx.fillStyle = '#06070a';
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy);
    ctx.lineTo(sx, sy - 18);
    ctx.lineTo(sx + 5, sy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.strokeStyle = '#040507';
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(g.x - g.dir * 62, bodyY);
  ctx.lineTo(g.x - g.dir * 138, bodyY - 12);
  ctx.stroke();
  ctx.fillStyle = '#050609';
  ctx.beginPath();
  ctx.arc(g.x - g.dir * 144, bodyY - 14, 18, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(headX, bodyY + 4, 24, 18, 0, 0, Math.PI * 2);
  ctx.fill();
  drawEyeSocket(ctx, headX + g.dir * 10, bodyY - 2, 3.6, rc.rimColor);

  pushWorldEye(headX + g.dir * 10, bodyY - 2, 3.7, g.variant.eyeColor, true, 0, 26, 0.96, rc, g.scale, g.x, g.y);
}

function drawEldritchEyeHorror(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const cx = g.x;
  const cy = g.y - 135 + Math.sin(g.stridePhase * 0.9) * 14;

  ctx.fillStyle = '#030305';
  ctx.strokeStyle = '#040507';
  ctx.lineCap = 'round';
  ctx.lineWidth = 9;
  for (let i = -3; i <= 3; i++) {
    const wave = Math.sin(g.stridePhase + i * 0.9) * 26;
    ctx.beginPath();
    ctx.moveTo(cx + i * 12, cy + 24);
    ctx.quadraticCurveTo(cx + i * 22 + wave, cy + 75, cx + i * 26 - wave * 0.6, g.y);
    ctx.stroke();
  }

  ctx.fillStyle = makeMuscleGrad(ctx, cx, cy, 48, '#1b202a');
  ctx.beginPath();
  ctx.arc(cx, cy, 48, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = rc.rimColor;
  ctx.lineWidth = 1.6;
  ctx.stroke();

  const eyeX = cx + g.dir * 16;
  drawEyeSocket(ctx, eyeX, cy, 13.0, 'rgba(230, 238, 250, 0.42)');
  drawSalivaStrands(ctx, cx + g.dir * 8, cy + 38, g.dir, rc.worldTime, 3);
  pushWorldEye(eyeX, cy, 12.8, g.variant.eyeColor, true, 0, 62, 1.0, rc, g.scale, g.x, g.y);
}

function drawFinalSovereign(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const cx = g.x;
  const cy = g.y - 165 + Math.sin(g.stridePhase * 0.7) * 10;

  ctx.fillStyle = '#020203';
  ctx.strokeStyle = '#030406';
  ctx.lineCap = 'round';
  ctx.lineWidth = 11;
  for (let i = -4; i <= 4; i++) {
    if (i === 0) continue;
    const sway = Math.sin(g.stridePhase + i * 0.85) * 30;
    ctx.beginPath();
    ctx.moveTo(cx + i * 11, cy + 35);
    ctx.quadraticCurveTo(cx + i * 24 + sway, cy + 95, cx + i * 28 - sway * 0.5, g.y);
    ctx.stroke();
  }

  ctx.fillStyle = makeMuscleGrad(ctx, cx, cy - 10, 78, '#1a1e28');
  ctx.beginPath();
  ctx.ellipse(cx, cy - 10, 56, 78, 0, 0, Math.PI * 2);
  ctx.fill();
  drawRibcage(ctx, cx, cy - 10, 50, 72, g.dir, 7, 'rgba(230, 238, 250, 0.44)');
  drawTatteredFlesh(ctx, cx, cy + 48, 72, 6, rc.worldTime, 0.7);

  for (let h = -2; h <= 2; h++) {
    ctx.fillStyle = '#050609';
    ctx.strokeStyle = rc.rimColor;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx + h * 14 - 8, cy - 72);
    ctx.lineTo(cx + h * 22, cy - 144 - (2 - Math.abs(h)) * 18);
    ctx.lineTo(cx + h * 14 + 8, cy - 72);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const eyeBaseX = cx + g.dir * 18;
  [
    [0, -24, 6.6],
    [-14, -14, 3.9],
    [14, -14, 3.9],
    [-10, -34, 3.4],
    [10, -34, 3.4],
    [0, -4, 3.5],
  ].forEach(([ex, ey, r]) => {
    drawEyeSocket(ctx, eyeBaseX + ex, cy + ey, r, rc.rimColor);
    pushWorldEye(eyeBaseX + ex, cy + ey, r, g.variant.eyeColor, true, 0, 38, 1.0, rc, g.scale, g.x, g.y);
  });
}

// ==================== ULTRA-REALISTIC BACKGROUND GIANTS ====================

export function renderUltraRealisticBackgroundGiant(
  ctx: CanvasRenderingContext2D,
  g: BackgroundGiant,
  sx: number,
  rc: MonsterRenderContext
): void {
  const legSwing = Math.sin(g.stridePhase) * 34;
  const bodyBob = Math.abs(Math.cos(g.stridePhase)) * 13;
  const breathe = Math.sin(rc.worldTime * 2.1 + g.seed * 6) * 4.5;
  const headSway = Math.sin(rc.worldTime * 1.5 + g.seed * 9) * 5;

  const pushBgEye = (lx: number, ly: number, r: number, slit = true) => {
    rc.eyeLights.push({
      screenX: sx + lx,
      screenY: g.y + ly,
      radius: r * 1.12,
      color: g.eyeColor,
      slit,
      angle: 0,
      glowRadius: r * 6.8,
      intensity: 0.88,
      isBackground: true,
    });
  };

  ctx.save();
  ctx.translate(sx, g.y);
  ctx.fillStyle = '#050608';
  ctx.strokeStyle = '#050608';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const rim = 'rgba(185, 202, 224, 0.25)';

  if (g.kind === 'eldritch_spider') {
    const bodyY = -g.height * 0.45 - bodyBob * 0.6;
    [-95, -58, -22, 22, 58, 95].forEach((ox, idx) => {
      const lift = Math.max(0, Math.sin(g.stridePhase + idx * 1.1)) * 28;
      drawJointedLimb(ctx, ox * 0.4, bodyY + 12, ox * 1.18, bodyY - 122 - (idx % 2) * 38, ox * 1.6 + Math.cos(g.stridePhase + idx) * 20, 20 - lift, 12, 6, rim, ox > 0 ? 1 : -1);
    });
    ctx.beginPath();
    ctx.ellipse(-g.dir * 32, bodyY - 14, 72 + breathe, 48, 0, 0, Math.PI * 2);
    ctx.fill();
    drawRibcage(ctx, -g.dir * 30, bodyY - 12, 52, 46, g.dir, 5, rim);
    drawTatteredFlesh(ctx, -g.dir * 28, bodyY + 26, 62, 5, rc.worldTime, g.seed);
    ctx.beginPath();
    ctx.ellipse(g.dir * 34, bodyY + 10, 40, 30, 0, 0, Math.PI * 2);
    ctx.fill();
    drawJaggedTeeth(ctx, g.dir * 42, bodyY + 24, g.dir, 4, 5, 8, true);
    for (let e = 0; e < Math.min(7, g.eyeCount); e++) {
      pushBgEye(g.dir * 42 + ((e % 3) - 1) * 8, bodyY + 2 + Math.floor(e / 3) * 8, 2.8, false);
    }
  } else if (g.kind === 'ribbed_titan') {
    const hipY = -g.height * 0.44 - bodyBob;
    drawJointedLimb(ctx, -28, hipY, -34 + legSwing * 0.45, hipY + 95, -26 + legSwing, 20, 24, 15, rim, g.dir);
    drawJointedLimb(ctx, 28, hipY, 22 - legSwing * 0.45, hipY + 95, 30 - legSwing, 20, 24, 15, rim, g.dir);
    ctx.beginPath();
    ctx.ellipse(0, hipY - 82, 60 + breathe, 98, g.dir * 0.16, 0, Math.PI * 2);
    ctx.fill();
    drawRibcage(ctx, 0, hipY - 82, 54, 92, g.dir, 7, rim);
    drawTatteredFlesh(ctx, 0, hipY + 4, 72, 6, rc.worldTime, g.seed);
    drawJointedLimb(ctx, g.dir * 32, hipY - 125, g.dir * 62, hipY - 22, g.dir * 72 - legSwing * 0.45, hipY + 86, 17, 10, rim, g.dir);
    drawJointedLimb(ctx, -g.dir * 26, hipY - 120, -g.dir * 48, hipY - 30, -g.dir * 34 + legSwing * 0.35, hipY + 72, 15, 9, rim, g.dir);
    const hx = g.dir * 28 + headSway * 0.5;
    const hy = hipY - 194;
    ctx.beginPath();
    ctx.arc(hx, hy, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.1;
    ctx.stroke();
    drawJaggedTeeth(ctx, hx + g.dir * 8, hy + 16, g.dir, 5, 4.5, 6.5, true);
    pushBgEye(hx + g.dir * 12, hy - 4, 3.4);
    pushBgEye(hx + g.dir * 3, hy - 8, 2.3);
  } else if (g.kind === 'horned_stag_horror') {
    const bodyY = -g.height * 0.56 - bodyBob;
    [-48, -18, 18, 48].forEach((ox, i) => {
      const sw = i % 2 === 0 ? legSwing : -legSwing;
      drawJointedLimb(ctx, ox, bodyY + 18, ox + sw * 0.45, bodyY + 125, ox + sw, 20, 12, 7, rim, g.dir);
    });
    ctx.beginPath();
    ctx.ellipse(0, bodyY, 74 + breathe, 39, 0, 0, Math.PI * 2);
    ctx.fill();
    drawRibcage(ctx, 0, bodyY + 2, 54, 38, g.dir, 5, rim);
    const headX = g.dir * 60;
    const headY = bodyY - 90 + headSway * 0.5;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(g.dir * 34, bodyY - 12);
    ctx.lineTo(headX, headY);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(headX, headY, 27, 17, g.dir * 0.2, 0, Math.PI * 2);
    ctx.fill();
    drawJaggedTeeth(ctx, headX + g.dir * 10, headY + 10, g.dir, 4, 4.5, 6, true);
    ctx.lineWidth = 5;
    for (let b = -1; b <= 1; b++) {
      ctx.strokeStyle = '#050608';
      ctx.beginPath();
      ctx.moveTo(headX, headY - 12);
      ctx.quadraticCurveTo(headX - g.dir * 24 + b * 22, headY - 88, headX - g.dir * 48 + b * 42, headY - 138);
      ctx.stroke();
      ctx.strokeStyle = rim;
      ctx.lineWidth = 0.9;
      ctx.stroke();
      ctx.lineWidth = 5;
    }
    pushBgEye(headX + g.dir * 11, headY - 3, 3.0);
  } else if (g.kind === 'sky_wyrm') {
    const skyY = -340 + Math.sin(g.stridePhase * 0.8) * 38;
    ctx.lineWidth = 38;
    ctx.beginPath();
    ctx.moveTo(-175 * g.dir, skyY + Math.sin(g.stridePhase) * 32);
    ctx.quadraticCurveTo(-45 * g.dir, skyY - Math.cos(g.stridePhase) * 52, 68 * g.dir, skyY + Math.sin(g.stridePhase + 1.5) * 36);
    ctx.quadraticCurveTo(124 * g.dir, skyY + 14, 162 * g.dir, skyY - 12);
    ctx.stroke();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    for (let t = -3; t <= 2; t++) {
      ctx.strokeStyle = '#050608';
      ctx.lineWidth = 4.5;
      ctx.beginPath();
      ctx.moveTo(t * 46, skyY + 14);
      ctx.lineTo(t * 50 + Math.sin(g.stridePhase + t) * 20, skyY + 95);
      ctx.stroke();
    }
    drawJaggedTeeth(ctx, 142 * g.dir, skyY + 4, g.dir, 5, 5, 7.5, true);
    pushBgEye(148 * g.dir, skyY - 14, 3.6);
    pushBgEye(136 * g.dir, skyY - 18, 2.3);
  } else if (g.kind === 'colossal_rex') {
    const hipY = -g.height * 0.44 - bodyBob;
    drawJointedLimb(ctx, -20, hipY, -30 + legSwing * 0.5, hipY + 95, -16 + legSwing, 20, 26, 16, rim, g.dir);
    drawJointedLimb(ctx, 20, hipY, 10 - legSwing * 0.5, hipY + 95, 24 - legSwing, 20, 26, 16, rim, g.dir);
    ctx.lineWidth = 24;
    ctx.beginPath();
    ctx.moveTo(-g.dir * 38, hipY - 8);
    ctx.quadraticCurveTo(-g.dir * 135, hipY + 8, -g.dir * 210, hipY - 26);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(g.dir * 14, hipY - 30, 76 + breathe, 48, -g.dir * 0.22, 0, Math.PI * 2);
    ctx.fill();
    drawRibcage(ctx, g.dir * 14, hipY - 28, 54, 46, g.dir, 6, rim);
    const hx = g.dir * 98;
    const hy = hipY - 104 + headSway * 0.4;
    const jawDrop = 6 + Math.abs(Math.sin(rc.worldTime * 3.1 + g.seed * 4)) * 9;
    ctx.beginPath();
    ctx.ellipse(hx, hy - 4, 48, 19, g.dir * 0.08, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(hx - g.dir * 20, hy + 6);
    ctx.lineTo(hx + g.dir * 42, hy + 10 + jawDrop);
    ctx.lineTo(hx - g.dir * 24, hy + 22);
    ctx.closePath();
    ctx.fill();
    drawJaggedTeeth(ctx, hx + g.dir * 6, hy + 6, g.dir, 6, 6, 7.5, true);
    pushBgEye(hx + g.dir * 14, hy - 9, 3.6);
  } else if (g.kind === 'sauropod_phantom') {
    const bodyY = -g.height * 0.42 - bodyBob * 0.6;
    [-44, -18, 22, 46].forEach((ox, i) => {
      const sw = i % 2 === 0 ? legSwing : -legSwing;
      drawJointedLimb(ctx, ox, bodyY + 14, ox + sw * 0.3, bodyY + 110, ox + sw * 0.6, 20, 22, 18, rim, g.dir);
    });
    ctx.beginPath();
    ctx.ellipse(0, bodyY, 84 + breathe, 45, 0, 0, Math.PI * 2);
    ctx.fill();
    drawRibcage(ctx, 0, bodyY + 2, 60, 44, g.dir, 6, rim);
    ctx.lineWidth = 22;
    ctx.beginPath();
    ctx.moveTo(-g.dir * 66, bodyY + 4);
    ctx.quadraticCurveTo(-g.dir * 155, bodyY + 18, -g.dir * 220, bodyY - 14);
    ctx.stroke();
    const hx = g.dir * 86;
    const hy = bodyY - 175 + headSway;
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.moveTo(g.dir * 46, bodyY - 18);
    ctx.quadraticCurveTo(g.dir * 66, bodyY - 105, hx, hy);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(hx + g.dir * 14, hy, 28, 16, g.dir * 0.1, 0, Math.PI * 2);
    ctx.fill();
    drawJaggedTeeth(ctx, hx + g.dir * 12, hy + 9, g.dir, 4, 4.5, 5.5, true);
    pushBgEye(hx + g.dir * 20, hy - 3, 3.1);
  } else if (g.kind === 'multi_limbed_crawler') {
    const bodyY = -g.height * 0.28 - bodyBob;
    for (let i = -3; i <= 3; i++) {
      const sw = Math.sin(g.stridePhase + i * 0.9) * 24;
      drawJointedLimb(ctx, i * 24, bodyY + 8, i * 28, bodyY - 72, i * 32 + sw, 20, 11, 6, rim, i > 0 ? 1 : -1);
    }
    ctx.beginPath();
    ctx.ellipse(0, bodyY, 94 + breathe, 33, 0, 0, Math.PI * 2);
    ctx.fill();
    drawTatteredFlesh(ctx, 0, bodyY + 20, 96, 6, rc.worldTime, g.seed);
    for (let e = 0; e < 5; e++) {
      pushBgEye(g.dir * 48 + e * 6 * g.dir, bodyY - 6 + (e % 2) * 8, 2.7, false);
    }
  } else if (g.kind === 'winged_nightmare') {
    const skyY = -g.height * 0.68 + Math.sin(g.stridePhase * 0.7) * 26;
    const flap = Math.sin(rc.worldTime * 2.4 + g.seed * 5) * 68;
    ctx.beginPath();
    ctx.moveTo(0, skyY);
    ctx.quadraticCurveTo(-98, skyY - 125 - flap, -205, skyY - 40 - flap * 0.8);
    ctx.lineTo(-98, skyY + 18);
    ctx.quadraticCurveTo(0, skyY + 34, 98, skyY + 18);
    ctx.lineTo(205, skyY - 40 - flap * 0.8);
    ctx.quadraticCurveTo(98, skyY - 125 - flap, 0, skyY);
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(g.dir * 18, skyY - 12, 26, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    drawTatteredFlesh(ctx, g.dir * 12, skyY + 20, 34, 4, rc.worldTime, g.seed);
    pushBgEye(g.dir * 24 - 6, skyY - 18, 3.2);
    pushBgEye(g.dir * 24 + 6, skyY - 18, 3.2);
  } else if (g.kind === 'centipede_arch') {
    const archH = g.height * 0.62;
    ctx.lineWidth = 36;
    ctx.beginPath();
    ctx.moveTo(-128, 20);
    ctx.bezierCurveTo(-95, -archH, 95, -archH, 128, 20);
    ctx.stroke();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.3;
    ctx.stroke();
    for (let i = -3; i <= 3; i++) {
      const lx = i * 32;
      const ly = -archH * (1 - Math.abs(i) * 0.2);
      ctx.strokeStyle = '#050608';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + Math.sin(rc.worldTime * 4 + i) * 16, ly + 42);
      ctx.stroke();
    }
    const headX = g.dir * 95;
    const headY = -archH * 0.55;
    drawJaggedTeeth(ctx, headX, headY + 10, g.dir, 4, 4.5, 7, true);
    pushBgEye(headX, headY - 4, 3.4);
    pushBgEye(headX - g.dir * 8, headY - 8, 2.4);
  } else {
    const topY = -g.height * 0.84;
    ctx.beginPath();
    ctx.moveTo(-50, 20);
    ctx.lineTo(-30, topY);
    ctx.lineTo(0, topY - 46);
    ctx.lineTo(30, topY);
    ctx.lineTo(50, 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    drawRibcage(ctx, 0, topY + 120, 46, 110, g.dir, 6, rim);
    for (let t = -3; t <= 3; t++) {
      ctx.strokeStyle = '#050608';
      ctx.lineWidth = 7.5;
      ctx.beginPath();
      ctx.moveTo(t * 10, topY + 60);
      ctx.quadraticCurveTo(t * 26 + Math.sin(g.stridePhase + t) * 20, topY + 145, t * 36, 20);
      ctx.stroke();
    }
    for (let e = 0; e < Math.min(6, g.eyeCount); e++) {
      pushBgEye(((e % 2 === 0 ? -1 : 1) * (6 + e * 4)), topY + 16 + e * 21, 3.4 - e * 0.22);
    }
  }

  // Infinite combinatorial procedural mutations on every background titan silhouette
  const tendrils = g.tendrilCount ?? Math.floor(g.seed * 4);
  if (tendrils > 0) {
    ctx.strokeStyle = '#050608';
    ctx.lineCap = 'round';
    for (let t = 0; t < tendrils; t++) {
      const sway = Math.sin(rc.worldTime * 1.9 + t * 1.9 + g.seed * 11) * 32;
      const baseX = (t - (tendrils - 1) * 0.5) * 26;
      const baseY = -g.height * 0.54;
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.quadraticCurveTo(baseX + sway, baseY - 62, baseX + sway * 1.5, baseY - 122 - (t % 2) * 38);
      ctx.stroke();
      ctx.strokeStyle = rim;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.strokeStyle = '#050608';
    }
  }

  if (g.hasWings && g.kind !== 'winged_nightmare') {
    const flap = Math.sin(rc.worldTime * 2.0 + g.seed * 7) * 46;
    const wy = -g.height * 0.58;
    ctx.fillStyle = '#050608';
    ctx.beginPath();
    ctx.moveTo(0, wy);
    ctx.quadraticCurveTo(-92, wy - 110 - flap, -178, wy - 35 - flap * 0.7);
    ctx.lineTo(-78, wy + 24);
    ctx.lineTo(78, wy + 24);
    ctx.lineTo(178, wy - 35 - flap * 0.7);
    ctx.quadraticCurveTo(92, wy - 110 - flap, 0, wy);
    ctx.fill();
  }

  if ((g.hornSpread ?? 0) > 0 && g.kind !== 'horned_stag_horror') {
    const spread = g.hornSpread ?? 48;
    const hy = -g.height * 0.78;
    ctx.strokeStyle = '#050608';
    ctx.lineWidth = 6;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(g.dir * 16, hy);
      ctx.quadraticCurveTo(g.dir * 16 + s * spread * 0.6, hy - 58, g.dir * 16 + s * spread, hy - 102);
      ctx.stroke();
    }
  }

  ctx.restore();
}

// ==================== COLORFUL DAYLIGHT WILD ANIMALS (LIGHT MODE) ====================

function drawDaylightEye(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  dir: number
): void {
  ctx.save();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(x, y, r * 1.2, r, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20, 26, 34, 0.45)';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  ctx.fillStyle = '#141a22';
  ctx.beginPath();
  ctx.arc(x + dir * r * 0.22, y, r * 0.56, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(x + dir * r * 0.08 - r * 0.16, y - r * 0.22, Math.max(0.8, r * 0.22), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawAnimalLeg(
  ctx: CanvasRenderingContext2D,
  hipX: number,
  hipY: number,
  kneeX: number,
  kneeY: number,
  footX: number,
  footY: number,
  upperW: number,
  lowerW: number,
  color: string,
  pawColor: string,
  dir: number
): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = upperW;
  ctx.beginPath();
  ctx.moveTo(hipX, hipY);
  ctx.lineTo(kneeX, kneeY);
  ctx.stroke();

  ctx.lineWidth = lowerW;
  ctx.beginPath();
  ctx.moveTo(kneeX, kneeY);
  ctx.lineTo(footX, footY);
  ctx.stroke();

  ctx.fillStyle = pawColor;
  ctx.beginPath();
  ctx.ellipse(footX + dir * 3, footY - 1, lowerW * 0.72, lowerW * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function renderDaylightWildAnimal(
  ctx: CanvasRenderingContext2D,
  g: PathwayGiant,
  rc: MonsterRenderContext
): void {
  const info = getDaylightAnimalInfo(g, rc.levelNumber ?? 1);
  const scale = g.isBoss ? Math.min(1.38, g.scale * 0.95) : Math.min(1.05, g.scale * 0.86);
  const bob = Math.abs(Math.sin(g.stridePhase)) * 6.5;
  const stride = Math.sin(g.stridePhase) * 22;
  const breathe = Math.sin(rc.worldTime * 2.6 + g.stridePhase * 0.2) * 2.2;
  const tailWag = Math.sin(rc.worldTime * 4.2 + g.stridePhase) * 10;

  ctx.save();
  ctx.translate(g.x, g.y);
  ctx.scale(scale, scale);

  // Soft sunny ground shadow
  ctx.fillStyle = 'rgba(18, 28, 22, 0.24)';
  ctx.beginPath();
  ctx.ellipse(0, 1, 64, 9, 0, 0, Math.PI * 2);
  ctx.fill();

  const d = g.dir;
  const kind = info.kind;

  if (kind === 'elephant') {
    const bodyY = -96 - bob * 0.6;
    const legs = [-38, -16, 18, 40];
    legs.forEach((ox, i) => {
      const s = (i % 2 === 0 ? stride : -stride) * 0.75;
      drawAnimalLeg(ctx, ox, bodyY + 18, ox + s * 0.4, bodyY + 52, ox + s * 0.7, 0, 19, 16, i < 2 ? '#526277' : info.primaryColor, '#cbd5e1', d);
    });

    // Tail
    ctx.strokeStyle = info.primaryColor;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-d * 56, bodyY - 4);
    ctx.quadraticCurveTo(-d * 76, bodyY + 12, -d * 72, bodyY + 32 + tailWag * 0.3);
    ctx.stroke();

    // Round body
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.ellipse(0, bodyY, 64 + breathe, 44, 0, 0, Math.PI * 2);
    ctx.fill();

    // Head & flapping ear
    const hx = d * 54;
    const hy = bodyY - 16;
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.arc(hx, hy, 28, 0, Math.PI * 2);
    ctx.fill();

    // Curved trunk
    ctx.lineCap = 'round';
    ctx.strokeStyle = info.primaryColor;
    ctx.lineWidth = 12;
    ctx.beginPath();
    ctx.moveTo(hx + d * 20, hy + 6);
    ctx.quadraticCurveTo(hx + d * 42, hy + 26, hx + d * 32, hy + 48 + Math.sin(rc.worldTime * 3) * 6);
    ctx.stroke();

    // White ivory tusk
    ctx.fillStyle = '#fef9c3';
    ctx.beginPath();
    ctx.moveTo(hx + d * 16, hy + 12);
    ctx.quadraticCurveTo(hx + d * 38, hy + 20, hx + d * 42, hy + 6);
    ctx.quadraticCurveTo(hx + d * 30, hy + 12, hx + d * 16, hy + 18);
    ctx.closePath();
    ctx.fill();

    // Big friendly ear
    ctx.fillStyle = '#7c8da6';
    ctx.beginPath();
    ctx.ellipse(hx - d * 12, hy + 2, 18, 26, -d * 0.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e2a9b5';
    ctx.beginPath();
    ctx.ellipse(hx - d * 12, hy + 3, 10, 16, -d * 0.15, 0, Math.PI * 2);
    ctx.fill();

    drawDaylightEye(ctx, hx + d * 11, hy - 6, 4.2, d);
  } else if (kind === 'bear' || kind === 'boar') {
    const isBoar = kind === 'boar';
    const bodyY = (isBoar ? -64 : -84) - bob * 0.7;
    const legH = isBoar ? 56 : 74;
    [-36, -16, 18, 38].forEach((ox, i) => {
      const s = (i % 2 === 0 ? stride : -stride) * 0.8;
      drawAnimalLeg(ctx, ox, bodyY + 14, ox + s * 0.4, -legH * 0.45, ox + s, 0, isBoar ? 13 : 18, isBoar ? 9 : 13, i % 2 === 0 ? info.accentColor : info.primaryColor, '#292524', d);
    });

    // Body
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.ellipse(0, bodyY, isBoar ? 52 + breathe : 62 + breathe, isBoar ? 32 : 42, 0, 0, Math.PI * 2);
    ctx.fill();

    // Soft belly highlight
    ctx.fillStyle = info.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(d * 6, bodyY + 14, isBoar ? 32 : 40, isBoar ? 13 : 17, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isBoar) {
      // Cute dorsal mane crest
      ctx.fillStyle = info.accentColor;
      ctx.beginPath();
      ctx.ellipse(-d * 4, bodyY - 26, 26, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    const hx = d * (isBoar ? 48 : 54);
    const hy = bodyY - (isBoar ? 4 : 14);
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.arc(hx, hy, isBoar ? 21 : 25, 0, Math.PI * 2);
    ctx.fill();

    // Round ear(s)
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.arc(hx - d * 10, hy - 20, isBoar ? 7 : 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = info.secondaryColor;
    ctx.beginPath();
    ctx.arc(hx - d * 10, hy - 20, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // Snout
    ctx.fillStyle = info.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(hx + d * 18, hy + 6, isBoar ? 13 : 12, 9.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#292524';
    ctx.beginPath();
    ctx.ellipse(hx + d * 26, hy + 4, 4.5, 3.5, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isBoar) {
      ctx.fillStyle = '#fef3c7';
      ctx.beginPath();
      ctx.moveTo(hx + d * 16, hy + 10);
      ctx.quadraticCurveTo(hx + d * 28, hy + 4, hx + d * 24, hy - 4);
      ctx.lineTo(hx + d * 19, hy + 8);
      ctx.closePath();
      ctx.fill();
    }

    drawDaylightEye(ctx, hx + d * 8, hy - 5, 3.8, d);
  } else if (kind === 'dino_green') {
    const hipY = -88 - bob;
    drawAnimalLeg(ctx, -12, hipY + 12, -16 + stride * 0.45, -40, -10 + stride, 0, 16, 11, '#15803d', '#86efac', d);
    drawAnimalLeg(ctx, 12, hipY + 12, 8 - stride * 0.45, -40, 14 - stride, 0, 16, 11, info.primaryColor, '#86efac', d);

    // Friendly round tail
    ctx.lineCap = 'round';
    ctx.strokeStyle = info.primaryColor;
    ctx.lineWidth = 20;
    ctx.beginPath();
    ctx.moveTo(-d * 22, hipY + 2);
    ctx.quadraticCurveTo(-d * 68, hipY + 6, -d * 98, hipY - 12 + tailWag * 0.4);
    ctx.stroke();

    // Torso & belly
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.ellipse(d * 8, hipY - 12, 42 + breathe, 30, -d * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = info.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(d * 18, hipY - 4, 24, 16, -d * 0.22, 0, Math.PI * 2);
    ctx.fill();

    // Rounded cute back plates
    ctx.fillStyle = '#facc15';
    for (let i = 0; i < 4; i++) {
      const px = -d * 20 + d * i * 16;
      const py = hipY - 34 + i * 2;
      ctx.beginPath();
      ctx.arc(px, py, 6.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Neck & head
    const hx = d * 54;
    const hy = hipY - 58;
    ctx.strokeStyle = info.primaryColor;
    ctx.lineWidth = 18;
    ctx.beginPath();
    ctx.moveTo(d * 32, hipY - 24);
    ctx.lineTo(hx, hy + 4);
    ctx.stroke();

    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.ellipse(hx + d * 10, hy, 24, 16, d * 0.08, 0, Math.PI * 2);
    ctx.fill();
    drawDaylightEye(ctx, hx + d * 14, hy - 4, 4.1, d);
  } else if (kind === 'tortoise') {
    const bodyY = -48 - bob * 0.35;
    [-34, -12, 16, 36].forEach((ox, i) => {
      const s = (i % 2 === 0 ? stride : -stride) * 0.45;
      drawAnimalLeg(ctx, ox, bodyY + 12, ox + s * 0.5, -18, ox + s, 0, 14, 12, '#0f766e', '#5eead4', d);
    });

    // Patterned dome shell
    ctx.fillStyle = info.accentColor;
    ctx.beginPath();
    ctx.ellipse(0, bodyY, 54, 38, 0, Math.PI, 0);
    ctx.closePath();
    ctx.fill();

    // Hexagonal amber shell patches
    ctx.fillStyle = info.secondaryColor;
    [-26, 0, 26].forEach((px, idx) => {
      ctx.beginPath();
      ctx.ellipse(px, bodyY - (idx === 1 ? 22 : 14), 12, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.fillStyle = info.primaryColor;
    ctx.fillRect(-52, bodyY - 5, 104, 10);

    // Friendly head
    const hx = d * 58;
    const hy = bodyY - 8;
    ctx.strokeStyle = '#14b8a6';
    ctx.lineWidth = 14;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(d * 38, bodyY - 2);
    ctx.lineTo(hx, hy);
    ctx.stroke();
    ctx.fillStyle = '#14b8a6';
    ctx.beginPath();
    ctx.arc(hx + d * 6, hy, 14, 0, Math.PI * 2);
    ctx.fill();
    drawDaylightEye(ctx, hx + d * 10, hy - 3, 3.6, d);
  } else {
    // Wolf, Tiger, Lion, Stag, Fox (sleek quadruped mammals!)
    const isStag = kind === 'stag';
    const isLion = kind === 'lion';
    const isTiger = kind === 'tiger';
    const isFox = kind === 'fox';
    const bodyY = (isFox ? -62 : -82) - bob;
    const legH = isFox ? 52 : 70;

    [-34, -18, 22, 38].forEach((ox, i) => {
      const s = (i % 2 === 0 ? stride : -stride) * 0.9;
      drawAnimalLeg(
        ctx,
        ox,
        bodyY + 12,
        ox + s * 0.45,
        -legH * 0.46,
        ox + s,
        0,
        isFox ? 10 : 12,
        isFox ? 6.5 : 8,
        i % 2 === 0 ? info.accentColor : info.primaryColor,
        isStag ? '#292524' : info.secondaryColor,
        d
      );
    });

    // Tail
    ctx.save();
    ctx.lineCap = 'round';
    ctx.strokeStyle = info.primaryColor;
    ctx.lineWidth = isFox ? 14 : isStag ? 7 : 9;
    ctx.beginPath();
    ctx.moveTo(-d * 42, bodyY - 6);
    ctx.quadraticCurveTo(-d * 68, bodyY - 18 + tailWag * 0.6, -d * (isFox ? 84 : 74), bodyY - (isStag ? 22 : 4) + tailWag);
    ctx.stroke();
    if (isFox || isLion) {
      ctx.fillStyle = isFox ? '#ffffff' : info.accentColor;
      ctx.beginPath();
      ctx.arc(-d * (isFox ? 84 : 74), bodyY - 4 + tailWag, isFox ? 7.5 : 6.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Sleek torso
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.ellipse(0, bodyY, (isFox ? 44 : 54) + breathe * 0.6, isFox ? 21 : 27, 0, 0, Math.PI * 2);
    ctx.fill();

    // Belly patch
    ctx.fillStyle = info.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(d * 6, bodyY + 12, isFox ? 26 : 34, isFox ? 9 : 11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tiger stripes or Stag spots
    if (isTiger) {
      ctx.strokeStyle = '#1c1917';
      ctx.lineWidth = 4;
      for (let st = -2; st <= 2; st++) {
        ctx.beginPath();
        ctx.moveTo(st * 15, bodyY - 22);
        ctx.lineTo(st * 15 - d * 4, bodyY + 4);
        ctx.stroke();
      }
    } else if (isStag) {
      ctx.fillStyle = '#fef3c7';
      [
        [-16, -8],
        [-4, -12],
        [10, -7],
        [-10, 0],
        [4, 1],
      ].forEach(([sx, sy]) => {
        ctx.beginPath();
        ctx.arc(sx, bodyY + sy, 3.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Neck & Head
    const hx = d * (isFox ? 44 : 52);
    const hy = bodyY - (isStag ? 34 : 18);
    ctx.strokeStyle = info.primaryColor;
    ctx.lineWidth = isFox ? 13 : 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(d * 30, bodyY - 8);
    ctx.lineTo(hx, hy + 4);
    ctx.stroke();

    // Lion fluffy mane
    if (isLion) {
      ctx.fillStyle = info.accentColor;
      ctx.beginPath();
      ctx.arc(hx - d * 2, hy + 1, 27, 0, Math.PI * 2);
      ctx.fill();
    }

    // Head
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.arc(hx + d * 4, hy, isFox ? 16 : 19, 0, Math.PI * 2);
    ctx.fill();

    // Ears
    ctx.fillStyle = info.primaryColor;
    ctx.beginPath();
    ctx.moveTo(hx - d * 6, hy - 10);
    ctx.lineTo(hx - d * 12, hy - 28);
    ctx.lineTo(hx + d * 4, hy - 14);
    ctx.closePath();
    ctx.fill();

    // Antlers for Stag
    if (isStag) {
      ctx.strokeStyle = '#d97706';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(hx - d * 2, hy - 14);
      ctx.lineTo(hx - d * 10, hy - 44);
      ctx.lineTo(hx - d * 20, hy - 54);
      ctx.moveTo(hx - d * 8, hy - 34);
      ctx.lineTo(hx + d * 6, hy - 48);
      ctx.stroke();
    }

    // Muzzle & nose
    ctx.fillStyle = info.secondaryColor;
    ctx.beginPath();
    ctx.ellipse(hx + d * 18, hy + 5, 11, 7, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1917';
    ctx.beginPath();
    ctx.arc(hx + d * 27, hy + 3, 3.4, 0, Math.PI * 2);
    ctx.fill();

    drawDaylightEye(ctx, hx + d * 10, hy - 4, 3.5, d);
  }

  // Alpha / Boss golden crown badge in Light Mode
  if (g.isBoss) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#92400e';
    ctx.lineWidth = 1.3;
    const cy = -132;
    ctx.beginPath();
    ctx.moveTo(d * 34 - 11, cy);
    ctx.lineTo(d * 34 - 13, cy - 12);
    ctx.lineTo(d * 34 - 5, cy - 6);
    ctx.lineTo(d * 34, cy - 15);
    ctx.lineTo(d * 34 + 5, cy - 6);
    ctx.lineTo(d * 34 + 13, cy - 12);
    ctx.lineTo(d * 34 + 11, cy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.restore();
}

