import {
  Flashlight,
  FlashlightOff,
  Moon,
  Pause,
  RotateCcw,
  Sun,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { HudSnapshot } from '../game/types';

interface GameHUDProps {
  hud: HudSnapshot;
  muted: boolean;
  isMobileTouch: boolean;
  onToggleMute: () => void;
  onToggleFlashlight: () => void;
  onToggleLightingMode: () => void;
  onPause: () => void;
  onRestartCheckpoint: () => void;
  onTouchAction: (
    action: 'left' | 'right' | 'jump' | 'interact' | 'crouch' | 'throw' | 'flashlight',
    active: boolean
  ) => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GameHUD({
  hud,
  muted,
  isMobileTouch,
  onToggleMute,
  onToggleFlashlight,
  onToggleLightingMode,
  onPause,
  onRestartCheckpoint,
  onTouchAction,
}: GameHUDProps) {
  const isDark = hud.lightingMode === 'dark';

  const utilBtnClass =
    'flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 border-slate-900/20 bg-white/85 text-slate-800 backdrop-blur-sm hover:border-slate-900/45 hover:text-slate-950 focus-visible:outline-slate-900 dark:border-white/15 dark:bg-[#07080a]/80 dark:text-[#d8dde6] dark:hover:border-white/35 dark:hover:text-white dark:focus-visible:outline-white cursor-pointer';

  const touchBtnBase =
    'touch-none select-none flex items-center justify-center rounded-sm border font-medium transition-colors duration-100 border-slate-900/25 bg-white/85 text-slate-900 backdrop-blur-sm active:bg-slate-900 active:text-white dark:border-white/25 dark:bg-[#08090b]/80 dark:text-white dark:active:bg-white/25';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 flex flex-col justify-between p-3 sm:p-5">
      {/* Top Row: Left utility & dimension info / Right minimalist Topshiriqlar paneli */}
      <div className="flex items-start justify-between gap-2 sm:gap-4">
        {/* Top-Left: Controls & Dimension */}
        <div className="flex min-w-0 flex-col gap-1.5 sm:gap-2">
          <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={onPause}
              aria-label="Pauza (Esc)"
              title="Pauza (Esc)"
              className={utilBtnClass}
            >
              <Pause className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onRestartCheckpoint}
              aria-label="Tekshiruv nuqtasidan qayta (R)"
              title="Qayta boshlash (R)"
              className={utilBtnClass}
            >
              <RotateCcw className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
              title={muted ? 'Ovozni yoqish' : "Ovozni o'chirish"}
              className={utilBtnClass}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onToggleLightingMode}
              aria-label={isDark ? "Yorug' rejimga o'tish" : "Qorong'i rejimga o'tish"}
              title={isDark ? "Yorug' rejim (Quyoshli)" : "Qorong'i rejim (Limbo)"}
              className={utilBtnClass}
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
            {isDark && (
              <button
                type="button"
                onClick={onToggleFlashlight}
                aria-label={hud.flashlightOn ? "Fonarni o'chirish (L)" : 'Fonarni yoqish (L)'}
                title={hud.flashlightOn ? "Fonarni o'chirish (L)" : 'Fonarni yoqish (L)'}
                className={`flex h-10 w-10 items-center justify-center rounded-sm border transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer sm:h-11 sm:w-11 ${
                  hud.flashlightOn
                    ? 'border-white/35 bg-[#12151c]/90 text-white'
                    : 'border-white/15 bg-[#07080a]/80 text-[#7c8594] hover:border-white/35 hover:text-white'
                }`}
              >
                {hud.flashlightOn ? (
                  <Flashlight className="h-4 w-4" />
                ) : (
                  <FlashlightOff className="h-4 w-4" />
                )}
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-800 dark:text-[#b8c0cc]/85 sm:gap-2 sm:text-xs">
            {hud.isBossLevel && (
              <>
                <span className="font-semibold tracking-widest text-slate-950 dark:text-[#f4f6f8]">
                  BOSS
                </span>
                <span aria-hidden="true">·</span>
              </>
            )}
            <span className="hidden font-medium tracking-wide text-slate-900 dark:text-[#e2e6ec] sm:inline">
              {hud.dimensionNameUz}
            </span>
            <span className="hidden sm:inline" aria-hidden="true">
              ·
            </span>
            <span className="font-mono-tabular font-medium">{formatTime(hud.elapsedSeconds)}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono-tabular">O&apos;lim: {hud.deaths}</span>
            {hud.isHidden && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-medium text-slate-950 dark:text-[#eef2f6]">
                  Soyada yashiringan
                </span>
              </>
            )}
          </div>
        </div>

        {/* Top-Right: Minimalist Topshiriqlar paneli */}
        <aside
          aria-label="Topshiriqlar paneli"
          className="max-w-[54vw] shrink-0 rounded-sm border border-slate-900/15 bg-white/85 px-2.5 py-2 text-right backdrop-blur-sm dark:border-white/12 dark:bg-[#07080a]/85 sm:w-84 sm:max-w-none sm:px-4 sm:py-3"
        >
          <div className="flex items-center justify-between gap-2 text-[10px] tracking-wider text-slate-600 dark:text-[#9aa3b0] sm:text-[11px]">
            <span className="truncate">
              {hud.difficulty} · {hud.realmNameUz}
            </span>
            <span className="font-mono-tabular shrink-0 font-semibold text-slate-900 dark:text-[#e8eaed]">
              {hud.levelNumber}/{hud.totalLevels}
            </span>
          </div>
          <p className="mt-1 truncate text-xs font-medium leading-snug text-slate-950 dark:text-[#f1f3f6] sm:mt-1.5 sm:whitespace-normal sm:text-sm">
            {hud.objectiveUz}
          </p>
          {hud.hintUz && (
            <p className="mt-1 hidden text-xs leading-relaxed text-slate-600 dark:text-[#9ca4b2] sm:block">
              {hud.hintUz}
            </p>
          )}
          <div className="mt-1.5 flex items-center justify-end gap-2 border-t border-slate-900/10 pt-1.5 text-[10px] text-slate-700 dark:border-white/10 dark:text-[#b8c0cc] sm:mt-2 sm:pt-2 sm:text-[11px]">
            <span className="font-mono-tabular">
              {isDark ? 'Buyum' : 'Tanga'}: {hud.relicsCount}
            </span>
            {isDark && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono-tabular">Tosh: {hud.rocksCount}</span>
                <span className="hidden sm:inline" aria-hidden="true">
                  ·
                </span>
                <span className="hidden sm:inline">
                  Fonar: {hud.flashlightOn ? 'Yoniq' : "O'chiq"}
                </span>
              </>
            )}
          </div>
          {hud.coopCode && (
            <div className="mt-1.5 flex items-center justify-end gap-1.5 border-t border-slate-900/10 pt-1.5 text-[10px] text-slate-700 dark:border-white/10 dark:text-[#b8c0cc] sm:text-[11px]">
              <span>
                Olam kodi:{' '}
                <strong className="font-mono-tabular font-semibold text-slate-950 dark:text-white">
                  {hud.coopCode}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>{hud.coopPartnerConnected ? "2-o'yinchi ulandi" : "Do'st kutilmoqda"}</span>
            </div>
          )}
          {hud.droppedRelicsHere > 0 && (
            <p className="mt-1 text-[10px] font-medium text-slate-950 dark:text-[#e6ebf2] sm:text-[11px]">
              Tushib qolgan {isDark ? 'buyumlar' : 'tangalar'}: {hud.droppedRelicsHere}
            </p>
          )}
        </aside>
      </div>

      {/* Bottom Area: Contextual prompt & Auto-Responsive Mobile/Touch controls */}
      <div className="flex flex-col items-center gap-2 sm:gap-3">
        {hud.nearbyPromptUz && (
          <div className="rounded-sm border border-slate-900/20 bg-white/90 px-3 py-1.5 text-center text-xs font-medium tracking-wide text-slate-950 backdrop-blur-sm dark:border-white/15 dark:bg-[#07080a]/85 dark:text-[#e8eaed]">
            {hud.nearbyPromptUz}
          </div>
        )}

        {isMobileTouch && (
          <div
            onContextMenu={(e) => e.preventDefault()}
            className="pointer-events-auto flex w-full items-end justify-between gap-2 pb-[max(0.25rem,env(safe-area-inset-bottom))]"
          >
            {/* Left Thumb Zone: Movement */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                aria-label="Chapga yurish"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('left', true);
                }}
                onPointerUp={() => onTouchAction('left', false)}
                onPointerLeave={() => onTouchAction('left', false)}
                onPointerCancel={() => onTouchAction('left', false)}
                className={`${touchBtnBase} h-13 w-13 text-lg sm:h-14 sm:w-14`}
              >
                ←
              </button>
              <button
                type="button"
                aria-label="O'ngga yurish"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('right', true);
                }}
                onPointerUp={() => onTouchAction('right', false)}
                onPointerLeave={() => onTouchAction('right', false)}
                onPointerCancel={() => onTouchAction('right', false)}
                className={`${touchBtnBase} h-13 w-13 text-lg sm:h-14 sm:w-14`}
              >
                →
              </button>
            </div>

            {/* Right Thumb Zone: Actions */}
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {isDark && (
                <button
                  type="button"
                  aria-label="Fonar"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onTouchAction('flashlight', true);
                  }}
                  onPointerUp={() => onTouchAction('flashlight', false)}
                  onPointerLeave={() => onTouchAction('flashlight', false)}
                  onPointerCancel={() => onTouchAction('flashlight', false)}
                  className={`touch-none select-none flex h-12 min-w-[44px] items-center justify-center rounded-sm border px-2.5 text-xs font-medium active:bg-white/20 ${
                    hud.flashlightOn
                      ? 'border-white/40 bg-[#14171f]/85 text-white'
                      : 'border-white/20 bg-[#08090b]/80 text-[#9aa3b0]'
                  }`}
                >
                  Fonar
                </button>
              )}
              {isDark && (
                <button
                  type="button"
                  aria-label="Tosh otish"
                  onPointerDown={(e) => {
                    e.preventDefault();
                    onTouchAction('throw', true);
                  }}
                  onPointerUp={() => onTouchAction('throw', false)}
                  onPointerLeave={() => onTouchAction('throw', false)}
                  onPointerCancel={() => onTouchAction('throw', false)}
                  className={`${touchBtnBase} h-12 min-w-[44px] px-2.5 text-xs sm:h-13`}
                >
                  Tosh{hud.rocksCount > 0 ? ` (${hud.rocksCount})` : ''}
                </button>
              )}
              <button
                type="button"
                aria-label="Soyada yashirinish"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('crouch', true);
                }}
                onPointerUp={() => onTouchAction('crouch', false)}
                onPointerLeave={() => onTouchAction('crouch', false)}
                onPointerCancel={() => onTouchAction('crouch', false)}
                className={`${touchBtnBase} h-12 min-w-[44px] px-2.5 text-xs sm:h-13`}
              >
                Yashirin
              </button>
              <button
                type="button"
                aria-label="Ushlash yoki richag"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('interact', true);
                }}
                onPointerUp={() => onTouchAction('interact', false)}
                onPointerLeave={() => onTouchAction('interact', false)}
                onPointerCancel={() => onTouchAction('interact', false)}
                className={`${touchBtnBase} h-12 min-w-[44px] px-3 text-xs font-semibold sm:h-13`}
              >
                E
              </button>
              <button
                type="button"
                aria-label="Sakrash"
                onPointerDown={(e) => {
                  e.preventDefault();
                  onTouchAction('jump', true);
                }}
                onPointerUp={() => onTouchAction('jump', false)}
                onPointerLeave={() => onTouchAction('jump', false)}
                onPointerCancel={() => onTouchAction('jump', false)}
                className={`${touchBtnBase} h-13 min-w-[68px] px-4 text-xs font-semibold sm:h-14 sm:px-5`}
              >
                Sakrash
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
