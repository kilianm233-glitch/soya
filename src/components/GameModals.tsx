import { Moon, Sun } from 'lucide-react';
import { GamePhase, HudSnapshot } from '../game/types';

interface GameModalsProps {
  phase: GamePhase;
  hud: HudSnapshot;
  onResume: () => void;
  onRestartCheckpoint: () => void;
  onToggleLightingMode: () => void;
  onBackToTitle: () => void;
  onPlayAgain: () => void;
}

function formatTime(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function GameModals({
  phase,
  hud,
  onResume,
  onRestartCheckpoint,
  onToggleLightingMode,
  onBackToTitle,
  onPlayAgain,
}: GameModalsProps) {
  const isDark = hud.lightingMode === 'dark';

  if (phase === 'LEVEL_TRANSITION') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="pointer-events-none fixed inset-0 z-30 flex flex-col items-center justify-center bg-slate-900/45 px-6 text-center backdrop-blur-xs dark:bg-black/75"
      >
        <p className="font-display text-2xl font-bold tracking-[0.16em] text-white sm:text-4xl">
          Siz keyingi bosqichga o&apos;tdingiz
        </p>
        <p className="mt-3 font-mono-tabular text-xs tracking-widest text-slate-200 dark:text-[#b5becb]">
          {hud.levelNumber + 1}/{hud.totalLevels}-bosqichga kirilmoqda · {hud.difficulty} ·{' '}
          {isDark ? 'Buyumlar' : 'Tangalar'}: {hud.relicsCount}
        </p>
      </div>
    );
  }

  if (phase !== 'PAUSED' && phase !== 'VICTORY') {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-30 flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-xs dark:bg-black/75"
    >
      {phase === 'PAUSED' && (
        <div className="w-full max-w-sm rounded-sm border border-slate-900/15 bg-white/95 p-7 text-center text-slate-900 dark:border-white/15 dark:bg-[#08090b] dark:text-white sm:p-8">
          <h2 className="font-display text-2xl font-bold tracking-[0.2em]">PAUZA</h2>
          <p className="mt-2 text-xs text-slate-600 dark:text-[#9ca4b2]">
            {hud.dimensionNameUz} · {hud.levelNumber}/{hud.totalLevels} · {hud.difficulty}
          </p>

          <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:gap-3">
            <button
              type="button"
              onClick={onResume}
              className="min-h-[44px] w-full rounded-sm border border-slate-900/20 bg-slate-900 px-5 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/30 dark:bg-white dark:text-[#050506] dark:hover:bg-[#dfe4ec] dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Davom etish
            </button>
            <button
              type="button"
              onClick={onToggleLightingMode}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-sm border border-slate-900/15 bg-transparent px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors duration-150 hover:border-slate-900/35 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/15 dark:text-[#e2e6ec] dark:hover:border-white/40 dark:hover:text-white dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              {isDark ? "Yorug' rejimga o'tish" : "Qorong'i rejimga o'tish"}
            </button>
            <button
              type="button"
              onClick={onRestartCheckpoint}
              className="min-h-[44px] w-full rounded-sm border border-slate-900/15 bg-transparent px-5 py-2.5 text-sm font-medium text-slate-800 transition-colors duration-150 hover:border-slate-900/35 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/15 dark:text-[#e2e6ec] dark:hover:border-white/40 dark:hover:text-white dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Tekshiruv nuqtasidan qayta
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="min-h-[44px] w-full rounded-sm border border-slate-900/10 bg-transparent px-5 py-2.5 text-sm font-medium text-slate-600 transition-colors duration-150 hover:border-slate-900/30 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/10 dark:text-[#9aa3b0] dark:hover:border-white/30 dark:hover:text-white dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bosh menyu
            </button>
          </div>
        </div>
      )}

      {phase === 'VICTORY' && (
        <div className="w-full max-w-md rounded-sm border border-slate-900/20 bg-white/95 p-7 text-center text-slate-900 dark:border-white/20 dark:bg-[#08090b] dark:text-white sm:p-9">
          <h2 className="font-display text-2xl font-bold tracking-[0.18em] sm:text-3xl">
            BARCHA 500 BOSQICH ZABT ETILDI
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-[#b8c0cc]">
            {isDark
              ? "Siz zulmat o'lchamlari, barcha ulkan mahluqlar va Zulmatning So'nggi Xudosidan o'tib, yorug'likka yetdingiz."
              : "Siz barcha go'zal vodiylar, baland dovonlar va tabiat sinovlaridan muvaffaqiyatli o'tib, marraga yetib keldingiz."}
          </p>

          <div className="mt-6 flex items-center justify-center gap-4 border-y border-slate-900/10 py-4 text-xs text-slate-600 dark:border-white/10 dark:text-[#9aa3b0] sm:gap-5">
            <div>
              <span>Qiyinlik</span>
              <p className="mt-1 text-base font-medium text-slate-950 dark:text-white">
                {hud.difficulty}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-900/10 dark:bg-white/10" aria-hidden="true" />
            <div>
              <span>Vaqt</span>
              <p className="font-mono-tabular mt-1 text-base font-medium text-slate-950 dark:text-white">
                {formatTime(hud.elapsedSeconds)}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-900/10 dark:bg-white/10" aria-hidden="true" />
            <div>
              <span>{isDark ? 'Buyumlar' : 'Tangalar'}</span>
              <p className="font-mono-tabular mt-1 text-base font-medium text-slate-950 dark:text-white">
                {hud.relicsCount}
              </p>
            </div>
            <div className="h-8 w-px bg-slate-900/10 dark:bg-white/10" aria-hidden="true" />
            <div>
              <span>O&apos;limlar</span>
              <p className="font-mono-tabular mt-1 text-base font-medium text-slate-950 dark:text-white">
                {hud.deaths}
              </p>
            </div>
          </div>

          <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <button
              type="button"
              onClick={onPlayAgain}
              className="min-h-[44px] rounded-sm border border-slate-900/20 bg-slate-900 px-7 py-2.5 text-sm font-medium text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/30 dark:bg-white dark:text-[#050506] dark:hover:bg-[#dfe4ec] dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Qayta o&apos;ynash
            </button>
            <button
              type="button"
              onClick={onBackToTitle}
              className="min-h-[44px] rounded-sm border border-slate-900/15 bg-transparent px-6 py-2.5 text-sm font-medium text-slate-800 transition-colors duration-150 hover:border-slate-900/35 hover:text-slate-950 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:border-white/15 dark:text-[#d8dde6] dark:hover:border-white/35 dark:hover:text-white dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              Bosh menyu
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
