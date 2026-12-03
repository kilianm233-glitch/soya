import {
  Check,
  Coins,
  Copy,
  Download,
  Lock,
  LogIn,
  Moon,
  Shirt,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { CoopUiSnapshot } from '../game/coop';
import { getLightRealmInfo, REALM_PROFILES, TOTAL_LEVELS } from '../game/levelGenerator';
import { getSkinDef, PLAYER_SKINS, PlayerSkinDef } from '../game/skins';
import { DifficultyMode, LightingMode, PlayerSkinId } from '../game/types';

interface TitleOverlayProps {
  difficulty: DifficultyMode;
  lightingMode: LightingMode;
  isMobileTouch: boolean;
  savedLevel: number;
  savedRelics: number;
  coins: number;
  unlockedSkins: PlayerSkinId[];
  selectedSkinId: PlayerSkinId;
  coopUi: CoopUiSnapshot;
  onSelectDifficulty: (mode: DifficultyMode) => void;
  onSelectLightingMode: (mode: LightingMode) => void;
  onSelectOrBuySkin: (skinId: PlayerSkinId) => void;
  onStartNew: (startLevel?: number) => void;
  onContinueSaved: () => void;
  onCreateWorld: () => void;
  onJoinWorld: (code: string) => void;
  onDisconnectCoop: () => void;
}

const MODES: DifficultyMode[] = ['Easy', 'Normal', 'Hard'];

function SkinPreviewAvatar({ skin }: { skin: PlayerSkinDef }) {
  return (
    <svg
      width="36"
      height="44"
      viewBox="0 0 36 44"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className="shrink-0"
    >
      {skin.backpack && (
        <rect x="6" y="18" width="6" height="12" rx="2" fill={skin.backpack} />
      )}
      <path d="M12 18L24 18L25 32L11 32Z" fill={skin.coatMid} />
      <rect x="11.5" y="17.5" width="13" height="3.2" rx="1.5" fill={skin.scarf} />
      <path d="M13 32L12.5 40" stroke={skin.pants} strokeWidth="3.5" strokeLinecap="round" />
      <path d="M23 32L23.5 40" stroke={skin.pants} strokeWidth="3.5" strokeLinecap="round" />
      <ellipse cx="13.5" cy="40.5" rx="3.2" ry="1.6" fill={skin.shoes} />
      <ellipse cx="24.5" cy="40.5" rx="3.2" ry="1.6" fill={skin.shoes} />
      <circle cx="18" cy="11" r="6.2" fill={skin.skin} />
      <path d="M11.6 10.5C11.8 6.5 14.8 4 18.5 4C22 4 24.4 6.5 24.4 9.5L21 7.6L16 8.2Z" fill={skin.hair} />
      <circle cx="20.4" cy="11" r="1.1" fill={skin.eyeIris} />
    </svg>
  );
}

export function TitleOverlay({
  difficulty,
  lightingMode,
  isMobileTouch,
  savedLevel,
  savedRelics,
  coins,
  unlockedSkins,
  selectedSkinId,
  coopUi,
  onSelectDifficulty,
  onSelectLightingMode,
  onSelectOrBuySkin,
  onStartNew,
  onContinueSaved,
  onCreateWorld,
  onJoinWorld,
  onDisconnectCoop,
}: TitleOverlayProps) {
  const [startLevelInput, setStartLevelInput] = useState<string>('1');
  const [showSkins, setShowSkins] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinCodeInput, setJoinCodeInput] = useState('');
  const [copiedCode, setCopiedCode] = useState(false);

  const activeRealm = REALM_PROFILES[difficulty];
  const activeSkin = getSkinDef(selectedSkinId);
  const isLight = lightingMode === 'light';

  useEffect(() => {
    if (coopUi.role === 'guest' && coopUi.partnerConnected) {
      setJoinModalOpen(false);
    }
  }, [coopUi.role, coopUi.partnerConnected]);

  const parsedStart = Math.max(
    1,
    Math.min(TOTAL_LEVELS, parseInt(startLevelInput, 10) || 1)
  );

  const handleCopyCode = () => {
    if (!coopUi.code) return;
    navigator.clipboard?.writeText(coopUi.code).then(
      () => {
        setCopiedCode(true);
        window.setTimeout(() => setCopiedCode(false), 1800);
      },
      () => {
        // clipboard permission unavailable
      }
    );
  };

  const handleJoinSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (joinCodeInput.length === 4) {
      onJoinWorld(joinCodeInput);
    }
  };

  return (
    <div className="fixed inset-0 z-20 flex flex-col items-center justify-between overflow-y-auto px-4 pt-5 pb-16 sm:px-6 sm:pt-10 sm:pb-14">
      <div className="h-1 shrink-0 sm:h-3" />

      <div className="my-auto flex w-full max-w-xl flex-col items-center py-2 text-center">
        {/* Bespoke inline SVG emblem adapting cleanly to Dark & Light modes */}
        <svg
          width="58"
          height="58"
          viewBox="0 0 68 68"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="mb-2.5 opacity-95 sm:mb-4 sm:h-[66px] sm:w-[66px]"
        >
          <circle
            cx="34"
            cy="34"
            r="32"
            stroke={isLight ? 'rgba(20, 28, 38, 0.25)' : 'rgba(255,255,255,0.16)'}
            strokeWidth="1"
          />
          <path
            d="M34 15C27.4 15 22 20.4 22 27C22 31.8 24.8 36 29 37.9L27.5 52H40.5L39 37.9C43.2 36 46 31.8 46 27C46 20.4 40.6 15 34 15Z"
            fill={isLight ? activeSkin.coatMid : '#040405'}
            stroke={isLight ? activeSkin.scarf : 'rgba(255,255,255,0.22)'}
            strokeWidth="1.2"
          />
          <ellipse cx="30" cy="27.5" rx="2" ry="3" fill="#FFFFFF" />
          <ellipse cx="38" cy="27.5" rx="2" ry="3" fill="#FFFFFF" />
        </svg>

        <h1 className="font-display text-4xl font-bold tracking-[0.28em] text-[#141a22] dark:text-[#f4f6f8] sm:text-7xl">
          SOYA
        </h1>
        <p className="mt-2 max-w-lg text-xs tracking-wide text-[#24303e] dark:text-[#b5becb] sm:mt-2.5 sm:text-sm">
          500 bosqich · {isLight ? "Yorug' dunyo va hayvonot olami" : "Qorong'i o'lchamlar"} · Har 10-bosqichda Boss
        </p>

        {/* Visual Lighting Mode Selector (Dark / Light) */}
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:mt-5">
          <div
            role="group"
            aria-label="Yoritish rejimi"
            className="inline-flex items-center rounded-sm border border-slate-900/15 bg-white/85 p-1 backdrop-blur-sm dark:border-white/15 dark:bg-[#07080a]/90"
          >
            <button
              type="button"
              onClick={() => onSelectLightingMode('dark')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-xs font-medium tracking-wider transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                lightingMode === 'dark'
                  ? 'bg-[#050506] text-white dark:bg-white dark:text-[#050506]'
                  : 'text-slate-700 hover:text-slate-950 dark:text-[#a5aebc] dark:hover:text-white'
              }`}
            >
              <Moon className="h-3.5 w-3.5" aria-hidden="true" />
              Qorong&apos;i rejim
            </button>
            <button
              type="button"
              onClick={() => onSelectLightingMode('light')}
              className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-sm px-3.5 py-1.5 text-xs font-medium tracking-wider transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                lightingMode === 'light'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-700 hover:text-slate-950 dark:text-[#a5aebc] dark:hover:text-white'
              }`}
            >
              <Sun className="h-3.5 w-3.5" aria-hidden="true" />
              Yorug&apos; rejim
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowSkins((prev) => !prev)}
            aria-expanded={showSkins}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-sm border px-3.5 py-1.5 text-xs font-medium tracking-wider backdrop-blur-sm transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
              showSkins
                ? 'border-amber-600 bg-amber-500 text-slate-950'
                : 'border-slate-900/15 bg-white/85 text-slate-900 hover:bg-white dark:border-white/15 dark:bg-[#07080a]/90 dark:text-white dark:hover:border-white/35'
            }`}
          >
            <Shirt className="h-3.5 w-3.5" aria-hidden="true" />
            Skinlar ·
            <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold">
              <Coins className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              {coins}
            </span>
          </button>

          {typeof window !== 'undefined' && window.location.protocol !== 'file:' && (
            <a
              href="/api/download-standalone"
              download="index.html"
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-sm border border-slate-900/15 bg-white/85 px-3.5 py-1.5 text-xs font-medium tracking-wider text-slate-900 backdrop-blur-sm transition-colors duration-150 hover:bg-white dark:border-white/15 dark:bg-[#07080a]/90 dark:text-white dark:hover:border-white/35 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              index.html yuklab olish
            </a>
          )}
        </div>

        {/* Skin Shop Drawer */}
        {showSkins && (
          <section
            aria-label="Skinlar do'koni"
            className="mt-3.5 w-full rounded-sm border border-slate-900/15 bg-white/92 p-3.5 text-left backdrop-blur-sm dark:border-white/15 dark:bg-[#07080a]/95 sm:p-4"
          >
            <div className="flex items-center justify-between gap-2 border-b border-slate-900/10 pb-2 dark:border-white/10">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-900 dark:text-white">
                  Skinlar do&apos;koni
                </h2>
                <p className="text-[11px] text-slate-600 dark:text-[#9aa3b0]">
                  Yorug&apos; rejim qahramoni ko&apos;rinishini tangalar bilan oching
                </p>
              </div>
              <div className="inline-flex items-center gap-1.5 rounded-sm bg-amber-500/15 px-2.5 py-1 text-xs font-semibold text-amber-800 dark:text-amber-300">
                <Coins className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono-tabular">{coins} tanga</span>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {PLAYER_SKINS.map((skin) => {
                const isUnlocked = unlockedSkins.includes(skin.id);
                const isSelected = selectedSkinId === skin.id;
                const canAfford = coins >= skin.priceCoins;
                return (
                  <div
                    key={skin.id}
                    className={`flex items-center justify-between gap-2.5 rounded-sm border p-2.5 transition-colors ${
                      isSelected
                        ? 'border-slate-900 bg-slate-900/5 dark:border-white dark:bg-white/10'
                        : 'border-slate-900/10 bg-white/60 dark:border-white/10 dark:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <SkinPreviewAvatar skin={skin} />
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-slate-950 dark:text-white">
                          {skin.nameUz}
                        </p>
                        <p className="line-clamp-2 text-[10px] leading-tight text-slate-600 dark:text-[#9aa3b0]">
                          {skin.descUz}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={!isUnlocked && !canAfford}
                      onClick={() => onSelectOrBuySkin(skin.id)}
                      className={`inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-sm px-2.5 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                        isSelected
                          ? 'bg-emerald-600 text-white cursor-default'
                          : isUnlocked
                            ? 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-950 dark:hover:bg-slate-200 cursor-pointer'
                            : canAfford
                              ? 'bg-amber-500 text-slate-950 hover:bg-amber-400 cursor-pointer'
                              : 'bg-slate-200 text-slate-500 dark:bg-white/10 dark:text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      {isSelected ? (
                        <>
                          <Check className="h-3 w-3" aria-hidden="true" />
                          Tanlangan
                        </>
                      ) : isUnlocked ? (
                        'Tanlash'
                      ) : (
                        <>
                          <Lock className="h-3 w-3" aria-hidden="true" />
                          {skin.priceCoins}
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Segmented Difficulty Mode Selector */}
        <div className="mt-4 flex flex-col items-center gap-1.5 sm:mt-5">
          <div
            role="group"
            aria-label="Qiyinlik darajasi"
            className="inline-flex items-center rounded-sm border border-slate-900/15 bg-white/85 p-1 backdrop-blur-sm dark:border-white/15 dark:bg-[#07080a]/90"
          >
            {MODES.map((mode) => {
              const active = difficulty === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onSelectDifficulty(mode)}
                  className={`min-h-[36px] rounded-sm px-4 py-1.5 text-xs font-medium tracking-wider transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-[#050506]'
                      : 'text-slate-700 hover:text-slate-950 dark:text-[#a5aebc] dark:hover:text-white'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
          <span className="text-xs font-medium text-[#1b2430] dark:text-[#d4dce7]">
            {isLight ? getLightRealmInfo(difficulty).realmNameUz : activeRealm.realmNameUz}
          </span>
          <span className="max-w-md text-xs text-[#314052] dark:text-[#9aa3b0]">
            {isLight ? getLightRealmInfo(difficulty).descUz : activeRealm.descUz}
          </span>
        </div>

        {/* Universal Online Co-op Menu (Visible to every player) */}
        <div className="mt-4 flex w-full flex-col items-center gap-2.5 sm:mt-5">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={onCreateWorld}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-slate-900/20 bg-white/90 px-4 py-2 text-xs font-medium tracking-wider text-slate-950 backdrop-blur-sm transition-colors duration-150 hover:bg-white dark:border-white/20 dark:bg-[#07080a]/90 dark:text-white dark:hover:border-white/45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Users className="h-4 w-4" aria-hidden="true" />
              Olam yaratish
            </button>
            <button
              type="button"
              onClick={() => setJoinModalOpen(true)}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-sm border border-slate-900/20 bg-white/90 px-4 py-2 text-xs font-medium tracking-wider text-slate-950 backdrop-blur-sm transition-colors duration-150 hover:bg-white dark:border-white/20 dark:bg-[#07080a]/90 dark:text-white dark:hover:border-white/45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogIn className="h-4 w-4" aria-hidden="true" />
              Olamga qo&apos;shilish
            </button>
          </div>

          {/* Active Co-op Host Room Code Panel */}
          {coopUi.role === 'host' && coopUi.code && (
            <div className="flex w-full max-w-md flex-col gap-2 rounded-sm border border-slate-900/20 bg-white/92 px-4 py-3 text-left backdrop-blur-sm dark:border-white/20 dark:bg-[#07080a]/95">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="text-xs font-medium text-slate-600 dark:text-[#9aa3b0]">
                    Olam kodi:
                  </span>
                  <span className="font-mono-tabular text-xl font-bold tracking-[0.26em] text-slate-950 dark:text-white">
                    {coopUi.code}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyCode}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-sm border border-slate-900/15 bg-slate-900/5 px-2.5 py-1 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-900/10 dark:border-white/15 dark:bg-white/5 dark:text-[#e2e7ef] dark:hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    {copiedCode ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        Nusxalandi
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        Nusxalash
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={onDisconnectCoop}
                    className="inline-flex min-h-[36px] items-center rounded-sm border border-slate-900/15 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-900/40 hover:text-slate-950 dark:border-white/15 dark:text-[#b5becb] dark:hover:border-white/40 dark:hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Bekor qilish
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-[#b5becb]">
                {coopUi.partnerConnected
                  ? "Do'stingiz ulandi · 'O'yinni boshlash' tugmasini bosing"
                  : coopUi.errorUz
                    ? coopUi.errorUz
                    : coopUi.status === 'creating'
                      ? '4 xonali olam yaratilmoqda...'
                      : "Do'stingiz ushbu 4 xonali kod bilan qo'shilishi kutilmoqda..."}
              </p>
            </div>
          )}

          {/* Active Co-op Guest Status Strip */}
          {coopUi.role === 'guest' && coopUi.status !== 'idle' && (
            <div className="flex w-full max-w-md items-center justify-between gap-3 rounded-sm border border-slate-900/20 bg-white/92 px-4 py-2.5 text-xs backdrop-blur-sm dark:border-white/20 dark:bg-[#07080a]/95">
              <span className="text-slate-800 dark:text-[#dce2eb]">
                Olam <strong className="font-mono-tabular">{coopUi.code}</strong> ·{' '}
                {coopUi.partnerConnected
                  ? "Ulandi — mezbon o'yinni boshlashi kutilmoqda"
                  : coopUi.errorUz || 'Ulanmoqda...'}
              </span>
              <button
                type="button"
                onClick={onDisconnectCoop}
                className="shrink-0 font-medium text-slate-700 underline hover:text-slate-950 dark:text-[#b5becb] dark:hover:text-white cursor-pointer"
              >
                Uzish
              </button>
            </div>
          )}
        </div>

        {/* Primary CTA, Level Selector & Optional Continue */}
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5 sm:mt-6 sm:gap-3">
          <div className="flex min-h-[44px] items-center rounded-sm border border-slate-900/15 bg-white/85 px-3 py-2 text-xs text-slate-700 backdrop-blur-sm dark:border-white/15 dark:bg-[#07080a]/90 dark:text-[#b5becb]">
            <label htmlFor="start-level-input" className="mr-2 text-slate-600 dark:text-[#9aa3b0]">
              Bosqich:
            </label>
            <input
              id="start-level-input"
              type="number"
              min={1}
              max={TOTAL_LEVELS}
              value={startLevelInput}
              onChange={(e) => setStartLevelInput(e.target.value)}
              className="font-mono-tabular w-14 bg-transparent text-right text-sm font-medium text-slate-950 focus:outline-none dark:text-white"
            />
          </div>

          <button
            type="button"
            onClick={() => onStartNew(parsedStart)}
            className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-slate-900/20 bg-slate-900 px-7 py-2.5 text-sm font-medium tracking-wider text-white transition-colors duration-150 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 dark:border-white/30 dark:bg-white dark:text-[#050506] dark:hover:bg-[#dfe4ec] dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer sm:px-8 sm:py-3"
          >
            O&apos;yinni boshlash
          </button>

          {savedLevel > 1 && (
            <button
              type="button"
              onClick={onContinueSaved}
              className="inline-flex min-h-[44px] items-center justify-center rounded-sm border border-slate-900/20 bg-white/85 px-5 py-2.5 text-sm font-medium tracking-wider text-slate-900 backdrop-blur-sm transition-colors duration-150 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-slate-900 dark:border-white/25 dark:bg-[#0a0b0e]/90 dark:text-white dark:hover:border-white dark:hover:bg-white/10 dark:focus-visible:outline-white whitespace-nowrap shrink-0 cursor-pointer sm:px-6 sm:py-3"
            >
              Davom etish ({savedLevel}-bosqich
              {savedRelics > 0 ? ` · ${savedRelics} tanga` : ''})
            </button>
          )}
        </div>
      </div>

      {/* Join World Modal */}
      {joinModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Olamga qo'shilish"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
        >
          <div className="w-full max-w-sm rounded-sm border border-slate-900/20 bg-white p-5 text-left shadow-xl dark:border-white/20 dark:bg-[#090b0f] sm:p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold tracking-wider text-slate-950 dark:text-white">
                Olamga qo&apos;shilish
              </h2>
              <button
                type="button"
                onClick={() => setJoinModalOpen(false)}
                aria-label="Yopish"
                className="flex h-9 w-9 items-center justify-center rounded-sm border border-slate-900/15 text-slate-700 hover:bg-slate-900/5 dark:border-white/15 dark:text-[#b5becb] dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-1.5 text-xs text-slate-600 dark:text-[#9aa3b0]">
              Do&apos;stingiz yaratgan 4 xonali olam kodini kiriting (1000–9999).
            </p>

            <form onSubmit={handleJoinSubmit} className="mt-4 flex flex-col gap-3">
              <input
                type="text"
                inputMode="numeric"
                maxLength={4}
                autoFocus
                placeholder="1234"
                value={joinCodeInput}
                onChange={(e) => setJoinCodeInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                aria-label="4 xonali olam kodi"
                className="font-mono-tabular w-full rounded-sm border border-slate-900/25 bg-slate-50 px-4 py-3 text-center text-2xl font-bold tracking-[0.35em] text-slate-950 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-white/25 dark:bg-[#040507] dark:text-white dark:placeholder:text-slate-600 dark:focus:border-white"
              />

              {coopUi.role === 'guest' && coopUi.errorUz && (
                <p className="text-xs font-medium text-red-600 dark:text-red-400">
                  {coopUi.errorUz}
                </p>
              )}
              {coopUi.role === 'guest' && coopUi.status === 'joining' && (
                <p className="text-xs text-slate-600 dark:text-[#b5becb]">
                  Olamga ulanmoqda...
                </p>
              )}

              <div className="mt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setJoinModalOpen(false)}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-sm border border-slate-900/15 px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-900/5 dark:border-white/15 dark:text-[#b5becb] dark:hover:bg-white/10 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Bekor qilish
                </button>
                <button
                  type="submit"
                  disabled={joinCodeInput.length !== 4 || coopUi.status === 'joining'}
                  className="inline-flex min-h-[42px] items-center justify-center rounded-sm bg-slate-900 px-5 py-2 text-xs font-semibold tracking-wider text-white transition-colors hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-45 dark:bg-white dark:text-[#050506] dark:hover:bg-[#dfe4ec] whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {coopUi.status === 'joining' ? 'Ulanmoqda...' : 'Ulanish'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Responsive control hint line */}
      <p className="max-w-2xl pt-2 text-center text-[11px] tracking-wide text-[#24303e]/90 dark:text-[#9aa3b0]/85 sm:text-xs">
        {isMobileTouch
          ? isLight
            ? "Ekran tugmalari: Chap/O'ng yurish · Sakrash & Arqon · Yashirinish · E (Quti/Tikan/Richag)"
            : "Ekran tugmalari: Chap/O'ng yurish · Sakrash & Arqon · Yashirinish · E (Quti/Tikan/Richag) · Tosh otish"
          : isLight
            ? "A / D Harakat · W / Space Sakrash & Narvon · S / ↓ Yashirinish · E Richag/Quti · R Qayta · Esc Pauza"
            : "A / D Harakat · W / Space Sakrash & Narvon · S / ↓ Yashirinish · L Fonar · F Tosh otish · E Richag/Quti · R Qayta · Esc Pauza"}
      </p>
    </div>
  );
}
