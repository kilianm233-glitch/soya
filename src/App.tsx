import { Maximize2, Minimize2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { GameHUD } from './components/GameHUD';
import { GameModals } from './components/GameModals';
import { TitleOverlay } from './components/TitleOverlay';
import { soundEngine } from './game/audio';
import { CoopSessionManager, CoopUiSnapshot } from './game/coop';
import { LimboGameEngine } from './game/engine';
import { TOTAL_LEVELS } from './game/levelGenerator';
import { DifficultyMode, GamePhase, HudSnapshot, LightingMode, PlayerSkinId } from './game/types';
import { getSkinDef, PLAYER_SKINS } from './game/skins';

const INITIAL_COOP_UI: CoopUiSnapshot = {
  role: 'none',
  status: 'idle',
  code: null,
  partnerConnected: false,
  errorUz: null,
};

const SAVED_LEVEL_KEY = 'soya_saved_level_v1';
const SAVED_RELICS_KEY = 'soya_saved_relics_v1';
const SAVED_LIGHTING_KEY = 'soya_lighting_mode_v1';
const SAVED_COINS_KEY = 'soya_coins_v1';
const SAVED_SKINS_KEY = 'soya_unlocked_skins_v1';
const SAVED_SKIN_KEY = 'soya_selected_skin_v1';

const INITIAL_HUD: HudSnapshot = {
  levelNumber: 1,
  totalLevels: TOTAL_LEVELS,
  difficulty: 'Normal',
  realmNameUz: "O'lik O'rmon va Xarobalar",
  dimensionNameUz: "La'natlangan tumanli o'rmon",
  objectiveUz: "Topshiriq: O'rmondan o'ting",
  hintUz: 'A/D bilan yuring · W yoki Space bilan sakrang',
  deaths: 0,
  elapsedSeconds: 0,
  relicsCount: 0,
  droppedRelicsHere: 0,
  rocksCount: 0,
  isBossLevel: false,
  nearbyPromptUz: null,
  isHidden: false,
  dangerLevel: 0,
  nearbyMonsterNameUz: null,
  flashlightOn: true,
  lightingMode: 'dark',
  skinId: 'classic',
  coopCode: null,
  coopRole: 'none',
  coopPartnerConnected: false,
};

function readSavedLevel(): number {
  try {
    const raw = window.localStorage.getItem(SAVED_LEVEL_KEY);
    const parsed = raw ? parseInt(raw, 10) : 1;
    return Number.isFinite(parsed) && parsed >= 1 && parsed <= TOTAL_LEVELS ? parsed : 1;
  } catch {
    return 1;
  }
}

function writeSavedLevel(level: number): void {
  try {
    window.localStorage.setItem(SAVED_LEVEL_KEY, String(level));
  } catch {
    // ignore storage restriction
  }
}

function readSavedRelics(): number {
  try {
    const raw = window.localStorage.getItem(SAVED_RELICS_KEY);
    const parsed = raw ? parseInt(raw, 10) : 0;
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function writeSavedRelics(relics: number): void {
  try {
    window.localStorage.setItem(SAVED_RELICS_KEY, String(relics));
  } catch {
    // ignore storage restriction
  }
}

function readSavedCoins(): number {
  try {
    const raw = window.localStorage.getItem(SAVED_COINS_KEY);
    if (raw !== null) {
      const parsed = parseInt(raw, 10);
      return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    }
    return readSavedRelics();
  } catch {
    return 0;
  }
}

function writeSavedCoins(coins: number): void {
  try {
    window.localStorage.setItem(SAVED_COINS_KEY, String(Math.max(0, Math.floor(coins))));
  } catch {
    // ignore storage restriction
  }
}

function readUnlockedSkins(): PlayerSkinId[] {
  try {
    const raw = window.localStorage.getItem(SAVED_SKINS_KEY);
    if (!raw) return ['classic'];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return ['classic'];
    const validIds = new Set(PLAYER_SKINS.map((s) => s.id));
    const filtered = parsed.filter((id): id is PlayerSkinId => validIds.has(id));
    if (!filtered.includes('classic')) filtered.unshift('classic');
    return filtered;
  } catch {
    return ['classic'];
  }
}

function writeUnlockedSkins(skins: PlayerSkinId[]): void {
  try {
    window.localStorage.setItem(SAVED_SKINS_KEY, JSON.stringify(skins));
  } catch {
    // ignore storage restriction
  }
}

function readSelectedSkin(unlocked: PlayerSkinId[]): PlayerSkinId {
  try {
    const raw = window.localStorage.getItem(SAVED_SKIN_KEY) as PlayerSkinId | null;
    if (raw && unlocked.includes(raw)) return raw;
    return 'classic';
  } catch {
    return 'classic';
  }
}

function writeSelectedSkin(skinId: PlayerSkinId): void {
  try {
    window.localStorage.setItem(SAVED_SKIN_KEY, skinId);
  } catch {
    // ignore storage restriction
  }
}

function readSavedLightingMode(): LightingMode {
  try {
    const raw = window.localStorage.getItem(SAVED_LIGHTING_KEY);
    return raw === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

function writeSavedLightingMode(mode: LightingMode): void {
  try {
    window.localStorage.setItem(SAVED_LIGHTING_KEY, mode);
  } catch {
    // ignore storage restriction
  }
}

function detectMobileOrTouch(): boolean {
  if (typeof window === 'undefined') return false;
  const coarse = window.matchMedia?.('(pointer: coarse)').matches ?? false;
  const hasTouch = 'ontouchstart' in window || navigator.maxTouchPoints > 0;
  const narrow = window.innerWidth < 900;
  return coarse || hasTouch || narrow;
}

export default function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LimboGameEngine | null>(null);
  const coopRef = useRef<CoopSessionManager | null>(null);

  const [difficulty, setDifficulty] = useState<DifficultyMode>('Normal');
  const difficultyRef = useRef<DifficultyMode>('Normal');
  const [lightingMode, setLightingMode] = useState<LightingMode>(() => readSavedLightingMode());
  const lightingModeRef = useRef<LightingMode>(lightingMode);
  const [coins, setCoins] = useState<number>(() => readSavedCoins());
  const [unlockedSkins, setUnlockedSkins] = useState<PlayerSkinId[]>(() => readUnlockedSkins());
  const [selectedSkinId, setSelectedSkinId] = useState<PlayerSkinId>(() =>
    readSelectedSkin(readUnlockedSkins())
  );
  const selectedSkinIdRef = useRef<PlayerSkinId>(selectedSkinId);
  const [isMobileTouch, setIsMobileTouch] = useState<boolean>(() => detectMobileOrTouch());
  const [isFullscreen, setIsFullscreen] = useState<boolean>(() =>
    typeof document !== 'undefined' ? Boolean(document.fullscreenElement) : false
  );
  const [coopUi, setCoopUi] = useState<CoopUiSnapshot>(INITIAL_COOP_UI);
  const [savedLevel, setSavedLevel] = useState<number>(() => readSavedLevel());
  const [savedRelics, setSavedRelics] = useState<number>(() => readSavedRelics());
  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const phaseRef = useRef<GamePhase>('TITLE_MENU');
  const [hud, setHud] = useState<HudSnapshot>(() => ({
    ...INITIAL_HUD,
    lightingMode: readSavedLightingMode(),
    skinId: selectedSkinId,
  }));
  const [muted, setMuted] = useState(false);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', lightingMode === 'dark');
    lightingModeRef.current = lightingMode;
    writeSavedLightingMode(lightingMode);
    engineRef.current?.setLightingMode(lightingMode);
  }, [lightingMode]);

  useEffect(() => {
    selectedSkinIdRef.current = selectedSkinId;
    writeSelectedSkin(selectedSkinId);
    engineRef.current?.setSkinId(selectedSkinId);
  }, [selectedSkinId]);

  useEffect(() => {
    const updateDeviceMode = () => setIsMobileTouch(detectMobileOrTouch());
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement));
    updateDeviceMode();
    syncFullscreen();
    window.addEventListener('resize', updateDeviceMode);
    document.addEventListener('fullscreenchange', syncFullscreen);
    const mq = window.matchMedia?.('(pointer: coarse)');
    mq?.addEventListener?.('change', updateDeviceMode);
    return () => {
      window.removeEventListener('resize', updateDeviceMode);
      document.removeEventListener('fullscreenchange', syncFullscreen);
      mq?.removeEventListener?.('change', updateDeviceMode);
    };
  }, []);

  const updatePhase = useCallback((next: GamePhase) => {
    phaseRef.current = next;
    setPhase(next);
    engineRef.current?.setPhase(next);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;

    const engine = new LimboGameEngine(
      canvas,
      (snapshot) => {
        setHud(snapshot);
        if (snapshot.lightingMode !== lightingModeRef.current) {
          lightingModeRef.current = snapshot.lightingMode;
          setLightingMode(snapshot.lightingMode);
        }
      },
      (nextPhase) => {
        phaseRef.current = nextPhase;
        setPhase(nextPhase);
      },
      (nextLevel, relics) => {
        setSavedLevel((prev) => {
          const best = Math.max(prev, nextLevel);
          writeSavedLevel(best);
          return best;
        });
        setSavedRelics(relics);
        writeSavedRelics(relics);
      },
      (earnedCoins) => {
        setCoins((prev) => {
          const next = prev + earnedCoins;
          writeSavedCoins(next);
          return next;
        });
      }
    );
    engine.setLightingMode(lightingModeRef.current);
    engine.setSkinId(selectedSkinIdRef.current);
    engineRef.current = engine;

    const coop = new CoopSessionManager({
      onUiChange: (ui) => {
        setCoopUi(ui);
        engine.setCoopMeta(ui.role, ui.code, ui.partnerConnected);
      },
      onPacket: (packet) => {
        engine.applyRemotePacket(packet);
      },
      onPartnerConnected: () => {
        coop.send({ kind: 'HELLO', skinId: selectedSkinIdRef.current });
      },
      onPartnerDisconnected: () => {
        engine.clearRemotePartner();
      },
    });
    coopRef.current = coop;
    engine.setCoopSender((packet) => coop.send(packet));

    const handleResize = () => {
      if (!container) return;
      engine.resize(container.clientWidth, container.clientHeight);
    };

    handleResize();
    const ro = new ResizeObserver(handleResize);
    ro.observe(container);

    engine.startLoop();

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isInputFocused =
        target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA';

      if (phaseRef.current === 'TITLE_MENU') {
        if (!isInputFocused && (e.code === 'Enter' || e.code === 'Space')) {
          e.preventDefault();
          engine.startNewGame(difficultyRef.current, 1, 0);
        }
        return;
      }

      if (
        e.code === 'Space' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowLeft' ||
        e.code === 'ArrowRight'
      ) {
        e.preventDefault();
      }

      if (e.code === 'Escape') {
        if (phaseRef.current === 'PLAYING') {
          updatePhase('PAUSED');
        } else if (phaseRef.current === 'PAUSED') {
          updatePhase('PLAYING');
        }
        return;
      }

      engine.handleKeyDown(e.code);
    };

    const onKeyUp = (e: KeyboardEvent) => {
      engine.handleKeyUp(e.code);
    };

    const onWindowBlur = () => {
      engine.clearInput();
      if (phaseRef.current === 'PLAYING') {
        updatePhase('PAUSED');
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onWindowBlur);

    return () => {
      ro.disconnect();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onWindowBlur);
      coop.destroy();
      coopRef.current = null;
      engine.setCoopSender(undefined);
      engine.stopLoop();
      engineRef.current = null;
    };
  }, [updatePhase]);

  const handleSelectDifficulty = useCallback((mode: DifficultyMode) => {
    difficultyRef.current = mode;
    setDifficulty(mode);
    engineRef.current?.previewDimensionForMenu(mode, 1);
  }, []);

  const handleSelectLightingMode = useCallback((mode: LightingMode) => {
    setLightingMode(mode);
  }, []);

  const handleToggleLightingMode = useCallback(() => {
    setLightingMode((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  const handleSelectOrBuySkin = useCallback(
    (skinId: PlayerSkinId) => {
      if (unlockedSkins.includes(skinId)) {
        setSelectedSkinId(skinId);
        return;
      }
      const def = getSkinDef(skinId);
      if (coins < def.priceCoins) return;
      const nextCoins = coins - def.priceCoins;
      const nextUnlocked = [...unlockedSkins, skinId];
      setCoins(nextCoins);
      writeSavedCoins(nextCoins);
      setUnlockedSkins(nextUnlocked);
      writeUnlockedSkins(nextUnlocked);
      setSelectedSkinId(skinId);
    },
    [coins, unlockedSkins]
  );

  const handleStartNew = useCallback((startLevel = 1) => {
    engineRef.current?.startNewGame(difficultyRef.current, startLevel, 0);
  }, []);

  const handleContinueSaved = useCallback(() => {
    engineRef.current?.startNewGame(difficultyRef.current, savedLevel, savedRelics);
  }, [savedLevel, savedRelics]);

  const handleToggleMute = useCallback(() => {
    soundEngine.unlock();
    setMuted(soundEngine.toggleMute());
  }, []);

  const handleToggleFlashlight = useCallback(() => {
    engineRef.current?.toggleFlashlight();
  }, []);

  const handlePause = useCallback(() => {
    if (phaseRef.current === 'PLAYING') {
      updatePhase('PAUSED');
    }
  }, [updatePhase]);

  const handleResume = useCallback(() => {
    if (phaseRef.current === 'PAUSED') {
      updatePhase('PLAYING');
    }
  }, [updatePhase]);

  const handleRestartCheckpoint = useCallback(() => {
    engineRef.current?.restartFromCheckpoint();
  }, []);

  const handleBackToTitle = useCallback(() => {
    updatePhase('TITLE_MENU');
    engineRef.current?.previewDimensionForMenu(difficultyRef.current, 1);
  }, [updatePhase]);

  const handleCreateWorld = useCallback(() => {
    coopRef.current?.createWorld();
  }, []);

  const handleJoinWorld = useCallback((code: string) => {
    coopRef.current?.joinWorld(code);
  }, []);

  const handleDisconnectCoop = useCallback(() => {
    coopRef.current?.disconnect();
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    try {
      if (!document.fullscreenElement) {
        void document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        void document.exitFullscreen?.().catch(() => {});
      }
    } catch {
      // fullscreen blocked by browser/iframe policy
    }
  }, []);

  const handleTouchAction = useCallback(
    (
      action: 'left' | 'right' | 'jump' | 'interact' | 'crouch' | 'throw' | 'flashlight',
      active: boolean
    ) => {
      engineRef.current?.setTouchAction(action, active);
    },
    []
  );

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#9bc5e8] dark:bg-[#040405]">
      {/* Isolated Canvas Mount */}
      <div
        ref={containerRef}
        className="h-full w-full touch-none"
        onPointerMove={(e) => engineRef.current?.handlePointerMove(e.clientX, e.clientY)}
      >
        <canvas ref={canvasRef} className="block h-full w-full touch-none" />
      </div>

      {/* Title Screen */}
      {phase === 'TITLE_MENU' && (
        <TitleOverlay
          difficulty={difficulty}
          lightingMode={lightingMode}
          isMobileTouch={isMobileTouch}
          savedLevel={savedLevel}
          savedRelics={savedRelics}
          coins={coins}
          unlockedSkins={unlockedSkins}
          selectedSkinId={selectedSkinId}
          coopUi={coopUi}
          onSelectDifficulty={handleSelectDifficulty}
          onSelectLightingMode={handleSelectLightingMode}
          onSelectOrBuySkin={handleSelectOrBuySkin}
          onStartNew={handleStartNew}
          onContinueSaved={handleContinueSaved}
          onCreateWorld={handleCreateWorld}
          onJoinWorld={handleJoinWorld}
          onDisconnectCoop={handleDisconnectCoop}
        />
      )}

      {/* Active Gameplay HUD */}
      {phase !== 'TITLE_MENU' && (
        <GameHUD
          hud={hud}
          muted={muted}
          isMobileTouch={isMobileTouch}
          onToggleMute={handleToggleMute}
          onToggleFlashlight={handleToggleFlashlight}
          onToggleLightingMode={handleToggleLightingMode}
          onPause={handlePause}
          onRestartCheckpoint={handleRestartCheckpoint}
          onTouchAction={handleTouchAction}
        />
      )}

      {/* Bottom-Left Fullscreen Toggle Button (Visible before starting & during play) */}
      <button
        type="button"
        onClick={handleToggleFullscreen}
        aria-label={isFullscreen ? 'Oddiy ekranga qaytarish' : "To'liq ekranga o'tish"}
        title={isFullscreen ? 'Oddiy ekranga qaytarish' : "To'liq ekranga o'tish"}
        className={`fixed z-40 inline-flex min-h-[42px] items-center justify-center gap-2 rounded-sm border border-slate-900/20 bg-white/88 px-3 py-2 text-xs font-medium tracking-wide text-slate-900 backdrop-blur-sm transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/20 dark:bg-[#07080a]/90 dark:text-[#e8eaed] dark:hover:border-white/45 dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer ${
          isMobileTouch && phase !== 'TITLE_MENU' ? 'bottom-[4.9rem] left-3' : 'bottom-4 left-4'
        }`}
      >
        {isFullscreen ? (
          <Minimize2 className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Maximize2 className="h-4 w-4" aria-hidden="true" />
        )}
        <span className={phase !== 'TITLE_MENU' && isMobileTouch ? 'hidden' : 'inline'}>
          {isFullscreen ? 'Joyiga qaytarish' : "To'liq ekran"}
        </span>
      </button>

      {/* Level Transition, Pause & Victory Modals */}
      <GameModals
        phase={phase}
        hud={hud}
        onResume={handleResume}
        onRestartCheckpoint={handleRestartCheckpoint}
        onToggleLightingMode={handleToggleLightingMode}
        onBackToTitle={handleBackToTitle}
        onPlayAgain={() => handleStartNew(1)}
      />
    </main>
  );
}
