import { soundEngine } from './audio';
import { CoopPacket } from './coop';
import {
  BG_GIANT_KINDS,
  GeneratedLevel,
  generateProceduralLevel,
  getLightDimensionName,
  getLightRealmInfo,
  TOTAL_LEVELS,
} from './levelGenerator';
import {
  EyeLightSource,
  getDaylightAnimalInfo,
  MonsterRenderContext,
  renderUltraRealisticBackgroundGiant,
  renderUltraRealisticMonster,
} from './monsterRenderer';
import { getSkinDef } from './skins';
import {
  BackgroundMotif,
  CoopEvent,
  CoopRole,
  CoopWorldSnapshot,
  DifficultyMode,
  DustMote,
  GamePhase,
  HudSnapshot,
  Ladder,
  LightingMode,
  Particle,
  PlayerDeathMode,
  PlayerSkinId,
  PlayerState,
  PushBox,
  Rect,
  RelicItem,
  RemotePlayerState,
  ShadowSpot,
  SlopeRamp,
  SoundRipple,
  SpikePit,
  ThrownRock,
} from './types';

const BG_MOTIFS: BackgroundMotif[] = [
  'trees',
  'cranes',
  'cages',
  'monoliths',
  'ribs',
  'stalactites',
  'cathedral',
  'spires',
];

const PLAYER_W = 24;
const PLAYER_H = 52;
const CROUCH_H = 30;
const GRAVITY = 1550;
const MOVE_SPEED = 245;
const CROUCH_SPEED = 92;
const PUSH_SPEED = 112;
const JUMP_VEL = -585;
const MAX_FALL_SPEED = 920;

const VIRTUAL_HEIGHT = 720;

interface InputState {
  left: boolean;
  right: boolean;
  upHeld: boolean;
  downHeld: boolean;
  crouchHeld: boolean;
  jumpHeld: boolean;
  grabHeld: boolean;
  jumpJustPressed: boolean;
  interactJustPressed: boolean;
  throwJustPressed: boolean;
  restartJustPressed: boolean;
}

function rectsOverlap(a: Rect, b: Rect): boolean {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

export class LimboGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private bgCanvas: HTMLCanvasElement;
  private bgCtx: CanvasRenderingContext2D;
  private grainCanvas: HTMLCanvasElement;
  private grainPattern: CanvasPattern | null = null;
  private collisionRectsCache: Rect[] = [];
  private level: GeneratedLevel;
  private player: PlayerState;
  private phase: GamePhase = 'TITLE_MENU';

  private difficulty: DifficultyMode = 'Normal';
  private lightingMode: LightingMode = 'dark';
  private skinId: PlayerSkinId = 'classic';
  private currentLevelNumber = 1;
  private transitionTimer = 0;

  // Inventory & Death-Drop state
  private relicsCount = 0;
  private rocksCount = 0;
  private droppedRelicsByLevel = new Map<number, RelicItem[]>();
  private thrownRocks: ThrownRock[] = [];
  private soundRipples: SoundRipple[] = [];

  private input: InputState = {
    left: false,
    right: false,
    upHeld: false,
    downHeld: false,
    crouchHeld: false,
    jumpHeld: false,
    grabHeld: false,
    jumpJustPressed: false,
    interactJustPressed: false,
    throwJustPressed: false,
    restartJustPressed: false,
  };

  private camX = 0;
  private camY = 0;
  private shakeTimer = 0;
  private shakeIntensity = 0;
  private hitstopTimer = 0;
  private worldTime = 0;
  private playTime = 0;
  private deaths = 0;
  private heartbeatTimer = 0;
  private breathTimer = 2.0;
  private distantRoarTimer = 7;
  private dangerLevel = 0;
  private nearbyMonsterNameUz: string | null = null;
  private bgCycleTimer = 0;

  private pointerScreenX = 0;
  private pointerScreenY = 0;
  private pointerAimTimer = 0;

  private activeCheckpointIndex = 0;
  private currentQuestIndex = 0;
  private nearbyPromptUz: string | null = null;

  private particles: Particle[] = [];
  private dustMotes: DustMote[] = [];
  private bloodStains: { x: number; y: number; w: number; alpha: number }[] = [];

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private simAccumulator = 0;
  private hudThrottleTimer = 0;

  private onHudUpdate: (hud: HudSnapshot) => void;
  private onPhaseChange: (phase: GamePhase) => void;
  private onLevelAdvance?: (nextLevel: number, relics: number) => void;
  private onCollectCoins?: (amount: number) => void;

  // Online Co-op state
  private coopRole: CoopRole = 'none';
  private coopCode: string | null = null;
  private coopPartnerConnected = false;
  private remoteTarget: RemotePlayerState | null = null;
  private remoteRender: RemotePlayerState | null = null;
  private coopSyncTimer = 0;
  private onCoopSendPacket?: (packet: CoopPacket) => void;

  private touchInput = {
    left: false,
    right: false,
    crouch: false,
    grab: false,
  };

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (hud: HudSnapshot) => void,
    onPhaseChange: (phase: GamePhase) => void,
    onLevelAdvance?: (nextLevel: number, relics: number) => void,
    onCollectCoins?: (amount: number) => void
  ) {
    this.canvas = canvas;
    const context = canvas.getContext('2d', { alpha: false });
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;

    this.lightCanvas = document.createElement('canvas');
    const lctx = this.lightCanvas.getContext('2d');
    if (!lctx) {
      throw new Error('Could not acquire lighting canvas context');
    }
    this.lightCtx = lctx;

    this.bgCanvas = document.createElement('canvas');
    const bctx = this.bgCanvas.getContext('2d', { alpha: false });
    if (!bctx) {
      throw new Error('Could not acquire background depth canvas context');
    }
    this.bgCtx = bctx;

    this.grainCanvas = this.createFilmGrainTile();
    this.grainPattern = this.ctx.createPattern(this.grainCanvas, 'repeat');

    this.onHudUpdate = onHudUpdate;
    this.onPhaseChange = onPhaseChange;
    this.onLevelAdvance = onLevelAdvance;
    this.onCollectCoins = onCollectCoins;

    soundEngine.setLightingMode(this.lightingMode);
    this.level = generateProceduralLevel(1, this.difficulty);
    this.player = this.createInitialPlayer(this.level.spawnX, this.level.spawnY);
    this.initPools();
    this.centerCameraImmediate();
    this.emitHudSnapshot();
  }

  private createFilmGrainTile(): HTMLCanvasElement {
    const size = 128;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const gctx = c.getContext('2d');
    if (gctx) {
      const img = gctx.createImageData(size, size);
      const d = img.data;
      for (let i = 0; i < d.length; i += 4) {
        const v = 90 + Math.floor(Math.random() * 140);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = Math.random() < 0.55 ? 28 : 10;
      }
      gctx.putImageData(img, 0, 0);
    }
    return c;
  }

  private createInitialPlayer(x: number, y: number): PlayerState {
    return {
      x,
      y,
      w: PLAYER_W,
      h: PLAYER_H,
      vx: 0,
      vy: 0,
      facing: 1,
      grounded: false,
      slopeAngle: 0,
      renderSlopeAngle: 0,
      peakAirY: y,
      stumbleTimer: 0,
      ledgeGrab: null,
      climbingLadderId: null,
      ropeDist: 0,
      climbCycle: 0,
      coyoteTimer: 0,
      jumpBufferTimer: 0,
      crouching: false,
      inShadowZone: false,
      hiddenInShadow: false,
      pushingDir: 0,
      grabbingBoxId: null,
      grabbingSpikeId: null,
      ridingPlatformId: null,
      walkCycle: 0,
      blinkTimer: 2.2,
      isBlinking: false,
      squashX: 1,
      squashY: 1,
      dead: false,
      deathTimer: 0,
      deathMaxTimer: 1.45,
      deathCause: '',
      deathMode: 'ragdoll',
      deathAngle: 0,
      deathAngularVel: 0,
      deathPinX: 0,
      deathPinY: 0,
      stepSoundTimer: 0,
      flashlightOn: true,
      flashlightAngle: 0,
    };
  }

  private initPools(): void {
    this.particles = Array.from({ length: 160 }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      life: 0,
      maxLife: 1,
      size: 2,
      alpha: 1,
      color: '#ffffff',
      gravity: 0,
    }));

    this.dustMotes = Array.from({ length: 115 }, () => ({
      x: Math.random() * 1450,
      y: Math.random() * VIRTUAL_HEIGHT,
      radius: 0.7 + Math.random() * 2.0,
      vx: 5 + Math.random() * 14,
      vy: -5 + Math.random() * 10,
      alpha: 0.1 + Math.random() * 0.28,
      phase: Math.random() * Math.PI * 2,
    }));
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    this.simAccumulator = 0;
    const FIXED_STEP = 1 / 120;
    const tick = (now: number) => {
      const rawDt = Math.min(Math.max((now - this.lastTimestamp) / 1000, 0), 0.05);
      this.lastTimestamp = now;
      this.simAccumulator += rawDt;

      let steps = 0;
      while (this.simAccumulator >= FIXED_STEP && steps < 6) {
        this.update(FIXED_STEP);
        this.simAccumulator -= FIXED_STEP;
        steps++;
      }
      if (steps === 0) {
        this.render();
      } else {
        this.render();
      }

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.clearInput();
  }

  public previewDimensionForMenu(difficulty: DifficultyMode, levelNum = 1): void {
    this.difficulty = difficulty;
    if (this.phase === 'TITLE_MENU') {
      this.currentLevelNumber = levelNum;
      this.level = generateProceduralLevel(levelNum, difficulty);
      this.player = this.createInitialPlayer(this.level.spawnX, this.level.spawnY);
      this.centerCameraImmediate();
      this.emitHudSnapshot();
    }
  }

  public setCoopSender(fn: ((packet: CoopPacket) => void) | undefined): void {
    this.onCoopSendPacket = fn;
  }

  public setCoopMeta(role: CoopRole, code: string | null, partnerConnected: boolean): void {
    this.coopRole = role;
    this.coopCode = code;
    this.coopPartnerConnected = partnerConnected;
    if (!partnerConnected || role === 'none') {
      this.remoteTarget = null;
      this.remoteRender = null;
    }
    this.emitHudSnapshot();
  }

  public clearRemotePartner(): void {
    this.remoteTarget = null;
    this.remoteRender = null;
  }

  private serializeLocalPlayer(): RemotePlayerState {
    const p = this.player;
    return {
      x: p.x,
      y: p.y,
      vx: p.vx,
      vy: p.vy,
      facing: p.facing,
      grounded: p.grounded,
      slopeAngle: p.slopeAngle,
      renderSlopeAngle: p.renderSlopeAngle,
      crouching: p.crouching,
      climbingLadderId: p.climbingLadderId,
      ropeDist: p.ropeDist,
      climbCycle: p.climbCycle,
      ledgeGrab: p.ledgeGrab ? { ...p.ledgeGrab } : null,
      hiddenInShadow: p.hiddenInShadow,
      pushingDir: p.pushingDir,
      grabbingBoxId: p.grabbingBoxId,
      grabbingSpikeId: p.grabbingSpikeId,
      stumbleTimer: p.stumbleTimer,
      walkCycle: p.walkCycle,
      squashX: p.squashX,
      squashY: p.squashY,
      dead: p.dead,
      deathMode: p.deathMode,
      deathAngle: p.deathAngle,
      deathPinX: p.deathPinX,
      deathPinY: p.deathPinY,
      flashlightOn: p.flashlightOn,
      flashlightAngle: p.flashlightAngle,
      isBlinking: p.isBlinking,
      skinId: this.skinId,
    };
  }

  private buildWorldSnapshot(): CoopWorldSnapshot {
    return {
      levelNumber: this.currentLevelNumber,
      difficulty: this.difficulty,
      lightingMode: this.lightingMode,
      phase: this.phase,
      host: this.serializeLocalPlayer(),
      boxes: this.level.boxes.map((b) => ({
        id: b.id,
        x: b.x,
        y: b.y,
        vx: b.vx,
        vy: b.vy,
        wheelAngle: b.wheelAngle,
      })),
      levers: this.level.levers.map((l) => l.activated),
      plates: this.level.plates.map((pl) => pl.pressed),
      gates: this.level.gates.map((g) => ({ isOpen: g.isOpen, currentOffsetY: g.currentOffsetY })),
      bridges: this.level.bridges.map((br) => ({ state: br.state, timer: br.timer })),
      platforms: this.level.platforms.map((pl) => ({
        x: pl.x,
        y: pl.y,
        phase: pl.phase,
        active: pl.active,
      })),
      relics: this.level.relics.map((r) => r.collected),
      rocks: this.level.rocks.map((r) => r.collected),
      traps: this.level.traps.map((t) => ({ triggered: t.triggered, disarmedByBox: t.disarmedByBox })),
      spikes: this.level.spikes.map((s) => ({ x: s.x, broken: s.broken })),
      monsters: this.level.pathwayGiants.map((g) => ({
        id: g.id,
        x: g.x,
        dir: g.dir,
        pauseTimer: g.pauseTimer,
        stridePhase: g.stridePhase,
        investigateX: g.investigateX,
        investigateTimer: g.investigateTimer,
      })),
      activeCheckpointIndex: this.activeCheckpointIndex,
      deaths: this.deaths,
      playTime: this.playTime,
    };
  }

  private sendCoopEvent(event: CoopEvent): void {
    if (this.coopRole !== 'none' && this.coopPartnerConnected) {
      this.onCoopSendPacket?.({ kind: 'COOP_EVENT', event });
    }
  }

  public applyRemotePacket(packet: CoopPacket): void {
    if (packet.kind === 'GUEST_STATE') {
      this.remoteTarget = packet.player;
      if (!this.remoteRender) {
        this.remoteRender = { ...packet.player };
      }
      return;
    }

    if (packet.kind === 'START_GAME') {
      soundEngine.unlock();
      this.difficulty = packet.difficulty;
      this.setLightingMode(packet.lightingMode);
      this.currentLevelNumber = packet.level;
      this.deaths = 0;
      this.playTime = 0;
      this.relicsCount = 0;
      this.rocksCount = 0;
      this.droppedRelicsByLevel.clear();
      this.loadLevel(packet.level);
      this.phase = 'PLAYING';
      this.onPhaseChange('PLAYING');
      return;
    }

    if (packet.kind === 'WORLD_STATE') {
      const ws = packet.state;
      if (ws.levelNumber !== this.currentLevelNumber || ws.difficulty !== this.difficulty) {
        this.difficulty = ws.difficulty;
        this.loadLevel(ws.levelNumber);
      }
      if (ws.lightingMode !== this.lightingMode) {
        this.setLightingMode(ws.lightingMode);
      }
      if (ws.phase !== this.phase && (ws.phase === 'PLAYING' || ws.phase === 'LEVEL_TRANSITION' || ws.phase === 'VICTORY')) {
        this.phase = ws.phase;
        if (ws.phase === 'LEVEL_TRANSITION') this.transitionTimer = 2.15;
        this.onPhaseChange(ws.phase);
      }
      this.remoteTarget = ws.host;
      if (!this.remoteRender) {
        this.remoteRender = { ...ws.host };
      }

      ws.boxes.forEach((sb, idx) => {
        const box = this.level.boxes[idx];
        if (box && box.id === sb.id && this.player.grabbingBoxId !== box.id) {
          box.x += (sb.x - box.x) * 0.55;
          box.y += (sb.y - box.y) * 0.55;
          box.vx = sb.vx;
          box.vy = sb.vy;
          box.wheelAngle = sb.wheelAngle;
        }
      });
      ws.levers.forEach((act, idx) => {
        const lv = this.level.levers[idx];
        if (lv && act && !lv.activated) {
          lv.activated = true;
          this.activateTargets(lv.targetIds, true);
        }
      });
      ws.plates.forEach((pressed, idx) => {
        const pl = this.level.plates[idx];
        if (pl && pl.pressed !== pressed) {
          pl.pressed = pressed;
          this.activateTargets(pl.targetIds, pressed);
        }
      });
      ws.gates.forEach((sg, idx) => {
        const g = this.level.gates[idx];
        if (g) {
          g.isOpen = sg.isOpen;
          g.currentOffsetY = sg.currentOffsetY;
        }
      });
      ws.bridges.forEach((sb, idx) => {
        const br = this.level.bridges[idx];
        if (br) {
          br.state = sb.state;
          br.timer = sb.timer;
        }
      });
      ws.platforms.forEach((sp, idx) => {
        const pl = this.level.platforms[idx];
        if (pl) {
          pl.x = sp.x;
          pl.y = sp.y;
          pl.phase = sp.phase;
          pl.active = sp.active;
        }
      });
      ws.relics.forEach((col, idx) => {
        const r = this.level.relics[idx];
        if (r && col && !r.collected) r.collected = true;
      });
      ws.rocks.forEach((col, idx) => {
        const r = this.level.rocks[idx];
        if (r && col && !r.collected) r.collected = true;
      });
      ws.traps.forEach((st, idx) => {
        const t = this.level.traps[idx];
        if (t) {
          t.triggered = st.triggered;
          t.disarmedByBox = st.disarmedByBox;
        }
      });
      ws.spikes.forEach((ss, idx) => {
        const s = this.level.spikes[idx];
        if (s && this.player.grabbingSpikeId !== s.id) {
          s.x = ss.x;
          s.broken = ss.broken;
        }
      });
      ws.monsters.forEach((sm, idx) => {
        const m = this.level.pathwayGiants[idx];
        if (m && m.id === sm.id) {
          m.x += (sm.x - m.x) * 0.45;
          m.dir = sm.dir;
          m.pauseTimer = sm.pauseTimer;
          m.stridePhase = sm.stridePhase;
          m.investigateX = sm.investigateX;
          m.investigateTimer = sm.investigateTimer;
        }
      });
      if (ws.activeCheckpointIndex > this.activeCheckpointIndex) {
        this.activeCheckpointIndex = ws.activeCheckpointIndex;
        for (let i = 0; i <= this.activeCheckpointIndex; i++) {
          if (this.level.checkpoints[i]) this.level.checkpoints[i].reached = true;
        }
      }
      return;
    }

    if (packet.kind === 'COOP_EVENT') {
      const ev = packet.event;
      if (ev.type === 'LEVER') {
        const lv = this.level.levers[ev.index];
        if (lv && !lv.activated) {
          lv.activated = true;
          soundEngine.playLeverClunk();
          this.activateTargets(lv.targetIds, true);
          this.spawnParticles(lv.x, lv.y - 24, 12, 110, '#ffffff', 300, 2);
        }
      } else if (ev.type === 'COLLECT_RELIC') {
        const r = this.level.relics[ev.index];
        if (r && !r.collected) {
          r.collected = true;
          this.relicsCount += r.amount;
          this.onCollectCoins?.(r.amount);
          soundEngine.playRelicCollect();
          this.emitHudSnapshot();
        }
      } else if (ev.type === 'COLLECT_ROCK') {
        const rock = this.level.rocks[ev.index];
        if (rock) rock.collected = true;
      } else if (ev.type === 'THROW_ROCK') {
        this.thrownRocks.push({
          x: ev.x,
          y: ev.y,
          vx: ev.vx,
          vy: ev.vy,
          landed: false,
          life: 3.5,
          emittedSound: false,
        });
      } else if (ev.type === 'PUSH_BOX') {
        const box = this.level.boxes.find((b) => b.id === ev.id);
        if (box) {
          box.x = ev.x;
          box.vx = ev.vx;
          if (ev.wheelAngle !== undefined) box.wheelAngle = ev.wheelAngle;
        }
      } else if (ev.type === 'PULL_SPIKE') {
        const sp = this.level.spikes.find((s) => s.id === ev.id);
        if (sp) sp.x = ev.x;
      } else if (ev.type === 'CHECKPOINT') {
        const cp = this.level.checkpoints[ev.index];
        if (cp) {
          cp.reached = true;
          if (ev.index > this.activeCheckpointIndex) {
            this.activeCheckpointIndex = ev.index;
            soundEngine.playCheckpoint();
          }
        }
      } else if (ev.type === 'EXIT_LEVEL') {
        if (ev.levelNumber === this.currentLevelNumber && this.phase === 'PLAYING') {
          this.triggerLevelCleared();
        }
      } else if (ev.type === 'RESPAWN') {
        this.respawnAtCheckpoint(false);
      } else if (ev.type === 'LIGHTING_MODE') {
        this.setLightingMode(ev.mode);
      }
    }
  }

  public startNewGame(difficulty: DifficultyMode, startLevel = 1, initialRelics = 0): void {
    soundEngine.unlock();
    this.difficulty = difficulty;
    this.currentLevelNumber = Math.max(1, Math.min(TOTAL_LEVELS, startLevel));
    this.deaths = 0;
    this.playTime = 0;
    this.relicsCount = initialRelics;
    this.rocksCount = 0;
    this.droppedRelicsByLevel.clear();
    this.loadLevel(this.currentLevelNumber);
    this.phase = 'PLAYING';
    this.onPhaseChange('PLAYING');
    if (this.coopRole === 'host' && this.coopPartnerConnected) {
      this.onCoopSendPacket?.({
        kind: 'START_GAME',
        level: this.currentLevelNumber,
        difficulty: this.difficulty,
        lightingMode: this.lightingMode,
      });
    }
  }

  private loadLevel(levelNum: number): void {
    this.currentLevelNumber = levelNum;
    this.level = generateProceduralLevel(levelNum, this.difficulty);
    this.activeCheckpointIndex = 0;
    this.currentQuestIndex = 0;
    this.dangerLevel = 0;
    this.nearbyMonsterNameUz = null;
    this.nearbyPromptUz = null;
    this.thrownRocks = [];
    this.soundRipples = [];
    this.bloodStains = [];
    for (const p of this.particles) p.active = false;
    const spawnOffset = this.coopRole === 'guest' ? -24 : 0;
    this.player = this.createInitialPlayer(this.level.spawnX + spawnOffset, this.level.spawnY);
    this.centerCameraImmediate();
    this.emitHudSnapshot();
  }

  public restartFromCheckpoint(): void {
    if (this.phase !== 'PLAYING' && this.phase !== 'PAUSED') return;
    this.respawnAtCheckpoint();
    if (this.phase === 'PAUSED') {
      this.phase = 'PLAYING';
      this.onPhaseChange('PLAYING');
    }
  }

  public clearInput(): void {
    this.input.left = false;
    this.input.right = false;
    this.input.upHeld = false;
    this.input.downHeld = false;
    this.input.crouchHeld = false;
    this.input.jumpHeld = false;
    this.input.grabHeld = false;
    this.input.jumpJustPressed = false;
    this.input.interactJustPressed = false;
    this.input.throwJustPressed = false;
    this.input.restartJustPressed = false;
    this.touchInput.left = false;
    this.touchInput.right = false;
    this.touchInput.crouch = false;
    this.touchInput.grab = false;
  }

  public handleKeyDown(code: string): void {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();

    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.input.left = true;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.input.right = true;
    } else if (code === 'ArrowDown' || code === 'KeyS' || code === 'KeyC') {
      this.input.downHeld = true;
      this.input.crouchHeld = true;
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      this.input.upHeld = true;
      if (!this.input.jumpHeld) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = true;
    } else if (code === 'Space') {
      if (!this.input.jumpHeld) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = true;
    } else if (code === 'KeyE') {
      if (!this.input.grabHeld) {
        this.input.interactJustPressed = true;
      }
      this.input.grabHeld = true;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.input.grabHeld = true;
    } else if (code === 'KeyF' || code === 'KeyQ') {
      if (this.lightingMode === 'dark') {
        this.input.throwJustPressed = true;
      }
    } else if (code === 'KeyL') {
      if (this.lightingMode === 'dark') {
        this.toggleFlashlight();
      }
    } else if (code === 'KeyR') {
      this.input.restartJustPressed = true;
    }
  }

  public setLightingMode(mode: LightingMode): void {
    soundEngine.setLightingMode(mode);
    if (this.lightingMode === mode) return;
    this.lightingMode = mode;
    if (mode === 'light') {
      this.thrownRocks = [];
      this.soundRipples = [];
    }
    this.emitHudSnapshot();
  }

  public getLightingMode(): LightingMode {
    return this.lightingMode;
  }

  public setSkinId(skinId: PlayerSkinId): void {
    if (this.skinId === skinId) return;
    this.skinId = skinId;
    this.emitHudSnapshot();
  }

  public toggleFlashlight(): void {
    if (this.lightingMode === 'light' || this.phase !== 'PLAYING' || this.player.dead) return;
    soundEngine.unlock();
    this.player.flashlightOn = !this.player.flashlightOn;
    soundEngine.playFlashlightClick();
    this.emitHudSnapshot();
  }

  public handlePointerMove(clientX: number, clientY: number): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const vw = this.getViewWidth();
    const vh = this.getViewHeight();
    this.pointerScreenX = ((clientX - rect.left) / rect.width) * vw;
    this.pointerScreenY = ((clientY - rect.top) / rect.height) * vh;
    this.pointerAimTimer = 3.5;
  }

  public handleKeyUp(code: string): void {
    if (code === 'ArrowLeft' || code === 'KeyA') {
      this.input.left = false;
    } else if (code === 'ArrowRight' || code === 'KeyD') {
      this.input.right = false;
    } else if (code === 'ArrowDown' || code === 'KeyS' || code === 'KeyC') {
      this.input.downHeld = false;
      this.input.crouchHeld = false;
    } else if (code === 'ArrowUp' || code === 'KeyW') {
      this.input.upHeld = false;
      this.input.jumpHeld = false;
      if (this.player.vy < -180 && !this.player.dead && !this.player.climbingLadderId) {
        this.player.vy *= 0.54;
      }
    } else if (code === 'Space') {
      this.input.jumpHeld = false;
      if (this.player.vy < -180 && !this.player.dead && !this.player.climbingLadderId) {
        this.player.vy *= 0.54;
      }
    } else if (code === 'KeyE') {
      this.input.grabHeld = false;
    } else if (code === 'ShiftLeft' || code === 'ShiftRight') {
      this.input.grabHeld = false;
    }
  }

  public setTouchAction(
    action: 'left' | 'right' | 'jump' | 'interact' | 'crouch' | 'throw' | 'flashlight',
    active: boolean
  ): void {
    if (this.phase !== 'PLAYING') return;
    soundEngine.unlock();
    if (action === 'left') this.touchInput.left = active;
    if (action === 'right') this.touchInput.right = active;
    if (action === 'crouch') {
      this.touchInput.crouch = active;
      this.input.downHeld = active;
    }
    if (action === 'throw' && active && this.lightingMode === 'dark') {
      this.input.throwJustPressed = true;
    }
    if (action === 'flashlight' && active && this.lightingMode === 'dark') {
      this.toggleFlashlight();
    }
    if (action === 'jump') {
      this.input.upHeld = active;
      if (active && !this.input.jumpHeld) {
        this.input.jumpJustPressed = true;
      }
      this.input.jumpHeld = active;
      if (!active && this.player.vy < -180 && !this.player.dead && !this.player.climbingLadderId) {
        this.player.vy *= 0.54;
      }
    }
    if (action === 'interact') {
      if (active) {
        this.input.interactJustPressed = true;
      }
      this.touchInput.grab = active;
    }
  }

  public resize(width: number, height: number): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    this.canvas.width = Math.max(1, Math.floor(width * dpr));
    this.canvas.height = Math.max(1, Math.floor(height * dpr));
    this.lightCanvas.width = Math.max(1, Math.floor(this.canvas.width * 0.5));
    this.lightCanvas.height = Math.max(1, Math.floor(this.canvas.height * 0.5));
    this.bgCanvas.width = Math.max(1, Math.floor(this.canvas.width * 0.3));
    this.bgCanvas.height = Math.max(1, Math.floor(this.canvas.height * 0.3));
  }

  private getScale(): number {
    const hScale = this.canvas.height / VIRTUAL_HEIGHT;
    const minViewW = 680;
    return Math.min(hScale, this.canvas.width / minViewW);
  }

  private getViewWidth(): number {
    return this.canvas.width / this.getScale();
  }

  private getViewHeight(): number {
    return this.canvas.height / this.getScale();
  }

  private centerCameraImmediate(): void {
    const vw = this.getViewWidth() || 1280;
    const screenVh = this.getViewHeight() || VIRTUAL_HEIGHT;
    const verticalAnchor = screenVh > VIRTUAL_HEIGHT ? screenVh * 0.44 : 495;
    const minCamY = screenVh > VIRTUAL_HEIGHT ? -420 : -290;
    this.camX = Math.max(0, Math.min(this.level.worldWidth - vw, this.player.x - vw * 0.35));
    this.camY = Math.max(minCamY, Math.min(230, (this.player.y + this.player.h - verticalAnchor) * 0.65));
  }

  private spawnParticles(
    x: number,
    y: number,
    count: number,
    speed: number,
    color = '#d8dde6',
    gravity = 420,
    sizeBase = 2.4
  ): void {
    let spawned = 0;
    for (let i = 0; i < this.particles.length && spawned < count; i++) {
      const p = this.particles[i];
      if (!p.active) {
        const angle = Math.random() * Math.PI * 2;
        const mag = (0.3 + Math.random() * 0.7) * speed;
        p.active = true;
        p.x = x;
        p.y = y;
        p.vx = Math.cos(angle) * mag;
        p.vy = Math.sin(angle) * mag - speed * 0.25;
        p.maxLife = 0.28 + Math.random() * 0.42;
        p.life = p.maxLife;
        p.size = sizeBase * (0.6 + Math.random() * 0.8);
        p.alpha = 0.9;
        p.color = color;
        p.gravity = gravity;
        spawned++;
      }
    }
  }

  private update(dt: number): void {
    this.worldTime += dt;

    const vw = this.getViewWidth() || 1280;
    const pType = this.level.dimension.particleType;
    for (const m of this.dustMotes) {
      if (pType === 'bubbles') {
        m.x += Math.sin(this.worldTime * 1.4 + m.phase) * 8 * dt;
        m.y -= (14 + m.radius * 6) * dt;
      } else if (pType === 'ash') {
        m.x += (m.vx * 0.8 + Math.sin(this.worldTime + m.phase) * 10) * dt;
        m.y += (16 + m.radius * 5) * dt;
      } else {
        m.x += m.vx * dt;
        m.y += (m.vy + Math.sin(this.worldTime * 1.1 + m.phase) * 5) * dt;
      }
      if (m.x > vw + 40) m.x = -40;
      if (m.x < -40) m.x = vw + 40;
      if (m.y < -20) m.y = VIRTUAL_HEIGHT + 10;
      if (m.y > VIRTUAL_HEIGHT + 20) m.y = -10;
    }

    this.updateBackgroundGiants(dt);
    this.updateBackgroundEnvironment(dt);

    this.player.blinkTimer -= dt;
    if (this.player.blinkTimer <= 0) {
      if (this.player.isBlinking) {
        this.player.isBlinking = false;
        this.player.blinkTimer = 2.0 + Math.random() * 3.0;
      } else {
        this.player.isBlinking = true;
        this.player.blinkTimer = 0.11;
      }
    }

    if (this.phase === 'TITLE_MENU') {
      this.camX = 15 + Math.sin(this.worldTime * 0.2) * 20;
      this.updateParticles(dt);
      this.clearEdgeInputs();
      return;
    }

    if (this.phase === 'LEVEL_TRANSITION') {
      this.transitionTimer -= dt;
      this.updateParticles(dt);
      if (this.transitionTimer <= 0) {
        if (this.coopRole !== 'guest') {
          const nextLevel = this.currentLevelNumber + 1;
          this.loadLevel(nextLevel);
          this.onLevelAdvance?.(nextLevel, this.relicsCount);
          this.phase = 'PLAYING';
          this.onPhaseChange('PLAYING');
          if (this.coopRole === 'host' && this.coopPartnerConnected) {
            this.onCoopSendPacket?.({ kind: 'WORLD_STATE', state: this.buildWorldSnapshot() });
          }
        }
      }
      this.clearEdgeInputs();
      return;
    }

    if (this.phase !== 'PLAYING') {
      this.clearEdgeInputs();
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateParticles(dt);
      this.clearEdgeInputs();
      return;
    }

    if (this.shakeTimer > 0) {
      this.shakeTimer -= dt;
    }

    this.playTime += dt;

    if (this.input.restartJustPressed) {
      this.respawnAtCheckpoint(true);
      this.clearEdgeInputs();
      return;
    }

    this.interpolateRemotePartner(dt);

    if (this.coopRole !== 'guest') {
      this.updatePlatforms(dt);
      this.updateRopes(dt);
      this.updateMechanisms(dt);
      this.updateHazards(dt);
      this.updateCrushers(dt);
      this.updateElectricPools(dt);
      this.updateBridges(dt);
      this.updateThrownRocksAndRipples(dt);
      this.updatePathwayGiants(dt);
      this.updateBoxes(dt);
    } else {
      // Guest still runs lightweight visual updates for local responsiveness
      this.updateRopes(dt);
      this.updateHazards(dt);
      this.updateCrushers(dt);
      this.updateElectricPools(dt);
      this.updateThrownRocksAndRipples(dt);
    }

    if (this.player.dead) {
      this.updateDeadPlayer(dt);
      this.player.deathTimer -= dt;
      if (this.player.deathTimer <= 0) {
        this.respawnAtCheckpoint(false);
      }
    } else {
      this.updatePlayer(dt);
      this.checkCollectibles();
      this.checkHazardCollisions();
      this.checkGiantDetection(dt);
      this.checkCheckpointsAndQuests();
      this.checkExitLevelClear();
    }

    if (this.coopRole !== 'none' && this.coopPartnerConnected) {
      this.coopSyncTimer += dt;
      if (this.coopSyncTimer >= 1 / 30) {
        this.coopSyncTimer = 0;
        if (this.coopRole === 'host') {
          this.onCoopSendPacket?.({ kind: 'WORLD_STATE', state: this.buildWorldSnapshot() });
        } else {
          this.onCoopSendPacket?.({ kind: 'GUEST_STATE', player: this.serializeLocalPlayer() });
        }
      }
    }

    this.updateParticles(dt);
    this.updateCamera(dt);

    this.hudThrottleTimer += dt;
    if (this.hudThrottleTimer >= 0.1) {
      this.hudThrottleTimer = 0;
      this.emitHudSnapshot();
    }

    this.clearEdgeInputs();
  }

  private interpolateRemotePartner(dt: number): void {
    const target = this.remoteTarget;
    if (!target) return;
    if (!this.remoteRender) {
      this.remoteRender = { ...target };
      return;
    }
    const r = this.remoteRender;
    const alpha = Math.min(1, dt * 18);
    if (Math.hypot(target.x - r.x, target.y - r.y) > 220) {
      this.remoteRender = { ...target };
      return;
    }
    r.x += (target.x - r.x) * alpha;
    r.y += (target.y - r.y) * alpha;
    r.vx = target.vx;
    r.vy = target.vy;
    r.facing = target.facing;
    r.grounded = target.grounded;
    r.slopeAngle = target.slopeAngle;
    r.renderSlopeAngle += (target.renderSlopeAngle - r.renderSlopeAngle) * alpha;
    r.crouching = target.crouching;
    r.climbingLadderId = target.climbingLadderId;
    r.ropeDist = target.ropeDist;
    r.climbCycle = target.climbCycle;
    r.ledgeGrab = target.ledgeGrab;
    r.hiddenInShadow = target.hiddenInShadow;
    r.pushingDir = target.pushingDir;
    r.grabbingBoxId = target.grabbingBoxId;
    r.grabbingSpikeId = target.grabbingSpikeId;
    r.stumbleTimer = target.stumbleTimer;
    r.walkCycle = target.walkCycle;
    r.squashX += (target.squashX - r.squashX) * alpha;
    r.squashY += (target.squashY - r.squashY) * alpha;
    r.dead = target.dead;
    r.deathMode = target.deathMode;
    r.deathAngle = target.deathAngle;
    r.deathPinX = target.deathPinX;
    r.deathPinY = target.deathPinY;
    r.flashlightOn = target.flashlightOn;
    r.flashlightAngle = target.flashlightAngle;
    r.isBlinking = target.isBlinking;
    r.skinId = target.skinId;
  }

  private clearEdgeInputs(): void {
    this.input.jumpJustPressed = false;
    this.input.interactJustPressed = false;
    this.input.throwJustPressed = false;
    this.input.restartJustPressed = false;
  }

  private getSlopeYAt(s: SlopeRamp, x: number): number {
    const t = Math.max(0, Math.min(1, (x - s.x1) / Math.max(1, s.x2 - s.x1)));
    return s.y1 + (s.y2 - s.y1) * t;
  }

  private findSlopeSurfaceUnder(x: number, w: number, footY: number, toleranceUp = 20, toleranceDown = 26): { slope: SlopeRamp; y: number; angle: number } | null {
    let best: { slope: SlopeRamp; y: number; angle: number } | null = null;
    const leftX = x + 3;
    const midX = x + w * 0.5;
    const rightX = x + w - 3;

    for (const s of this.level.slopes) {
      if (rightX < s.x1 || leftX > s.x2) continue;
      let sampleY = Infinity;
      for (const sx of [leftX, midX, rightX]) {
        if (sx >= s.x1 && sx <= s.x2) {
          sampleY = Math.min(sampleY, this.getSlopeYAt(s, sx));
        }
      }
      if (!Number.isFinite(sampleY)) continue;
      if (footY >= sampleY - toleranceUp && footY <= sampleY + toleranceDown) {
        if (!best || sampleY < best.y) {
          best = { slope: s, y: sampleY, angle: Math.atan2(s.y2 - s.y1, s.x2 - s.x1) };
        }
      }
    }
    return best;
  }

  private findGroundYUnder(x: number): number {
    let bestY = 520;
    let bestDist = Infinity;
    for (const s of this.level.slopes) {
      if (x >= s.x1 && x <= s.x2) {
        const sy = this.getSlopeYAt(s, x);
        if (sy < bestY + 200) {
          return sy;
        }
      }
    }
    for (const r of this.level.solids) {
      if (r.y > 200 && x >= r.x && x <= r.x + r.w) {
        const d = Math.abs(r.y - 520);
        if (d < bestDist) {
          bestDist = d;
          bestY = r.y;
        }
      }
    }
    return bestY;
  }

  private updateThrownRocksAndRipples(dt: number): void {
    const solids = this.getCollisionRects();

    for (let i = this.thrownRocks.length - 1; i >= 0; i--) {
      const r = this.thrownRocks[i];
      r.life -= dt;
      if (r.life <= 0) {
        this.thrownRocks.splice(i, 1);
        continue;
      }

      if (!r.landed) {
        r.vy = Math.min(MAX_FALL_SPEED, r.vy + GRAVITY * dt);
        r.x += r.vx * dt;
        r.y += r.vy * dt;

        // Check slope collision for thrown rocks
        let hitSlope = false;
        for (const sl of this.level.slopes) {
          if (r.x >= sl.x1 && r.x <= sl.x2) {
            const sy = this.getSlopeYAt(sl, r.x);
            if (r.y >= sy) {
              r.y = sy - 2;
              r.vx = 0;
              r.vy = 0;
              r.landed = true;
              hitSlope = true;
              if (!r.emittedSound) {
                r.emittedSound = true;
                this.triggerRockNoise(r.x, r.y);
              }
              break;
            }
          }
        }
        if (hitSlope) continue;

        for (const s of solids) {
          if (r.x >= s.x && r.x <= s.x + s.w && r.y >= s.y && r.y <= s.y + s.h) {
            r.y = s.y - 2;
            r.vx = 0;
            r.vy = 0;
            r.landed = true;
            if (!r.emittedSound) {
              r.emittedSound = true;
              this.triggerRockNoise(r.x, r.y);
            }
            break;
          }
        }
      }
    }

    for (let i = this.soundRipples.length - 1; i >= 0; i--) {
      const rip = this.soundRipples[i];
      rip.radius += 260 * dt;
      rip.alpha = Math.max(0, 1 - rip.radius / rip.maxRadius);
      if (rip.radius >= rip.maxRadius) {
        this.soundRipples.splice(i, 1);
      }
    }
  }

  private triggerRockNoise(rx: number, ry: number): void {
    soundEngine.playRockImpact();
    this.soundRipples.push({ x: rx, y: ry, radius: 8, maxRadius: 210, alpha: 0.9 });
    this.soundRipples.push({ x: rx, y: ry, radius: 2, maxRadius: 140, alpha: 0.7 });
    this.spawnParticles(rx, ry, 8, 95, '#d8dde6', 320, 1.8);

    // Lure any colossal monster or Boss within hearing range!
    for (const g of this.level.pathwayGiants) {
      const hearDist = g.isBoss ? 640 : 540;
      if (Math.abs(g.x - rx) <= hearDist) {
        const clampedTarget = Math.max(g.minX, Math.min(g.maxX, rx));
        g.investigateX = clampedTarget;
        g.investigateTimer = 4.6;
        g.pauseTimer = 0.25;
        g.dir = clampedTarget >= g.x ? 1 : -1;
        soundEngine.playMonsterVoice(g.kind, 0.85, g.isBoss);
      }
    }
  }

  private updateBackgroundGiants(dt: number): void {
    for (const g of this.level.backgroundGiants) {
      g.x += g.dir * g.speed * dt;
      g.stridePhase += dt * 1.45;
      if (g.x >= g.maxX || g.x <= g.minX) {
        if (g.x >= g.maxX) {
          g.x = g.maxX;
          g.dir = -1;
        } else {
          g.x = g.minX;
          g.dir = 1;
        }
        // Morph into a completely new terrifying background giant species every traversal!
        const nextKinds = BG_GIANT_KINDS.filter((k) => k !== g.kind);
        g.kind = nextKinds[Math.floor(Math.random() * nextKinds.length)] || g.kind;
        g.eyeCount = 2 + Math.floor(Math.random() * 5);
        g.height = 350 + Math.random() * 190;
        g.seed = Math.random();
      }
    }

    if (this.phase === 'PLAYING') {
      this.distantRoarTimer -= dt;
      if (this.distantRoarTimer <= 0) {
        this.distantRoarTimer = 9.5 + Math.random() * 8.5;
        const viewCenter = (this.getViewWidth() || 1280) * 0.5;
        let closestBg = this.level.backgroundGiants[0];
        let bestDist = Infinity;
        for (const bg of this.level.backgroundGiants) {
          const sx = bg.x - this.camX * bg.parallax;
          const d = Math.abs(sx - viewCenter);
          if (d < bestDist) {
            bestDist = d;
            closestBg = bg;
          }
        }
        if (closestBg) {
          soundEngine.playBackgroundGiantVoice(closestBg.kind);
        } else {
          soundEngine.playDistantRoar();
        }
      }
    }
  }

  private updateBackgroundEnvironment(dt: number): void {
    const vw = this.getViewWidth() || 1280;
    const minWorldSpan = Math.max(this.level.worldWidth, vw * 1.6);

    this.bgCycleTimer += dt;
    const shouldShuffleHidden = this.bgCycleTimer >= 2.2;
    if (shouldShuffleHidden) {
      this.bgCycleTimer = 0;
    }

    for (let i = 0; i < this.level.structures.length; i++) {
      const s = this.level.structures[i];
      const factor = s.layer === 'far' ? 0.2 : s.layer === 'mid' ? 0.48 : 1.28;

      // Far layer drifts slowly across the abyss so the skyline constantly evolves even when still
      if (s.layer === 'far') {
        s.x -= dt * (6 + s.seed * 5);
      } else if (s.layer === 'mid') {
        s.x -= dt * (2.2 + s.seed * 2.5);
      }

      const sx = s.x - this.camX * factor;
      // Recycle and morph off-screen structures into fresh motifs continuously
      if (sx < -320) {
        s.x += minWorldSpan * 0.72 + 480;
        const nextMotif = BG_MOTIFS[Math.floor(Math.random() * BG_MOTIFS.length)];
        s.motif = nextMotif;
        s.seed = Math.random();
        s.height =
          s.layer === 'far'
            ? 250 + Math.random() * 280
            : s.layer === 'mid'
              ? 290 + Math.random() * 290
              : 400 + Math.random() * 270;
      } else if (shouldShuffleHidden && (sx < -260 || sx > vw + 260) && Math.random() < 0.35) {
        const nextMotif = BG_MOTIFS[(BG_MOTIFS.indexOf(s.motif || 'trees') + 1 + Math.floor(Math.random() * 3)) % BG_MOTIFS.length];
        s.motif = nextMotif;
        s.seed = Math.random();
      }
    }
  }

  private updatePathwayGiants(dt: number): void {
    const pauseBase = this.difficulty === 'Easy' ? 1.5 : this.difficulty === 'Normal' ? 1.15 : 0.78;

    for (const g of this.level.pathwayGiants) {
      // Unique monster vocalizations when near player
      const distToPlayer = Math.abs(this.player.x - g.x);
      g.voiceSoundTimer -= dt;
      if (g.voiceSoundTimer <= 0) {
        g.voiceSoundTimer = (g.isBoss ? 2.4 : 3.2) + Math.random() * 2.2;
        if (distToPlayer < 650) {
          soundEngine.playMonsterVoice(g.kind, Math.max(0.15, 1 - distToPlayer / 650), g.isBoss);
        }
      }

      if (g.pauseTimer > 0) {
        g.pauseTimer -= dt;
        continue;
      }

      // Investigation behavior when distracted by thrown rock
      if (g.investigateX !== null) {
        const diff = g.investigateX - g.x;
        if (Math.abs(diff) > 14) {
          g.dir = diff > 0 ? 1 : -1;
          g.x += g.dir * g.speed * 1.15 * dt;
        } else {
          g.investigateTimer -= dt;
          if (g.investigateTimer <= 0) {
            g.investigateX = null;
            g.pauseTimer = pauseBase * 0.8;
          }
          continue;
        }
      } else {
        g.x += g.dir * g.speed * dt;
      }

      const rate = g.kind === 'giant_spider' || g.kind === 'towering_centipede' ? 6.6 : 3.5;
      g.stridePhase += dt * rate;

      g.stepSoundTimer -= dt;
      const stepInterval =
        g.kind === 'giant_spider' || g.kind === 'towering_centipede' || g.kind === 'mantis_horror'
          ? 0.34
          : g.kind === 'colossal_serpent' || g.kind === 'abyssal_leviathan'
            ? 0.58
            : 0.68;
      if (g.stepSoundTimer <= 0) {
        g.stepSoundTimer = stepInterval;
        if (distToPlayer < 680) {
          const prox = Math.max(0, 1 - distToPlayer / 680);
          soundEngine.playGiantFootstep(prox, g.isBoss, g.kind);
          if (prox > 0.22 && this.shakeTimer <= 0.05) {
            this.shakeTimer = 0.12;
            this.shakeIntensity = (g.isBoss ? 4.2 : 2.8) * prox;
          }
        }
      }

      if (g.investigateX === null) {
        if (g.x >= g.maxX) {
          g.x = g.maxX;
          g.dir = -1;
          g.pauseTimer = pauseBase;
        } else if (g.x <= g.minX) {
          g.x = g.minX;
          g.dir = 1;
          g.pauseTimer = pauseBase;
        }
      }
    }
  }

  private checkGiantDetection(dt: number): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pby = p.y + p.h;

    let maxDanger = 0;
    let closestName: string | null = null;
    let closestKind: typeof this.level.pathwayGiants[number]['kind'] | undefined;

    const isLight = this.lightingMode === 'light';

    for (const g of this.level.pathwayGiants) {
      const dist = Math.abs(pcx - g.x);
      const vertDiff = Math.abs(pby - g.y);
      const displayName = isLight
        ? getDaylightAnimalInfo(g, this.currentLevelNumber).nameUz
        : g.nameUz;

      if (dist < 620 && vertDiff < 200) {
        const d = Math.max(0, 1 - dist / 620);
        if (d > maxDanger) {
          maxDanger = d;
          closestName = displayName;
          closestKind = g.kind;
        }
      }

      if (p.hiddenInShadow) {
        continue;
      }

      const beamExpose = !isLight && p.flashlightOn && !p.crouching ? 24 : 0;
      const coneExtra = (this.difficulty === 'Hard' ? 58 : this.difficulty === 'Normal' ? 40 : 24) + beamExpose;
      const inReach = vertDiff < g.reachHeight;
      const inForwardCone =
        ((g.dir === 1 && pcx >= g.x - 32 && pcx <= g.x + g.detectRange + coneExtra) ||
          (g.dir === -1 && pcx <= g.x + 32 && pcx >= g.x - g.detectRange - coneExtra)) &&
        inReach;

      const bodyRadius =
        (g.kind === 'towering_centipede' || g.kind === 'abyssal_leviathan' || g.kind === 'colossal_serpent' ? 76 : 62) *
        (g.isBoss ? 1.15 : 1);
      const inBodyStrike = dist < bodyRadius && inReach;

      if (inForwardCone || inBodyStrike) {
        soundEngine.playMonsterAlert(g.kind, g.isBoss);
        this.killPlayer(displayName, 'mauled', g.x, p.y + p.h / 2);
        return;
      }
    }

    this.dangerLevel = maxDanger;
    this.nearbyMonsterNameUz = closestName;

    if (this.dangerLevel > 0.2 && !p.dead) {
      this.heartbeatTimer -= dt;
      if (this.heartbeatTimer <= 0) {
        soundEngine.playHeartbeat(this.dangerLevel);
        this.heartbeatTimer = Math.max(0.36, 1.02 - this.dangerLevel * 0.58);
      }
      if (this.dangerLevel > 0.36) {
        this.breathTimer -= dt;
        if (this.breathTimer <= 0) {
          soundEngine.playMonsterBreath(this.dangerLevel, closestKind);
          this.breathTimer = Math.max(1.3, 2.8 - this.dangerLevel * 1.2);
        }
      }
    } else {
      this.heartbeatTimer = 0.2;
      this.breathTimer = 1.4;
    }
  }

  private checkCollectibles(): void {
    const p = this.player;
    const pcx = p.x + p.w / 2;
    const pby = p.y + p.h;

    const isLight = this.lightingMode === 'light';
    const sparkColor = isLight ? '#facc15' : '#ffffff';

    // Level relics / gold coins
    for (let i = 0; i < this.level.relics.length; i++) {
      const r = this.level.relics[i];
      if (r.collected) continue;
      if (Math.abs(pcx - r.x) < 28 && Math.abs(pby - r.y) < 42) {
        r.collected = true;
        this.relicsCount += r.amount;
        this.onCollectCoins?.(r.amount);
        soundEngine.playRelicCollect();
        this.spawnParticles(r.x, r.y - 14, 14, 100, sparkColor, -40, 2.2);
        this.sendCoopEvent({ type: 'COLLECT_RELIC', index: i });
        this.emitHudSnapshot();
      }
    }

    // Dropped relics on death spot
    const droppedHere = this.droppedRelicsByLevel.get(this.currentLevelNumber);
    if (droppedHere && droppedHere.length > 0) {
      for (const dr of droppedHere) {
        if (dr.collected) continue;
        if (Math.abs(pcx - dr.x) < 32 && Math.abs(pby - dr.y) < 44) {
          dr.collected = true;
          this.relicsCount += dr.amount;
          soundEngine.playRelicCollect();
          this.spawnParticles(dr.x, dr.y - 16, 18, 120, sparkColor, -40, 2.5);
          this.emitHudSnapshot();
        }
      }
      if (droppedHere.every((d) => d.collected)) {
        this.droppedRelicsByLevel.delete(this.currentLevelNumber);
      }
    }

    // Rock pickups (Dark Mode only)
    if (!isLight) {
      for (let i = 0; i < this.level.rocks.length; i++) {
        const rock = this.level.rocks[i];
        if (rock.collected) continue;
        if (Math.abs(pcx - rock.x) < 26 && Math.abs(pby - rock.y) < 36) {
          if (this.rocksCount < 6) {
            rock.collected = true;
            this.rocksCount += 1;
            soundEngine.playRockPickup();
            this.sendCoopEvent({ type: 'COLLECT_ROCK', index: i });
            this.emitHudSnapshot();
          }
        }
      }
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = Math.max(0, p.life / p.maxLife);
    }
  }

  private updatePlatforms(dt: number): void {
    for (const plat of this.level.platforms) {
      if (!plat.active) {
        plat.dx = 0;
        plat.dy = 0;
        continue;
      }
      const prevX = plat.x;
      const prevY = plat.y;
      plat.phase += plat.speed * dt;
      const t = (Math.sin(plat.phase - Math.PI / 2) + 1) * 0.5;
      plat.x = plat.startX + (plat.endX - plat.startX) * t;
      plat.y = plat.startY + (plat.endY - plat.startY) * t;
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;
    }
  }

  private updateMechanisms(dt: number): void {
    for (const plate of this.level.plates) {
      const triggerRect: Rect = {
        x: plate.x,
        y: plate.y - 10,
        w: plate.w,
        h: 12,
      };
      let depressed = false;
      if (!this.player.dead && rectsOverlap(this.player, triggerRect)) {
        depressed = true;
      }
      if (!depressed && this.remoteRender && !this.remoteRender.dead) {
        const partnerH = this.remoteRender.crouching ? CROUCH_H : PLAYER_H;
        const partnerRect: Rect = {
          x: this.remoteRender.x,
          y: this.remoteRender.y,
          w: PLAYER_W,
          h: partnerH,
        };
        if (rectsOverlap(partnerRect, triggerRect)) {
          depressed = true;
        }
      }
      for (const box of this.level.boxes) {
        if (rectsOverlap(box, triggerRect)) {
          depressed = true;
          break;
        }
      }

      if (depressed && !plate.pressed) {
        plate.pressed = true;
        soundEngine.playLeverClunk();
        this.shakeTimer = 0.22;
        this.shakeIntensity = 3.5;
        this.activateTargets(plate.targetIds, true);
      } else if (!depressed && plate.pressed && !plate.latch) {
        plate.pressed = false;
        this.activateTargets(plate.targetIds, false);
      }
    }

    for (const gate of this.level.gates) {
      const targetOffset = gate.isOpen ? gate.openOffsetY : 0;
      const diff = targetOffset - gate.currentOffsetY;
      if (Math.abs(diff) > 0.5) {
        gate.currentOffsetY += diff * Math.min(1, dt * 6);
      } else {
        gate.currentOffsetY = targetOffset;
      }
    }
  }

  private activateTargets(targetIds: string[], open: boolean): void {
    for (const id of targetIds) {
      const gate = this.level.gates.find((g) => g.id === id);
      if (gate) gate.isOpen = open;
      const plat = this.level.platforms.find((p) => p.id === id);
      if (plat) plat.active = open;
      const pool = this.level.electricPools.find((ep) => ep.id === id);
      if (pool) {
        pool.disabled = open;
        if (open) pool.isLive = false;
      }
    }
  }

  private updateCrushers(dt: number): void {
    const pcx = this.player.x + this.player.w / 2;
    for (const cr of this.level.crushers) {
      cr.phase = (cr.phase + cr.cycleSpeed * dt * 0.48) % (Math.PI * 2);
      const norm = cr.phase / (Math.PI * 2); // 0..1
      let t = 0; // 0 = retracted, 1 = slammed
      if (norm < 0.35) {
        t = 0;
        cr.slammedThisCycle = false;
      } else if (norm < 0.52) {
        // Fast slam down
        const f = (norm - 0.35) / 0.17;
        t = f * f;
      } else if (norm < 0.72) {
        t = 1;
        if (!cr.slammedThisCycle) {
          cr.slammedThisCycle = true;
          const dist = Math.abs(pcx - (cr.x + cr.w / 2));
          if (dist < 620) {
            const prox = Math.max(0.1, 1 - dist / 620);
            soundEngine.playCrusherSlam(prox);
            if (prox > 0.25) {
              this.shakeTimer = 0.16;
              this.shakeIntensity = 4.5 * prox;
            }
            this.spawnParticles(cr.x + cr.w / 2, cr.slamY - 2, 7, 110, '#d8dde6', 320, 1.8);
          }
        }
      } else {
        // Smooth hydraulic retract
        const f = (norm - 0.72) / 0.28;
        t = 1 - f;
      }
      cr.currentBottomY = cr.restY + (cr.slamY - cr.restY) * t;
    }
  }

  private updateElectricPools(dt: number): void {
    const pcx = this.player.x + this.player.w / 2;
    for (const pool of this.level.electricPools) {
      if (pool.disabled) {
        pool.isLive = false;
        continue;
      }
      pool.phase += pool.cycleSpeed * dt;
      pool.isLive = Math.sin(pool.phase) > -0.15;
      if (pool.isLive && Math.random() < dt * 4.5) {
        const dist = Math.abs(pcx - (pool.x + pool.w / 2));
        if (dist < 480) {
          soundEngine.playElectricZap(1 - dist / 480);
        }
      }
    }
  }

  private updateBridges(dt: number): void {
    for (const br of this.level.bridges) {
      if (br.state === 'shaking') {
        br.timer -= dt;
        if (br.timer <= 0) {
          br.state = 'fallen';
          br.timer = 3.8;
          soundEngine.playBridgeCrack();
          this.spawnParticles(br.x + br.w / 2, br.y + 8, 12, 130, '#9ba3af', 420, 2.5);
        }
      } else if (br.state === 'fallen') {
        br.timer -= dt;
        if (br.timer <= 0) {
          br.state = 'intact';
          br.timer = 0;
        }
      }
    }
  }

  private updateHazards(dt: number): void {
    for (const trap of this.level.traps) {
      if (trap.snapTimer > 0) {
        trap.snapTimer = Math.max(0, trap.snapTimer - dt);
      }
    }

    for (const p of this.level.pendulums) {
      p.phase += p.speed * dt;
      p.currentAngle = Math.sin(p.phase) * p.maxAngle;
      p.bobX = p.pivotX + Math.sin(p.currentAngle) * p.length;
      p.bobY = p.pivotY + Math.cos(p.currentAngle) * p.length;
    }

    for (const saw of this.level.saws) {
      saw.phase += saw.speed * dt;
      const t = (Math.sin(saw.phase) + 1) * 0.5;
      saw.cx = saw.startX + (saw.endX - saw.startX) * t;
      saw.cy = saw.startY + (saw.endY - saw.startY) * t;
      saw.angle += dt * 11;
      if (Math.random() < dt * 8) {
        this.spawnParticles(saw.cx, saw.cy + saw.radius * 0.6, 1, 55, '#eef2f7', 260, 1.5);
      }
    }
  }

  private updateRopes(dt: number): void {
    const moveDir =
      this.input.left && !this.input.right ? -1 : this.input.right && !this.input.left ? 1 : 0;
    const vw = this.getViewWidth() || 1280;

    for (const lad of this.level.ladders) {
      if (lad.kind !== 'rope') continue;
      if (lad.x < this.camX - 420 || lad.x > this.camX + vw + 420) continue;

      const len = Math.max(70, lad.yBottom - lad.yTop);
      let angle = lad.angle ?? 0;
      let angularVel = lad.angularVel ?? 0;

      const windForce = Math.sin(this.worldTime * 1.4 + lad.x * 0.03) * 0.22;
      const gravityRestore = -(620 / len) * Math.sin(angle);
      angularVel += (gravityRestore + windForce) * dt;

      if (this.player.climbingLadderId === lad.id && moveDir !== 0) {
        angularVel += moveDir * 2.55 * dt;
      }

      angularVel *= Math.exp(-0.92 * dt);
      angle = Math.max(-0.85, Math.min(0.85, angle + angularVel * dt));
      if (Math.abs(angle) >= 0.849 && Math.sign(angularVel) === Math.sign(angle)) {
        angularVel *= -0.25;
      }

      lad.angle = angle;
      lad.angularVel = angularVel;

      if (lad.creakTimer && lad.creakTimer > 0) {
        lad.creakTimer -= dt;
      } else if (
        this.player.climbingLadderId === lad.id &&
        (Math.abs(angularVel) > 0.55 || Math.abs(angle) > 0.28)
      ) {
        soundEngine.playRopeCreak(Math.min(1, Math.abs(angularVel) * 0.65));
        lad.creakTimer = 0.42 + Math.random() * 0.18;
      }
    }
  }

  private getCollisionRects(): Rect[] {
    const rects = this.collisionRectsCache;
    rects.length = 0;
    for (const s of this.level.solids) {
      rects.push(s);
    }
    for (const plat of this.level.platforms) {
      rects.push(plat);
    }
    for (const br of this.level.bridges) {
      if (br.state !== 'fallen') {
        rects.push(br);
      }
    }
    for (const gate of this.level.gates) {
      rects.push({
        x: gate.x,
        y: gate.y + gate.currentOffsetY,
        w: gate.w,
        h: gate.h,
      });
    }
    return rects;
  }

  private isRollingProp(box: PushBox): boolean {
    return box.kind === 'mine_cart' || box.kind === 'stone_boulder' || box.kind === 'log_roller';
  }

  private updateBoxes(dt: number): void {
    const staticRects = this.getCollisionRects();

    for (const box of this.level.boxes) {
      if (box.ridingPlatformId) {
        const plat = this.level.platforms.find((p) => p.id === box.ridingPlatformId);
        if (plat) {
          box.x += plat.dx;
          box.y += plat.dy;
        }
      }

      const rolling = this.isRollingProp(box);
      box.vx *= Math.pow(rolling ? 0.24 : 0.001, dt);
      if (Math.abs(box.vx) < 2) box.vx = 0;

      box.vy = Math.min(MAX_FALL_SPEED, box.vy + GRAVITY * dt);

      const moveDx = box.vx * dt;
      box.x += moveDx;
      if (rolling && Math.abs(moveDx) > 0.01) {
        box.wheelAngle = (box.wheelAngle ?? 0) + moveDx / 18;
      }

      for (const r of staticRects) {
        if (rectsOverlap(box, r)) {
          if (box.vx > 0) box.x = r.x - box.w;
          else if (box.vx < 0) box.x = r.x + r.w;
          box.vx = 0;
        }
      }
      for (const other of this.level.boxes) {
        if (other.id === box.id) continue;
        if (rectsOverlap(box, other)) {
          if (box.vx > 0) box.x = other.x - box.w;
          else if (box.vx < 0) box.x = other.x + other.w;
          box.vx = 0;
        }
      }

      box.y += box.vy * dt;
      box.grounded = false;
      box.ridingPlatformId = null;

      const boxSlope = this.findSlopeSurfaceUnder(box.x, box.w, box.y + box.h, 18, 20);
      if (boxSlope && box.vy >= 0 && box.y + box.h >= boxSlope.y - 2) {
        box.y = boxSlope.y - box.h;
        if (box.vy > 220) {
          soundEngine.playLand(box.vy * 0.7);
          this.spawnParticles(box.x + box.w / 2, box.y + box.h, 6, 85, '#8c929c', 360, 2);
        }
        box.vy = 0;
        box.grounded = true;
        if (rolling) {
          box.vx += Math.sin(boxSlope.angle) * 280 * dt;
        }
      }

      for (const r of staticRects) {
        if (rectsOverlap(box, r)) {
          if (box.vy > 0) {
            box.y = r.y - box.h;
            if (box.vy > 220) {
              soundEngine.playLand(box.vy * 0.7);
              this.spawnParticles(box.x + box.w / 2, box.y + box.h, 6, 85, '#8c929c', 360, 2);
            }
            box.vy = 0;
            box.grounded = true;
            if ('startX' in r && 'id' in r && typeof r.id === 'string') {
              box.ridingPlatformId = r.id;
            }
          } else if (box.vy < 0) {
            box.y = r.y + r.h;
            box.vy = 0;
          }
        }
      }

      for (const trap of this.level.traps) {
        if (!trap.triggered && !trap.disarmedByBox) {
          const trapRect: Rect = {
            x: trap.x + 4,
            y: trap.y - trap.h,
            w: trap.w - 8,
            h: trap.h + 4,
          };
          if (rectsOverlap(box, trapRect)) {
            trap.triggered = true;
            trap.disarmedByBox = true;
            trap.snapTimer = 0.2;
            soundEngine.playTrapSnap();
            this.shakeTimer = 0.14;
            this.shakeIntensity = 3;
            this.spawnParticles(trap.x + trap.w / 2, trap.y - 6, 10, 140, '#e5e7eb', 480, 2.2);
          }
        }
      }

      // Crates, mine carts, boulders & logs crush breakable surface spike barricades!
      for (const sp of this.level.spikes) {
        if (sp.breakable && !sp.broken) {
          const spRect: Rect = { x: sp.x + 2, y: sp.y, w: sp.w - 4, h: sp.h + 4 };
          if (rectsOverlap(box, spRect)) {
            sp.broken = true;
            if (this.player.grabbingSpikeId === sp.id) {
              this.player.grabbingSpikeId = null;
            }
            soundEngine.playBridgeCrack();
            this.shakeTimer = 0.2;
            this.shakeIntensity = 5;
            this.spawnParticles(sp.x + sp.w / 2, sp.y + sp.h / 2, 16, 175, '#d1d5db', 460, 2.6);
            this.spawnParticles(sp.x + sp.w / 2, sp.y + sp.h / 2, 10, 130, '#4b5563', 380, 3.0);
          }
        }
      }
    }
  }

  private hasWalkableDropAt(edgeX: number, topY: number): boolean {
    const sampleX = edgeX;
    for (const sl of this.level.slopes) {
      if (sampleX >= sl.x1 - 4 && sampleX <= sl.x2 + 4) {
        const sy = this.getSlopeYAt(sl, sampleX);
        if (sy <= topY + 46) return false;
      }
    }
    for (const r of this.level.solids) {
      if (sampleX >= r.x && sampleX <= r.x + r.w && r.y <= topY + 46 && r.y + r.h > topY) {
        return false;
      }
    }
    return true;
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const moveLeft = this.input.left || this.touchInput.left;
    const moveRight = this.input.right || this.touchInput.right;
    const wantsCrouch = this.input.crouchHeld || this.touchInput.crouch;
    const grabActive = this.input.grabHeld || this.touchInput.grab;

    if (p.stumbleTimer > 0) {
      p.stumbleTimer = Math.max(0, p.stumbleTimer - dt);
    }

    // Throw rock for distraction (Dark Mode only)
    if (this.lightingMode === 'dark' && this.input.throwJustPressed && this.rocksCount > 0) {
      this.rocksCount -= 1;
      soundEngine.playRockThrow();
      const rx = p.x + p.w / 2 + p.facing * 12;
      const ry = p.y + 14;
      const rvx = p.facing * 395;
      const rvy = -345;
      this.thrownRocks.push({
        x: rx,
        y: ry,
        vx: rvx,
        vy: rvy,
        landed: false,
        life: 3.5,
        emittedSound: false,
      });
      this.sendCoopEvent({ type: 'THROW_ROCK', x: rx, y: ry, vx: rvx, vy: rvy });
      this.emitHudSnapshot();
    }

    // --- LEDGE GRAB / MANTLE UP / CLIFF CLIMB-DOWN STATE MACHINE ---
    if (p.ledgeGrab) {
      const lg = p.ledgeGrab;
      p.inShadowZone = false;
      p.hiddenInShadow = false;
      p.slopeAngle = 0;
      p.peakAirY = p.y;

      if (lg.mode === 'climb_up') {
        lg.progress = Math.min(1, lg.progress + dt * 3.85);
        const t = 1 - Math.pow(1 - lg.progress, 2);
        const vertT = Math.min(1, t * 1.18);
        const horizT = Math.max(0, Math.min(1, (t - 0.16) / 0.84));
        p.x = lg.startX + (lg.targetX - lg.startX) * horizT;
        p.y = lg.startY + (lg.targetY - lg.startY) * vertT;
        p.vx = 0;
        p.vy = 0;
        if (lg.progress >= 1) {
          p.x = lg.targetX;
          p.y = lg.targetY;
          p.grounded = true;
          p.ledgeGrab = null;
          p.peakAirY = p.y;
          soundEngine.playFootstep(false, false);
        }
        this.nearbyPromptUz = null;
        return;
      }

      if (lg.mode === 'climb_down') {
        lg.progress = Math.min(1, lg.progress + dt * 2.95);
        const horizT = Math.min(1, lg.progress * 1.35);
        const vertT = Math.pow(lg.progress, 1.3);
        p.x = lg.startX + (lg.targetX - lg.startX) * horizT;
        p.y = lg.startY + (lg.targetY - lg.startY) * vertT;
        p.vx = 0;
        p.vy = 0;
        if (lg.progress >= 1) {
          p.x = lg.targetX;
          p.y = lg.targetY;
          p.facing = lg.side;
          p.ledgeGrab = null;
          p.peakAirY = p.y;
          soundEngine.playLadderStep(true);

          // Automatically catch ladder/rope directly beneath if present, otherwise descend cleanly!
          const belowLadder = this.level.ladders.find(
            (l) =>
              Math.abs(l.x - (p.x + p.w / 2)) < l.w * 0.9 &&
              p.y + p.h >= l.yTop - 18 &&
              p.y <= l.yBottom + 18
          );
          if (belowLadder) {
            p.climbingLadderId = belowLadder.id;
            p.ropeDist = Math.max(12, p.y + p.h * 0.45 - belowLadder.yTop);
          } else {
            p.vy = 55;
          }
        }
        this.nearbyPromptUz = null;
        return;
      }

      // Hanging on ledge ('hang')
      p.vx = 0;
      p.vy = 0;
      this.nearbyPromptUz = "Tirmashib chiqish: W / sakrash · Pastga tushish: S / ↓";
      if (this.input.jumpJustPressed || this.input.upHeld) {
        lg.mode = 'climb_up';
        lg.progress = 0;
        lg.startX = p.x;
        lg.startY = p.y;
        soundEngine.playLadderStep(false);
      } else if (this.input.downHeld || this.touchInput.crouch) {
        p.ledgeGrab = null;
        p.vy = 45;
        p.peakAirY = p.y;
      }
      return;
    }

    const pcxNow = p.x + p.w / 2;
    const pbyNow = p.y + p.h;

    // Check Ladder / Swinging Rope attachment & climbing physics
    const pcMidY = p.y + p.h * 0.45;
    let overlappingLadder: Ladder | undefined;
    let overlapRopeDist = 0;

    for (const l of this.level.ladders) {
      if (l.kind === 'rope') {
        const len = Math.max(60, l.yBottom - l.yTop);
        const theta = l.angle ?? 0;
        const sinT = Math.sin(theta);
        const cosT = Math.cos(theta);
        const proj = (pcxNow - l.x) * sinT + (pcMidY - l.yTop) * cosT;
        if (proj >= -8 && proj <= len + 8) {
          const rx = l.x + sinT * proj;
          const ry = l.yTop + cosT * proj;
          const perpDist = Math.hypot(pcxNow - rx, pcMidY - ry);
          if (perpDist < 28) {
            overlappingLadder = l;
            overlapRopeDist = Math.max(12, Math.min(len - 6, proj));
            break;
          }
        }
      } else if (
        Math.abs(pcxNow - l.x) < l.w * 0.72 &&
        pbyNow >= l.yTop - 6 &&
        p.y <= l.yBottom + 6
      ) {
        overlappingLadder = l;
        break;
      }
    }

    if (!p.climbingLadderId && overlappingLadder && !p.grabbingBoxId) {
      const isSwingingCatch =
        overlappingLadder.kind === 'rope' &&
        !p.grounded &&
        p.vy > -140 &&
        (this.input.upHeld || grabActive);
      const isLadderStart =
        (this.input.upHeld && pbyNow > overlappingLadder.yTop + 8) ||
        (this.input.downHeld && pbyNow < overlappingLadder.yBottom - 6);

      if (isSwingingCatch || isLadderStart) {
        p.climbingLadderId = overlappingLadder.id;
        p.ropeDist = overlapRopeDist || Math.max(14, p.y + p.h * 0.45 - overlappingLadder.yTop);
        if (overlappingLadder.kind === 'rope') {
          const ropeLen = Math.max(60, overlappingLadder.yBottom - overlappingLadder.yTop);
          overlappingLadder.angularVel =
            (overlappingLadder.angularVel ?? 0) + (p.vx / Math.max(90, ropeLen)) * 0.48;
          soundEngine.playRopeCreak(0.5);
        }
        p.crouching = false;
        p.h = PLAYER_H;
        p.vx = 0;
        p.vy = 0;
        p.grounded = false;
        p.slopeAngle = 0;
        p.peakAirY = p.y;
        p.ridingPlatformId = null;
      }
    }

    if (p.climbingLadderId) {
      const lad = this.level.ladders.find((l) => l.id === p.climbingLadderId);
      if (!lad) {
        p.climbingLadderId = null;
      } else if (lad.kind === 'rope') {
        const ropeLen = Math.max(60, lad.yBottom - lad.yTop);
        const theta = lad.angle ?? 0;
        const angVel = lad.angularVel ?? 0;

        if (this.input.jumpJustPressed) {
          p.climbingLadderId = null;
          const tangSpeed = Math.cos(theta) * angVel * p.ropeDist;
          const pumpBoost = moveRight ? 185 : moveLeft ? -185 : p.facing * 95;
          p.vx = tangSpeed + pumpBoost;
          p.vy = JUMP_VEL * 0.92 - Math.sin(theta) * angVel * p.ropeDist * 0.35;
          p.peakAirY = p.y;
          p.coyoteTimer = 0;
          lad.angularVel = angVel - (moveRight ? 0.28 : moveLeft ? -0.28 : 0);
          soundEngine.playJump();
          soundEngine.playRopeCreak(0.75);
        } else {
          let climbDir = 0;
          if (this.input.upHeld) climbDir = -1;
          else if (this.input.downHeld) climbDir = 1;

          if (moveLeft && !moveRight) p.facing = -1;
          else if (moveRight && !moveLeft) p.facing = 1;

          p.ropeDist = Math.max(10, Math.min(ropeLen - 6, p.ropeDist + climbDir * 168 * dt));
          p.x = lad.x + Math.sin(theta) * p.ropeDist - p.w / 2;
          p.y = lad.yTop + Math.cos(theta) * p.ropeDist - p.h * 0.45;
          p.vx = Math.cos(theta) * angVel * p.ropeDist;
          p.vy = -Math.sin(theta) * angVel * p.ropeDist;
          p.peakAirY = p.y;

          if (climbDir !== 0) {
            p.climbCycle += dt * 10;
            p.stepSoundTimer -= dt;
            if (p.stepSoundTimer <= 0) {
              soundEngine.playLadderStep(true);
              p.stepSoundTimer = 0.24;
            }
          }

          // Top step-up only if rope top sits next to solid ledge
          if (p.ropeDist <= 10.5 && climbDir < 0) {
            const topProbe = this.findGroundYUnder(lad.x);
            if (Math.abs(topProbe - lad.yTop) < 34) {
              p.y = lad.yTop - p.h;
              p.vy = 0;
              p.grounded = true;
              p.climbingLadderId = null;
            }
          }

          p.inShadowZone = false;
          p.hiddenInShadow = false;
          this.nearbyPromptUz =
            'Arqon: W/S chiqish · A/D tebranish · Space sakrash';
          return;
        }
      } else {
        // Jump off rigid ladder with Space
        if (this.input.jumpJustPressed && !this.input.upHeld) {
          p.climbingLadderId = null;
          p.vy = JUMP_VEL * 0.88;
          p.peakAirY = p.y;
          soundEngine.playJump();
        } else {
          const targetX = lad.x - p.w / 2;
          p.x += (targetX - p.x) * Math.min(1, dt * 12);

          let climbDir = 0;
          if (this.input.upHeld) climbDir = -1;
          else if (this.input.downHeld) climbDir = 1;

          if (moveLeft || moveRight) {
            const hDir = moveLeft ? -1 : 1;
            p.facing = hDir as 1 | -1;
            if (climbDir === 0) {
              p.x += hDir * 115 * dt;
              if (Math.abs(p.x + p.w / 2 - lad.x) > lad.w * 0.75) {
                p.climbingLadderId = null;
              }
            }
          }

          if (p.climbingLadderId) {
            p.vy = climbDir * 175;
            p.y += p.vy * dt;
            p.peakAirY = p.y;

            if (climbDir !== 0) {
              p.climbCycle += dt * 10;
              p.stepSoundTimer -= dt;
              if (p.stepSoundTimer <= 0) {
                soundEngine.playLadderStep(false);
                p.stepSoundTimer = 0.24;
              }
            }

            if (p.y + p.h <= lad.yTop + 4 && climbDir < 0) {
              p.y = lad.yTop - p.h;
              p.vy = 0;
              p.grounded = true;
              p.climbingLadderId = null;
            } else if (p.y + p.h >= lad.yBottom && climbDir > 0) {
              p.y = lad.yBottom - p.h;
              p.vy = 0;
              p.grounded = true;
              p.climbingLadderId = null;
            }
          }

          p.inShadowZone = false;
          p.hiddenInShadow = false;
          this.nearbyPromptUz = 'Narvon: W/S chiqish va tushish · Space sakrash';
          return;
        }
      }
    }

    if (p.ridingPlatformId) {
      const plat = this.level.platforms.find((pl) => pl.id === p.ridingPlatformId);
      if (plat) {
        p.x += plat.dx;
        p.y += plat.dy;
      }
    }

    const staticRects = this.getCollisionRects();

    // Check underground/above shadow zones BEFORE crouch vs cliff-climb-down decision
    p.inShadowZone = false;
    let activeShadow: ShadowSpot | null = null;
    const pcx = p.x + p.w / 2;
    const pby = p.y + p.h;
    const shadowPadding = this.difficulty === 'Easy' ? 14 : this.difficulty === 'Normal' ? 8 : 3;

    for (const sh of this.level.shadows) {
      if (sh.isUnderground) {
        const surfY = sh.y - (sh.depth || 62);
        if (pcx >= sh.x - 4 && pcx <= sh.x + sh.w + 4 && pby >= surfY + 18 && pby <= sh.y + 18) {
          p.inShadowZone = true;
          activeShadow = sh;
          break;
        }
      } else if (pcx >= sh.x - shadowPadding && pcx <= sh.x + sh.w + shadowPadding && Math.abs(pby - sh.y) < 28) {
        p.inShadowZone = true;
        activeShadow = sh;
        break;
      }
    }
    if (!p.inShadowZone) {
      for (const box of this.level.boxes) {
        if (
          Math.abs(pcx - (box.x + box.w / 2)) < box.w / 2 + 24 &&
          Math.abs(pby - (box.y + box.h)) < 20
        ) {
          p.inShadowZone = true;
          break;
        }
      }
    }

    // Check cliff edge for climb-down
    let cliffDropCandidate: { edgeX: number; edgeY: number; isRightEdge: boolean } | null = null;
    if (p.grounded && !p.crouching && !p.grabbingBoxId && !overlappingLadder) {
      for (const r of this.level.solids) {
        if (r.w < 38 || r.h < 40) continue;
        if (Math.abs(pby - r.y) <= 6 && p.x + p.w > r.x && p.x < r.x + r.w) {
          if (Math.abs(pcx - (r.x + r.w)) <= 22 && this.hasWalkableDropAt(r.x + r.w + 18, r.y)) {
            cliffDropCandidate = { edgeX: r.x + r.w, edgeY: r.y, isRightEdge: true };
            break;
          }
          if (Math.abs(pcx - r.x) <= 22 && this.hasWalkableDropAt(r.x - 18, r.y)) {
            cliffDropCandidate = { edgeX: r.x, edgeY: r.y, isRightEdge: false };
            break;
          }
        }
      }
    }

    if (cliffDropCandidate && wantsCrouch && !p.inShadowZone) {
      const cd = cliffDropCandidate;
      p.ledgeGrab = {
        side: cd.isRightEdge ? -1 : 1,
        edgeX: cd.edgeX,
        edgeY: cd.edgeY,
        mode: 'climb_down',
        progress: 0,
        startX: p.x,
        startY: p.y,
        targetX: cd.isRightEdge ? cd.edgeX + 2 : cd.edgeX - p.w - 2,
        targetY: cd.edgeY + 2,
      };
      p.vx = 0;
      p.vy = 0;
      p.grounded = false;
      p.slopeAngle = 0;
      soundEngine.playLadderStep(false);
      return;
    }

    if (wantsCrouch && p.grounded && !p.grabbingBoxId && !overlappingLadder && !cliffDropCandidate) {
      if (!p.crouching) {
        p.crouching = true;
        p.y += PLAYER_H - CROUCH_H;
        p.h = CROUCH_H;
      }
    } else if (p.crouching) {
      const standRect: Rect = {
        x: p.x,
        y: p.y - (PLAYER_H - CROUCH_H),
        w: p.w,
        h: PLAYER_H,
      };
      const blockedAbove = staticRects.some((r) => rectsOverlap(standRect, r));
      if (!blockedAbove) {
        p.crouching = false;
        p.y -= PLAYER_H - CROUCH_H;
        p.h = PLAYER_H;
      }
    }

    if (this.pointerAimTimer > 0) {
      this.pointerAimTimer -= dt;
      const handSx = pcx - this.camX;
      const handSy = p.y + (p.crouching ? 16 : 24) - this.camY;
      const targetAngle = Math.atan2(this.pointerScreenY - handSy, this.pointerScreenX - handSx);
      const diff = Math.atan2(Math.sin(targetAngle - p.flashlightAngle), Math.cos(targetAngle - p.flashlightAngle));
      p.flashlightAngle += diff * Math.min(1, dt * 14);
    } else {
      const defaultAngle = p.facing === 1 ? 0.04 : Math.PI - 0.04;
      const diff = Math.atan2(Math.sin(defaultAngle - p.flashlightAngle), Math.cos(defaultAngle - p.flashlightAngle));
      p.flashlightAngle += diff * Math.min(1, dt * 12);
    }

    const maxHideSpeed = this.difficulty === 'Easy' ? 55 : this.difficulty === 'Normal' ? 28 : 10;
    const underBunkerRoof = Boolean(
      activeShadow?.isUnderground && pcx >= activeShadow.x + 38 && Math.abs(p.vx) <= maxHideSpeed + 18
    );
    p.hiddenInShadow = (p.inShadowZone && p.crouching && Math.abs(p.vx) <= maxHideSpeed) || underBunkerRoof;

    const shelterLabelUz = (style?: ShadowSpot['style']): string => {
      switch (style) {
        case 'dugout':
          return 'Yer osti blindaji';
        case 'crypt':
          return "Chuqur yerto'la";
        case 'grave_niche':
          return 'Qabr panagohi';
        case 'hollow':
          return "Bo'sh daraxt g'ovagi";
        case 'pillar':
          return 'Vayron tosh ravoq va qora yoriq';
        case 'bramble':
          return 'Tikanli buta panasida';
        case 'crate_stack':
          return "Yog'och qutilar orasida";
        case 'bone_rib':
          return "Ulkan qovurg'alar ostida";
        case 'iron_pipe':
          return 'Temir quvur ichida';
        case 'hanging_shroud':
          return 'Osilgan mato soyasida';
        default:
          return 'Soya panagohi';
      }
    };

    this.nearbyPromptUz = null;
    if (overlappingLadder) {
      this.nearbyPromptUz =
        overlappingLadder.kind === 'rope'
          ? 'Arqonni ushlash: W yoki E · A/D tebranish'
          : 'Narvonga chiqish: W yoki ↑';
    } else if (cliffDropCandidate && !p.inShadowZone) {
      this.nearbyPromptUz = 'Jarlikdan tirmashib tushish: S / ↓';
    } else if (activeShadow?.isUnderground && p.hiddenInShadow) {
      const label = shelterLabelUz(activeShadow.style);
      this.nearbyPromptUz =
        this.lightingMode === 'dark' && this.rocksCount > 0
          ? `${label} (xavfsiz) · Tosh: F · Fonar: L`
          : `${label} · xavfsiz panagoh`;
    } else if (activeShadow?.isUnderground) {
      this.nearbyPromptUz = `${shelterLabelUz(activeShadow.style)} · Tom ostiga o'ting yoki S bosing`;
    } else if (p.hiddenInShadow) {
      const label = activeShadow ? shelterLabelUz(activeShadow.style) : 'Soyada yashirindingiz';
      this.nearbyPromptUz =
        this.lightingMode === 'dark' && this.rocksCount > 0
          ? `${label} · Tosh otish: F · Fonar: L`
          : `${label} · jim turing`;
    } else if (p.inShadowZone) {
      const label = activeShadow ? shelterLabelUz(activeShadow.style) : 'Soya panagohi';
      this.nearbyPromptUz = `${label} · Yashirinish: S yoki ↓`;
    }

    for (let li = 0; li < this.level.levers.length; li++) {
      const lever = this.level.levers[li];
      if (Math.abs(pcx - lever.x) < 48 && Math.abs(pby - lever.y) < 55) {
        this.nearbyPromptUz = lever.activated ? 'Richag yoqilgan' : 'Richagni tortish: E';
        if (this.input.interactJustPressed && !lever.activated) {
          lever.activated = true;
          soundEngine.playLeverClunk();
          this.shakeTimer = 0.25;
          this.shakeIntensity = 4;
          this.activateTargets(lever.targetIds, true);
          this.spawnParticles(lever.x, lever.y - 24, 12, 110, '#ffffff', 300, 2);
          this.sendCoopEvent({ type: 'LEVER', index: li });
        }
      }
    }

    let grabbedBox: PushBox | null = null;
    let grabbedSpike: SpikePit | null = null;
    if (grabActive && p.grounded && !p.crouching) {
      if (p.grabbingBoxId) {
        grabbedBox = this.level.boxes.find((b) => b.id === p.grabbingBoxId) || null;
        if (
          !grabbedBox ||
          Math.abs(p.y + p.h - (grabbedBox.y + grabbedBox.h)) > 20 ||
          (Math.abs(p.x + p.w - grabbedBox.x) > 16 && Math.abs(grabbedBox.x + grabbedBox.w - p.x) > 16)
        ) {
          grabbedBox = null;
          p.grabbingBoxId = null;
        }
      } else if (p.grabbingSpikeId) {
        grabbedSpike = this.level.spikes.find((s) => s.id === p.grabbingSpikeId && s.pullable && !s.broken) || null;
        if (
          !grabbedSpike ||
          Math.abs(p.y + p.h - (grabbedSpike.y + grabbedSpike.h)) > 20 ||
          (Math.abs(p.x + p.w - grabbedSpike.x) > 18 && Math.abs(grabbedSpike.x + grabbedSpike.w - p.x) > 18)
        ) {
          grabbedSpike = null;
          p.grabbingSpikeId = null;
        }
      } else {
        for (const box of this.level.boxes) {
          const verticalOverlap = p.y + p.h > box.y + 8 && p.y < box.y + box.h - 4;
          const touchLeft = Math.abs(p.x + p.w - box.x) < 12;
          const touchRight = Math.abs(box.x + box.w - p.x) < 12;
          if (verticalOverlap && (touchLeft || touchRight)) {
            grabbedBox = box;
            p.grabbingBoxId = box.id;
            p.facing = touchLeft ? 1 : -1;
            break;
          }
        }
        if (!grabbedBox) {
          for (const sp of this.level.spikes) {
            if (!sp.pullable || sp.broken) continue;
            const verticalOverlap = p.y + p.h > sp.y + 2 && p.y < sp.y + sp.h - 2;
            const touchLeft = Math.abs(p.x + p.w - sp.x) < 14;
            const touchRight = Math.abs(sp.x + sp.w - p.x) < 14;
            if (verticalOverlap && (touchLeft || touchRight)) {
              grabbedSpike = sp;
              p.grabbingSpikeId = sp.id;
              p.facing = touchLeft ? 1 : -1;
              break;
            }
          }
        }
      }
    } else {
      p.grabbingBoxId = null;
      p.grabbingSpikeId = null;
    }

    if (!this.nearbyPromptUz && !grabbedBox && !grabbedSpike && !p.crouching) {
      for (const box of this.level.boxes) {
        const verticalOverlap = p.y + p.h > box.y + 8 && p.y < box.y + box.h - 4;
        const near = Math.abs(pcx - (box.x + box.w / 2)) < box.w / 2 + p.w / 2 + 16;
        if (verticalOverlap && near) {
          const propLabel =
            box.kind === 'mine_cart'
              ? 'Aravani surish/tortish'
              : box.kind === 'stone_boulder'
                ? 'Toshni dumalatish/tortish'
                : box.kind === 'log_roller'
                  ? "G'o'lani surish/tortish"
                  : box.kind === 'corpse_cage'
                    ? 'Qafasni surish/tortish'
                    : box.kind === 'spike_weight'
                      ? 'Yukni surish/tortish'
                      : 'Qutini surish/tortish';
          this.nearbyPromptUz = `${propLabel}: E yoki Shift`;
          break;
        }
      }
      if (!this.nearbyPromptUz) {
        for (const sp of this.level.spikes) {
          if (!sp.pullable || sp.broken) continue;
          const verticalOverlap = p.y + p.h > sp.y + 2 && p.y < sp.y + sp.h - 2;
          const near = Math.abs(pcx - (sp.x + sp.w / 2)) < sp.w / 2 + p.w / 2 + 18;
          if (verticalOverlap && near) {
            this.nearbyPromptUz = "Tikan to'siqni tortib olish: E yoki Shift";
            break;
          }
        }
      }
    }

    let moveDir = 0;
    if (moveLeft && !moveRight) moveDir = -1;
    if (moveRight && !moveLeft) moveDir = 1;

    if (moveDir !== 0 && !grabbedBox && !grabbedSpike) {
      p.facing = moveDir as 1 | -1;
    }

    const steepSlopeFactor =
      p.grounded && Math.abs(p.slopeAngle) > 0.22
        ? moveDir * p.slopeAngle < 0
          ? 0.76
          : 0.84
        : p.grounded && p.slopeAngle !== 0 && moveDir * p.slopeAngle < 0
          ? 0.88
          : 1;
    const stumbleSlow = p.stumbleTimer > 0 ? 0.52 : 1;
    const grabSpeed = grabbedBox && this.isRollingProp(grabbedBox) ? PUSH_SPEED * 1.24 : PUSH_SPEED;
    const maxSpeed =
      (grabbedBox || grabbedSpike ? grabSpeed : p.crouching ? CROUCH_SPEED : MOVE_SPEED) *
      steepSlopeFactor *
      stumbleSlow;
    const targetVx = moveDir * maxSpeed;
    const accel = p.grounded ? 18 : 11;
    p.vx += (targetVx - p.vx) * Math.min(1, accel * dt);
    if (moveDir === 0 && Math.abs(p.vx) < 6) {
      p.vx = 0;
    }

    if (p.grounded) {
      p.coyoteTimer = 0.11;
      p.peakAirY = p.y;
    } else {
      p.coyoteTimer = Math.max(0, p.coyoteTimer - dt);
      p.peakAirY = Math.min(p.peakAirY, p.y);
    }

    if (this.input.jumpJustPressed) {
      p.jumpBufferTimer = 0.12;
    } else {
      p.jumpBufferTimer = Math.max(0, p.jumpBufferTimer - dt);
    }

    if (p.jumpBufferTimer > 0 && p.coyoteTimer > 0 && !grabbedBox && !grabbedSpike && !p.crouching) {
      p.vy = JUMP_VEL;
      p.grounded = false;
      p.slopeAngle = 0;
      p.coyoteTimer = 0;
      p.jumpBufferTimer = 0;
      p.ridingPlatformId = null;
      p.squashX = 0.78;
      p.squashY = 1.24;
      soundEngine.playJump();
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, 5, 70, '#9ba3af', 220, 1.8);
    }

    p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);

    p.pushingDir = 0;
    const wasGrounded = p.grounded;
    const stepX = p.vx * dt;
    p.x += stepX;

    if (grabbedBox && moveDir !== 0) {
      const moved = this.tryMoveBoxHoriz(grabbedBox, stepX);
      if (this.isRollingProp(grabbedBox) && Math.abs(moved) > 0.05) {
        grabbedBox.vx = moveDir * PUSH_SPEED * 0.55;
      }
      if (Math.abs(moved) > 0.05 && this.coopRole === 'guest') {
        this.sendCoopEvent({
          type: 'PUSH_BOX',
          id: grabbedBox.id,
          x: grabbedBox.x,
          vx: grabbedBox.vx,
          wheelAngle: grabbedBox.wheelAngle,
        });
      }
      if (Math.abs(moved) > 0.15 && Math.random() < dt * 10) {
        soundEngine.playPushScrape();
      }
    } else if (grabbedSpike && moveDir !== 0) {
      const moved = this.tryMoveSpikeHoriz(grabbedSpike, stepX);
      if (Math.abs(moved) > 0.05 && this.coopRole === 'guest') {
        this.sendCoopEvent({ type: 'PULL_SPIKE', id: grabbedSpike.id, x: grabbedSpike.x });
      }
      if (Math.abs(moved) > 0.15 && Math.random() < dt * 10) {
        soundEngine.playPushScrape();
      }
    }

    if (!p.crouching) {
      for (const box of this.level.boxes) {
        if (rectsOverlap(p, box)) {
          const pushCap = this.isRollingProp(box) ? PUSH_SPEED * 1.28 : PUSH_SPEED;
          if (p.vx > 0) {
            const overlap = p.x + p.w - box.x;
            if (overlap > 0 && overlap < 26) {
              const moved = this.tryMoveBoxHoriz(box, overlap);
              if (this.isRollingProp(box) && moved > 0.1) {
                box.vx = Math.max(box.vx, pushCap * 0.85);
              }
              if (Math.abs(moved) > 0.05 && this.coopRole === 'guest') {
                this.sendCoopEvent({
                  type: 'PUSH_BOX',
                  id: box.id,
                  x: box.x,
                  vx: box.vx,
                  wheelAngle: box.wheelAngle,
                });
              }
              p.x = box.x - p.w;
              p.pushingDir = 1;
              p.vx = Math.min(p.vx, pushCap);
              if (moved > 0.2 && Math.random() < dt * 10) {
                soundEngine.playPushScrape();
                this.spawnParticles(box.x + box.w / 2, box.y + box.h, 1, 35, '#8c929c', 200, 1.5);
              }
            }
          } else if (p.vx < 0) {
            const overlap = box.x + box.w - p.x;
            if (overlap > 0 && overlap < 26) {
              const moved = this.tryMoveBoxHoriz(box, -overlap);
              if (this.isRollingProp(box) && moved < -0.1) {
                box.vx = Math.min(box.vx, -pushCap * 0.85);
              }
              if (Math.abs(moved) > 0.05 && this.coopRole === 'guest') {
                this.sendCoopEvent({
                  type: 'PUSH_BOX',
                  id: box.id,
                  x: box.x,
                  vx: box.vx,
                  wheelAngle: box.wheelAngle,
                });
              }
              p.x = box.x + box.w;
              p.pushingDir = -1;
              p.vx = Math.max(p.vx, -pushCap);
              if (Math.abs(moved) > 0.2 && Math.random() < dt * 10) {
                soundEngine.playPushScrape();
                this.spawnParticles(box.x + box.w / 2, box.y + box.h, 1, 35, '#8c929c', 200, 1.5);
              }
            }
          }
        }
      }
    }

    // Horizontal wall collision with gentle 10px step-up allowance at slope transitions
    for (const r of staticRects) {
      if (rectsOverlap(p, r)) {
        const stepNeed = p.y + p.h - r.y;
        if (wasGrounded && stepNeed > 0 && stepNeed <= 11) {
          p.y = r.y - p.h;
          continue;
        }
        if (p.vx > 0) p.x = r.x - p.w;
        else if (p.vx < 0) p.x = r.x + r.w;
        p.vx = 0;
      }
    }

    // Slope walk sticking when grounded
    if (wasGrounded && p.vy >= 0) {
      const slopeFollow = this.findSlopeSurfaceUnder(p.x, p.w, p.y + p.h, 24, 24);
      if (slopeFollow) {
        p.y = slopeFollow.y - p.h;
      }
    }

    const preLandVy = p.vy;
    const prevBottom = p.y + p.h;
    p.y += p.vy * dt;
    p.grounded = false;
    p.slopeAngle = 0;
    p.ridingPlatformId = null;

    // Resolve slope landing / standing
    const slopeHit = this.findSlopeSurfaceUnder(p.x, p.w, p.y + p.h, 18, 22);
    if (slopeHit && p.vy >= 0 && prevBottom <= slopeHit.y + 18 && p.y + p.h >= slopeHit.y - 2) {
      p.y = slopeHit.y - p.h;
      p.vy = 0;
      p.grounded = true;
      p.slopeAngle = slopeHit.angle;
    }

    for (const r of staticRects) {
      if (rectsOverlap(p, r)) {
        if (p.vy >= 0 && prevBottom <= r.y + 12) {
          p.y = r.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.slopeAngle = 0;
          if ('startX' in r && 'id' in r && typeof r.id === 'string') {
            p.ridingPlatformId = r.id;
          }
        } else if (p.vy < 0) {
          p.y = r.y + r.h;
          p.vy = 0;
        }
      }
    }

    for (const box of this.level.boxes) {
      if (rectsOverlap(p, box)) {
        if (p.vy >= 0 && p.y + p.h - p.vy * dt <= box.y + 12) {
          p.y = box.y - p.h;
          p.vy = 0;
          p.grounded = true;
          p.slopeAngle = 0;
          if (box.ridingPlatformId) {
            p.ridingPlatformId = box.ridingPlatformId;
          }
        } else if (p.vy < 0) {
          p.y = box.y + box.h;
          p.vy = 0;
        }
      }
    }

    // Co-op Shoulder Boost: stand on partner's head/shoulders to boost up high ledges!
    if (this.remoteRender && !this.remoteRender.dead && !this.remoteRender.climbingLadderId && !this.remoteRender.ledgeGrab) {
      const rp = this.remoteRender;
      const partnerBoostRect: Rect = {
        x: rp.x + 2,
        y: rp.y + 2,
        w: PLAYER_W - 4,
        h: 12,
      };
      if (p.vy >= 0 && rectsOverlap(p, partnerBoostRect) && prevBottom <= rp.y + 14) {
        p.y = rp.y - p.h + 2;
        p.vy = 0;
        p.grounded = true;
        p.slopeAngle = 0;
      }
    }

    // Smooth visual slope angle transition so uphill/downhill tilt animates organically without bobbing on flat obstacles
    const targetSlopeVisual = p.grounded && Math.abs(p.slopeAngle) > 0.08 ? p.slopeAngle : 0;
    p.renderSlopeAngle += (targetSlopeVisual - p.renderSlopeAngle) * Math.min(1, dt * 13);

    // Sticky step-down onto flat ground right after descending a slope
    if (!p.grounded && wasGrounded && preLandVy >= 0 && preLandVy < 120) {
      for (const r of staticRects) {
        if (p.x + p.w > r.x + 2 && p.x < r.x + r.w - 2) {
          const drop = r.y - (p.y + p.h);
          if (drop > 0 && drop <= 12) {
            p.y = r.y - p.h;
            p.vy = 0;
            p.grounded = true;
            break;
          }
        }
      }
    }

    // Mid-air ledge grab / catch!
    if (!p.grounded && !p.climbingLadderId && !p.grabbingBoxId && !p.crouching && p.vy > -210 && p.vy < 700) {
      for (const r of this.level.solids) {
        if (r.w < 34 || r.h < 20) continue;
        const edgeX = p.facing === 1 ? r.x : r.x + r.w;
        const handX = p.facing === 1 ? p.x + p.w : p.x;
        const handY = p.y + 8;
        if (Math.abs(handX - edgeX) <= 13 && handY >= r.y - 12 && handY <= r.y + 22) {
          const destX = p.facing === 1 ? edgeX + 4 : edgeX - p.w - 4;
          const destY = r.y - PLAYER_H;
          const blockedDest = staticRects.some((b) =>
            rectsOverlap({ x: destX + 2, y: destY + 2, w: p.w - 4, h: PLAYER_H - 4 }, b)
          );
          if (!blockedDest) {
            p.ledgeGrab = {
              side: p.facing,
              edgeX,
              edgeY: r.y,
              mode: 'hang',
              progress: 0,
              startX: p.facing === 1 ? edgeX - p.w - 1 : edgeX + 1,
              startY: r.y - 4,
              targetX: destX,
              targetY: destY,
            };
            p.x = p.ledgeGrab.startX;
            p.y = p.ledgeGrab.startY;
            p.vx = 0;
            p.vy = 0;
            p.peakAirY = p.y;
            soundEngine.playLand(210);
            return;
          }
        }
      }
    }

    if (p.grounded) {
      for (const br of this.level.bridges) {
        if (
          br.state === 'intact' &&
          p.x + p.w > br.x + 2 &&
          p.x < br.x + br.w - 2 &&
          Math.abs(p.y + p.h - br.y) < 6
        ) {
          br.state = 'shaking';
          br.timer = 0.52;
        }
      }
    }

    if (!wasGrounded && p.grounded && preLandVy > 150) {
      const fallDist = Math.max(0, p.y - p.peakAirY);
      if (fallDist >= 188 || preLandVy > 845) {
        this.killPlayer('Balandlikdan yiqilish', 'ragdoll');
        return;
      }
      if (fallDist >= 88 || preLandVy > 495) {
        p.stumbleTimer = 0.36;
        p.vx *= 0.45;
      }
      const squashAmt = Math.min(0.28, preLandVy / 2200);
      p.squashX = 1 + squashAmt;
      p.squashY = 1 - squashAmt;
      soundEngine.playLand(preLandVy);
      this.spawnParticles(p.x + p.w / 2, p.y + p.h, 7, 90, '#b8bfc9', 300, 1.8);
    }

    p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
    p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

    if (p.grounded && Math.abs(p.vx) > 14) {
      p.walkCycle += (Math.abs(p.vx) / MOVE_SPEED) * dt * 11;
      p.stepSoundTimer -= dt;
      if (p.stepSoundTimer <= 0) {
        soundEngine.playFootstep(p.pushingDir !== 0, p.crouching);
        p.stepSoundTimer = p.crouching ? 0.34 : p.pushingDir !== 0 ? 0.36 : 0.25;
        this.spawnParticles(p.x + p.w / 2, p.y + p.h, 2, 32, '#8a919c', 180, 1.3);
      }
    } else {
      // Smoothly return stride cycle toward neutral upright stance to prevent foot snap
      const mod = ((p.walkCycle % Math.PI) + Math.PI) % Math.PI;
      const distToZero = mod > Math.PI * 0.5 ? Math.PI - mod : -mod;
      p.walkCycle += distToZero * Math.min(1, dt * 14);
      if (Math.abs(distToZero) < 0.04) p.walkCycle = 0;
      p.stepSoundTimer = 0.08;
    }

    if (p.y > 1060 || p.y > this.level.worldHeight + 40) {
      this.killPlayer('Chuqurlik', 'ragdoll');
    }
  }

  private tryMoveBoxHoriz(box: PushBox, deltaX: number): number {
    const oldX = box.x;
    box.x += deltaX;
    const rects = this.getCollisionRects();
    for (const r of rects) {
      if (rectsOverlap(box, r)) {
        if (deltaX > 0) box.x = r.x - box.w;
        else if (deltaX < 0) box.x = r.x + r.w;
      }
    }
    for (const other of this.level.boxes) {
      if (other.id === box.id) continue;
      if (rectsOverlap(box, other)) {
        if (deltaX > 0) box.x = other.x - box.w;
        else if (deltaX < 0) box.x = other.x + other.w;
      }
    }
    const moved = box.x - oldX;
    if (this.isRollingProp(box) && Math.abs(moved) > 0.01) {
      box.wheelAngle = (box.wheelAngle ?? 0) + moved / 18;
    }
    return moved;
  }

  private tryMoveSpikeHoriz(sp: SpikePit, deltaX: number): number {
    const oldX = sp.x;
    sp.x += deltaX;
    const rects = this.getCollisionRects();
    for (const r of rects) {
      if (rectsOverlap(sp, r)) {
        if (deltaX > 0) sp.x = r.x - sp.w;
        else if (deltaX < 0) sp.x = r.x + r.w;
      }
    }
    for (const box of this.level.boxes) {
      if (rectsOverlap(sp, box)) {
        if (deltaX > 0) sp.x = box.x - sp.w;
        else if (deltaX < 0) sp.x = box.x + box.w;
      }
    }
    // Keep pullable spike rack resting over solid floor
    const leftEdgeY = this.findGroundYUnder(sp.x + 6);
    const rightEdgeY = this.findGroundYUnder(sp.x + sp.w - 6);
    if (Math.abs(leftEdgeY - (sp.y + sp.h)) > 26 || Math.abs(rightEdgeY - (sp.y + sp.h)) > 26) {
      sp.x = oldX;
    }
    return sp.x - oldX;
  }

  private checkHazardCollisions(): void {
    const p = this.player;
    const hit: Rect = {
      x: p.x + 5,
      y: p.y + 4,
      w: p.w - 10,
      h: p.h - 6,
    };

    for (const trap of this.level.traps) {
      if (trap.triggered) continue;
      const trapRect: Rect = {
        x: trap.x + 6,
        y: trap.y - trap.h + 2,
        w: trap.w - 12,
        h: trap.h,
      };
      if (rectsOverlap(hit, trapRect)) {
        trap.triggered = true;
        trap.snapTimer = 0.25;
        soundEngine.playTrapSnap();
        this.killPlayer('Qopqon', 'bear_trap', trap.x + trap.w / 2, trap.y);
        return;
      }
    }

    for (const sp of this.level.spikes) {
      if (sp.broken) continue;
      if (rectsOverlap(hit, { x: sp.x + 4, y: sp.y + 4, w: sp.w - 8, h: sp.h - 4 })) {
        const pinX = Math.max(sp.x + 10, Math.min(sp.x + sp.w - 10, p.x + p.w / 2));
        this.killPlayer('Tikanlar', 'impaled_spike', pinX, sp.y + 7);
        return;
      }
    }

    for (const pen of this.level.pendulums) {
      if (this.circleRectOverlap(pen.bobX, pen.bobY, pen.bobRadius - 4, hit)) {
        this.killPlayer('Mayatnik', 'impaled_blade', pen.bobX, pen.bobY);
        return;
      }
    }

    for (const saw of this.level.saws) {
      if (this.circleRectOverlap(saw.cx, saw.cy, saw.radius - 4, hit)) {
        this.killPlayer('Arra', 'impaled_blade', saw.cx, saw.cy);
        return;
      }
    }

    for (const cr of this.level.crushers) {
      const crRect: Rect = {
        x: cr.x + 4,
        y: cr.yTop,
        w: cr.w - 8,
        h: cr.currentBottomY - cr.yTop,
      };
      if (rectsOverlap(hit, crRect)) {
        this.killPlayer('Mexanik press', 'crushed', p.x + p.w / 2, cr.slamY);
        return;
      }
    }

    for (const pool of this.level.electricPools) {
      if (!pool.isLive || pool.disabled) continue;
      if (rectsOverlap(hit, { x: pool.x + 4, y: pool.y, w: pool.w - 8, h: pool.h })) {
        soundEngine.playElectricZap(1);
        this.killPlayer('Elektrlangan suv', 'electrocuted', p.x + p.w / 2, pool.y + 10);
        return;
      }
    }
  }

  private circleRectOverlap(cx: number, cy: number, radius: number, r: Rect): boolean {
    const closestX = Math.max(r.x, Math.min(cx, r.x + r.w));
    const closestY = Math.max(r.y, Math.min(cy, r.y + r.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return dx * dx + dy * dy < radius * radius;
  }

  private updateDeadPlayer(dt: number): void {
    const p = this.player;
    if (p.deathMode === 'impaled_spike') {
      p.x = p.deathPinX - p.w / 2;
      p.y = p.deathPinY - p.h * 0.62;
      p.vx = 0;
      p.vy = 0;
      if (Math.random() < dt * 9) {
        this.spawnParticles(p.deathPinX + (Math.random() - 0.5) * 10, p.deathPinY + 4, 1, 35, '#8f0b14', 420, 2.3);
      }
      return;
    }
    if (p.deathMode === 'impaled_blade' || p.deathMode === 'crushed' || p.deathMode === 'bear_trap') {
      if (Math.random() < dt * 7) {
        this.spawnParticles(p.x + p.w / 2, p.y + p.h * 0.6, 1, 55, '#991b1b', 450, 2.2);
      }
      return;
    }
    if (p.deathMode === 'electrocuted') {
      if (Math.random() < dt * 18) {
        this.spawnParticles(p.x + p.w / 2, p.y + p.h * 0.5, 2, 120, '#d8f0ff', 200, 1.8);
      }
      return;
    }

    // Ragdoll tumbling & rolling physics for cliff falls & monster mauling!
    p.vy = Math.min(MAX_FALL_SPEED, p.vy + GRAVITY * dt);
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.deathAngle += p.deathAngularVel * dt;

    const slopeHit = this.findSlopeSurfaceUnder(p.x, p.w, p.y + p.h, 16, 18);
    if (slopeHit && p.vy >= 0 && p.y + p.h >= slopeHit.y) {
      p.y = slopeHit.y - p.h;
      const rollDir = Math.sin(slopeHit.angle) >= 0 ? 1 : -1;
      p.vx = p.vx * 0.85 + rollDir * 145 * dt;
      p.vy = -Math.abs(p.vy) * 0.24;
      p.deathAngularVel = p.vx * 0.045;
      if (Math.random() < dt * 10) {
        this.spawnParticles(p.x + p.w / 2, p.y + p.h - 4, 1, 45, '#8f0b14', 360, 2.2);
      }
    }

    for (const r of this.getCollisionRects()) {
      if (rectsOverlap(p, r)) {
        if (p.vy > 0 && p.y + p.h - p.vy * dt <= r.y + 18) {
          p.y = r.y - p.h;
          if (Math.abs(p.vy) > 180) {
            this.spawnParticles(p.x + p.w / 2, r.y - 2, 7, 110, '#8f0b14', 440, 2.8);
            this.bloodStains.push({ x: p.x + p.w / 2, y: r.y, w: 26 + Math.random() * 14, alpha: 0.86 });
            if (this.bloodStains.length > 48) {
              this.bloodStains.shift();
            }
          }
          p.vy = -p.vy * 0.26;
          p.vx *= 0.72;
          p.deathAngularVel *= 0.68;
          if (Math.abs(p.vy) < 40) p.vy = 0;
        }
      }
    }
  }

  private killPlayer(
    cause: string,
    mode: PlayerDeathMode = 'ragdoll',
    pinX?: number,
    pinY?: number
  ): void {
    if (this.player.dead) return;
    const p = this.player;
    p.dead = true;
    p.ledgeGrab = null;
    p.climbingLadderId = null;
    p.deathMode = mode;
    p.deathMaxTimer = mode === 'impaled_spike' || mode === 'ragdoll' ? 1.55 : 1.15;
    p.deathTimer = p.deathMaxTimer;
    p.deathCause = cause;
    this.deaths += 1;
    this.dangerLevel = 0;
    this.hitstopTimer = 0.075;
    this.shakeTimer = 0.42;
    this.shakeIntensity = 12;
    soundEngine.playDeath();

    const cx = p.x + p.w / 2;
    const cy = p.y + p.h / 2;
    p.deathPinX = pinX ?? cx;
    p.deathPinY = pinY ?? p.y + p.h;

    const isLight = this.lightingMode === 'light';
    if (mode === 'impaled_spike') {
      p.deathAngle = (Math.random() - 0.5) * 0.42;
      p.deathAngularVel = 0;
      p.vx = 0;
      p.vy = 0;
      if (!isLight) {
        this.bloodStains.push({ x: p.deathPinX, y: p.deathPinY + 12, w: 34, alpha: 0.92 });
      }
    } else if (mode === 'ragdoll') {
      p.deathAngle = p.facing * 0.65;
      p.deathAngularVel = p.facing * 7.2;
      p.vx = Math.abs(p.vx) > 40 ? p.vx * 0.85 : p.facing * 125;
      p.vy = -110;
    } else if (mode === 'mauled') {
      const knockDir = pinX !== undefined && pinX > cx ? -1 : 1;
      p.deathAngle = knockDir * 0.9;
      p.deathAngularVel = knockDir * 8.5;
      p.vx = knockDir * 220;
      p.vy = -210;
    } else if (mode === 'crushed') {
      p.deathAngle = 0;
      p.deathAngularVel = 0;
      p.vx = 0;
      p.vy = 0;
      if (!isLight) {
        this.bloodStains.push({ x: p.deathPinX, y: p.deathPinY, w: 46, alpha: 0.95 });
      }
    } else {
      p.deathAngle = p.facing * 1.1;
      p.deathAngularVel = 0;
      p.vx = 0;
      p.vy = 0;
      if (!isLight) {
        this.bloodStains.push({ x: cx, y: this.findGroundYUnder(cx), w: 30, alpha: 0.88 });
      }
    }

    if (this.bloodStains.length > 48) {
      this.bloodStains.shift();
    }

    // DEATH DROP MECHANIC: Drop all carried relics at exact death spot!
    if (this.relicsCount > 0) {
      const groundUnder = this.findGroundYUnder(cx);
      const dropY = Math.min(groundUnder, p.y + p.h);
      const list = this.droppedRelicsByLevel.get(this.currentLevelNumber) || [];
      list.push({
        id: `drop-${Date.now()}-${Math.random()}`,
        x: Math.max(60, Math.min(this.level.worldWidth - 80, cx)),
        y: dropY,
        collected: false,
        amount: this.relicsCount,
        isDroppedStack: true,
      });
      this.droppedRelicsByLevel.set(this.currentLevelNumber, list);
      this.relicsCount = 0;
    }

    if (isLight) {
      this.spawnParticles(cx, cy, 18, 190, '#f8fafc', 460, 3.2);
      this.spawnParticles(cx, cy - 4, 14, 150, '#fbbf24', 420, 2.5);
      this.spawnParticles(cx, cy, 10, 140, '#86efac', 420, 2.8);
    } else {
      // Arterial crimson blood splatter + dark soot debris
      this.spawnParticles(cx, cy, 24, 240, '#9e0b16', 540, 3.6);
      this.spawnParticles(cx, cy - 4, 16, 175, '#dc2626', 480, 2.5);
      this.spawnParticles(cx, cy, 14, 160, '#070709', 480, 3.5);
    }
    this.emitHudSnapshot();
  }

  private respawnAtCheckpoint(broadcast = false): void {
    const cp = this.level.checkpoints[this.activeCheckpointIndex] || this.level.checkpoints[0];
    const spawnOffset = this.coopRole === 'guest' ? -24 : 0;
    this.player = this.createInitialPlayer(cp.x + spawnOffset, cp.y - PLAYER_H);
    this.dangerLevel = 0;

    if (broadcast) {
      this.sendCoopEvent({ type: 'RESPAWN' });
    }

    if (this.coopRole !== 'guest') {
      for (const box of this.level.boxes) {
        if (box.initialX >= cp.x - 350) {
          box.x = box.initialX;
          box.y = box.initialY;
          box.vx = 0;
          box.vy = 0;
          box.wheelAngle = 0;
          box.ridingPlatformId = null;
        }
      }
      for (const trap of this.level.traps) {
        if (trap.x >= cp.x - 150) {
          trap.triggered = false;
          trap.disarmedByBox = false;
          trap.snapTimer = 0;
        }
      }
      for (const sp of this.level.spikes) {
        if (sp.initialX !== undefined && sp.initialX >= cp.x - 350) {
          sp.x = sp.initialX;
          sp.broken = false;
        }
      }
      // Reset rock pickups near/ahead of checkpoint so player never gets stuck without distractions
      for (const rock of this.level.rocks) {
        if (rock.x >= cp.x - 100 && this.rocksCount === 0) {
          rock.collected = false;
        }
      }
      for (const br of this.level.bridges) {
        br.state = 'intact';
        br.timer = 0;
      }
    }
    this.emitHudSnapshot();
  }

  private checkCheckpointsAndQuests(): void {
    const px = this.player.x + this.player.w / 2;

    for (let i = 0; i < this.level.checkpoints.length; i++) {
      const cp = this.level.checkpoints[i];
      if (!cp.reached && px >= cp.x) {
        cp.reached = true;
        if (i > this.activeCheckpointIndex) {
          this.activeCheckpointIndex = i;
          soundEngine.playCheckpoint();
          this.spawnParticles(cp.x, cp.y - 36, 16, 95, '#ffffff', -30, 2.2);
          this.sendCoopEvent({ type: 'CHECKPOINT', index: i });
        }
      }
    }

    let bestQuest = 0;
    for (let i = 0; i < this.level.questZones.length; i++) {
      if (px >= this.level.questZones[i].triggerX) {
        bestQuest = i;
      }
    }
    if (bestQuest !== this.currentQuestIndex) {
      this.currentQuestIndex = bestQuest;
      this.emitHudSnapshot();
    }
  }

  private triggerLevelCleared(): void {
    soundEngine.playVictory();
    this.clearInput();
    if (this.currentLevelNumber >= TOTAL_LEVELS) {
      this.phase = 'VICTORY';
      this.emitHudSnapshot();
      this.onPhaseChange('VICTORY');
    } else {
      this.transitionTimer = 2.15;
      this.phase = 'LEVEL_TRANSITION';
      this.emitHudSnapshot();
      this.onPhaseChange('LEVEL_TRANSITION');
    }
    if (this.coopRole === 'host' && this.coopPartnerConnected) {
      this.onCoopSendPacket?.({ kind: 'WORLD_STATE', state: this.buildWorldSnapshot() });
    }
  }

  private checkExitLevelClear(): void {
    const localAtExit = this.player.x >= this.level.exitX - 18;
    const partnerAtExit = Boolean(this.remoteRender && !this.remoteRender.dead && this.remoteRender.x >= this.level.exitX - 18);
    if (localAtExit || partnerAtExit) {
      if (this.coopRole === 'guest') {
        if (localAtExit) {
          this.sendCoopEvent({ type: 'EXIT_LEVEL', levelNumber: this.currentLevelNumber });
        }
        return;
      }
      this.triggerLevelCleared();
    }
  }

  private updateCamera(dt: number): void {
    const vw = this.getViewWidth() || 1280;
    const screenVh = this.getViewHeight() || VIRTUAL_HEIGHT;
    const lookAhead = this.player.facing * 90;
    const targetX = this.player.x + this.player.w / 2 + lookAhead - vw * 0.42;
    const clampedTargetX = Math.max(0, Math.min(this.level.worldWidth - vw, targetX));
    this.camX += (clampedTargetX - this.camX) * Math.min(1, dt * 5.6);

    const verticalAnchor = screenVh > VIRTUAL_HEIGHT ? screenVh * 0.44 : 495;
    const minCamY = screenVh > VIRTUAL_HEIGHT ? -420 : -290;
    const targetY = Math.max(minCamY, Math.min(230, (this.player.y + this.player.h - verticalAnchor) * 0.65));
    this.camY += (targetY - this.camY) * Math.min(1, dt * 5.2);
  }

  private emitHudSnapshot(): void {
    const quest = this.level.questZones[this.currentQuestIndex] || this.level.questZones[0];
    const droppedList = this.droppedRelicsByLevel.get(this.currentLevelNumber) || [];
    const droppedRelicsHere = droppedList.reduce(
      (sum, item) => sum + (item.collected ? 0 : item.amount),
      0
    );

    const isLight = this.lightingMode === 'light';
    let objectiveUz = quest ? quest.objectiveUz : "Topshiriq: Oldinga o'ting";
    let hintUz = quest ? quest.hintUz : '';

    if (this.coopRole !== 'none' && this.coopPartnerConnected) {
      objectiveUz = "Topshiriq: Do'stingiz bilan birga to'siqdan o'ting";
      hintUz = "Yelkaga chiqib ko'tarilish · Richag va plitalarni birga oching";
    } else if (isLight) {
      objectiveUz = objectiveUz
        .replace(/dinozavrni chalg'iting/gi, "hayvon o'tishini kuting")
        .replace(/mahluq o'tishini kuting/gi, "hayvon o'tishini kuting");
      if (/tosh ot/i.test(hintUz) || /F tosh/i.test(hintUz) || /F bilan/i.test(hintUz)) {
        hintUz = 'S bilan yashirining yoki E bilan richag/narvondan foydalaning';
      }
    }

    const lightRealm = isLight ? getLightRealmInfo(this.difficulty) : null;
    const realmNameUz = lightRealm ? lightRealm.realmNameUz : this.level.realm.realmNameUz;
    const dimensionNameUz = isLight
      ? getLightDimensionName(this.level.dimension.id)
      : this.level.dimension.nameUz;

    this.onHudUpdate({
      levelNumber: this.currentLevelNumber,
      totalLevels: TOTAL_LEVELS,
      difficulty: this.difficulty,
      realmNameUz,
      dimensionNameUz,
      objectiveUz,
      hintUz,
      deaths: this.deaths,
      elapsedSeconds: Math.floor(this.playTime),
      relicsCount: this.relicsCount,
      droppedRelicsHere,
      rocksCount: isLight ? 0 : this.rocksCount,
      isBossLevel: this.level.isBossLevel,
      nearbyPromptUz: this.nearbyPromptUz,
      isHidden: this.player.hiddenInShadow,
      dangerLevel: this.dangerLevel,
      nearbyMonsterNameUz: this.nearbyMonsterNameUz,
      flashlightOn: this.player.flashlightOn,
      lightingMode: this.lightingMode,
      skinId: this.skinId,
      coopCode: this.coopCode,
      coopRole: this.coopRole,
      coopPartnerConnected: this.coopPartnerConnected,
    });
  }

  // ==================== RENDERING ====================

  private getFlickerMultiplier(seed: number): number {
    const t = this.worldTime * 7.8 + seed * 10;
    const wave = Math.sin(t) * Math.sin(t * 2.4) * Math.cos(t * 4.9);
    if (wave > 0.6) return 0.12;
    if (wave > 0.42) return 0.44;
    return 0.84 + Math.sin(this.worldTime * 19 + seed) * 0.14;
  }

  private render(): void {
    const ctx = this.ctx;
    const scale = this.getScale();
    const vw = this.getViewWidth();
    const vh = Math.max(VIRTUAL_HEIGHT, this.getViewHeight());
    const dim = this.level.dimension;
    const isLight = this.lightingMode === 'light';

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.scale(scale, scale);

    const exitProximity = Math.max(
      0,
      Math.min(1, (this.camX + vw * 0.5 - (this.level.exitX - 500)) / 500)
    );
    const [tR, tG, tB] = dim.skyTop;
    const [mR, mG, mB] = dim.skyMid;
    const [bR, bG, bB] = dim.skyBot;

    let shakeX = 0;
    let shakeY = 0;
    if (this.shakeTimer > 0) {
      shakeX = (Math.random() - 0.5) * 2 * this.shakeIntensity;
      shakeY = (Math.random() - 0.5) * 2 * this.shakeIntensity;
    }

    const eyeLights: EyeLightSource[] = [];
    const monsterRc: MonsterRenderContext = {
      worldTime: this.worldTime,
      rimColor: isLight ? 'rgba(245, 240, 224, 0.45)' : this.level.realm.rimColor,
      playerX: this.player.x + this.player.w / 2,
      playerY: this.player.y + this.player.h / 2,
      camX: this.camX,
      camY: this.camY,
      shakeX,
      shakeY,
      eyeLights,
      lightingMode: this.lightingMode,
      levelNumber: this.currentLevelNumber,
    };

    // Pass 1: Render sky + distant depth-of-field background at 0.30x resolution
    const bctx = this.bgCtx;
    if (this.bgCanvas.width > 0 && this.bgCanvas.height > 0) {
      bctx.save();
      bctx.setTransform(scale * 0.3, 0, 0, scale * 0.3, 0, 0);

      if (isLight) {
        this.renderDaylightSkyAndSun(bctx, vw, vh);
        this.renderDaylightScenery(bctx, 'far', 0.2, vw, vh);
      } else {
        const bgSky = bctx.createLinearGradient(0, 0, 0, vh);
        bgSky.addColorStop(
          0,
          `rgb(${Math.round(tR * 1.4 + exitProximity * 55)}, ${Math.round(tG * 1.4 + exitProximity * 58)}, ${Math.round(tB * 1.4 + exitProximity * 62)})`
        );
        bgSky.addColorStop(
          0.48,
          `rgb(${Math.round(mR * 2.2 + exitProximity * 75)}, ${Math.round(mG * 2.2 + exitProximity * 78)}, ${Math.round(mB * 2.2 + exitProximity * 82)})`
        );
        bgSky.addColorStop(
          1,
          `rgb(${Math.round(bR + exitProximity * 35)}, ${Math.round(bG + exitProximity * 36)}, ${Math.round(bB + exitProximity * 40)})`
        );
        bctx.fillStyle = bgSky;
        bctx.fillRect(0, 0, vw, vh);

        // Soft diffused moonlight pools behind distant blurry trees (matching LIMBO silver backlight)
        const [tintR, tintG, tintB] = this.level.realm.skyTint;
        const moonR = Math.min(255, 198 + tintR * 10);
        const moonG = Math.min(255, 204 + tintG * 8);
        const moonB = Math.min(255, 214 + tintB * 8);
        for (const s of this.level.lightShafts) {
          const bx = s.x - this.camX * 0.34 + s.width * 0.5;
          if (bx < -280 || bx > vw + 280) continue;
          const rad = Math.max(150, s.width * 1.65);
          const mGrad = bctx.createRadialGradient(bx, vh * 0.28, 12, bx, vh * 0.44, rad * 1.35);
          mGrad.addColorStop(0, `rgba(${moonR}, ${moonG}, ${moonB}, ${Math.min(0.68, s.intensity * 4.6)})`);
          mGrad.addColorStop(0.5, `rgba(${moonR}, ${moonG}, ${moonB}, ${Math.min(0.32, s.intensity * 2.1)})`);
          mGrad.addColorStop(1, `rgba(${moonR}, ${moonG}, ${moonB}, 0)`);
          bctx.fillStyle = mGrad;
          bctx.fillRect(bx - rad * 1.4, -20, rad * 2.8, vh + 40);
        }

        this.renderDimensionStructures(bctx, 'far', 0.2, vw, '#060709', 0.88, vh);
        this.renderBackgroundGiants(bctx, vw, monsterRc);
      }

      bctx.restore();
      ctx.drawImage(this.bgCanvas, 0, 0, vw, vh);
    } else {
      ctx.fillStyle = isLight ? '#8ec5e8' : `rgb(${mR}, ${mG}, ${mB})`;
      ctx.fillRect(0, 0, vw, vh);
    }

    if (isLight) {
      this.renderDaylightScenery(ctx, 'mid', 0.48, vw, vh);
    } else {
      this.renderDimensionStructures(ctx, 'mid', 0.48, vw, '#030406', 0.96, vh);
    }

    ctx.save();
    ctx.translate(-this.camX + shakeX, -this.camY + shakeY);

    // Moonlight shafts in Dark Mode, warm golden sunbeams in Light Mode
    this.renderLightShafts(ctx, vw);
    this.renderExitLight(ctx);
    this.renderShadowSpots(ctx, vw);

    this.renderElectricPools(ctx, vw);
    this.renderSpikes(ctx, vw);
    this.renderLadders(ctx, vw);
    this.renderBridges(ctx, vw);
    this.renderGates(ctx, vw);
    this.renderPlatforms(ctx, vw);
    this.renderSlopes(ctx, vw);
    this.renderSolids(ctx, vw);
    this.renderCrushers(ctx, vw);
    this.renderPlatesAndLevers(ctx, vw);
    this.renderCheckpoints(ctx, vw);
    this.renderBearTraps(ctx, vw);
    this.renderPendulums(ctx, vw);
    this.renderSaws(ctx, vw);
    this.renderBloodStains(ctx, vw);
    this.renderBoxes(ctx, vw);

    // Collectibles, Dropped Relics, Rocks & Ripples
    this.renderCollectiblesAndRocks(ctx);

    // Pathway Monsters & Bosses (terrifying in Dark Mode, ordinary daytime creatures in Light Mode)
    this.renderPathwayGiants(ctx, vw, monsterRc);

    // Render online Co-op partner before local player
    if (this.remoteRender && this.coopPartnerConnected) {
      if (!this.remoteRender.dead) {
        this.renderCharacter(ctx, monsterRc, this.remoteRender, this.remoteRender.skinId, true);
      } else {
        this.renderDeadCharacter(ctx, this.remoteRender, this.remoteRender.skinId);
      }
    }

    if (!this.player.dead) {
      this.renderPlayer(ctx, monsterRc);
    } else {
      this.renderDeadPlayer(ctx);
    }

    this.renderParticles(ctx);

    // Bottomless Abyss Fade below deepest chasms so chasm floor is never seen
    const abyssFade = ctx.createLinearGradient(0, 780, 0, 1140);
    if (isLight) {
      abyssFade.addColorStop(0, 'rgba(18, 28, 38, 0)');
      abyssFade.addColorStop(0.55, 'rgba(14, 22, 30, 0.78)');
      abyssFade.addColorStop(1, 'rgba(10, 16, 22, 1)');
    } else {
      abyssFade.addColorStop(0, 'rgba(0, 0, 0, 0)');
      abyssFade.addColorStop(0.5, 'rgba(0, 0, 0, 0.78)');
      abyssFade.addColorStop(1, 'rgba(0, 0, 0, 1)');
    }
    ctx.fillStyle = abyssFade;
    ctx.fillRect(this.camX - 100, 780, vw + 200, Math.max(600, vh));

    ctx.restore();

    this.renderWeatherMotes(ctx);
    if (isLight) {
      this.renderDaylightScenery(ctx, 'near', 1.28, vw, vh);
      this.renderEyeLightsThroughDarkness(ctx, eyeLights);
      // Warm gentle sunlight atmosphere overlay
      const sunWash = ctx.createRadialGradient(vw * 0.72, vh * 0.14, 20, vw * 0.72, vh * 0.14, vw * 0.85);
      sunWash.addColorStop(0, 'rgba(255, 246, 205, 0.14)');
      sunWash.addColorStop(0.5, 'rgba(255, 240, 195, 0.04)');
      sunWash.addColorStop(1, 'rgba(255, 255, 255, 0)');
      ctx.fillStyle = sunWash;
      ctx.fillRect(0, 0, vw, vh);
    } else {
      this.renderDimensionStructures(ctx, 'near', 1.28, vw, '#010101', 0.99, vh);

      // PITCH-BLACK DARKNESS MASK + HANDHELD FLASHLIGHT BEAM CUTOUT (ZERO HAZE)
      this.renderDarknessAndFlashlightMask(ctx, vw, vh, scale, shakeX, shakeY);

      // VOLUMETRIC FLASHLIGHT RAYS & PIERCING MONSTER EYES SHINING THROUGH THE DARK!
      this.renderFlashlightBeamOverlay(ctx, shakeX, shakeY);
      this.renderEyeLightsThroughDarkness(ctx, eyeLights);

      const tensionPulse =
        this.dangerLevel > 0.15
          ? Math.abs(Math.sin(this.worldTime * (4.5 + this.dangerLevel * 5.5))) * 0.22 * this.dangerLevel
          : 0;
      const vig = ctx.createRadialGradient(vw / 2, vh / 2, vh * 0.3, vw / 2, vh / 2, vw * 0.8);
      vig.addColorStop(0, 'rgba(0,0,0,0)');
      vig.addColorStop(0.64, `rgba(0,0,0,${0.14 + tensionPulse * 0.65})`);
      vig.addColorStop(1, `rgba(0,0,0,${Math.min(0.895, dim.darknessAlpha + 0.03 + tensionPulse * 0.1)})`);
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, vw, vh);

      // Subtle 35mm monochrome film grain overlay (zero per-frame allocations)
      if (this.grainPattern) {
        const gx = -Math.floor((this.worldTime * 37) % 128);
        const gy = -Math.floor((this.worldTime * 53) % 128);
        ctx.save();
        ctx.globalAlpha = 0.08;
        ctx.translate(gx, gy);
        ctx.fillStyle = this.grainPattern;
        ctx.fillRect(-gx, -gy, vw + 128, vh + 128);
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private getPlayerLean(p: Pick<PlayerState, 'ledgeGrab' | 'climbingLadderId' | 'grounded' | 'renderSlopeAngle' | 'crouching' | 'grabbingBoxId' | 'grabbingSpikeId' | 'vx' | 'facing' | 'pushingDir' | 'stumbleTimer'> = this.player): number {
    if (p.ledgeGrab) return 0;
    if (p.climbingLadderId) {
      const activeRope = this.level.ladders.find((l) => l.id === p.climbingLadderId && l.kind === 'rope');
      return -(activeRope?.angle ?? 0) * 0.85;
    }
    const slopeAngle = p.grounded && Math.abs(p.renderSlopeAngle) > 0.08 ? p.renderSlopeAngle : 0;
    const slopeRel = slopeAngle * p.facing;
    const isPulling = Boolean((p.grabbingBoxId || p.grabbingSpikeId) && p.vx * p.facing < -8);
    if (p.crouching) return p.facing * 0.16;
    if (isPulling) return -p.facing * 0.14;
    if (p.pushingDir !== 0 || p.grabbingBoxId || p.grabbingSpikeId) return p.facing * 0.14;

    // On real hillside slopes keep torso naturally upright with only a subtle balance angle
    if (p.grounded && Math.abs(slopeRel) > 0.12) {
      if (slopeRel < -0.22) {
        return p.facing * Math.min(0.14, Math.abs(slopeRel) * 0.28);
      }
      if (slopeRel < -0.12) {
        return p.facing * Math.min(0.08, Math.abs(slopeRel) * 0.22);
      }
      if (slopeRel > 0.22) {
        return -p.facing * Math.min(0.11, slopeRel * 0.22);
      }
      return -p.facing * Math.min(0.06, slopeRel * 0.18);
    }

    // Walking on flat ground or crossing obstacles: keep body upright without tilting up/down
    return p.stumbleTimer > 0 ? p.facing * 0.12 : 0;
  }

  private getFlashlightOriginAndAngle(
    shakeX: number,
    shakeY: number,
    charState: Pick<PlayerState, 'x' | 'y' | 'ledgeGrab' | 'climbingLadderId' | 'grounded' | 'renderSlopeAngle' | 'crouching' | 'inShadowZone' | 'grabbingBoxId' | 'grabbingSpikeId' | 'vx' | 'facing' | 'pushingDir' | 'stumbleTimer' | 'walkCycle' | 'flashlightAngle' | 'flashlightOn' | 'dead' | 'squashX' | 'squashY'> = this.player
  ): {
    ox: number;
    oy: number;
    angle: number;
    range: number;
    spread: number;
    active: boolean;
    dimmed: boolean;
  } {
    const p = charState;
    const h = p.crouching ? CROUCH_H : PLAYER_H;
    const lean = this.getPlayerLean(p);
    const cosL = Math.cos(lean);
    const sinL = Math.sin(lean);
    const footScreenX = p.x + PLAYER_W / 2 - this.camX + shakeX;
    const footScreenY = p.y + h - this.camY + shakeY;

    const isClimbingOrLedge = Boolean(p.climbingLadderId || p.ledgeGrab);
    const isDimmedInShadow = p.crouching && p.inShadowZone;

    // Local coordinates around (cx, footY) matching renderCharacter exactly so flashlight NEVER detaches!
    const sway = isClimbingOrLedge
      ? 0
      : Math.sin(this.worldTime * 3.1) * 0.015 + (Math.abs(p.vx) > 20 ? Math.sin(p.walkCycle * 2) * 0.024 : 0);
    const baseAngle = isClimbingOrLedge
      ? (p.facing === 1 ? 0.08 : Math.PI - 0.08) + lean
      : isDimmedInShadow
        ? Math.PI * 0.5 + p.facing * -0.15
        : p.flashlightAngle + lean + sway;

    const localX = isClimbingOrLedge
      ? p.facing * 4.5
      : p.crouching
        ? p.facing * 9
        : Math.cos(p.flashlightAngle) * 14;
    const localY = isClimbingOrLedge
      ? -31
      : p.crouching
        ? -12
        : -30 + Math.sin(p.flashlightAngle) * 14;

    const sx = localX * p.squashX;
    const sy = localY * p.squashY;
    const ox = footScreenX + sx * cosL - sy * sinL;
    const oy = footScreenY + sx * sinL + sy * cosL;

    return {
      ox,
      oy,
      angle: baseAngle,
      range: isDimmedInShadow ? 120 : 575,
      spread: isDimmedInShadow ? 0.36 : 0.43,
      active: p.flashlightOn && !p.dead,
      dimmed: isDimmedInShadow,
    };
  }

  private renderDarknessAndFlashlightMask(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number,
    scale: number,
    shakeX: number,
    shakeY: number
  ): void {
    const lctx = this.lightCtx;
    if (this.lightCanvas.width <= 0 || this.lightCanvas.height <= 0) return;

    lctx.save();
    lctx.setTransform(1, 0, 0, 1, 0, 0);
    lctx.clearRect(0, 0, this.lightCanvas.width, this.lightCanvas.height);
    lctx.scale(scale * 0.5, scale * 0.5);

    // Deep pitch darkness with subtle readability (zero gray haze)
    lctx.globalCompositeOperation = 'source-over';
    lctx.fillStyle = `rgba(0, 0, 0, ${this.level.dimension.darknessAlpha})`;
    lctx.fillRect(0, 0, vw, vh);

    lctx.globalCompositeOperation = 'destination-out';

    // Personal awareness halos around local player & co-op partner
    const drawPlayerMaskAndBeam = (
      charState: Parameters<LimboGameEngine['getFlashlightOriginAndAngle']>[2] & { y: number; crouching: boolean }
    ) => {
      if (charState.dead) return;
      const ch = charState.crouching ? CROUCH_H : PLAYER_H;
      const pcx = charState.x + PLAYER_W / 2 - this.camX + shakeX;
      const pcy = charState.y + ch * 0.42 - this.camY + shakeY;
      const haloR = charState.flashlightOn ? 108 : 70;
      const selfAura = lctx.createRadialGradient(pcx, pcy, 5, pcx, pcy, haloR);
      selfAura.addColorStop(0, charState.flashlightOn ? 'rgba(255,255,255,0.97)' : 'rgba(255,255,255,0.74)');
      selfAura.addColorStop(0.58, 'rgba(255,255,255,0.34)');
      selfAura.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = selfAura;
      lctx.beginPath();
      lctx.arc(pcx, pcy, haloR, 0, Math.PI * 2);
      lctx.fill();

      const fl = this.getFlashlightOriginAndAngle(shakeX, shakeY, charState);
      if (fl.active) {
        const endX = fl.ox + Math.cos(fl.angle) * fl.range;
        const endY = fl.oy + Math.sin(fl.angle) * fl.range;
        const coneGrad = lctx.createLinearGradient(fl.ox, fl.oy, endX, endY);
        coneGrad.addColorStop(0, fl.dimmed ? 'rgba(255,255,255,0.72)' : 'rgba(255,255,255,1)');
        coneGrad.addColorStop(0.52, fl.dimmed ? 'rgba(255,255,255,0.34)' : 'rgba(255,255,255,0.9)');
        coneGrad.addColorStop(0.84, 'rgba(255,255,255,0.36)');
        coneGrad.addColorStop(1, 'rgba(255,255,255,0)');

        lctx.fillStyle = coneGrad;
        lctx.beginPath();
        lctx.moveTo(fl.ox, fl.oy);
        lctx.arc(fl.ox, fl.oy, fl.range, fl.angle - fl.spread, fl.angle + fl.spread);
        lctx.closePath();
        lctx.fill();

        const penGrad = lctx.createRadialGradient(fl.ox, fl.oy, 6, fl.ox, fl.oy, fl.range * 0.65);
        penGrad.addColorStop(0, 'rgba(255,255,255,0.42)');
        penGrad.addColorStop(1, 'rgba(255,255,255,0)');
        lctx.fillStyle = penGrad;
        lctx.beginPath();
        lctx.moveTo(fl.ox, fl.oy);
        lctx.arc(fl.ox, fl.oy, fl.range * 0.65, fl.angle - fl.spread * 1.35, fl.angle + fl.spread * 1.35);
        lctx.closePath();
        lctx.fill();
      }
    };

    drawPlayerMaskAndBeam(this.player);
    if (this.remoteRender && this.coopPartnerConnected) {
      drawPlayerMaskAndBeam({ ...this.remoteRender, inShadowZone: this.remoteRender.hiddenInShadow });
    }

    // Faint Relic shimmer & Exit beacon
    for (const r of this.level.relics) {
      if (r.collected) continue;
      const rx = r.x - this.camX + shakeX;
      const ry = r.y - 14 - this.camY + shakeY;
      if (rx < -40 || rx > vw + 40) continue;
      const rg = lctx.createRadialGradient(rx, ry, 2, rx, ry, 28);
      rg.addColorStop(0, 'rgba(255,255,255,0.55)');
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = rg;
      lctx.beginPath();
      lctx.arc(rx, ry, 28, 0, Math.PI * 2);
      lctx.fill();
    }

    const ex = this.level.exitX - this.camX + shakeX;
    const ey = this.level.exitY - 80 - this.camY + shakeY;
    if (ex > -240 && ex < vw + 240) {
      const eg = lctx.createRadialGradient(ex, ey, 12, ex, ey, 185);
      eg.addColorStop(0, 'rgba(255,255,255,0.88)');
      eg.addColorStop(0.5, 'rgba(255,255,255,0.32)');
      eg.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = eg;
      lctx.beginPath();
      lctx.arc(ex, ey, 185, 0, Math.PI * 2);
      lctx.fill();
    }

    // Diffused silver-white moonlight shafts piercing the pitch darkness mask (zero muddy gray fog)
    for (const s of this.level.lightShafts) {
      const sx = s.x - this.camX + shakeX;
      if (sx + s.width + 240 < 0 || sx - 240 > vw) continue;
      const dx = Math.tan(s.angle) * vh;
      const topPeak = Math.min(0.84, s.intensity * 5.6);
      const midPeak = Math.min(0.56, s.intensity * 3.8);
      const sg = lctx.createLinearGradient(sx, 0, sx + dx, vh);
      sg.addColorStop(0, `rgba(255,255,255,${topPeak})`);
      sg.addColorStop(0.62, `rgba(255,255,255,${midPeak})`);
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = sg;
      lctx.beginPath();
      lctx.moveTo(sx - 24, -20);
      lctx.lineTo(sx + s.width + 24, -20);
      lctx.lineTo(sx + s.width + dx + 36, vh + 20);
      lctx.lineTo(sx + dx - 36, vh + 20);
      lctx.closePath();
      lctx.fill();
    }

    // Subtle underground shelter shaft + interior alcove glow so bunkers/cellars/graves are legible
    for (const sh of this.level.shadows) {
      if (!sh.isUnderground) continue;
      const ux = sh.x + 22 - this.camX + shakeX;
      const uy = sh.y - (sh.depth || 62) + 4 - this.camY + shakeY;
      if (ux < -80 || ux > vw + 80) continue;
      const ug = lctx.createRadialGradient(ux, uy, 2, ux, uy, 52);
      ug.addColorStop(0, 'rgba(255,255,255,0.38)');
      ug.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = ug;
      lctx.beginPath();
      lctx.arc(ux, uy, 52, 0, Math.PI * 2);
      lctx.fill();

      const chamberX = sh.x + sh.w * 0.58 - this.camX + shakeX;
      const chamberY = sh.y - (sh.depth || 62) * 0.48 - this.camY + shakeY;
      const cg = lctx.createRadialGradient(chamberX, chamberY, 2, chamberX, chamberY, 44);
      cg.addColorStop(0, 'rgba(255,255,255,0.22)');
      cg.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = cg;
      lctx.beginPath();
      lctx.arc(chamberX, chamberY, 44, 0, Math.PI * 2);
      lctx.fill();
    }

    for (const pool of this.level.electricPools) {
      if (!pool.isLive || pool.disabled) continue;
      const px = pool.x + pool.w * 0.5 - this.camX + shakeX;
      const py = pool.y - this.camY + shakeY;
      if (px < -150 || px > vw + 150) continue;
      const pg = lctx.createRadialGradient(px, py, 4, px, py, 95);
      pg.addColorStop(0, 'rgba(255,255,255,0.55)');
      pg.addColorStop(1, 'rgba(255,255,255,0)');
      lctx.fillStyle = pg;
      lctx.beginPath();
      lctx.arc(px, py, 95, 0, Math.PI * 2);
      lctx.fill();
    }

    lctx.restore();

    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.lightCanvas, 0, 0, this.canvas.width, this.canvas.height);
    ctx.restore();
  }

  private renderFlashlightBeamOverlay(
    ctx: CanvasRenderingContext2D,
    shakeX: number,
    shakeY: number
  ): void {
    const beams = [this.getFlashlightOriginAndAngle(shakeX, shakeY)];
    if (this.remoteRender && this.coopPartnerConnected) {
      beams.push(
        this.getFlashlightOriginAndAngle(shakeX, shakeY, {
          ...this.remoteRender,
          inShadowZone: this.remoteRender.hiddenInShadow,
        })
      );
    }

    for (const fl of beams) {
      if (!fl.active) continue;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      const endX = fl.ox + Math.cos(fl.angle) * fl.range;
      const endY = fl.oy + Math.sin(fl.angle) * fl.range;
      const beam = ctx.createLinearGradient(fl.ox, fl.oy, endX, endY);
      beam.addColorStop(0, fl.dimmed ? 'rgba(235, 244, 255, 0.14)' : 'rgba(242, 248, 255, 0.24)');
      beam.addColorStop(0.35, fl.dimmed ? 'rgba(220, 232, 248, 0.05)' : 'rgba(215, 228, 245, 0.11)');
      beam.addColorStop(1, 'rgba(200, 215, 235, 0)');

      ctx.fillStyle = beam;
      ctx.beginPath();
      ctx.moveTo(fl.ox, fl.oy);
      ctx.arc(fl.ox, fl.oy, fl.range, fl.angle - fl.spread * 0.72, fl.angle + fl.spread * 0.72);
      ctx.closePath();
      ctx.fill();

      // Bright hot bulb flare right at flashlight lens
      const lens = ctx.createRadialGradient(fl.ox, fl.oy, 0.5, fl.ox, fl.oy, 18);
      lens.addColorStop(0, 'rgba(255, 255, 255, 0.75)');
      lens.addColorStop(0.4, 'rgba(225, 238, 255, 0.24)');
      lens.addColorStop(1, 'rgba(225, 238, 255, 0)');
      ctx.fillStyle = lens;
      ctx.beginPath();
      ctx.arc(fl.ox, fl.oy, 18, 0, Math.PI * 2);
      ctx.fill();

      ctx.restore();
    }
  }

  private renderEyeLightsThroughDarkness(
    ctx: CanvasRenderingContext2D,
    eyeLights: EyeLightSource[]
  ): void {
    if (eyeLights.length === 0) return;
    const isLight = this.lightingMode === 'light';

    for (const eye of eyeLights) {
      if (isLight && !eye.isPlayer) continue;
      ctx.save();
      const baseAlpha = eye.isBackground ? 0.52 * eye.intensity : 0.96 * eye.intensity;

      if (!isLight) {
        // Eerie ocular halo piercing the pitch darkness
        const glow = ctx.createRadialGradient(
          eye.screenX,
          eye.screenY,
          Math.max(0.5, eye.radius * 0.4),
          eye.screenX,
          eye.screenY,
          eye.glowRadius
        );
        glow.addColorStop(0, eye.color);
        glow.addColorStop(0.3, `rgba(255, 235, 235, ${baseAlpha * 0.35})`);
        glow.addColorStop(1, 'rgba(0, 0, 0, 0)');

        ctx.globalAlpha = eye.isBackground ? 0.42 : 0.72;
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.arc(eye.screenX, eye.screenY, eye.glowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Piercing sclera/iris core
      ctx.globalAlpha = baseAlpha;
      ctx.fillStyle = eye.color;
      ctx.translate(eye.screenX, eye.screenY);
      ctx.rotate(eye.angle);
      ctx.beginPath();
      ctx.ellipse(0, 0, eye.radius * (eye.slit ? 1.25 : 1), eye.radius, 0, 0, Math.PI * 2);
      ctx.fill();

      // Razor predatory vertical slit pupil on foreground monsters
      if (eye.slit && !eye.isBackground && eye.radius >= 2.6) {
        ctx.fillStyle = '#020203';
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(0.7, eye.radius * 0.24), eye.radius * 0.78, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  private renderCollectiblesAndRocks(ctx: CanvasRenderingContext2D): void {
    const pulse = 0.72 + Math.sin(this.worldTime * 4) * 0.28;
    const isLight = this.lightingMode === 'light';

    // Level relics / golden coins
    for (const r of this.level.relics) {
      if (r.collected) continue;
      this.drawRelicOrb(ctx, r.x, r.y - 15, pulse, false, r.amount);
    }

    // Death-dropped relic piles on this level
    const dropped = this.droppedRelicsByLevel.get(this.currentLevelNumber);
    if (dropped) {
      for (const dr of dropped) {
        if (dr.collected) continue;
        this.drawRelicOrb(ctx, dr.x, dr.y - 15, pulse, true, dr.amount);
      }
    }

    // Rocks & throwing only exist in Dark Mode
    if (isLight) return;

    // Faceted weathered ground throwable rocks
    for (const rock of this.level.rocks) {
      if (rock.collected) continue;
      ctx.save();
      // Ground contact shadow
      ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
      ctx.beginPath();
      ctx.ellipse(rock.x, rock.y + 1, 10, 3, 0, 0, Math.PI * 2);
      ctx.fill();

      const rockGrad = ctx.createLinearGradient(rock.x - 8, rock.y - 13, rock.x + 8, rock.y);
      rockGrad.addColorStop(0, '#4e5664');
      rockGrad.addColorStop(0.45, '#252a33');
      rockGrad.addColorStop(1, '#090a0d');
      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = 'rgba(220, 230, 245, 0.72)';
      ctx.lineWidth = 1.15;
      ctx.beginPath();
      ctx.moveTo(rock.x - 9, rock.y);
      ctx.lineTo(rock.x - 7, rock.y - 8);
      ctx.lineTo(rock.x - 1, rock.y - 13);
      ctx.lineTo(rock.x + 6, rock.y - 10);
      ctx.lineTo(rock.x + 9, rock.y - 4);
      ctx.lineTo(rock.x + 7, rock.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Specular stone facet ridge
      ctx.strokeStyle = 'rgba(235, 242, 255, 0.42)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(rock.x - 1, rock.y - 13);
      ctx.lineTo(rock.x + 1, rock.y - 6);
      ctx.lineTo(rock.x + 7, rock.y - 3);
      ctx.stroke();
      ctx.restore();
    }

    // Active thrown rocks in flight with spin & motion trail
    for (const tr of this.thrownRocks) {
      ctx.save();
      ctx.strokeStyle = 'rgba(225, 234, 248, 0.32)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(tr.x, tr.y);
      ctx.lineTo(tr.x - tr.vx * 0.032, tr.y - tr.vy * 0.032);
      ctx.stroke();

      const rg = ctx.createRadialGradient(tr.x - 1.5, tr.y - 1.5, 0.5, tr.x, tr.y, 5.5);
      rg.addColorStop(0, '#ffffff');
      rg.addColorStop(0.55, '#9ba6b8');
      rg.addColorStop(1, '#1d222b');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(tr.x, tr.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Sound distraction ripples
    for (const rip of this.soundRipples) {
      ctx.save();
      ctx.strokeStyle = `rgba(235, 242, 255, ${rip.alpha * 0.7})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(rip.x, rip.y, rip.radius, rip.radius * 0.42, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  private drawRelicOrb(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    pulse: number,
    isDropped: boolean,
    amount: number
  ): void {
    const floatY = y + Math.sin(this.worldTime * 2.8) * 3.5;

    if (this.lightingMode === 'light') {
      // Spinning shiny Gold Coin in Light Mode
      const spinW = 0.42 + 0.58 * Math.abs(Math.cos(this.worldTime * 3.1 + x * 0.03));
      const rx = 9.5 * spinW;
      const ry = 9.5;
      const glowR = isDropped ? 32 : 24;
      const glow = ctx.createRadialGradient(x, floatY, 2, x, floatY, glowR);
      glow.addColorStop(0, `rgba(253, 224, 71, ${0.7 * pulse})`);
      glow.addColorStop(0.5, `rgba(245, 158, 11, ${0.24 * pulse})`);
      glow.addColorStop(1, 'rgba(245, 158, 11, 0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(x, floatY, glowR, 0, Math.PI * 2);
      ctx.fill();

      // Coin rim depth
      ctx.fillStyle = '#b45309';
      ctx.beginPath();
      ctx.ellipse(x + 1.4, floatY + 0.6, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();

      // Main gold face
      const coinGrad = ctx.createLinearGradient(x - rx, floatY - ry, x + rx, floatY + ry);
      coinGrad.addColorStop(0, '#fef08a');
      coinGrad.addColorStop(0.5, '#facc15');
      coinGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = coinGrad;
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.ellipse(x, floatY, rx, ry, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Embossed inner ring & mint vertical glint
      if (spinW > 0.35) {
        ctx.strokeStyle = 'rgba(254, 249, 195, 0.9)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.ellipse(x, floatY, rx * 0.64, ry * 0.64, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#92400e';
        ctx.fillRect(x - 1 * spinW, floatY - 4, 2 * spinW, 8);
      }

      if (isDropped && amount > 1) {
        ctx.fillStyle = '#78350f';
        ctx.font = 'bold 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`x${amount}`, x, floatY - 15);
      }
      return;
    }

    const glowR = isDropped ? 36 : 28;
    const glow = ctx.createRadialGradient(x, floatY, 2, x, floatY, glowR);
    glow.addColorStop(0, `rgba(255, 255, 255, ${0.82 * pulse})`);
    glow.addColorStop(0.45, `rgba(210, 226, 248, ${0.3 * pulse})`);
    glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(x, floatY, glowR, 0, Math.PI * 2);
    ctx.fill();

    // Faceted crystalline relic shard
    const shardGrad = ctx.createLinearGradient(x - 7, floatY - 10, x + 7, floatY + 10);
    shardGrad.addColorStop(0, '#ffffff');
    shardGrad.addColorStop(0.5, '#d5e2f5');
    shardGrad.addColorStop(1, '#6f7e94');
    ctx.fillStyle = shardGrad;
    ctx.beginPath();
    ctx.moveTo(x, floatY - 10);
    ctx.lineTo(x + 7, floatY - 1);
    ctx.lineTo(x + 4, floatY + 7);
    ctx.lineTo(x, floatY + 11);
    ctx.lineTo(x - 6.5, floatY + 1);
    ctx.closePath();
    ctx.fill();

    // Internal crystalline facet line
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(x, floatY - 10);
    ctx.lineTo(x + 1, floatY + 1);
    ctx.lineTo(x + 7, floatY - 1);
    ctx.moveTo(x + 1, floatY + 1);
    ctx.lineTo(x, floatY + 11);
    ctx.stroke();

    if (isDropped && amount > 1) {
      ctx.fillStyle = 'rgba(255,255,255,0.88)';
      ctx.font = '11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`x${amount}`, x, floatY - 16);
    }
  }

  private renderDimensionStructures(
    ctx: CanvasRenderingContext2D,
    layer: 'far' | 'mid' | 'near',
    factor: number,
    vw: number,
    color: string,
    alpha: number,
    screenVh = VIRTUAL_HEIGHT
  ): void {
    const dimId = this.level.dimension.id;
    const defaultMotif: BackgroundMotif =
      dimId === 'industrial_ruins'
        ? 'cranes'
        : dimId === 'spider_caverns'
          ? 'stalactites'
          : dimId === 'underwater_abyss'
            ? 'ribs'
            : dimId === 'shattered_catacombs'
              ? 'cathedral'
              : dimId === 'eldritch_spire' || dimId === 'nightmare_realm'
                ? 'spires'
                : 'trees';

    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    const offsetX = this.camX * factor;

    // Distant shifting ridge silhouette behind far layer
    if (layer === 'far') {
      ctx.beginPath();
      ctx.moveTo(0, screenVh + 40);
      for (let x = 0; x <= vw + 60; x += 60) {
        const ridge =
          450 +
          Math.sin((x + offsetX * 0.6 + this.worldTime * 8) * 0.008) * 42 +
          Math.cos((x + offsetX * 0.9) * 0.021) * 24;
        ctx.lineTo(x, ridge);
      }
      ctx.lineTo(vw, screenVh + 40);
      ctx.closePath();
      ctx.fill();
    }

    for (const s of this.level.structures) {
      if (s.layer !== layer) continue;
      const sx = s.x - offsetX;
      if (sx < -280 || sx > vw + 280) continue;

      const motif = s.motif || defaultMotif;
      const baseW = layer === 'far' ? s.width * 0.85 : layer === 'mid' ? s.width : s.width * 1.6;
      const topY = s.y - s.height;
      const rimAlpha = layer === 'far' ? 0.14 : layer === 'mid' ? 0.22 : 0.1;
      const rimEdge = `rgba(210, 224, 242, ${rimAlpha})`;
      const windGust =
        Math.sin(this.worldTime * 1.15 + s.seed * 11 + s.x * 0.002) * 0.65 +
        Math.sin(this.worldTime * 2.45 + s.seed * 5) * 0.35;

      if (motif === 'cranes') {
        ctx.fillStyle = color;
        ctx.fillRect(sx - baseW * 0.36, topY, baseW * 0.72, VIRTUAL_HEIGHT + 80 - topY);
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(sx - baseW * 0.36, topY, baseW * 0.72, VIRTUAL_HEIGHT + 80 - topY);

        ctx.strokeStyle = color;
        ctx.lineWidth = layer === 'far' ? 2 : 3.6;
        for (let y = topY + 28; y < s.y; y += 44) {
          ctx.beginPath();
          ctx.moveTo(sx - baseW * 0.45, y);
          ctx.lineTo(sx + baseW * 0.65, y + 26);
          ctx.moveTo(sx + baseW * 0.45, y);
          ctx.lineTo(sx - baseW * 0.45, y + 26);
          ctx.stroke();
        }
        const boomDir = s.seed > 0.5 ? 1 : -1;
        const boomEndX = sx + boomDir * (74 + s.seed * 68);
        const boomEndY = topY - 20 + windGust * 1.5;
        ctx.beginPath();
        ctx.moveTo(sx, topY + 14);
        ctx.lineTo(boomEndX, boomEndY);
        ctx.stroke();
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(sx, topY - 14);
        ctx.lineTo(boomEndX, boomEndY);
        ctx.stroke();
        const hookSway = Math.sin(this.worldTime * 1.4 + s.seed * 10) * 7 + windGust * 3.5;
        ctx.beginPath();
        ctx.moveTo(boomEndX, boomEndY);
        ctx.quadraticCurveTo(boomEndX + hookSway * 0.4, boomEndY + 38, boomEndX + hookSway, boomEndY + 82);
        ctx.stroke();
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(boomEndX + hookSway, boomEndY + 84, 4.5, 0, Math.PI * 2);
        ctx.fill();
      } else if (motif === 'cages') {
        const sway =
          Math.sin(this.worldTime * 1.15 + s.seed * 12) * (layer === 'far' ? 4 : 9) + windGust * 3.5;
        const cx = sx + sway;
        const cageY = 120 + s.seed * 180;
        const cw = Math.max(20, baseW * 1.1);
        const ch = 48 + s.seed * 24;
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = layer === 'far' ? 1.5 : 2.2;
        ctx.beginPath();
        ctx.moveTo(sx, -20);
        ctx.quadraticCurveTo(sx + sway * 0.4, cageY * 0.5, cx, cageY);
        ctx.stroke();
        ctx.save();
        ctx.translate(cx, cageY);
        ctx.rotate(sway * 0.008);
        ctx.fillStyle = 'rgba(2, 3, 4, 0.72)';
        ctx.fillRect(-cw * 0.5, 0, cw, ch);
        ctx.strokeStyle = color;
        ctx.lineWidth = layer === 'far' ? 2 : 3;
        ctx.strokeRect(-cw * 0.5, 0, cw, ch);
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1;
        ctx.strokeRect(-cw * 0.5, 0, cw, ch);
        for (let b = -1; b <= 1; b++) {
          ctx.beginPath();
          ctx.moveTo(b * cw * 0.25, 0);
          ctx.lineTo(b * cw * 0.25, ch);
          ctx.stroke();
        }
        ctx.fillStyle = rimEdge;
        ctx.beginPath();
        ctx.arc(0, ch * 0.62, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        ctx.fillStyle = color;
      } else if (motif === 'monoliths') {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx - baseW * 0.72, VIRTUAL_HEIGHT + 80);
        ctx.lineTo(sx - baseW * 0.55, topY + 32);
        ctx.lineTo(sx - baseW * 0.1, topY - 12);
        ctx.lineTo(sx + baseW * 0.45, topY + 18);
        ctx.lineTo(sx + baseW * 0.7, VIRTUAL_HEIGHT + 80);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1;
        ctx.stroke();
        if (layer !== 'near') {
          ctx.strokeStyle = 'rgba(215, 228, 246, 0.24)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(sx, topY + 35);
          ctx.lineTo(sx - 6, topY + 75);
          ctx.lineTo(sx + 6, topY + 112);
          ctx.lineTo(sx - 3, topY + 152);
          ctx.stroke();
        }
        ctx.fillStyle = color;
      } else if (motif === 'ribs') {
        const sway = Math.sin(this.worldTime * 0.8 + s.seed * 8) * 14 + windGust * 3;
        const ribDir = s.seed > 0.5 ? 1 : -1;
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(6, baseW * 0.48);
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(sx, VIRTUAL_HEIGHT + 80);
        ctx.quadraticCurveTo(sx + ribDir * (65 + sway), topY + s.height * 0.45, sx - ribDir * 16, topY + 20);
        ctx.stroke();
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(sx + ribDir * 3, VIRTUAL_HEIGHT + 80);
        ctx.quadraticCurveTo(sx + ribDir * (69 + sway), topY + s.height * 0.45, sx - ribDir * 14, topY + 20);
        ctx.stroke();
      } else if (motif === 'stalactites') {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx - baseW * 0.85, -20);
        ctx.lineTo(sx - baseW * 0.2, s.height * 0.36);
        ctx.lineTo(sx, s.height * 0.6);
        ctx.lineTo(sx + baseW * 0.25, s.height * 0.32);
        ctx.lineTo(sx + baseW * 0.85, -20);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1;
        ctx.stroke();

        if (layer === 'mid') {
          const webDip = Math.sin(this.worldTime * 1.4 + s.seed * 7) * 6;
          ctx.strokeStyle = 'rgba(205, 218, 238, 0.22)';
          ctx.lineWidth = 1.1;
          ctx.beginPath();
          ctx.moveTo(sx, s.height * 0.44);
          ctx.quadraticCurveTo(sx + 72, s.height * 0.62 + webDip, sx + 144, s.height * 0.4);
          ctx.stroke();
        }
        ctx.fillStyle = color;
      } else if (motif === 'cathedral') {
        const archW = Math.max(28, baseW * 1.45);
        ctx.fillStyle = color;
        ctx.fillRect(sx - archW * 0.5, topY + 45, archW * 0.28, VIRTUAL_HEIGHT + 80 - topY);
        ctx.fillRect(sx + archW * 0.22, topY + 45, archW * 0.28, VIRTUAL_HEIGHT + 80 - topY);
        ctx.beginPath();
        ctx.moveTo(sx - archW * 0.55, topY + 55);
        ctx.lineTo(sx, topY - 32);
        ctx.lineTo(sx + archW * 0.55, topY + 55);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1.1;
        ctx.strokeRect(sx - archW * 0.5, topY + 45, archW * 0.28, VIRTUAL_HEIGHT + 40 - topY);
        ctx.beginPath();
        ctx.arc(sx, topY + 26, Math.max(6, archW * 0.16), 0, Math.PI * 2);
        ctx.stroke();
      } else if (motif === 'spires') {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx - baseW * 0.6, VIRTUAL_HEIGHT + 80);
        ctx.lineTo(sx - baseW * 0.3, topY + 42);
        ctx.lineTo(sx + windGust * 2, topY - 30);
        ctx.lineTo(sx + baseW * 0.3, topY + 42);
        ctx.lineTo(sx + baseW * 0.6, VIRTUAL_HEIGHT + 80);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = rimEdge;
        ctx.lineWidth = 1;
        ctx.stroke();
        const shardX = sx + windGust * 4;
        const shardY = topY - 52 + Math.sin(this.worldTime * 1.6 + s.seed * 9) * 8;
        ctx.beginPath();
        ctx.moveTo(shardX, shardY - 18);
        ctx.lineTo(shardX + 8, shardY);
        ctx.lineTo(shardX, shardY + 14);
        ctx.lineTo(shardX - 8, shardY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = color;
      } else {
        // 'trees' - living gnarled deadwood swaying gently in night wind with hanging vines
        const treeSway = windGust * (layer === 'far' ? 4.5 : layer === 'mid' ? 8.5 : 14);
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.moveTo(sx - baseW * 0.56, VIRTUAL_HEIGHT + 80);
        ctx.lineTo(sx - baseW * 0.3, s.y);
        ctx.quadraticCurveTo(sx - baseW * 0.16 + treeSway * 0.35, (s.y + topY) * 0.5, sx - baseW * 0.11 + treeSway, topY);
        ctx.lineTo(sx + baseW * 0.11 + treeSway, topY);
        ctx.quadraticCurveTo(sx + baseW * 0.16 + treeSway * 0.35, (s.y + topY) * 0.5, sx + baseW * 0.3, s.y);
        ctx.lineTo(sx + baseW * 0.56, VIRTUAL_HEIGHT + 80);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = color;
        ctx.lineWidth = layer === 'far' ? 2.5 : layer === 'mid' ? 4.5 : 8;
        ctx.lineCap = 'round';
        const bCount = layer === 'far' ? 3 : 5;
        for (let b = 0; b < bCount; b++) {
          const tFrac = 0.18 + b * 0.14;
          const dir = (b % 2 === 0 ? 1 : -1) * (s.seed > 0.5 ? 1 : -1);
          const bx = sx + treeSway * (1 - tFrac * 0.7);
          const by = topY + s.height * tFrac;
          const bLen = (34 + s.seed * 48) * (layer === 'near' ? 1.45 : 1);
          const bTipSway = Math.sin(this.worldTime * 2.3 + b * 1.7 + s.seed * 9) * (layer === 'far' ? 3 : 7) + treeSway * 0.4;
          ctx.beginPath();
          ctx.moveTo(bx, by);
          ctx.quadraticCurveTo(
            bx + dir * bLen * 0.5 + bTipSway * 0.4,
            by - 12,
            bx + dir * bLen + bTipSway,
            by - 22 + b * 4 + bTipSway * 0.25
          );
          ctx.stroke();

          // Twig forks swaying with wind
          ctx.lineWidth = layer === 'far' ? 1.2 : 2;
          ctx.beginPath();
          ctx.moveTo(bx + dir * bLen * 0.55 + bTipSway * 0.4, by - 10);
          ctx.lineTo(bx + dir * bLen * 0.8 + bTipSway * 1.1, by - 28 + bTipSway * 0.3);
          ctx.stroke();

          // Hanging swaying moss / vines on mid & near trees
          if (layer !== 'far' && b % 2 === 0) {
            const vineX = bx + dir * bLen * 0.65 + bTipSway * 0.6;
            const vineY = by - 12;
            const vineLen = 22 + ((b * 13 + s.seed * 30) % 28);
            const vineSway = Math.sin(this.worldTime * 2.6 + b + s.seed * 12) * 7 + windGust * 4;
            ctx.strokeStyle = rimEdge;
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.moveTo(vineX, vineY);
            ctx.quadraticCurveTo(vineX + vineSway * 0.5, vineY + vineLen * 0.55, vineX + vineSway, vineY + vineLen);
            ctx.stroke();
            ctx.strokeStyle = color;
          }
          ctx.lineWidth = layer === 'far' ? 2.5 : layer === 'mid' ? 4.5 : 8;
        }
      }
    }

    // Living drifting nocturnal mist ribbons in mid-ground
    if (layer === 'mid') {
      ctx.fillStyle = 'rgba(180, 198, 222, 0.04)';
      for (let m = 0; m < 4; m++) {
        const mx = ((m * 420 - offsetX * 0.35 + this.worldTime * (14 + m * 4)) % (vw + 500)) - 250;
        const my = 520 + Math.sin(this.worldTime * 0.55 + m * 2.1) * 28;
        ctx.beginPath();
        ctx.ellipse(mx, my, 210, 26, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private renderDaylightSkyAndSun(
    ctx: CanvasRenderingContext2D,
    vw: number,
    vh: number
  ): void {
    const themeIdx = (this.currentLevelNumber - 1) % 6;
    const skyPalettes = [
      { top: '#4a90d9', mid: '#8ec7f0', bot: '#d9effa', sun: '#fff9d6' }, // Crisp Alpine Azure
      { top: '#5386c9', mid: '#a8d1ec', bot: '#fce9c8', sun: '#fff4ba' }, // Golden Morning Meadow
      { top: '#3c7ec2', mid: '#84c2e6', bot: '#cce8db', sun: '#fffbe0' }, // Emerald Forest Noon
      { top: '#5882c2', mid: '#9bc5e8', bot: '#f5e2c6', sun: '#fff3c4' }, // Lakeside Village Day
      { top: '#356db3', mid: '#78b5e3', bot: '#dceef8', sun: '#ffffff' }, // High Peak Cobalt
      { top: '#6182c4', mid: '#b7cde8', bot: '#f9dfc2', sun: '#ffefb8' }, // Warm Valley Afternoon
    ];
    const pal = skyPalettes[themeIdx];

    const skyGrad = ctx.createLinearGradient(0, 0, 0, vh);
    skyGrad.addColorStop(0, pal.top);
    skyGrad.addColorStop(0.54, pal.mid);
    skyGrad.addColorStop(1, pal.bot);
    ctx.fillStyle = skyGrad;
    ctx.fillRect(0, 0, vw, vh);

    // Radiant Shining Sun (quyosh charaqlab tursin)
    const sunX = vw * 0.72 - (this.camX * 0.03) % 160;
    const sunY = Math.min(148, vh * 0.2);
    const pulse = 1 + Math.sin(this.worldTime * 1.8) * 0.04;

    const outerGlow = ctx.createRadialGradient(sunX, sunY, 16, sunX, sunY, 210 * pulse);
    outerGlow.addColorStop(0, 'rgba(255, 252, 232, 0.98)');
    outerGlow.addColorStop(0.24, 'rgba(255, 240, 185, 0.56)');
    outerGlow.addColorStop(0.55, 'rgba(255, 228, 158, 0.2)');
    outerGlow.addColorStop(1, 'rgba(255, 228, 158, 0)');
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 210 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Subtle rotating sun rays
    ctx.save();
    ctx.translate(sunX, sunY);
    ctx.rotate(this.worldTime * 0.06);
    for (let r = 0; r < 12; r++) {
      const a = (r / 12) * Math.PI * 2;
      ctx.strokeStyle = 'rgba(255, 250, 220, 0.26)';
      ctx.lineWidth = r % 2 === 0 ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 44, Math.sin(a) * 44);
      ctx.lineTo(Math.cos(a) * (95 + (r % 2) * 32), Math.sin(a) * (95 + (r % 2) * 32));
      ctx.stroke();
    }
    ctx.restore();

    // Bright solar disc
    ctx.fillStyle = pal.sun;
    ctx.beginPath();
    ctx.arc(sunX, sunY, 34, 0, Math.PI * 2);
    ctx.fill();

    // Soft drifting sunlit clouds
    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    for (let c = 0; c < 6; c++) {
      const cx =
        ((c * 290 - this.camX * 0.08 + this.worldTime * (8 + (c % 3) * 3)) % (vw + 380)) - 190;
      const cy = 78 + (c % 3) * 48 + Math.sin(this.worldTime * 0.4 + c) * 5;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 58 + (c % 2) * 22, 16, 0, 0, Math.PI * 2);
      ctx.ellipse(cx - 28, cy + 5, 34, 13, 0, 0, Math.PI * 2);
      ctx.ellipse(cx + 30, cy + 4, 38, 14, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Gliding distant birds across the bright sky
    ctx.strokeStyle = 'rgba(42, 58, 78, 0.55)';
    ctx.lineWidth = 1.6;
    for (let b = 0; b < 5; b++) {
      const bx = ((b * 340 + this.worldTime * (22 + b * 4) - this.camX * 0.12) % (vw + 220)) - 110;
      const by = 115 + (b % 3) * 42 + Math.sin(this.worldTime * 2.2 + b) * 7;
      const flap = Math.sin(this.worldTime * 6.5 + b * 1.9) * 4;
      ctx.beginPath();
      ctx.moveTo(bx - 7, by + flap);
      ctx.quadraticCurveTo(bx - 3, by - 3, bx, by);
      ctx.quadraticCurveTo(bx + 3, by - 3, bx + 7, by + flap);
      ctx.stroke();
    }
  }

  private renderDaylightScenery(
    ctx: CanvasRenderingContext2D,
    layer: 'far' | 'mid' | 'near',
    factor: number,
    vw: number,
    screenVh: number
  ): void {
    const offsetX = this.camX * factor;
    const lvl = this.currentLevelNumber;
    const themeIdx = (lvl - 1) % 6;

    ctx.save();
    if (layer === 'far') {
      // Majestic layered Mountain Ranges (Tog'lar) + snow caps shifting every level!
      const farPeakColor = themeIdx % 2 === 0 ? '#6f8ea8' : '#7b95a8';
      const snowColor = '#f4f8fc';
      ctx.fillStyle = farPeakColor;
      ctx.beginPath();
      ctx.moveTo(0, screenVh + 40);
      const step = 95;
      const startTile = Math.floor((offsetX - 120) / step);
      const endTile = Math.ceil((offsetX + vw + 120) / step);
      const peaks: { x: number; y: number }[] = [];
      for (let t = startTile; t <= endTile; t++) {
        const sx = t * step - offsetX;
        const hVar =
          Math.sin(t * 0.71 + lvl * 1.3) * 95 +
          Math.cos(t * 1.43 + lvl * 0.7) * 52;
        const py = 330 - Math.abs(hVar) * (themeIdx === 0 || themeIdx === 4 ? 1.15 : 0.85);
        peaks.push({ x: sx, y: py });
        ctx.lineTo(sx, py);
      }
      ctx.lineTo(vw + 120, screenVh + 40);
      ctx.closePath();
      ctx.fill();

      // Sunlit snow caps on towering mountain summits
      ctx.fillStyle = snowColor;
      for (let i = 1; i < peaks.length - 1; i++) {
        const p = peaks[i];
        if (p.y < 295) {
          const prev = peaks[i - 1];
          const next = peaks[i + 1];
          const lx = p.x + (prev.x - p.x) * 0.32;
          const ly = p.y + (prev.y - p.y) * 0.32;
          const rx = p.x + (next.x - p.x) * 0.32;
          const ry = p.y + (next.y - p.y) * 0.32;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(rx, ry);
          ctx.lineTo(p.x + 6, p.y + 18);
          ctx.lineTo(p.x - 8, p.y + 15);
          ctx.lineTo(lx, ly);
          ctx.closePath();
          ctx.fill();
        }
      }

      // Secondary rolling green/blue foothills
      ctx.fillStyle = themeIdx === 1 || themeIdx === 5 ? '#6d9472' : '#577d70';
      ctx.beginPath();
      ctx.moveTo(0, screenVh + 40);
      for (let x = -40; x <= vw + 80; x += 48) {
        const wy =
          455 +
          Math.sin((x + offsetX * 0.85 + lvl * 90) * 0.007) * 44 +
          Math.cos((x + offsetX * 1.1) * 0.015) * 20;
        ctx.lineTo(x, wy);
      }
      ctx.lineTo(vw + 80, screenVh + 40);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    if (layer === 'mid') {
      // Rolling midground green valley hills
      ctx.fillStyle = themeIdx === 1 || themeIdx === 5 ? '#4e7348' : '#3d6148';
      ctx.beginPath();
      ctx.moveTo(0, screenVh + 60);
      for (let x = -40; x <= vw + 80; x += 40) {
        const hy =
          535 +
          Math.sin((x + offsetX + lvl * 130) * 0.0065) * 48 +
          Math.cos((x + offsetX * 0.7) * 0.013) * 22;
        ctx.lineTo(x, hy);
      }
      ctx.lineTo(vw + 80, screenVh + 60);
      ctx.closePath();
      ctx.fill();

      // Rotating landscape elements per zone & level: Forests (O'rmonlar), Villages (Qishloqlar), & Mountain Waterfalls (Tog'lar)
      for (const s of this.level.structures) {
        if (s.layer !== 'mid') continue;
        const sx = s.x - offsetX;
        if (sx < -260 || sx > vw + 260) continue;

        const baseY =
          535 +
          Math.sin((sx + offsetX + lvl * 130) * 0.0065) * 48 +
          Math.cos((sx + offsetX * 0.7) * 0.013) * 22;

        // Deterministic blend of forests, villages, and scenic cliffs/waterfalls that shifts every level & zone!
        const zoneKind = Math.floor((Math.max(0, s.x) / 380 + lvl + s.seed * 3) % 4);

        if (zoneKind === 1) {
          // QISHLOQLAR: Village cottage, pitched roof, warm lit windows, chimney smoke, or rotating windmill
          if (s.seed > 0.68) {
            // Wooden Windmill on hill
            const mh = 86 + s.seed * 24;
            ctx.fillStyle = '#38403c';
            ctx.beginPath();
            ctx.moveTo(sx - 18, baseY + 12);
            ctx.lineTo(sx - 9, baseY - mh);
            ctx.lineTo(sx + 9, baseY - mh);
            ctx.lineTo(sx + 18, baseY + 12);
            ctx.closePath();
            ctx.fill();

            ctx.fillStyle = '#5c4132';
            ctx.beginPath();
            ctx.moveTo(sx - 12, baseY - mh);
            ctx.lineTo(sx, baseY - mh - 14);
            ctx.lineTo(sx + 12, baseY - mh);
            ctx.closePath();
            ctx.fill();

            // Rotating sails
            ctx.save();
            ctx.translate(sx, baseY - mh + 6);
            ctx.rotate(this.worldTime * 0.7 + s.seed * 6);
            ctx.strokeStyle = '#d9d3c3';
            ctx.lineWidth = 2.2;
            for (let b = 0; b < 4; b++) {
              ctx.rotate(Math.PI * 0.5);
              ctx.beginPath();
              ctx.moveTo(0, 0);
              ctx.lineTo(0, -34);
              ctx.stroke();
              ctx.fillStyle = 'rgba(245, 240, 224, 0.75)';
              ctx.fillRect(1, -32, 7, 22);
            }
            ctx.restore();
          } else {
            // Cozy Village Cottage with chimney & smoke puffs
            const cw = 44 + s.seed * 26;
            const ch = 28 + s.seed * 12;
            ctx.fillStyle = '#474f4d';
            ctx.fillRect(sx - cw * 0.5, baseY - ch, cw, ch + 12);

            // Pitched roof
            ctx.fillStyle = s.seed > 0.34 ? '#754638' : '#4a5562';
            ctx.beginPath();
            ctx.moveTo(sx - cw * 0.6, baseY - ch);
            ctx.lineTo(sx, baseY - ch - 20);
            ctx.lineTo(sx + cw * 0.6, baseY - ch);
            ctx.closePath();
            ctx.fill();

            // Chimney + gentle drifting smoke
            const chX = sx + cw * 0.24;
            const chY = baseY - ch - 18;
            ctx.fillStyle = '#3b4046';
            ctx.fillRect(chX - 3, chY, 6, 12);
            ctx.fillStyle = 'rgba(245, 248, 252, 0.45)';
            for (let p = 0; p < 3; p++) {
              const drift = ((this.worldTime * 10 + p * 8 + s.seed * 12) % 24);
              ctx.beginPath();
              ctx.arc(chX + Math.sin(this.worldTime + p) * 3 + drift * 0.3, chY - 5 - drift, 3 + drift * 0.14, 0, Math.PI * 2);
              ctx.fill();
            }

            // Warm sunlit cottage windows
            ctx.fillStyle = '#fae19c';
            ctx.fillRect(sx - cw * 0.28, baseY - ch * 0.65, 7, 8);
            ctx.fillRect(sx + cw * 0.12, baseY - ch * 0.65, 7, 8);
          }
        } else if (zoneKind === 2) {
          // TOG'LAR / SHARSHARA: Midground rocky mountain bluff with cascading silver-blue waterfall
          const mh = 125 + s.seed * 80;
          ctx.fillStyle = '#43585c';
          ctx.beginPath();
          ctx.moveTo(sx - 75, screenVh + 40);
          ctx.lineTo(sx - 35, baseY - mh * 0.72);
          ctx.lineTo(sx + 5, baseY - mh);
          ctx.lineTo(sx + 52, baseY - mh * 0.58);
          ctx.lineTo(sx + 92, screenVh + 40);
          ctx.closePath();
          ctx.fill();

          if (s.seed > 0.4) {
            ctx.fillStyle = 'rgba(218, 242, 255, 0.58)';
            const wfW = 8 + s.seed * 5;
            ctx.fillRect(sx - 6, baseY - mh * 0.7, wfW, mh * 0.7 + 90);
          }
        } else {
          // O'RMONLAR: Lush evergreen pine & leafy woodland grove swaying in gentle breeze
          const sway = Math.sin(this.worldTime * 1.4 + s.seed * 8) * 3.5;
          const th = 78 + s.seed * 74;
          // Trunk
          ctx.fillStyle = '#3d2f24';
          ctx.fillRect(sx - 3, baseY - th * 0.4, 6, th * 0.4 + 24);

          if (s.seed > 0.46) {
            // Layered alpine pine silhouette
            for (let tier = 0; tier < 3; tier++) {
              const tw = (28 - tier * 6) * (0.9 + s.seed * 0.35);
              const ty = baseY - th * (0.28 + tier * 0.24);
              ctx.fillStyle = tier === 2 ? '#3b6647' : '#2d5239';
              ctx.beginPath();
              ctx.moveTo(sx + sway * (tier * 0.35), ty - th * 0.36);
              ctx.lineTo(sx + tw + sway * (tier * 0.2), ty);
              ctx.lineTo(sx - tw + sway * (tier * 0.2), ty);
              ctx.closePath();
              ctx.fill();
            }
          } else {
            // Lush deciduous leafy canopy
            ctx.fillStyle = '#36613e';
            ctx.beginPath();
            ctx.arc(sx + sway, baseY - th * 0.62, 24 + s.seed * 12, 0, Math.PI * 2);
            ctx.arc(sx - 16 + sway * 0.7, baseY - th * 0.48, 17 + s.seed * 8, 0, Math.PI * 2);
            ctx.arc(sx + 16 + sway * 0.7, baseY - th * 0.5, 18 + s.seed * 8, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      }
      ctx.restore();
      return;
    }

    // layer === 'near': gentle sunlit foreground grass tufts at very bottom edges (never obscuring gameplay)
    ctx.fillStyle = '#253d28';
    for (let x = -40; x <= vw + 80; x += 28) {
      const worldSample = Math.floor(x + offsetX);
      const sway = Math.sin(this.worldTime * 2.2 + worldSample * 0.03) * 4;
      const gh = 16 + (Math.abs(worldSample * 13) % 18);
      ctx.beginPath();
      ctx.moveTo(x - 4, screenVh + 6);
      ctx.lineTo(x + sway, screenVh - gh);
      ctx.lineTo(x + 4, screenVh + 6);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private renderWeatherMotes(ctx: CanvasRenderingContext2D): void {
    const pType = this.level.dimension.particleType;
    const isLight = this.lightingMode === 'light';
    for (const m of this.dustMotes) {
      if (isLight) {
        ctx.fillStyle = `rgba(255, 248, 212, ${m.alpha * 0.85})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * 1.15, 0, Math.PI * 2);
        ctx.fill();
      } else if (pType === 'bubbles') {
        ctx.strokeStyle = `rgba(210, 228, 244, ${m.alpha * 0.9})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius * 1.4, 0, Math.PI * 2);
        ctx.stroke();
      } else if (pType === 'static') {
        ctx.fillStyle = `rgba(235, 240, 248, ${m.alpha * 0.8})`;
        ctx.fillRect(m.x, m.y, m.radius * 2.2, 1.1);
      } else {
        ctx.fillStyle = `rgba(225, 232, 242, ${m.alpha})`;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private renderBackgroundGiants(
    ctx: CanvasRenderingContext2D,
    vw: number,
    rc: MonsterRenderContext
  ): void {
    for (const g of this.level.backgroundGiants) {
      const sx = g.x - this.camX * g.parallax;
      if (sx < -420 || sx > vw + 420) continue;
      renderUltraRealisticBackgroundGiant(ctx, g, sx, rc);
    }
  }

  private renderShadowSpots(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    const rim = isLight ? '#fef3c7' : this.level.realm.rimColor;
    for (const sh of this.level.shadows) {
      if (sh.x + sh.w < this.camX - 180 || sh.x > this.camX + vw + 180) continue;
      ctx.save();
      ctx.fillStyle = isLight ? '#78350f' : '#050608';
      ctx.strokeStyle = isLight ? '#fef3c7' : 'rgba(215, 225, 240, 0.36)';
      ctx.lineWidth = 1.25;

      if (sh.isUnderground) {
        const depth = sh.depth || 62;
        const surfY = sh.y - depth;

        // Recessed layered underground chamber with damp earth / warm cellar shading
        const ugGrad = ctx.createLinearGradient(sh.x, surfY, sh.x, sh.y);
        if (isLight) {
          ugGrad.addColorStop(0, '#78350f');
          ugGrad.addColorStop(0.5, '#57280a');
          ugGrad.addColorStop(1, '#3b1806');
        } else {
          ugGrad.addColorStop(0, '#07090d');
          ugGrad.addColorStop(0.5, '#030406');
          ugGrad.addColorStop(1, '#010102');
        }
        ctx.fillStyle = ugGrad;
        ctx.fillRect(sh.x, surfY, sh.w, depth);

        ctx.strokeStyle = isLight ? 'rgba(253, 230, 138, 0.25)' : 'rgba(180, 195, 215, 0.16)';
        ctx.lineWidth = 1;
        for (let sy = surfY + 14; sy < sh.y - 8; sy += 16) {
          ctx.beginPath();
          ctx.moveTo(sh.x, sy);
          ctx.lineTo(sh.x + 8, sy + 2);
          ctx.moveTo(sh.x + sh.w - 10, sy - 3);
          ctx.lineTo(sh.x + sh.w, sy);
          ctx.stroke();
        }

        ctx.strokeStyle = isLight ? '#d97706' : 'rgba(205, 218, 236, 0.38)';
        ctx.lineWidth = 1.3;
        ctx.beginPath();
        ctx.moveTo(sh.x, surfY);
        ctx.lineTo(sh.x, sh.y);
        ctx.lineTo(sh.x + sh.w, sh.y);
        ctx.lineTo(sh.x + sh.w, surfY);
        ctx.stroke();

        ctx.strokeStyle = isLight ? '#fbbf24' : 'rgba(210, 220, 236, 0.45)';
        ctx.lineWidth = 1.7;
        for (let ry = surfY + 12; ry < sh.y - 6; ry += 14) {
          ctx.beginPath();
          ctx.moveTo(sh.x + 6, ry);
          ctx.lineTo(sh.x + 22, ry);
          ctx.stroke();
        }

        if (sh.style === 'dugout') {
          const woodGrad = ctx.createLinearGradient(sh.x + 42, surfY - 6, sh.x + 42, surfY + 8);
          woodGrad.addColorStop(0, isLight ? '#d97706' : '#1e222a');
          woodGrad.addColorStop(1, isLight ? '#92400e' : '#07080b');
          ctx.fillStyle = woodGrad;
          ctx.fillRect(sh.x + 42, surfY - 5, sh.w - 40, 12);
          ctx.strokeRect(sh.x + 42, surfY - 5, sh.w - 40, 12);
          ctx.fillRect(sh.x + sh.w - 10, surfY + 5, 6, depth - 5);
          ctx.fillStyle = isLight ? '#fef3c7' : 'rgba(230, 238, 248, 0.5)';
          ctx.fillRect(sh.x + 46, surfY - 1, 2, 2);
          ctx.fillRect(sh.x + sh.w - 14, surfY - 1, 2, 2);
        } else if (sh.style === 'crypt') {
          const stGrad = ctx.createLinearGradient(sh.x + 42, surfY - 4, sh.x + 42, surfY + 8);
          stGrad.addColorStop(0, isLight ? '#0d9488' : '#222732');
          stGrad.addColorStop(1, isLight ? '#115e59' : '#08090d');
          ctx.fillStyle = stGrad;
          ctx.fillRect(sh.x + 42, surfY - 4, sh.w - 40, 11);
          ctx.strokeStyle = isLight ? '#99f6e4' : 'rgba(220, 230, 245, 0.42)';
          ctx.strokeRect(sh.x + 42, surfY - 4, sh.w - 40, 11);
          if (!isLight) {
            ctx.fillStyle = 'rgba(210, 218, 230, 0.28)';
            ctx.beginPath();
            ctx.arc(sh.x + sh.w - 14, sh.y - 26, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.fillStyle = isLight ? '#b45309' : '#14171f';
          ctx.fillRect(sh.x + 42, surfY - 4, sh.w - 40, 10);
          ctx.strokeRect(sh.x + 42, surfY - 4, sh.w - 40, 10);
          ctx.save();
          ctx.translate(sh.x + sh.w - 14, surfY - 4);
          ctx.rotate(isLight ? 0 : 0.14);
          const tombGrad = ctx.createLinearGradient(-7, -28, 7, 0);
          tombGrad.addColorStop(0, isLight ? '#e7e5e4' : '#282e3a');
          tombGrad.addColorStop(1, isLight ? '#a8a29e' : '#0a0c10');
          ctx.fillStyle = tombGrad;
          ctx.beginPath();
          ctx.moveTo(-8, 0);
          ctx.lineTo(-8, -22);
          ctx.arc(0, -22, 8, Math.PI, 0);
          ctx.lineTo(8, 0);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }

        ctx.restore();
        continue;
      }

      if (sh.style === 'hollow') {
        const logGrad = ctx.createLinearGradient(sh.x, sh.y - sh.h, sh.x, sh.y);
        if (isLight) {
          logGrad.addColorStop(0, '#b45309');
          logGrad.addColorStop(0.5, '#78350f');
          logGrad.addColorStop(1, '#451a03');
        } else {
          logGrad.addColorStop(0, '#232833');
          logGrad.addColorStop(0.5, '#0b0d12');
          logGrad.addColorStop(1, '#020203');
        }
        ctx.fillStyle = logGrad;
        ctx.beginPath();
        ctx.moveTo(sh.x - 6, sh.y);
        ctx.quadraticCurveTo(sh.x + 8, sh.y - sh.h * 0.92, sh.x + sh.w * 0.35, sh.y - sh.h * 0.92);
        ctx.lineTo(sh.x + sh.w * 0.85, sh.y - sh.h * 0.82);
        ctx.quadraticCurveTo(sh.x + sh.w + 8, sh.y - sh.h * 0.45, sh.x + sh.w + 4, sh.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        if (isLight) {
          // Green mossy cap
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.ellipse(sh.x + sh.w * 0.48, sh.y - sh.h * 0.85, sh.w * 0.3, 6, 0, Math.PI, 0);
          ctx.fill();
        }

        ctx.fillStyle = isLight ? '#291509' : '#010102';
        ctx.beginPath();
        ctx.ellipse(sh.x + sh.w * 0.42, sh.y - 16, sh.w * 0.28, sh.h * 0.45, 0, Math.PI, 0);
        ctx.lineTo(sh.x + sh.w * 0.7, sh.y);
        ctx.lineTo(sh.x + sh.w * 0.14, sh.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isLight ? 'rgba(254, 243, 199, 0.35)' : 'rgba(205, 218, 236, 0.22)';
        ctx.beginPath();
        ctx.moveTo(sh.x + sh.w * 0.2, sh.y - sh.h * 0.68);
        ctx.lineTo(sh.x + sh.w * 0.65, sh.y - sh.h * 0.66);
        ctx.stroke();
      } else if (sh.style === 'bramble') {
        const brGrad = ctx.createLinearGradient(sh.x, sh.y - sh.h, sh.x, sh.y);
        if (isLight) {
          brGrad.addColorStop(0, '#22c55e');
          brGrad.addColorStop(1, '#14532d');
        } else {
          brGrad.addColorStop(0, '#161b22');
          brGrad.addColorStop(1, '#020203');
        }
        ctx.fillStyle = brGrad;
        ctx.beginPath();
        ctx.moveTo(sh.x, sh.y);
        ctx.lineTo(sh.x + 12, sh.y - sh.h * 0.72);
        ctx.lineTo(sh.x + 28, sh.y - sh.h);
        ctx.lineTo(sh.x + 48, sh.y - sh.h * 0.85);
        ctx.lineTo(sh.x + 68, sh.y - sh.h * 0.96);
        ctx.lineTo(sh.x + sh.w, sh.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isLight ? '#86efac' : 'rgba(215, 225, 240, 0.36)';
        ctx.stroke();
        if (isLight) {
          // Bright berries in bush
          ctx.fillStyle = '#f43f5e';
          for (let b = 0; b < 5; b++) {
            const bx = sh.x + 14 + b * (sh.w * 0.17);
            const by = sh.y - sh.h * (0.38 + (b % 2) * 0.28);
            ctx.beginPath();
            ctx.arc(bx, by, 3, 0, Math.PI * 2);
            ctx.fill();
          }
        } else {
          ctx.strokeStyle = 'rgba(210, 222, 238, 0.28)';
          for (let t = 0; t < 4; t++) {
            const tx = sh.x + 14 + t * (sh.w * 0.22);
            ctx.beginPath();
            ctx.moveTo(tx, sh.y - sh.h * 0.55);
            ctx.lineTo(tx + (t % 2 === 0 ? -9 : 9), sh.y - sh.h * 0.88);
            ctx.stroke();
          }
        }
      } else if (sh.style === 'crate_stack') {
        const crates = [
          { x: sh.x, y: sh.y - 42, w: sh.w * 0.52, h: 42, top: '#f59e0b', bot: '#b45309' },
          { x: sh.x + sh.w * 0.56, y: sh.y - 36, w: sh.w * 0.44, h: 36, top: '#14b8a6', bot: '#0f766e' },
          { x: sh.x + sh.w * 0.2, y: sh.y - 76, w: sh.w * 0.56, h: 34, top: '#fb923c', bot: '#c2410c' },
        ];
        for (const c of crates) {
          const cg = ctx.createLinearGradient(c.x, c.y, c.x, c.y + c.h);
          cg.addColorStop(0, isLight ? c.top : '#1d2028');
          cg.addColorStop(1, isLight ? c.bot : '#07080b');
          ctx.fillStyle = cg;
          ctx.fillRect(c.x, c.y, c.w, c.h);
          ctx.strokeStyle = isLight ? '#fef3c7' : 'rgba(205, 215, 230, 0.34)';
          ctx.strokeRect(c.x + 0.5, c.y + 0.5, c.w - 1, c.h - 1);
          ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.35)' : 'rgba(180, 190, 206, 0.16)';
          ctx.beginPath();
          ctx.moveTo(c.x + 4, c.y + 4);
          ctx.lineTo(c.x + c.w - 4, c.y + c.h - 4);
          ctx.stroke();
        }
      } else if (sh.style === 'bone_rib') {
        for (let r = 0; r < 4; r++) {
          const rx = sh.x + 10 + r * (sh.w * 0.24);
          ctx.lineCap = 'round';
          ctx.lineWidth = 7;
          ctx.strokeStyle = isLight ? '#e7e5e4' : '#14171e';
          ctx.beginPath();
          ctx.moveTo(rx, sh.y);
          ctx.quadraticCurveTo(rx - 8, sh.y - sh.h * 0.85, rx + 20, sh.y - sh.h * 0.95);
          ctx.stroke();
          ctx.lineWidth = 1.5;
          ctx.strokeStyle = isLight ? '#78716c' : 'rgba(225, 232, 244, 0.45)';
          ctx.stroke();
        }
      } else if (sh.style === 'iron_pipe') {
        const pg = ctx.createRadialGradient(
          sh.x + sh.w * 0.5,
          sh.y - sh.h * 0.45,
          6,
          sh.x + sh.w * 0.5,
          sh.y - sh.h * 0.45,
          sh.w * 0.52
        );
        if (isLight) {
          pg.addColorStop(0, '#0f172a');
          pg.addColorStop(0.65, '#0e7490');
          pg.addColorStop(1, '#22d3ee');
        } else {
          pg.addColorStop(0, '#010102');
          pg.addColorStop(0.65, '#0b0d12');
          pg.addColorStop(1, '#252b36');
        }
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.arc(sh.x + sh.w * 0.5, sh.y - sh.h * 0.45, sh.w * 0.48, Math.PI, 0);
        ctx.lineTo(sh.x + sh.w * 0.98, sh.y);
        ctx.lineTo(sh.x + sh.w * 0.02, sh.y);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(sh.x + sh.w * 0.5, sh.y - sh.h * 0.45, sh.w * 0.34, Math.PI, 0);
        ctx.strokeStyle = isLight ? '#cffafe' : 'rgba(225, 234, 248, 0.32)';
        ctx.stroke();
      } else if (sh.style === 'hanging_shroud') {
        ctx.strokeStyle = rim;
        ctx.beginPath();
        ctx.moveTo(sh.x + 8, sh.y - sh.h - 24);
        ctx.lineTo(sh.x + 8, sh.y - sh.h);
        ctx.moveTo(sh.x + sh.w - 8, sh.y - sh.h - 24);
        ctx.lineTo(sh.x + sh.w - 8, sh.y - sh.h);
        ctx.stroke();
        const sway = Math.sin(this.worldTime * 1.8 + sh.x) * 3;
        const clothGrad = ctx.createLinearGradient(sh.x, sh.y - sh.h, sh.x + sh.w, sh.y);
        if (isLight) {
          clothGrad.addColorStop(0, '#f43f5e');
          clothGrad.addColorStop(0.5, '#f59e0b');
          clothGrad.addColorStop(1, '#b45309');
        } else {
          clothGrad.addColorStop(0, '#1b1f28');
          clothGrad.addColorStop(0.5, '#090a0e');
          clothGrad.addColorStop(1, '#020203');
        }
        ctx.fillStyle = clothGrad;
        ctx.beginPath();
        ctx.moveTo(sh.x + 4, sh.y - sh.h);
        ctx.lineTo(sh.x + sh.w - 4, sh.y - sh.h);
        ctx.lineTo(sh.x + sh.w + sway, sh.y - 6);
        ctx.lineTo(sh.x + sh.w * 0.7, sh.y - 14);
        ctx.lineTo(sh.x + sh.w * 0.5 + sway, sh.y - 2);
        ctx.lineTo(sh.x + sh.w * 0.25, sh.y - 16);
        ctx.lineTo(sh.x + sway, sh.y - 4);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        const colW = Math.max(12, sh.w * 0.24);
        const pilGrad = ctx.createLinearGradient(sh.x, sh.y - sh.h, sh.x + sh.w, sh.y);
        if (isLight) {
          pilGrad.addColorStop(0, '#e7e5e4');
          pilGrad.addColorStop(0.5, '#a8a29e');
          pilGrad.addColorStop(1, '#78716c');
        } else {
          pilGrad.addColorStop(0, '#252b38');
          pilGrad.addColorStop(0.5, '#0c0e14');
          pilGrad.addColorStop(1, '#030304');
        }
        ctx.fillStyle = pilGrad;

        ctx.fillRect(sh.x, sh.y - sh.h, colW, sh.h);
        ctx.fillRect(sh.x + sh.w - colW, sh.y - sh.h * 0.92, colW, sh.h * 0.92);
        ctx.beginPath();
        ctx.moveTo(sh.x - 4, sh.y - sh.h + 14);
        ctx.lineTo(sh.x + sh.w * 0.45, sh.y - sh.h - 8);
        ctx.lineTo(sh.x + sh.w + 4, sh.y - sh.h + 10);
        ctx.lineTo(sh.x + sh.w - colW, sh.y - sh.h + 24);
        ctx.lineTo(sh.x + colW, sh.y - sh.h + 22);
        ctx.closePath();
        ctx.fill();
        ctx.strokeRect(sh.x + 0.5, sh.y - sh.h + 0.5, colW - 1, sh.h - 1);
        ctx.strokeRect(sh.x + sh.w - colW + 0.5, sh.y - sh.h * 0.92, colW - 1, sh.h * 0.92);

        ctx.fillStyle = isLight ? '#292524' : '#010102';
        ctx.fillRect(sh.x + colW, sh.y - sh.h + 22, sh.w - colW * 2, sh.h - 22);
      }

      const inner = ctx.createRadialGradient(
        sh.x + sh.w / 2,
        sh.y - sh.h * 0.4,
        4,
        sh.x + sh.w / 2,
        sh.y - sh.h * 0.4,
        sh.w * 0.65
      );
      inner.addColorStop(0, isLight ? 'rgba(15, 23, 42, 0.34)' : 'rgba(0, 0, 0, 0.86)');
      inner.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = inner;
      ctx.fillRect(sh.x - 10, sh.y - sh.h - 10, sh.w + 20, sh.h + 10);

      ctx.restore();
    }
  }

  private renderPathwayGiants(
    ctx: CanvasRenderingContext2D,
    vw: number,
    rc: MonsterRenderContext
  ): void {
    for (const g of this.level.pathwayGiants) {
      if (g.x + 480 < this.camX || g.x - 480 > this.camX + vw) continue;
      renderUltraRealisticMonster(ctx, g, rc);
    }
  }

  private renderLightShafts(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    ctx.save();
    for (const s of this.level.lightShafts) {
      if (s.x + s.width + 220 < this.camX || s.x - 220 > this.camX + vw) continue;
      const dx = Math.tan(s.angle) * (VIRTUAL_HEIGHT + 520);
      const grad = ctx.createLinearGradient(s.x, -300, s.x + dx, VIRTUAL_HEIGHT + 240);
      if (isLight) {
        grad.addColorStop(0, `rgba(255, 248, 208, ${Math.min(0.28, s.intensity * 1.45)})`);
        grad.addColorStop(0.75, `rgba(255, 240, 195, ${Math.min(0.11, s.intensity * 0.5)})`);
        grad.addColorStop(1, 'rgba(255, 240, 195, 0)');
      } else {
        grad.addColorStop(0, `rgba(225, 234, 245, ${s.intensity})`);
        grad.addColorStop(0.75, `rgba(195, 206, 222, ${s.intensity * 0.3})`);
        grad.addColorStop(1, 'rgba(195, 206, 222, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(s.x, -300);
      ctx.lineTo(s.x + s.width, -300);
      ctx.lineTo(s.x + s.width + dx, VIRTUAL_HEIGHT + 240);
      ctx.lineTo(s.x + dx, VIRTUAL_HEIGHT + 240);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private renderExitLight(ctx: CanvasRenderingContext2D): void {
    const ex = this.level.exitX;
    const ey = this.level.exitY;
    const style = this.level.exitStyle || 'portal_arch';
    const isLight = this.lightingMode === 'light';

    ctx.save();
    const grad = ctx.createRadialGradient(ex, ey - 84, 18, ex, ey - 84, 280);
    if (isLight) {
      grad.addColorStop(0, 'rgba(254, 249, 195, 0.92)');
      grad.addColorStop(0.35, 'rgba(253, 224, 71, 0.36)');
      grad.addColorStop(1, 'rgba(253, 224, 71, 0)');
    } else {
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
      grad.addColorStop(0.32, 'rgba(235, 240, 246, 0.45)');
      grad.addColorStop(1, 'rgba(200, 210, 220, 0)');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(ex - 280, ey - 370, 560, 440);

    ctx.fillStyle = isLight ? '#d97706' : '#07090d';
    ctx.strokeStyle = isLight ? '#fef3c7' : 'rgba(226, 236, 248, 0.52)';
    ctx.lineWidth = 1.6;

    if (style === 'portal_arch') {
      if (isLight) {
        ctx.fillStyle = '#d6d3d1';
        ctx.strokeStyle = '#78716c';
      }
      ctx.fillRect(ex - 48, ey - 134, 16, 134);
      ctx.fillRect(ex + 32, ey - 134, 16, 134);
      ctx.beginPath();
      ctx.arc(ex, ey - 134, 48, Math.PI, 0);
      ctx.lineTo(ex + 32, ey - 134);
      ctx.arc(ex, ey - 134, 32, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = isLight ? '#fde047' : 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(ex, ey - 134, 24, Math.PI, 0);
      ctx.stroke();
    } else if (style === 'cliff_beacon') {
      if (isLight) {
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#fef2f2';
      }
      ctx.fillRect(ex - 26, ey - 160, 6, 160);
      ctx.fillRect(ex + 20, ey - 160, 6, 160);
      for (let r = ey - 24; r >= ey - 140; r -= 28) {
        ctx.beginPath();
        ctx.moveTo(ex - 24, r);
        ctx.lineTo(ex + 24, r - 18);
        ctx.moveTo(ex + 24, r);
        ctx.lineTo(ex - 24, r - 18);
        ctx.stroke();
      }
      ctx.fillRect(ex - 32, ey - 170, 64, 12);
      ctx.fillStyle = isLight ? '#fde047' : 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(ex, ey - 188, 13, 0, Math.PI * 2);
      ctx.fill();
    } else if (style === 'abyss_descent') {
      if (isLight) {
        ctx.fillStyle = '#92400e';
        ctx.strokeStyle = '#fde68a';
      }
      ctx.fillRect(ex - 52, ey - 108, 104, 108);
      ctx.strokeRect(ex - 52, ey - 108, 104, 108);
      ctx.fillStyle = isLight ? 'rgba(254, 249, 195, 0.92)' : 'rgba(245, 250, 255, 0.86)';
      ctx.fillRect(ex - 26, ey - 84, 52, 84);
      const sway = Math.sin(this.worldTime * 1.8) * 4;
      ctx.strokeStyle = isLight ? '#f59e0b' : 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.moveTo(ex, ey - 108);
      ctx.lineTo(ex + sway, ey - 90);
      ctx.stroke();
    } else if (style === 'ancient_lift') {
      ctx.strokeStyle = isLight ? '#0284c7' : 'rgba(215, 226, 242, 0.45)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ex - 24, ey - 320);
      ctx.lineTo(ex - 24, ey - 118);
      ctx.moveTo(ex + 24, ey - 320);
      ctx.lineTo(ex + 24, ey - 118);
      ctx.stroke();
      ctx.strokeRect(ex - 34, ey - 118, 68, 118);
      ctx.fillStyle = isLight ? 'rgba(56, 189, 248, 0.28)' : 'rgba(240, 246, 255, 0.26)';
      ctx.fillRect(ex - 30, ey - 114, 60, 110);
    } else {
      if (isLight) {
        ctx.fillStyle = '#0d9488';
        ctx.strokeStyle = '#99f6e4';
      }
      ctx.beginPath();
      ctx.moveTo(ex - 54, ey);
      ctx.lineTo(ex - 46, ey - 148);
      ctx.lineTo(ex - 34, ey - 134);
      ctx.lineTo(ex - 30, ey);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ex + 30, ey);
      ctx.lineTo(ex + 34, ey - 134);
      ctx.lineTo(ex + 46, ey - 148);
      ctx.lineTo(ex + 54, ey);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      const floatY = ey - 104 + Math.sin(this.worldTime * 2.2) * 6;
      ctx.fillStyle = isLight ? '#facc15' : 'rgba(255, 255, 255, 0.94)';
      ctx.beginPath();
      ctx.moveTo(ex, floatY - 18);
      ctx.lineTo(ex + 11, floatY);
      ctx.lineTo(ex, floatY + 18);
      ctx.lineTo(ex - 11, floatY);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  private renderSlopes(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    const rim = isLight ? '#22c55e' : this.level.realm.rimColor;
    for (const sl of this.level.slopes) {
      if (sl.x2 < this.camX - 40 || sl.x1 > this.camX + vw + 40) continue;
      const bottomY = Math.max(sl.y1, sl.y2) + 340;

      ctx.fillStyle = isLight
        ? sl.style === 'wood'
          ? '#7c4a23'
          : sl.style === 'stone' || sl.style === 'ruin'
            ? '#64748b'
            : '#5c3c22'
        : sl.style === 'wood'
          ? '#0e1015'
          : sl.style === 'stone' || sl.style === 'ruin'
            ? '#0b0d12'
            : '#050608';
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(sl.x2, sl.y2);
      ctx.lineTo(sl.x2, bottomY);
      ctx.lineTo(sl.x1, bottomY);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = sl.style === 'earth' ? rim : isLight ? '#fde68a' : 'rgba(218, 228, 242, 0.36)';
      ctx.lineWidth = isLight ? 3.5 : 2;
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(sl.x2, sl.y2);
      ctx.stroke();

      if (sl.style === 'earth') {
        ctx.fillStyle = isLight ? '#16a34a' : '#030406';
        ctx.beginPath();
        for (let gx = sl.x1 + 8; gx < sl.x2 - 8; gx += 16) {
          const t = (gx - sl.x1) / Math.max(1, sl.x2 - sl.x1);
          const gy = sl.y1 + (sl.y2 - sl.y1) * t;
          const gh = 6 + ((gx * 17) % 10);
          const lean = ((gx * 7) % 5) - 2 + Math.sin(this.worldTime * 2.1 + gx * 0.05) * 1.5;
          ctx.moveTo(gx - 2, gy + 1);
          ctx.lineTo(gx + lean, gy - gh);
          ctx.lineTo(gx + 2, gy + 1);
        }
        ctx.fill();
      }
    }
  }

  private renderBloodStains(ctx: CanvasRenderingContext2D, vw: number): void {
    if (this.lightingMode === 'light') return;
    for (const st of this.bloodStains) {
      if (st.x + st.w < this.camX - 120 || st.x - st.w > this.camX + vw + 120) continue;
      ctx.save();
      ctx.fillStyle = `rgba(118, 8, 16, ${st.alpha})`;
      ctx.beginPath();
      ctx.ellipse(st.x, st.y, st.w, Math.max(2.6, st.w * 0.22), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(182, 22, 34, ${st.alpha * 0.52})`;
      ctx.beginPath();
      ctx.ellipse(st.x - st.w * 0.15, st.y - 0.5, st.w * 0.5, Math.max(1.4, st.w * 0.11), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderSolids(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    const rim = isLight ? '#22c55e' : this.level.realm.rimColor;
    for (const s of this.level.solids) {
      if (s.x + s.w < this.camX - 40 || s.x > this.camX + vw + 40) continue;

      ctx.fillStyle = isLight
        ? s.style === 'wood'
          ? '#7c4a23'
          : s.style === 'stone' || s.style === 'ruin'
            ? '#64748b'
            : '#5c3c22'
        : s.style === 'wood'
          ? '#0e1015'
          : s.style === 'stone' || s.style === 'ruin'
            ? '#0b0d12'
            : '#050608';
      ctx.fillRect(s.x, s.y, s.w, s.h);

      if (s.style === 'earth') {
        ctx.fillStyle = isLight ? '#16a34a' : '#0c0e13';
        ctx.fillRect(s.x, s.y, s.w, Math.min(s.h, isLight ? 10 : 8));
        ctx.fillStyle = rim;
        ctx.fillRect(s.x, s.y, s.w, isLight ? 2.8 : 1.8);

        ctx.fillStyle = isLight ? '#15803d' : '#030406';
        ctx.beginPath();
        for (let gx = s.x + 6; gx < s.x + s.w - 6; gx += 15) {
          const gh = 6 + ((gx * 17) % 10);
          const lean = ((gx * 7) % 5) - 2 + Math.sin(this.worldTime * 2.1 + gx * 0.05) * 1.4;
          ctx.moveTo(gx - 2, s.y + 1);
          ctx.lineTo(gx + lean, s.y - gh);
          ctx.lineTo(gx + 2, s.y + 1);
        }
        ctx.fill();
      } else if (s.style === 'wood') {
        ctx.strokeStyle = isLight ? '#f59e0b' : 'rgba(215, 224, 240, 0.34)';
        ctx.lineWidth = 1.3;
        ctx.strokeRect(s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1);
        ctx.strokeStyle = isLight ? 'rgba(253, 224, 71, 0.35)' : 'rgba(190, 202, 220, 0.14)';
        ctx.beginPath();
        for (let px = s.x + 28; px < s.x + s.w - 8; px += 32) {
          ctx.moveTo(px, s.y + 1);
          ctx.lineTo(px, s.y + Math.min(s.h, 24));
        }
        ctx.stroke();
      } else if (s.style === 'stone' || s.style === 'ruin') {
        ctx.fillStyle = isLight ? '#cbd5e1' : 'rgba(218, 228, 242, 0.34)';
        ctx.fillRect(s.x, s.y, s.w, 2.5);
        ctx.strokeStyle = isLight ? 'rgba(226, 232, 240, 0.32)' : 'rgba(185, 198, 218, 0.12)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        const rows = Math.min(3, Math.floor(s.h / 22));
        for (let r = 0; r < rows; r++) {
          const ry = s.y + 20 + r * 22;
          ctx.moveTo(s.x, ry);
          ctx.lineTo(s.x + s.w, ry);
          const off = (r % 2) * 24;
          for (let bx = s.x + off + 24; bx < s.x + s.w - 8; bx += 48) {
            ctx.moveTo(bx, ry - 20);
            ctx.lineTo(bx, ry);
          }
        }
        ctx.stroke();
      }
    }
  }

  private renderLadders(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    const rim = isLight ? '#fde68a' : this.level.realm.rimColor;
    for (const lad of this.level.ladders) {
      if (lad.x < this.camX - 240 || lad.x > this.camX + vw + 240) continue;
      ctx.save();
      if (lad.kind === 'rope') {
        const len = Math.max(60, lad.yBottom - lad.yTop);
        const theta = lad.angle ?? 0;
        const angVel = lad.angularVel ?? 0;
        const tipX = lad.x + Math.sin(theta) * len;
        const tipY = lad.yTop + Math.cos(theta) * len;
        const midLag = -angVel * 14 + Math.sin(this.worldTime * 2.2 + lad.x * 0.05) * 1.8;
        const ctrlX = lad.x + Math.sin(theta) * len * 0.5 + midLag;
        const ctrlY = lad.yTop + Math.cos(theta) * len * 0.5;

        const branchDir = Math.floor(lad.x) % 2 === 0 ? -1 : 1;
        ctx.strokeStyle = isLight ? '#5c3a1e' : '#040507';
        ctx.lineCap = 'round';
        ctx.lineWidth = 8.5;
        ctx.beginPath();
        ctx.moveTo(lad.x + branchDir * 125, lad.yTop - 72);
        ctx.quadraticCurveTo(lad.x + branchDir * 44, lad.yTop - 32, lad.x, lad.yTop);
        ctx.stroke();

        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(lad.x + branchDir * 56, lad.yTop - 40);
        ctx.lineTo(lad.x + branchDir * 82, lad.yTop - 68);
        ctx.moveTo(lad.x + branchDir * 24, lad.yTop - 18);
        ctx.lineTo(lad.x + branchDir * 36, lad.yTop - 36);
        ctx.stroke();

        if (isLight) {
          ctx.fillStyle = '#22c55e';
          ctx.beginPath();
          ctx.arc(lad.x + branchDir * 82, lad.yTop - 68, 12, 0, Math.PI * 2);
          ctx.arc(lad.x + branchDir * 66, lad.yTop - 52, 9, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isLight ? '#92400e' : '#0a0c10';
        ctx.beginPath();
        ctx.arc(lad.x, lad.yTop, 5.2, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isLight ? '#b45309' : '#07090d';
        ctx.lineWidth = 5.2;
        ctx.beginPath();
        ctx.moveTo(lad.x, lad.yTop);
        ctx.quadraticCurveTo(ctrlX, ctrlY, tipX, tipY);
        ctx.stroke();

        ctx.strokeStyle = isLight ? 'rgba(254, 240, 138, 0.7)' : 'rgba(215, 224, 238, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 4]);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = isLight ? '#d97706' : '#151922';
        for (let kd = 26; kd < len - 10; kd += 38) {
          const t = kd / len;
          const kx = (1 - t) * (1 - t) * lad.x + 2 * (1 - t) * t * ctrlX + t * t * tipX;
          const ky = (1 - t) * (1 - t) * lad.yTop + 2 * (1 - t) * t * ctrlY + t * t * tipY;
          ctx.beginPath();
          ctx.arc(kx, ky, 3.6, 0, Math.PI * 2);
          ctx.fill();
        }

        ctx.fillStyle = isLight ? '#92400e' : '#050608';
        ctx.beginPath();
        ctx.ellipse(tipX, tipY + 4, 5.2, 9.5, -theta * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = isLight ? '#b45309' : '#07090c';
        ctx.lineWidth = 1.5;
        for (let f = -2; f <= 2; f++) {
          ctx.beginPath();
          ctx.moveTo(tipX + f * 2, tipY + 6);
          ctx.lineTo(tipX + f * 4.4 - angVel * 4, tipY + 18 + Math.abs(f) * 2);
          ctx.stroke();
        }
      } else {
        const halfW = lad.w * 0.42;
        ctx.strokeStyle = isLight ? '#78350f' : '#0c0e13';
        ctx.lineWidth = 4.5;
        ctx.beginPath();
        ctx.moveTo(lad.x - halfW, lad.yTop);
        ctx.lineTo(lad.x - halfW, lad.yBottom);
        ctx.moveTo(lad.x + halfW, lad.yTop);
        ctx.lineTo(lad.x + halfW, lad.yBottom);
        ctx.stroke();

        ctx.strokeStyle = rim;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(lad.x - halfW - 1, lad.yTop);
        ctx.lineTo(lad.x - halfW - 1, lad.yBottom);
        ctx.moveTo(lad.x + halfW - 1, lad.yTop);
        ctx.lineTo(lad.x + halfW - 1, lad.yBottom);
        ctx.stroke();

        for (let ry = lad.yTop + 14; ry < lad.yBottom - 8; ry += 22) {
          ctx.strokeStyle = isLight ? '#b45309' : '#1b2029';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.moveTo(lad.x - halfW, ry);
          ctx.lineTo(lad.x + halfW, ry);
          ctx.stroke();

          ctx.strokeStyle = isLight ? 'rgba(254, 243, 199, 0.5)' : 'rgba(220, 230, 244, 0.36)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(lad.x - halfW, ry - 1);
          ctx.lineTo(lad.x + halfW, ry - 1);
          ctx.stroke();
        }
      }
      ctx.restore();
    }
  }

  private renderCrushers(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const cr of this.level.crushers) {
      if (cr.x + cr.w < this.camX - 180 || cr.x > this.camX + vw + 180) continue;
      const h = cr.currentBottomY - cr.yTop;
      ctx.save();
      const shaftGrad = ctx.createLinearGradient(cr.x + cr.w * 0.35, 0, cr.x + cr.w * 0.65, 0);
      if (isLight) {
        shaftGrad.addColorStop(0, '#475569');
        shaftGrad.addColorStop(0.5, '#cbd5e1');
        shaftGrad.addColorStop(1, '#334155');
      } else {
        shaftGrad.addColorStop(0, '#090b0f');
        shaftGrad.addColorStop(0.4, '#363f4e');
        shaftGrad.addColorStop(0.7, '#1a2029');
        shaftGrad.addColorStop(1, '#060709');
      }
      ctx.fillStyle = shaftGrad;
      ctx.fillRect(cr.x + cr.w * 0.35, -20, cr.w * 0.3, cr.yTop + 20);
      ctx.strokeStyle = isLight ? 'rgba(30, 41, 59, 0.45)' : 'rgba(215, 226, 242, 0.32)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(cr.x + cr.w * 0.35, -20, cr.w * 0.3, cr.yTop + 20);

      const headGrad = ctx.createLinearGradient(cr.x, cr.yTop, cr.x + cr.w, cr.currentBottomY);
      if (isLight) {
        headGrad.addColorStop(0, '#f59e0b');
        headGrad.addColorStop(0.5, '#d97706');
        headGrad.addColorStop(1, '#92400e');
      } else {
        headGrad.addColorStop(0, '#2a313e');
        headGrad.addColorStop(0.45, '#11151c');
        headGrad.addColorStop(1, '#050608');
      }
      ctx.fillStyle = headGrad;
      ctx.fillRect(cr.x, cr.yTop, cr.w, h);
      ctx.strokeStyle = isLight ? '#fef3c7' : 'rgba(225, 234, 248, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(cr.x + 0.5, cr.yTop + 0.5, cr.w - 1, h - 1);

      ctx.fillStyle = isLight ? '#1e293b' : 'rgba(225, 234, 248, 0.42)';
      for (let rx = cr.x + 8; rx < cr.x + cr.w - 4; rx += 16) {
        ctx.fillRect(rx, cr.yTop + 6, 2.5, 2.5);
        ctx.fillRect(rx, cr.currentBottomY - 9, 2.5, 2.5);
      }

      const teeth = 5;
      const tw = cr.w / teeth;
      for (let i = 0; i < teeth; i++) {
        const tx = cr.x + i * tw;
        ctx.fillStyle = isLight ? '#334155' : '#181c24';
        ctx.beginPath();
        ctx.moveTo(tx, cr.currentBottomY);
        ctx.lineTo(tx + tw * 0.5, cr.currentBottomY + 8);
        ctx.lineTo(tx + tw, cr.currentBottomY);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = isLight ? '#cbd5e1' : 'rgba(225, 235, 248, 0.48)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderElectricPools(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const pool of this.level.electricPools) {
      if (pool.x + pool.w < this.camX - 180 || pool.x > this.camX + vw + 180) continue;
      ctx.save();
      const waterGrad = ctx.createLinearGradient(pool.x, pool.y, pool.x, pool.y + pool.h);
      if (isLight) {
        waterGrad.addColorStop(0, pool.isLive ? 'rgba(6, 182, 212, 0.92)' : 'rgba(56, 189, 248, 0.8)');
        waterGrad.addColorStop(1, 'rgba(14, 116, 144, 0.95)');
      } else {
        waterGrad.addColorStop(0, pool.isLive ? 'rgba(34, 48, 68, 0.92)' : 'rgba(14, 18, 25, 0.92)');
        waterGrad.addColorStop(1, 'rgba(3, 4, 6, 0.98)');
      }
      ctx.fillStyle = waterGrad;
      ctx.fillRect(pool.x, pool.y, pool.w, pool.h);

      ctx.strokeStyle = isLight
        ? pool.isLive
          ? '#fef08a'
          : 'rgba(224, 242, 254, 0.85)'
        : pool.isLive
          ? 'rgba(230, 244, 255, 0.92)'
          : 'rgba(165, 178, 198, 0.4)';
      ctx.lineWidth = pool.isLive ? 2.4 : 1.3;
      ctx.beginPath();
      for (let x = pool.x; x <= pool.x + pool.w; x += 12) {
        const wy = pool.y + 2 + Math.sin(this.worldTime * 4.2 + x * 0.12) * 1.4;
        if (x === pool.x) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();

      if (pool.isLive && !pool.disabled) {
        ctx.strokeStyle = isLight ? 'rgba(250, 204, 21, 0.6)' : 'rgba(195, 228, 255, 0.45)';
        ctx.lineWidth = 4;
        ctx.beginPath();
        const segs = 14;
        for (let i = 0; i <= segs; i++) {
          const ax = pool.x + (pool.w * i) / segs;
          const ay = pool.y + 4 + (Math.random() - 0.5) * 14;
          if (i === 0) ctx.moveTo(ax, ay);
          else ctx.lineTo(ax, ay);
        }
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderBridges(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    const rim = isLight ? '#78350f' : this.level.realm.rimColor;
    for (const br of this.level.bridges) {
      if (br.state === 'fallen') continue;
      if (br.x + br.w < this.camX - 180 || br.x > this.camX + vw + 180) continue;
      const jitterX = br.state === 'shaking' ? (Math.random() - 0.5) * 4 : 0;
      const jitterY = br.state === 'shaking' ? (Math.random() - 0.5) * 3 : 0;
      const bx = br.x + jitterX;
      const by = br.y + jitterY;
      const plankW = 22;
      const count = Math.max(2, Math.floor(br.w / plankW));
      const pw = br.w / count;
      ctx.strokeStyle = br.state === 'shaking' ? (isLight ? '#ef4444' : 'rgba(255,255,255,0.72)') : rim;
      ctx.lineWidth = 1.1;
      for (let i = 0; i < count; i++) {
        const px = bx + i * pw;
        ctx.fillStyle = isLight ? '#92400e' : '#0d1016';
        ctx.fillRect(px + 1, by, pw - 2, br.h);
        ctx.fillStyle = isLight ? '#d97706' : '#252b38';
        ctx.fillRect(px + 1, by, pw - 2, 4);
        ctx.strokeRect(px + 1, by, pw - 2, br.h);
      }
    }
  }

  private renderSpikes(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const sp of this.level.spikes) {
      if (sp.x + sp.w < this.camX - 160 || sp.x > this.camX + vw + 160) continue;
      if (sp.broken) {
        ctx.fillStyle = isLight ? '#92400e' : '#181c24';
        ctx.fillRect(sp.x + 2, sp.y + sp.h - 4, sp.w - 4, 4);
        ctx.fillStyle = isLight ? '#f59e0b' : 'rgba(205, 218, 236, 0.32)';
        ctx.fillRect(sp.x + 6, sp.y + sp.h - 6, 10, 2);
        ctx.fillRect(sp.x + sp.w - 18, sp.y + sp.h - 6, 12, 2);
        continue;
      }

      const count = Math.max(1, Math.floor(sp.w / 14));
      const step = sp.w / count;
      if (sp.pullable) {
        ctx.fillStyle = isLight ? '#b45309' : '#14171f';
        ctx.fillRect(sp.x, sp.y + sp.h - 6, sp.w, 6);
        ctx.strokeStyle = isLight ? '#fde68a' : 'rgba(220, 230, 245, 0.48)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(sp.x + 0.5, sp.y + sp.h - 6, sp.w - 1, 5);
        ctx.fillStyle = isLight ? '#f97316' : '#2b3240';
        ctx.fillRect(sp.x - 4, sp.y + sp.h - 14, 5, 10);
        ctx.fillRect(sp.x + sp.w - 1, sp.y + sp.h - 14, 5, 10);
      } else {
        ctx.fillStyle = isLight ? '#78350f' : '#0c0e12';
        ctx.fillRect(sp.x, sp.y + sp.h - 4, sp.w, 5);
      }

      ctx.fillStyle = isLight ? (sp.pullable ? '#ea580c' : '#dc2626') : '#141820';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const bx = sp.x + i * step;
        ctx.moveTo(bx, sp.y + sp.h);
        ctx.lineTo(bx + step * 0.5, sp.y);
        ctx.lineTo(bx + step, sp.y + sp.h);
      }
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = isLight ? (sp.pullable ? '#fbbf24' : '#f97316') : '#333b4a';
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const bx = sp.x + i * step;
        ctx.moveTo(bx, sp.y + sp.h);
        ctx.lineTo(bx + step * 0.5, sp.y);
        ctx.lineTo(bx + step * 0.5, sp.y + sp.h);
      }
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isLight ? '#fef3c7' : 'rgba(225, 234, 248, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const bx = sp.x + i * step;
        ctx.moveTo(bx, sp.y + sp.h);
        ctx.lineTo(bx + step * 0.5, sp.y);
        ctx.lineTo(bx + step, sp.y + sp.h);
      }
      ctx.stroke();
    }
  }

  private renderPlatforms(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const p of this.level.platforms) {
      if (p.x + p.w < this.camX - 220 || p.x > this.camX + vw + 220) continue;
      ctx.strokeStyle = isLight ? '#92400e' : 'rgba(185, 198, 218, 0.42)';
      ctx.lineWidth = 2;
      for (const cx of [p.x + 14, p.x + p.w - 14]) {
        ctx.beginPath();
        ctx.moveTo(cx, p.y);
        ctx.lineTo(cx, -40);
        ctx.stroke();
        ctx.fillStyle = isLight ? '#f59e0b' : 'rgba(210, 220, 236, 0.3)';
        for (let ly = p.y - 12; ly > -40; ly -= 14) {
          ctx.fillRect(cx - 2, ly, 4, 6);
        }
      }

      const platGrad = ctx.createLinearGradient(p.x, p.y, p.x, p.y + p.h);
      if (isLight) {
        platGrad.addColorStop(0, '#10b981');
        platGrad.addColorStop(0.5, '#047857');
        platGrad.addColorStop(1, '#064e3b');
      } else {
        platGrad.addColorStop(0, '#272d38');
        platGrad.addColorStop(0.5, '#0f1218');
        platGrad.addColorStop(1, '#050608');
      }
      ctx.fillStyle = platGrad;
      ctx.fillRect(p.x, p.y, p.w, p.h);
      ctx.strokeStyle = isLight ? '#a7f3d0' : 'rgba(218, 228, 242, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, p.w - 1, p.h - 1);

      ctx.fillStyle = isLight ? '#facc15' : 'rgba(220, 232, 248, 0.45)';
      ctx.fillRect(p.x + 10, p.y - 3, 8, 4);
      ctx.fillRect(p.x + p.w - 18, p.y - 3, 8, 4);
    }
  }

  private renderGates(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const gate of this.level.gates) {
      if (gate.x + gate.w < this.camX - 180 || gate.x > this.camX + vw + 180) continue;
      const gy = gate.y + gate.currentOffsetY;
      const gGrad = ctx.createLinearGradient(gate.x, gy, gate.x + gate.w, gy);
      if (isLight) {
        gGrad.addColorStop(0, '#d97706');
        gGrad.addColorStop(0.5, '#92400e');
        gGrad.addColorStop(1, '#78350f');
      } else {
        gGrad.addColorStop(0, '#202630');
        gGrad.addColorStop(0.5, '#0b0d12');
        gGrad.addColorStop(1, '#050608');
      }
      ctx.fillStyle = gGrad;
      ctx.fillRect(gate.x, gy, gate.w, gate.h);
      ctx.strokeStyle = isLight ? '#fef08a' : 'rgba(215, 225, 240, 0.42)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(gate.x + 1, gy + 1, gate.w - 2, gate.h - 2);

      ctx.strokeStyle = isLight ? 'rgba(254, 243, 199, 0.5)' : 'rgba(185, 198, 218, 0.25)';
      ctx.beginPath();
      ctx.moveTo(gate.x + gate.w / 2, gy + 6);
      ctx.lineTo(gate.x + gate.w / 2, gy + gate.h - 6);
      for (let ry = gy + 24; ry < gy + gate.h - 12; ry += 28) {
        ctx.moveTo(gate.x + 4, ry);
        ctx.lineTo(gate.x + gate.w - 4, ry);
      }
      ctx.stroke();
    }
  }

  private renderPlatesAndLevers(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const plate of this.level.plates) {
      if (plate.x + plate.w < this.camX - 140 || plate.x > this.camX + vw + 140) continue;
      const depress = plate.pressed ? 5 : 0;
      const pGrad = ctx.createLinearGradient(plate.x, plate.y - 8, plate.x, plate.y);
      if (isLight) {
        pGrad.addColorStop(0, plate.pressed ? '#22c55e' : '#facc15');
        pGrad.addColorStop(1, '#b45309');
      } else {
        pGrad.addColorStop(0, plate.pressed ? '#edf2f7' : '#aeb8c6');
        pGrad.addColorStop(1, '#3b424f');
      }
      ctx.fillStyle = pGrad;
      ctx.fillRect(plate.x, plate.y - 7 + depress, plate.w, 7 - depress + 2);
      ctx.fillStyle = isLight ? '#475569' : '#07080b';
      ctx.fillRect(plate.x - 4, plate.y - 2, plate.w + 8, 4);
      ctx.strokeStyle = isLight ? '#fef3c7' : 'rgba(220, 230, 244, 0.35)';
      ctx.strokeRect(plate.x - 4, plate.y - 2, plate.w + 8, 4);
    }

    for (const lever of this.level.levers) {
      if (lever.x < this.camX - 140 || lever.x > this.camX + vw + 140) continue;
      const baseGrad = ctx.createLinearGradient(lever.x - 12, lever.y - 10, lever.x + 12, lever.y);
      if (isLight) {
        baseGrad.addColorStop(0, '#64748b');
        baseGrad.addColorStop(1, '#334155');
      } else {
        baseGrad.addColorStop(0, '#2a303c');
        baseGrad.addColorStop(1, '#080a0e');
      }
      ctx.fillStyle = baseGrad;
      ctx.fillRect(lever.x - 11, lever.y - 9, 22, 9);
      ctx.strokeStyle = isLight ? '#e2e8f0' : 'rgba(215, 225, 240, 0.42)';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(lever.x - 11, lever.y - 9, 22, 9);

      const angle = lever.activated ? 0.58 : -0.58;
      const tipX = lever.x + Math.sin(angle) * 31;
      const tipY = lever.y - 6 - Math.cos(angle) * 31;
      ctx.strokeStyle = isLight ? '#d97706' : '#cfd7e3';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(lever.x, lever.y - 6);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();

      const knobGrad = ctx.createRadialGradient(tipX - 1.5, tipY - 1.5, 0.5, tipX, tipY, 5);
      if (isLight) {
        knobGrad.addColorStop(0, '#fef08a');
        knobGrad.addColorStop(1, lever.activated ? '#16a34a' : '#dc2626');
      } else {
        knobGrad.addColorStop(0, '#ffffff');
        knobGrad.addColorStop(1, lever.activated ? '#9eb2cc' : '#535c6b');
      }
      ctx.fillStyle = knobGrad;
      ctx.beginPath();
      ctx.arc(tipX, tipY, 5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderCheckpoints(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const cp of this.level.checkpoints) {
      if (cp.id === 'cp-start') continue;
      if (cp.x < this.camX - 140 || cp.x > this.camX + vw + 140) continue;
      ctx.strokeStyle = isLight ? '#78350f' : '#1d222b';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(cp.x, cp.y);
      ctx.lineTo(cp.x, cp.y - 48);
      ctx.quadraticCurveTo(cp.x, cp.y - 54, cp.x + 7, cp.y - 52);
      ctx.stroke();
      ctx.strokeStyle = isLight ? '#d97706' : 'rgba(210, 220, 236, 0.32)';
      ctx.lineWidth = 1;
      ctx.stroke();

      const lx = cp.x + 7;
      const ly = cp.y - 44;
      const pulse = 0.72 + Math.sin(this.worldTime * 3.8 + cp.x) * 0.28;
      if (cp.reached) {
        const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, 26);
        g.addColorStop(0, isLight ? `rgba(250, 204, 21, ${0.95 * pulse})` : `rgba(255, 255, 255, ${0.9 * pulse})`);
        g.addColorStop(0.5, isLight ? `rgba(245, 158, 11, ${0.42 * pulse})` : `rgba(220, 235, 255, ${0.35 * pulse})`);
        g.addColorStop(1, 'rgba(255, 255, 255, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(lx, ly, 26, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.strokeStyle = isLight ? '#92400e' : 'rgba(205, 215, 232, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.strokeRect(lx - 3.5, ly - 5, 7, 10);
      ctx.fillStyle = cp.reached ? (isLight ? '#facc15' : '#ffffff') : isLight ? '#cbd5e1' : 'rgba(185, 196, 212, 0.42)';
      ctx.beginPath();
      ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private renderBearTraps(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    const rimAlpha =
      this.difficulty === 'Easy' ? 0.85 : this.difficulty === 'Normal' ? 0.72 : 0.52;
    for (const trap of this.level.traps) {
      if (trap.x + trap.w < this.camX - 140 || trap.x > this.camX + vw + 140) continue;
      const cx = trap.x + trap.w / 2;
      const baseY = trap.y;

      ctx.save();
      const steelGrad = ctx.createLinearGradient(trap.x, baseY - 14, trap.x + trap.w, baseY);
      if (isLight) {
        steelGrad.addColorStop(0, '#f97316');
        steelGrad.addColorStop(0.5, '#b45309');
        steelGrad.addColorStop(1, '#7c2d12');
      } else {
        steelGrad.addColorStop(0, '#3e4654');
        steelGrad.addColorStop(0.5, '#191d25');
        steelGrad.addColorStop(1, '#090b0f');
      }
      ctx.fillStyle = steelGrad;
      ctx.strokeStyle = trap.disarmedByBox
        ? 'rgba(130, 138, 150, 0.35)'
        : isLight
          ? '#fef3c7'
          : `rgba(232, 240, 250, ${rimAlpha})`;
      ctx.lineWidth = 1.35;

      ctx.fillStyle = isLight ? '#dc2626' : steelGrad;
      ctx.fillRect(cx - 6, baseY - 3, 12, 3);
      ctx.fillStyle = steelGrad;

      if (!trap.triggered) {
        ctx.beginPath();
        ctx.moveTo(trap.x, baseY);
        ctx.lineTo(trap.x + 5, baseY - 13);
        ctx.lineTo(trap.x + 11, baseY - 5);
        ctx.lineTo(trap.x + 17, baseY - 14);
        ctx.lineTo(cx, baseY - 4);
        ctx.lineTo(trap.x + trap.w - 17, baseY - 14);
        ctx.lineTo(trap.x + trap.w - 11, baseY - 5);
        ctx.lineTo(trap.x + trap.w - 5, baseY - 13);
        ctx.lineTo(trap.x + trap.w, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx - 10, baseY);
        ctx.lineTo(cx - 4, baseY - 14);
        ctx.lineTo(cx, baseY - 6);
        ctx.lineTo(cx + 4, baseY - 14);
        ctx.lineTo(cx + 10, baseY);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private renderPendulums(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const p of this.level.pendulums) {
      if (p.pivotX < this.camX - 320 || p.pivotX > this.camX + vw + 320) continue;
      const dx = p.bobX - p.pivotX;
      const dy = p.bobY - p.pivotY;
      const dist = Math.hypot(dx, dy);
      ctx.strokeStyle = isLight ? '#64748b' : 'rgba(195, 208, 228, 0.55)';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(p.pivotX, p.pivotY);
      ctx.lineTo(p.bobX, p.bobY);
      ctx.stroke();
      ctx.fillStyle = isLight ? '#94a3b8' : '#262d38';
      for (let t = 12; t < dist - p.bobRadius; t += 14) {
        const lx = p.pivotX + (dx * t) / dist;
        const ly = p.pivotY + (dy * t) / dist;
        ctx.beginPath();
        ctx.arc(lx, ly, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = isLight ? '#b45309' : '#202631';
      ctx.beginPath();
      ctx.arc(p.pivotX, p.pivotY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.save();
      ctx.translate(p.bobX, p.bobY);
      ctx.rotate(p.currentAngle);
      const bobGrad = ctx.createRadialGradient(-4, -4, 2, 0, 0, p.bobRadius + 5);
      if (isLight) {
        bobGrad.addColorStop(0, '#fef08a');
        bobGrad.addColorStop(0.55, '#d97706');
        bobGrad.addColorStop(1, '#7c2d12');
      } else {
        bobGrad.addColorStop(0, '#465062');
        bobGrad.addColorStop(0.5, '#151921');
        bobGrad.addColorStop(1, '#040507');
      }
      ctx.fillStyle = bobGrad;
      ctx.strokeStyle = isLight ? '#fde68a' : 'rgba(225, 234, 248, 0.65)';
      ctx.lineWidth = 1.5;

      const spikes = 10;
      ctx.beginPath();
      for (let i = 0; i < spikes * 2; i++) {
        const r = i % 2 === 0 ? p.bobRadius + 5 : p.bobRadius - 4;
        const a = (i / (spikes * 2)) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isLight ? '#dc2626' : '#9aa6b8';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderSaws(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const saw of this.level.saws) {
      if (Math.max(saw.startX, saw.endX) < this.camX - 180 || Math.min(saw.startX, saw.endX) > this.camX + vw + 180) {
        continue;
      }
      ctx.strokeStyle = isLight ? '#475569' : '#181c24';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(saw.startX, saw.startY);
      ctx.lineTo(saw.endX, saw.endY);
      ctx.stroke();
      ctx.strokeStyle = isLight ? '#cbd5e1' : 'rgba(170, 182, 200, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.stroke();

      ctx.save();
      ctx.translate(saw.cx, saw.cy);
      ctx.rotate(saw.angle);
      const sawGrad = ctx.createRadialGradient(-4, -4, 3, 0, 0, saw.radius + 4);
      if (isLight) {
        sawGrad.addColorStop(0, '#f8fafc');
        sawGrad.addColorStop(0.55, '#94a3b8');
        sawGrad.addColorStop(1, '#334155');
      } else {
        sawGrad.addColorStop(0, '#5a6578');
        sawGrad.addColorStop(0.5, '#1d222c');
        sawGrad.addColorStop(1, '#08090d');
      }
      ctx.fillStyle = sawGrad;
      ctx.strokeStyle = isLight ? '#ef4444' : 'rgba(235, 242, 252, 0.8)';
      ctx.lineWidth = 1.4;
      const teeth = 14;
      ctx.beginPath();
      for (let i = 0; i < teeth * 2; i++) {
        const r = i % 2 === 0 ? saw.radius + 4 : saw.radius - 5;
        const a = (i / (teeth * 2)) * Math.PI * 2;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = isLight ? '#f59e0b' : 'rgba(215, 224, 240, 0.25)';
      ctx.beginPath();
      ctx.arc(0, 0, saw.radius * 0.55, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = isLight ? '#dc2626' : '#d4dce8';
      ctx.beginPath();
      ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  private renderBoxes(ctx: CanvasRenderingContext2D, vw: number): void {
    const isLight = this.lightingMode === 'light';
    for (const box of this.level.boxes) {
      if (box.x + box.w < this.camX - 180 || box.x > this.camX + vw + 180) continue;
      ctx.save();
      const kind = box.kind || (box.material === 'iron' ? 'iron_crate' : 'wood_crate');
      const wheelRot = box.wheelAngle ?? 0;

      if (kind === 'mine_cart') {
        const wheelR = 9;
        const bodyBottom = box.y + box.h - wheelR * 0.9;
        const bodyTop = box.y + 4;
        ctx.fillStyle = isLight ? '#2563eb' : '#151922';
        ctx.strokeStyle = isLight ? '#fde047' : 'rgba(225, 234, 248, 0.6)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(box.x + 2, bodyTop);
        ctx.lineTo(box.x + box.w - 2, bodyTop);
        ctx.lineTo(box.x + box.w - 9, bodyBottom);
        ctx.lineTo(box.x + 9, bodyBottom);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isLight ? '#f59e0b' : '#07080b';
        ctx.beginPath();
        ctx.moveTo(box.x + 8, bodyTop);
        ctx.lineTo(box.x + 22, bodyTop - 7);
        ctx.lineTo(box.x + 38, bodyTop - 9);
        ctx.lineTo(box.x + 54, bodyTop);
        ctx.closePath();
        ctx.fill();

        ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.45)' : 'rgba(195, 208, 228, 0.32)';
        ctx.beginPath();
        ctx.moveTo(box.x + box.w * 0.35, bodyTop + 2);
        ctx.lineTo(box.x + box.w * 0.37, bodyBottom - 2);
        ctx.moveTo(box.x + box.w * 0.65, bodyTop + 2);
        ctx.lineTo(box.x + box.w * 0.63, bodyBottom - 2);
        ctx.stroke();

        for (const wx of [box.x + 17, box.x + box.w - 17]) {
          const wy = box.y + box.h - wheelR;
          ctx.save();
          ctx.translate(wx, wy);
          ctx.rotate(wheelRot);
          ctx.fillStyle = isLight ? '#1e293b' : '#0b0d12';
          ctx.strokeStyle = isLight ? '#fbbf24' : 'rgba(225, 235, 248, 0.72)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.arc(0, 0, wheelR, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(-wheelR + 2, 0);
          ctx.lineTo(wheelR - 2, 0);
          ctx.moveTo(0, -wheelR + 2);
          ctx.lineTo(0, wheelR - 2);
          ctx.stroke();
          ctx.restore();
        }
      } else if (kind === 'stone_boulder') {
        const cx = box.x + box.w * 0.5;
        const cy = box.y + box.h * 0.5;
        const r = Math.min(box.w, box.h) * 0.5;
        ctx.translate(cx, cy);
        ctx.rotate(wheelRot);
        ctx.fillStyle = isLight ? '#78716c' : '#181c24';
        ctx.strokeStyle = isLight ? '#d6d3d1' : 'rgba(218, 228, 244, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        const pts = 9;
        for (let i = 0; i < pts; i++) {
          const a = (i / pts) * Math.PI * 2;
          const rad = r * (i % 2 === 0 ? 1.0 : 0.86);
          const px = Math.cos(a) * rad;
          const py = Math.sin(a) * rad;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = isLight ? '#22c55e' : 'rgba(205, 218, 236, 0.25)';
        ctx.beginPath();
        ctx.moveTo(-r * 0.4, -r * 0.2);
        ctx.lineTo(r * 0.3, r * 0.25);
        ctx.stroke();
      } else if (kind === 'log_roller') {
        const cx = box.x + box.w * 0.5;
        const cy = box.y + box.h * 0.5;
        const r = Math.min(box.w, box.h) * 0.48;
        ctx.fillStyle = isLight ? '#854d0e' : '#141210';
        ctx.strokeStyle = isLight ? '#fde68a' : 'rgba(205, 212, 224, 0.48)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.roundRect(box.x + 2, box.y + 2, box.w - 4, box.h - 4, 14);
        ctx.fill();
        ctx.stroke();

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(wheelRot);
        ctx.strokeStyle = isLight ? '#f59e0b' : 'rgba(220, 228, 240, 0.35)';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
        ctx.moveTo(-r * 0.65, 0);
        ctx.lineTo(r * 0.65, 0);
        ctx.moveTo(0, -r * 0.65);
        ctx.lineTo(0, r * 0.65);
        ctx.stroke();
        ctx.restore();
      } else if (kind === 'corpse_cage') {
        ctx.fillStyle = isLight ? 'rgba(217, 119, 6, 0.28)' : 'rgba(4, 5, 7, 0.82)';
        ctx.fillRect(box.x + 2, box.y + 4, box.w - 4, box.h - 4);
        ctx.strokeStyle = isLight ? '#b45309' : 'rgba(225, 234, 248, 0.62)';
        ctx.lineWidth = 1.8;
        ctx.strokeRect(box.x + 2, box.y + 4, box.w - 4, box.h - 4);
        for (let ix = box.x + 12; ix < box.x + box.w - 8; ix += 10) {
          ctx.beginPath();
          ctx.moveTo(ix, box.y + 4);
          ctx.lineTo(ix, box.y + box.h);
          ctx.stroke();
        }
        if (!isLight) {
          ctx.fillStyle = 'rgba(210, 220, 235, 0.32)';
          ctx.beginPath();
          ctx.arc(box.x + box.w * 0.5, box.y + box.h - 16, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (kind === 'spike_weight') {
        ctx.fillStyle = isLight ? '#0891b2' : '#141820';
        ctx.fillRect(box.x + 2, box.y + 6, box.w - 4, box.h - 6);
        ctx.strokeStyle = isLight ? '#cffafe' : 'rgba(225, 236, 250, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.strokeRect(box.x + 2, box.y + 6, box.w - 4, box.h - 6);
        ctx.beginPath();
        ctx.arc(box.x + box.w * 0.5, box.y + 4, 6, Math.PI, 0);
        ctx.stroke();
        ctx.fillStyle = isLight ? '#facc15' : 'rgba(235, 242, 255, 0.4)';
        ctx.fillRect(box.x + 8, box.y + 14, box.w - 16, 3);
      } else {
        ctx.fillStyle = isLight
          ? box.material === 'iron'
            ? '#0284c7'
            : '#b45309'
          : box.material === 'iron'
            ? '#12161d'
            : '#14110e';
        ctx.fillRect(box.x, box.y, box.w, box.h);
        ctx.fillStyle = isLight
          ? box.material === 'iron'
            ? '#38bdf8'
            : '#f59e0b'
          : box.material === 'iron'
            ? '#252c38'
            : '#26211c';
        ctx.fillRect(box.x + 1, box.y + 1, box.w - 2, 5);

        ctx.strokeStyle = isLight
          ? '#fef3c7'
          : box.material === 'iron'
            ? 'rgba(220, 230, 246, 0.55)'
            : 'rgba(205, 212, 224, 0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(box.x + 0.75, box.y + 0.75, box.w - 1.5, box.h - 1.5);

        ctx.strokeStyle = isLight ? 'rgba(255, 255, 255, 0.42)' : 'rgba(185, 195, 212, 0.28)';
        ctx.lineWidth = 1.2;
        if (box.material === 'wood') {
          ctx.strokeRect(box.x + 4, box.y + 4, box.w - 8, box.h - 8);
          ctx.beginPath();
          ctx.moveTo(box.x + 5, box.y + 5);
          ctx.lineTo(box.x + box.w - 5, box.y + box.h - 5);
          ctx.moveTo(box.x + box.w - 5, box.y + 5);
          ctx.lineTo(box.x + 5, box.y + box.h - 5);
          ctx.stroke();
        } else {
          ctx.strokeRect(box.x + 6, box.y + 6, box.w - 12, box.h - 12);
          ctx.fillStyle = isLight ? '#fde047' : 'rgba(225, 234, 248, 0.5)';
          ctx.fillRect(box.x + 3, box.y + 3, 2.5, 2.5);
          ctx.fillRect(box.x + box.w - 5.5, box.y + 3, 2.5, 2.5);
          ctx.fillRect(box.x + 3, box.y + box.h - 5.5, 2.5, 2.5);
          ctx.fillRect(box.x + box.w - 5.5, box.y + box.h - 5.5, 2.5, 2.5);
        }
      }
      ctx.restore();
    }
  }

  private renderPlayer(ctx: CanvasRenderingContext2D, rc: MonsterRenderContext): void {
    this.renderCharacter(ctx, rc, this.player, this.skinId, false);
  }

  private renderCharacter(
    ctx: CanvasRenderingContext2D,
    rc: MonsterRenderContext,
    p: RemotePlayerState | PlayerState,
    skinId: PlayerSkinId,
    isPartner: boolean
  ): void {
    const h = p.crouching ? CROUCH_H : PLAYER_H;
    const cx = p.x + PLAYER_W / 2;
    const footY = p.y + h;
    const isMoving = Math.abs(p.vx) > 20 && p.grounded;
    const isLight = this.lightingMode === 'light';
    const skin = getSkinDef(skinId);
    const activeRope = p.climbingLadderId
      ? this.level.ladders.find((l) => l.id === p.climbingLadderId && l.kind === 'rope')
      : undefined;
    const lean = this.getPlayerLean(p);
    const cosL = Math.cos(lean);
    const sinL = Math.sin(lean);
    const idleBreath = !isMoving && p.grounded ? Math.sin(this.worldTime * 2.7) * 0.65 : 0;

    const registerLocalEyes = (localX: number, localY: number, dimAlpha = 1) => {
      if (isLight || p.isBlinking) return;
      const sx = localX * p.squashX;
      const sy = localY * p.squashY;
      const worldEyeX = cx + sx * cosL - sy * sinL;
      const worldEyeY = footY + sx * sinL + sy * cosL;
      rc.eyeLights.push({
        screenX: worldEyeX - rc.camX + rc.shakeX,
        screenY: worldEyeY - rc.camY + rc.shakeY,
        radius: 1.65,
        color: isPartner ? '#93c5fd' : this.level.realm.eyeAccent,
        slit: false,
        angle: 0,
        glowRadius: 11,
        intensity: p.hiddenInShadow ? 0.25 : dimAlpha,
        isBackground: false,
        isPlayer: true,
      });
    };

    const drawHand = (hx: number, hy: number) => {
      if (!isLight) return;
      ctx.fillStyle = skin.skin;
      ctx.beginPath();
      ctx.arc(hx, hy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    };

    const drawTorso = (
      hipHalfW: number,
      shoulderHalfW: number,
      topY: number,
      botY: number,
      coatSway = 0,
      gazeDir = p.facing
    ) => {
      if (isLight) {
        if (skin.backpack) {
          ctx.fillStyle = skin.backpack;
          ctx.strokeStyle = 'rgba(15, 23, 42, 0.25)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(
            -gazeDir * (shoulderHalfW + 4.4),
            topY + 2,
            5.5,
            Math.max(10, (botY - topY) * 0.65),
            2
          );
          ctx.fill();
          ctx.stroke();
        }
        const grad = ctx.createLinearGradient(-shoulderHalfW, topY, shoulderHalfW, botY);
        grad.addColorStop(0, skin.coatTop);
        grad.addColorStop(0.55, skin.coatMid);
        grad.addColorStop(1, skin.coatBot);
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-hipHalfW + coatSway * 0.5, botY);
        ctx.lineTo(-shoulderHalfW, topY);
        ctx.lineTo(shoulderHalfW, topY);
        ctx.lineTo(hipHalfW + coatSway * 0.4, botY);
        ctx.closePath();
        ctx.fill();

        // Collar & warm fluttering scarf
        ctx.strokeStyle = skin.collar;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-shoulderHalfW + 0.8, topY + 0.8);
        ctx.lineTo(shoulderHalfW - 0.8, topY + 0.8);
        ctx.stroke();

        const scarfTailX = -gazeDir * (6.2 + Math.min(4.5, Math.abs(p.vx) / 70)) + coatSway * 0.7;
        ctx.fillStyle = isPartner ? '#38bdf8' : skin.scarf;
        ctx.beginPath();
        ctx.ellipse(0, topY + 0.5, shoulderHalfW + 0.6, 2.5, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-gazeDir * 2.5, topY + 1);
        ctx.quadraticCurveTo(scarfTailX * 0.6, topY + 3.5, scarfTailX, topY + 8.5);
        ctx.lineTo(scarfTailX + gazeDir * 2.4, topY + 6.5);
        ctx.closePath();
        ctx.fill();
        return;
      }

      const coatGrad = ctx.createLinearGradient(-7, topY, 7, botY);
      coatGrad.addColorStop(0, isPartner ? '#1c2433' : '#141821');
      coatGrad.addColorStop(0.55, '#040508');
      coatGrad.addColorStop(1, '#020203');
      ctx.fillStyle = coatGrad;
      ctx.beginPath();
      ctx.moveTo(-hipHalfW + coatSway * 0.6, botY);
      ctx.lineTo(-shoulderHalfW, topY);
      ctx.lineTo(shoulderHalfW, topY);
      ctx.lineTo(hipHalfW + coatSway * 0.4, botY);
      ctx.lineTo(2.8 + coatSway * 0.3, botY - 2.3);
      ctx.lineTo(0, botY + 1.3);
      ctx.lineTo(-3.2 + coatSway * 0.4, botY - 2.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isPartner ? 'rgba(147, 197, 253, 0.78)' : this.level.realm.rimColor;
      ctx.lineWidth = isPartner ? 1.1 : 0.9;
      ctx.beginPath();
      ctx.moveTo(-shoulderHalfW, topY);
      ctx.lineTo(shoulderHalfW, topY);
      ctx.stroke();
    };

    const drawHumanHead = (hx: number, hy: number, gazeDir: number, hairBias = 0) => {
      if (isLight) {
        // Neck
        ctx.fillStyle = skin.skinShade;
        ctx.beginPath();
        ctx.moveTo(hx - 2.5, hy + 5.5);
        ctx.lineTo(hx + 2.5, hy + 5.5);
        ctx.lineTo(hx + 2.2, hy + 10.5);
        ctx.lineTo(hx - 2.2, hy + 10.5);
        ctx.closePath();
        ctx.fill();

        // Face & jaw
        ctx.fillStyle = skin.skin;
        ctx.beginPath();
        ctx.arc(hx, hy - 1.2, 7.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(hx - gazeDir * 5, hy + 2.2);
        ctx.lineTo(hx + gazeDir * 6.2, hy + 2);
        ctx.lineTo(hx + gazeDir * 4.6, hy + 6.7);
        ctx.lineTo(hx - gazeDir * 3.6, hy + 6.3);
        ctx.closePath();
        ctx.fill();

        // Soft cheek/ear hint
        ctx.fillStyle = skin.skinShade;
        ctx.beginPath();
        ctx.arc(hx - gazeDir * 5.2, hy + 0.6, 1.8, 0, Math.PI * 2);
        ctx.fill();

        // Natural daylight eyes (crisp sclera + iris + blink)
        const ex = hx + gazeDir * 3.9;
        const ey = hy + 0.3;
        if (p.isBlinking) {
          ctx.strokeStyle = skin.hair;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(ex - 2.2, ey);
          ctx.lineTo(ex + 2.2, ey);
          ctx.stroke();
        } else {
          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.ellipse(ex - 1.3, ey, 1.5, 1.8, 0, 0, Math.PI * 2);
          ctx.ellipse(ex + 1.3, ey, 1.5, 1.8, 0, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = skin.eyeIris;
          ctx.beginPath();
          ctx.arc(ex - 1.1 + gazeDir * 0.35, ey + 0.1, 0.95, 0, Math.PI * 2);
          ctx.arc(ex + 1.5 + gazeDir * 0.35, ey + 0.1, 0.95, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(ex - 1.3, ey - 0.5, 0.4, 0, Math.PI * 2);
          ctx.arc(ex + 1.3, ey - 0.5, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }

        // Textured hair crown & windswept tuft
        const hairShift = -gazeDir * 1.8 - (p.vx / MOVE_SPEED) * 3.1 + hairBias;
        ctx.fillStyle = skin.hair;
        ctx.beginPath();
        ctx.arc(hx - gazeDir * 0.9, hy - 2.1, 7.6, Math.PI * 0.72, Math.PI * 1.98);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(hx - 6.2, hy - 4.5);
        ctx.lineTo(hx - 8.6 + hairShift, hy - 11.4);
        ctx.lineTo(hx - 2.4 + hairShift * 0.5, hy - 8.6);
        ctx.lineTo(hx + 1.4 + hairShift * 0.6, hy - 12.6);
        ctx.lineTo(hx + 4.8 + gazeDir * 2.2, hy - 9.4);
        ctx.lineTo(hx + gazeDir * 7.8, hy - 5.2);
        ctx.lineTo(hx + 5.8, hy - 4.2);
        ctx.closePath();
        ctx.fill();
        return;
      }

      ctx.fillStyle = '#030304';
      ctx.beginPath();
      ctx.moveTo(hx - 2.6, hy + 6);
      ctx.lineTo(hx + 2.6, hy + 6);
      ctx.lineTo(hx + 2.2, hy + 11);
      ctx.lineTo(hx - 2.2, hy + 11);
      ctx.closePath();
      ctx.fill();

      ctx.beginPath();
      ctx.arc(hx, hy - 1.2, 7.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx - gazeDir * 5.2, hy + 2.5);
      ctx.lineTo(hx + gazeDir * 6.4, hy + 2.2);
      ctx.lineTo(hx + gazeDir * 4.8, hy + 6.8);
      ctx.lineTo(hx - gazeDir * 3.8, hy + 6.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isPartner ? 'rgba(147, 197, 253, 0.78)' : this.level.realm.rimColor;
      ctx.lineWidth = isPartner ? 1.2 : 1.0;
      ctx.beginPath();
      ctx.arc(hx, hy - 1.2, 7.6, -Math.PI * 0.88, -Math.PI * 0.12);
      ctx.stroke();

      const hairShift = -gazeDir * 1.8 - (p.vx / MOVE_SPEED) * 3.1 + hairBias;
      ctx.fillStyle = '#030304';
      ctx.beginPath();
      ctx.moveTo(hx - 6.2, hy - 4.5);
      ctx.lineTo(hx - 8.6 + hairShift, hy - 11.4);
      ctx.lineTo(hx - 2.4 + hairShift * 0.5, hy - 8.6);
      ctx.lineTo(hx + 1.4 + hairShift * 0.6, hy - 12.6);
      ctx.lineTo(hx + 4.8 + gazeDir * 2.2, hy - 9.4);
      ctx.lineTo(hx + gazeDir * 7.8, hy - 5.2);
      ctx.lineTo(hx + 5.8, hy - 4.2);
      ctx.closePath();
      ctx.fill();
    };

    const drawLeg = (
      hipX: number,
      hipY: number,
      kneeX: number,
      kneeY: number,
      ankleX: number,
      ankleY: number,
      facingDir: number
    ) => {
      ctx.strokeStyle = isLight ? skin.pants : '#040507';
      ctx.lineWidth = 4.4;
      ctx.beginPath();
      ctx.moveTo(hipX, hipY);
      ctx.lineTo(kneeX, kneeY);
      ctx.stroke();

      ctx.lineWidth = 3.7;
      ctx.beginPath();
      ctx.moveTo(kneeX, kneeY);
      ctx.lineTo(ankleX, ankleY);
      ctx.stroke();

      if (isLight) {
        ctx.fillStyle = skin.shoeSole;
        ctx.beginPath();
        ctx.ellipse(ankleX + facingDir * 2.1, ankleY + 1.4, 4.3, 1.3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = skin.shoes;
        ctx.beginPath();
        ctx.ellipse(ankleX + facingDir * 2.0, ankleY + 0.4, 4.0, 1.8, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#030304';
        ctx.beginPath();
        ctx.ellipse(ankleX + facingDir * 2.1, ankleY + 0.8, 4.1, 2.0, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    ctx.save();
    ctx.translate(cx, footY);
    if (isPartner) {
      ctx.save();
      ctx.font = '600 10px ui-sans-serif, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.82)' : 'rgba(191, 219, 254, 0.9)';
      ctx.fillText("2-o'yinchi", 0, -64);
      ctx.restore();
    }
    ctx.scale(p.squashX, p.squashY);
    ctx.rotate(lean);
    if (p.hiddenInShadow) {
      ctx.globalAlpha = isLight ? 0.78 : 0.7;
    }

    ctx.fillStyle = isLight ? skin.coatBot : '#030304';
    ctx.strokeStyle = isLight ? skin.coatMid : '#030304';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // 1. LEDGE HANG / MANTLE UP / CLIMB DOWN ANIMATIONS
    if (p.ledgeGrab) {
      const lg = p.ledgeGrab;
      const gDir = lg.side;
      if (lg.mode === 'hang') {
        const sway = Math.sin(this.worldTime * 3.4) * 2.4;
        drawLeg(-2, -16, -2 + gDir * 4 + sway * 0.4, -7, -1 + sway, 1, gDir);
        drawLeg(2, -16, 2 + gDir * 2 + sway * 0.3, -6, 3 + sway, 3, gDir);

        drawTorso(5.5, 4.8, -39, -15, 0, gDir);

        ctx.strokeStyle = isLight ? skin.coatMid : '#040507';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(-3.5, -38);
        ctx.lineTo(gDir * 5, -52);
        ctx.moveTo(3.5, -38);
        ctx.lineTo(gDir * 7, -52);
        ctx.stroke();
        drawHand(gDir * 5, -52);
        drawHand(gDir * 7, -52);

        drawHumanHead(gDir * 1.5, -45, gDir, 0);
        registerLocalEyes(gDir * 5.2, -45);
        ctx.restore();
        return;
      }

      if (lg.mode === 'climb_up') {
        const t = lg.progress;
        const bodyTilt = (1 - t) * gDir * 0.45;
        ctx.save();
        ctx.rotate(bodyTilt);
        const kneeLift = Math.sin(Math.min(1, t * 1.3) * Math.PI) * 14;
        drawLeg(-2, -16, -2 + gDir * 8, -11 - kneeLift * 0.8, -3 + gDir * 4, -kneeLift * 0.4, gDir);
        drawLeg(2, -16, 2 + gDir * 3, -7, 1, 0, gDir);

        drawTorso(6, 5, -38, -15, 0, gDir);

        ctx.strokeStyle = isLight ? skin.coatTop : '#040507';
        ctx.lineWidth = 3.6;
        ctx.beginPath();
        ctx.moveTo(gDir * 2, -35);
        ctx.lineTo(gDir * 10, -24 - (1 - t) * 18);
        ctx.stroke();
        drawHand(gDir * 10, -24 - (1 - t) * 18);

        drawHumanHead(gDir * 2.5, -45, gDir, -gDir * 1.5);
        ctx.restore();
        registerLocalEyes(gDir * 6, -45);
        ctx.restore();
        return;
      }

      const t = lg.progress;
      const crouchBias = Math.sin(t * Math.PI) * 0.35;
      ctx.save();
      ctx.rotate(-gDir * crouchBias);
      drawLeg(-2, -16, -3 - gDir * 4, -8, -4 - gDir * 3, 2, gDir);
      drawLeg(2, -16, 1 - gDir * 2, -6, 1 - gDir * 1, 5, gDir);
      drawTorso(5.5, 4.8, -38, -15, 0, gDir);
      ctx.strokeStyle = isLight ? skin.coatTop : '#040507';
      ctx.lineWidth = 3.6;
      ctx.beginPath();
      ctx.moveTo(-gDir * 2, -36);
      ctx.lineTo(-gDir * 8, -46 + t * 8);
      ctx.stroke();
      drawHand(-gDir * 8, -46 + t * 8);
      drawHumanHead(-gDir * 1.5, -45, gDir, 0);
      ctx.restore();
      registerLocalEyes(gDir * 2.5, -45);
      ctx.restore();
      return;
    }

    // 2. LADDER / SWINGING ROPE CLIMBING
    if (p.climbingLadderId) {
      const climbSwing = Math.sin(p.climbCycle);
      if (activeRope) {
        const legSway = (activeRope.angularVel ?? 0) * 5;
        drawLeg(-2.5, -18, -3.5 + legSway * 0.4, -10 + climbSwing * 3, -2 + legSway, 1 + climbSwing * 4, p.facing);
        drawLeg(2.5, -18, 3.5 + legSway * 0.4, -8 - climbSwing * 3, 2 + legSway, 3 - climbSwing * 4, p.facing);
      } else {
        const leftKneeLift = Math.max(0, climbSwing) * 8;
        const rightKneeLift = Math.max(0, -climbSwing) * 8;
        drawLeg(-3.5, -18, -5.5, -10 - leftKneeLift, -3.5, -1 - leftKneeLift * 0.9, p.facing);
        drawLeg(3.5, -18, 5.5, -10 - rightKneeLift, 3.5, -1 - rightKneeLift * 0.9, p.facing);
      }

      drawTorso(5.8, 5.2, -38, -17, 0, p.facing);

      if (!isLight && p.flashlightOn) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(p.facing * 4.2, -33, 2.2, 4);
      }

      ctx.strokeStyle = isLight ? skin.coatMid : '#030304';
      ctx.lineWidth = 3.5;
      if (activeRope) {
        ctx.beginPath();
        ctx.moveTo(-3.2, -35);
        ctx.lineTo(-5, -44 + climbSwing * 4);
        ctx.lineTo(0, -54 + climbSwing * 5);
        ctx.moveTo(3.2, -35);
        ctx.lineTo(5, -46 - climbSwing * 4);
        ctx.lineTo(0, -58 - climbSwing * 5);
        ctx.stroke();
        drawHand(0, -54 + climbSwing * 5);
        drawHand(0, -58 - climbSwing * 5);
      } else {
        ctx.beginPath();
        ctx.moveTo(-4, -35);
        ctx.lineTo(-6, -42 + climbSwing * 5);
        ctx.lineTo(-3, -49 + climbSwing * 7);
        ctx.moveTo(4, -35);
        ctx.lineTo(6, -42 - climbSwing * 5);
        ctx.lineTo(3, -49 - climbSwing * 7);
        ctx.stroke();
        drawHand(-3, -49 + climbSwing * 7);
        drawHand(3, -49 - climbSwing * 7);
      }

      const ropeHeadX = activeRope ? -p.facing * 2.2 : 0;
      drawHumanHead(ropeHeadX, -45, p.facing, 0);
      registerLocalEyes(ropeHeadX + p.facing * 3.8 - 1.3, -44.7);
      registerLocalEyes(ropeHeadX + p.facing * 3.8 + 1.3, -44.7);
      ctx.restore();
      return;
    }

    // 3. CROUCHING STEALTH CRAWL
    if (p.crouching) {
      const crawl = isMoving ? Math.sin(p.walkCycle) * 5.5 : 0;
      drawLeg(-3, -10, -3 + p.facing * 4 + crawl * 0.6, -5, -4 + crawl, 0, p.facing);
      drawLeg(3, -10, 3 + p.facing * 4 - crawl * 0.6, -5, 4 - crawl, 0, p.facing);

      ctx.fillStyle = isLight ? skin.coatMid : '#040507';
      ctx.beginPath();
      ctx.ellipse(0, -15, 8.8, 7.6, p.facing * 0.28, 0, Math.PI * 2);
      ctx.fill();
      if (isLight) {
        ctx.fillStyle = isPartner ? '#38bdf8' : skin.scarf;
        ctx.beginPath();
        ctx.ellipse(p.facing * 2.5, -19.5, 4.2, 2.2, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isLight ? skin.coatTop : '#040507';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(p.facing * 2, -18);
      ctx.lineTo(p.facing * 9, -11);
      ctx.stroke();
      drawHand(p.facing * 9, -11);

      drawHumanHead(p.facing * 4.5, -23.5, p.facing, 0);
      registerLocalEyes(p.facing * 8.2, -23.5, 0.9);
      ctx.restore();
      return;
    }

    // 4. LIFELIKE STANDING / RUNNING / UPHILL CLIMBING / DOWNHILL DESCENDING / PUSH & PULL / AIRBORNE
    const phase = p.walkCycle;
    const speedRatio = Math.min(1, Math.abs(p.vx) / MOVE_SPEED);
    const slopeAngle = p.grounded && Math.abs(p.renderSlopeAngle) > 0.08 ? p.renderSlopeAngle : 0;
    const slopeTan = slopeAngle !== 0 ? Math.tan(Math.max(-0.56, Math.min(0.56, slopeAngle))) : 0;
    const slopeRel = slopeAngle * p.facing;
    const uphill = slopeRel < -0.08;
    const downhill = slopeRel > 0.08;
    const steepUphill = slopeRel < -0.22;
    const steepDownhill = slopeRel > 0.22;
    const isGrabbing = Boolean(p.grabbingBoxId || p.grabbingSpikeId);
    const isPulling = isGrabbing && p.vx * p.facing < -8;

    const strideAmp = isMoving
      ? (steepUphill ? 7.6 : uphill ? 8.4 : steepDownhill ? 6.6 : downhill ? 7.4 : isGrabbing ? 7.4 : 9.8) *
        Math.max(0.45, speedRatio)
      : 0;
    const kneeFlex = steepUphill ? 7.2 : uphill ? 5.6 : steepDownhill ? 6.0 : downhill ? 4.4 : 3.2;
    const hipDrop = p.grounded && (uphill || downhill) ? (steepDownhill ? 1.5 : steepUphill ? 1.0 : 0.4) : 0;

    // On slopes while standing still, plant front & back feet naturally along the terrain pitch
    const idleBackX = p.grounded ? (uphill || downhill ? -p.facing * 3.6 : -1.4) : -3.5;
    const idleFrontX = p.grounded ? (uphill || downhill ? p.facing * 3.8 : 1.4) : 4.5;

    const swingA = isMoving ? Math.sin(phase) * strideAmp : idleFrontX;
    const liftA = isMoving
      ? Math.max(0, -Math.cos(phase)) * (steepUphill ? 11.4 : uphill ? 9.6 : downhill ? 5.2 : 5.8)
      : p.grounded
        ? 0
        : 5.5;
    const swingB = isMoving ? -Math.sin(phase) * strideAmp : idleBackX;
    const liftB = isMoving
      ? Math.max(0, Math.cos(phase)) * (steepUphill ? 11.4 : uphill ? 9.6 : downhill ? 5.2 : 5.8)
      : p.grounded
        ? 0
        : 2.5;

    // Project planted foot heights strictly onto real hillside slopes only (0 on flat ground & obstacles)
    const slopeFootBiasA = Math.abs(slopeTan) > 0.08 ? Math.max(-9, Math.min(9, slopeTan * swingA)) : 0;
    const slopeFootBiasB = Math.abs(slopeTan) > 0.08 ? Math.max(-9, Math.min(9, slopeTan * swingB)) : 0;

    const kneeAx = swingA * 0.56 + p.facing * (kneeFlex + (liftA > 1 ? (uphill ? 3.8 : 2.6) : 0));
    const kneeAy = -10.5 + hipDrop - liftA * 0.68 + slopeFootBiasA * 0.5;
    const footAy = -0.8 - liftA + slopeFootBiasA;

    const kneeBx = swingB * 0.56 + p.facing * (kneeFlex + (liftB > 1 ? (uphill ? 3.8 : 2.6) : 0));
    const kneeBy = -10.5 + hipDrop - liftB * 0.68 + slopeFootBiasB * 0.5;
    const footBy = -0.8 - liftB + slopeFootBiasB;

    const hipBaseY = -19 + hipDrop;

    // Back leg
    drawLeg(-1.8, hipBaseY, kneeBx, kneeBy, swingB, footBy, p.facing);

    // Back arm: braking brace behind body on steep downhill, pumping/balancing otherwise
    if (!p.pushingDir && !isGrabbing && !steepUphill) {
      const airLift = !p.grounded ? Math.max(-7, Math.min(8, p.vy * 0.02)) : 0;
      if (steepDownhill) {
        const braceSway = isMoving ? Math.sin(phase) * 3.4 : 0;
        const elbowBackX = -p.facing * 5.2 - braceSway * 0.4;
        const elbowBackY = -26 + hipDrop + idleBreath * 0.4;
        const handBackX = -p.facing * (7.5 + Math.abs(braceSway) * 0.4) - braceSway;
        const handBackY = -14.5 + hipDrop - Math.abs(slopeTan) * 4;
        ctx.strokeStyle = isLight ? skin.coatBot : '#030405';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-p.facing * 2, -34 + hipDrop);
        ctx.lineTo(elbowBackX, elbowBackY);
        ctx.lineTo(handBackX, handBackY);
        ctx.stroke();
        drawHand(handBackX, handBackY);
      } else {
        const backArmSwing = isMoving
          ? Math.sin(phase) * (uphill ? 8.8 : downhill ? 6.2 : 7.8) * Math.max(0.55, speedRatio)
          : !p.grounded
            ? -p.facing * 5
            : Math.sin(this.worldTime * 2.1) * 0.6;
        const elbowBackX = -p.facing * 1.5 - backArmSwing * 0.5 - (downhill ? p.facing * 1.5 : 0);
        const elbowBackY = -26.5 + hipDrop + idleBreath * 0.5 - airLift * 0.4;
        const handBackX = -p.facing * 1.2 - backArmSwing * 1.15 + (isMoving ? p.facing * (uphill ? 3.2 : downhill ? 0.5 : 2.2) : 0);
        const handBackY = -18.5 + hipDrop + idleBreath * 0.6 - airLift * 0.85 - Math.abs(backArmSwing) * 0.18;
        ctx.strokeStyle = isLight ? skin.coatBot : '#030405';
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.moveTo(-p.facing * 2, -35 + hipDrop + idleBreath * 0.4);
        ctx.lineTo(elbowBackX, elbowBackY);
        ctx.lineTo(handBackX, handBackY);
        ctx.stroke();
        drawHand(handBackX, handBackY);
      }
    }

    // Front leg
    drawLeg(1.8, hipBaseY, kneeAx, kneeAy, swingA, footAy, p.facing);

    // Anatomical human torso
    const coatSway = -(p.vx / MOVE_SPEED) * 3.8 + Math.sin(this.worldTime * 4.5) * (isMoving ? 1.6 : 0.4);
    drawTorso(6.6, 4.9, -37.5 + hipDrop + idleBreath * 0.5, -15.5 + hipDrop, coatSway, p.facing);

    // Front Arm / Arms: Pushing/Pulling OR Uphill/Downhill Slope Kinematics OR Swinging Arm OR Flashlight
    ctx.strokeStyle = isLight ? skin.coatTop : '#040508';
    ctx.lineWidth = 3.5;
    if (p.pushingDir !== 0 || isGrabbing) {
      const pushThrust = isMoving ? Math.sin(phase) * 2.4 : 0;
      const handX = p.facing * (isPulling ? 15 : 13.5 + pushThrust);
      const handY = (isPulling ? -23 : -27.5) + hipDrop;
      ctx.beginPath();
      ctx.moveTo(-p.facing * 2, -33 + hipDrop);
      ctx.lineTo(p.facing * 5.5, -29 + hipDrop);
      ctx.lineTo(handX, handY + 2.5);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(p.facing * 1.5, -34.5 + hipDrop);
      ctx.lineTo(p.facing * 7.5, -31 + hipDrop);
      ctx.lineTo(handX, handY - 1.5);
      ctx.stroke();
      drawHand(handX, handY);
    } else if (steepUphill && !(!isLight && p.flashlightOn && !isMoving)) {
      // Realistic hands-forward hillside scrambling!
      const scrambleA = isMoving ? Math.sin(phase) * 5.4 : 0;
      const scrambleB = isMoving ? -Math.sin(phase) * 5.4 : 0;
      const targetHandY = -16 + hipDrop + Math.max(-7, slopeTan * p.facing * 10);
      ctx.beginPath();
      ctx.moveTo(-p.facing * 1.5, -34 + hipDrop);
      ctx.lineTo(p.facing * 7.8 + scrambleA * 0.45, -25 + hipDrop);
      ctx.lineTo(p.facing * 12.2 + scrambleA, targetHandY);
      ctx.moveTo(p.facing * 1.5, -34 + hipDrop);
      ctx.lineTo(p.facing * 8.6 + scrambleB * 0.45, -23 + hipDrop);
      ctx.lineTo(p.facing * 13.2 + scrambleB, targetHandY + 3);
      ctx.stroke();
      drawHand(p.facing * 12.2 + scrambleA, targetHandY);
      drawHand(p.facing * 13.2 + scrambleB, targetHandY + 3);
    } else if (steepDownhill && isLight) {
      // Counterbalance forward-out arm during steep downhill descent
      const balSway = isMoving ? -Math.sin(phase) * 3.8 : 0;
      const elbowFrontX = p.facing * 5.5 + balSway * 0.4;
      const elbowFrontY = -27 + hipDrop;
      const handFrontX = p.facing * 10.5 + balSway;
      const handFrontY = -21 + hipDrop;
      ctx.beginPath();
      ctx.moveTo(p.facing * 1.2, -34.5 + hipDrop);
      ctx.lineTo(elbowFrontX, elbowFrontY);
      ctx.lineTo(handFrontX, handFrontY);
      ctx.stroke();
      drawHand(handFrontX, handFrontY);
    } else if (p.stumbleTimer > 0) {
      ctx.beginPath();
      ctx.moveTo(0, -34 + hipDrop);
      ctx.lineTo(p.facing * 11, -37 + hipDrop);
      ctx.lineTo(p.facing * 16, -32 + hipDrop);
      ctx.stroke();
      drawHand(p.facing * 16, -32 + hipDrop);
    } else if (isLight) {
      // NO FLASHLIGHT in Light Mode: lifelike front arm swinging opposite back arm
      const airLift = !p.grounded ? Math.max(-7, Math.min(8, p.vy * 0.02)) : 0;
      const frontArmSwing = isMoving
        ? -Math.sin(phase) * (uphill ? 8.8 : downhill ? 6.2 : 7.8) * Math.max(0.55, speedRatio)
        : !p.grounded
          ? p.facing * 6.2
          : -Math.sin(this.worldTime * 2.1) * 0.6;
      const elbowFrontX = p.facing * 1.5 - frontArmSwing * 0.55 + p.facing * (uphill ? 2.2 : 1.4);
      const elbowFrontY = -26.5 + hipDrop + idleBreath * 0.5 - airLift * 0.45;
      const handFrontX = p.facing * 2.2 - frontArmSwing * 1.1 + (isMoving ? p.facing * (uphill ? 3.4 : 2.6) : 0);
      const handFrontY = -18.5 + hipDrop + idleBreath * 0.6 - airLift * 0.9 - Math.abs(frontArmSwing) * 0.22;
      ctx.beginPath();
      ctx.moveTo(p.facing * 1.2, -34.5 + hipDrop + idleBreath * 0.4);
      ctx.lineTo(elbowFrontX, elbowFrontY);
      ctx.lineTo(handFrontX, handFrontY);
      ctx.stroke();
      drawHand(handFrontX, handFrontY);
    } else {
      const elbowX = Math.cos(p.flashlightAngle) * 6.5;
      const elbowY = -30 + hipDrop + Math.sin(p.flashlightAngle) * 5.5;
      const aimX = Math.cos(p.flashlightAngle) * 12;
      const aimY = -30 + hipDrop + Math.sin(p.flashlightAngle) * 12;
      ctx.beginPath();
      ctx.moveTo(0, -34 + hipDrop);
      ctx.lineTo(elbowX, elbowY);
      ctx.lineTo(aimX, aimY);
      ctx.stroke();

      ctx.save();
      ctx.translate(aimX, aimY);
      ctx.rotate(p.flashlightAngle);
      const flGrad = ctx.createLinearGradient(0, -3, 0, 3);
      flGrad.addColorStop(0, '#465063');
      flGrad.addColorStop(0.5, '#191d26');
      flGrad.addColorStop(1, '#090b0f');
      ctx.fillStyle = flGrad;
      ctx.strokeStyle = 'rgba(220, 232, 248, 0.72)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-3.5, -2.1);
      ctx.lineTo(3.5, -2.1);
      ctx.lineTo(6.2, -3.2);
      ctx.lineTo(6.2, 3.2);
      ctx.lineTo(3.5, 2.1);
      ctx.lineTo(-3.5, 2.1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      if (p.flashlightOn) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(5.6, -2.5, 2.2, 5);
      }
      ctx.restore();
    }

    const headSlopeShift = uphill ? p.facing * 1.2 : downhill ? p.facing * 1.6 : 0;
    const headY = -44.5 + hipDrop + idleBreath * 0.8 + (isMoving ? Math.abs(Math.sin(phase)) * -1.4 : 0);
    drawHumanHead(headSlopeShift, headY, p.facing, 0);

    const eyeOffsetX = headSlopeShift + p.facing * 4.2;
    const eyeY = headY + 0.3;
    registerLocalEyes(eyeOffsetX - 1.5, eyeY);
    registerLocalEyes(eyeOffsetX + 1.5, eyeY);

    ctx.restore();
  }

  private renderDeadPlayer(ctx: CanvasRenderingContext2D): void {
    this.renderDeadCharacter(ctx, this.player, this.skinId);
  }

  private renderDeadCharacter(
    ctx: CanvasRenderingContext2D,
    p: Pick<PlayerState, 'x' | 'y' | 'crouching' | 'facing' | 'deathMode' | 'deathAngle' | 'deathPinX' | 'deathPinY'>,
    skinId: PlayerSkinId
  ): void {
    const h = p.crouching ? CROUCH_H : PLAYER_H;
    const cx = p.x + PLAYER_W * 0.5;
    const cy = p.y + h * 0.52;
    const mode = p.deathMode;
    const isLight = this.lightingMode === 'light';
    const skin = getSkinDef(skinId);

    ctx.save();
    if (mode === 'impaled_spike' || mode === 'impaled_blade') {
      const px = p.deathPinX || cx;
      const py = p.deathPinY || cy;
      ctx.translate(px, py);
      ctx.rotate(p.deathAngle || p.facing * 0.48);

      if (!isLight) {
        ctx.fillStyle = 'rgba(135, 10, 18, 0.85)';
        ctx.beginPath();
        ctx.ellipse(0, 2, 11, 5.5, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.strokeStyle = isLight ? skin.pants : '#040507';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-4, 6);
      ctx.lineTo(-10, 18);
      ctx.lineTo(-13, 27);
      ctx.moveTo(4, 6);
      ctx.lineTo(11, 16);
      ctx.lineTo(9, 28);
      ctx.stroke();

      ctx.strokeStyle = isLight ? skin.coatMid : '#040507';
      ctx.beginPath();
      ctx.moveTo(-4, -8);
      ctx.lineTo(-13, 3);
      ctx.moveTo(4, -8);
      ctx.lineTo(12, 4);
      ctx.stroke();

      ctx.fillStyle = isLight ? skin.coatMid : '#030304';
      ctx.beginPath();
      ctx.ellipse(0, -1, 7, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isLight ? skin.skin : '#030304';
      ctx.beginPath();
      ctx.arc(p.facing * 2, -18, 7.6, 0, Math.PI * 2);
      ctx.fill();
      if (isLight) {
        ctx.fillStyle = skin.hair;
        ctx.beginPath();
        ctx.arc(p.facing * 1.4, -20, 7.6, Math.PI * 0.8, Math.PI * 2.05);
        ctx.fill();
      } else {
        ctx.fillStyle = '#991b1b';
        ctx.beginPath();
        ctx.arc(0, -2, 3.6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (mode === 'crushed') {
      ctx.translate(cx, p.y + h - 4);
      if (!isLight) {
        ctx.fillStyle = 'rgba(130, 8, 16, 0.88)';
        ctx.beginPath();
        ctx.ellipse(0, 1, 24, 5, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.fillStyle = isLight ? skin.coatMid : '#030304';
      ctx.beginPath();
      ctx.ellipse(0, -2, 19, 4.2, 0, 0, Math.PI * 2);
      ctx.fill();
    } else if (mode === 'electrocuted') {
      const jitterX = (Math.random() - 0.5) * 4;
      const jitterY = (Math.random() - 0.5) * 4;
      ctx.translate(cx + jitterX, cy + jitterY);
      ctx.rotate(p.deathAngle);
      ctx.fillStyle = isLight ? skin.coatMid : '#030304';
      ctx.strokeStyle = isLight ? '#0284c7' : '#93c5fd';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.5, 13, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isLight ? skin.skin : '#030304';
      ctx.beginPath();
      ctx.arc(0, -17, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(-12, -10);
      ctx.lineTo(12, 8);
      ctx.moveTo(10, -16);
      ctx.lineTo(-10, 14);
      ctx.stroke();
    } else {
      ctx.translate(cx, cy);
      ctx.rotate(p.deathAngle);

      ctx.strokeStyle = isLight ? skin.pants : '#040507';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-3, 9);
      ctx.lineTo(-8, 18);
      ctx.lineTo(-5, 27);
      ctx.moveTo(3, 9);
      ctx.lineTo(9, 17);
      ctx.lineTo(12, 26);
      ctx.stroke();

      ctx.strokeStyle = isLight ? skin.coatTop : '#040507';
      ctx.beginPath();
      ctx.moveTo(-4, -9);
      ctx.lineTo(-13, -15);
      ctx.moveTo(4, -9);
      ctx.lineTo(14, -4);
      ctx.stroke();

      ctx.fillStyle = isLight ? skin.coatMid : '#030304';
      ctx.beginPath();
      ctx.ellipse(0, -1, 6.6, 12.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = isLight ? skin.skin : '#030304';
      ctx.beginPath();
      ctx.arc(p.facing * 1.5, -18, 7.5, 0, Math.PI * 2);
      ctx.fill();

      if (isLight) {
        ctx.fillStyle = skin.hair;
        ctx.beginPath();
        ctx.arc(p.facing * 1.0, -20, 7.5, Math.PI * 0.8, Math.PI * 2.05);
        ctx.fill();
      } else {
        ctx.fillStyle = 'rgba(145, 14, 24, 0.72)';
        ctx.beginPath();
        ctx.ellipse(p.facing * 2, 2, 4.5, 3, 0.4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  private renderParticles(ctx: CanvasRenderingContext2D): void {
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }
}
