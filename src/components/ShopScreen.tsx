import { useEffect, useState } from 'react';
import { Coins, Gift, Sparkles, Check, ShoppingBag, Clock, Crown } from 'lucide-react';
import { ANIMAL_BY_ID, RARITY_META, RARITY_ORDER } from '../data/animals';
import {
  MAX_DAILY_OFFERS,
  PACK_DROP_RATES,
  PACK_PRICE,
  getSpainMidnightCountdown,
  isDailyOfferPurchased,
} from '../game/progression';
import type {
  AnimalPlayer,
  DailyFreeReward,
  DailyShopOffer,
  PackOpenResult,
} from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { MjolnirIcon } from './MjolnirIcon';
import { AvengerPackArt } from './AvengerPackArt';
import { PackOpeningModal } from './PackOpeningModal';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface ShopScreenProps {
  coins: number;
  unlockedIds: string[];
  avengerPoints: Record<string, number>;
  leveledById: Record<string, AnimalPlayer>;
  todayKey: string;
  dailyOffers: DailyShopOffer[];
  purchasedOfferIds: string[];
  dailyFreeReward: DailyFreeReward;
  dailyFreeClaimed: boolean;
  onBuyPack: () => PackOpenResult | null;
  onClaimDailyFree: () => void;
  onBuyDailyOffer: (offer: DailyShopOffer) => void;
}

export function ShopScreen({
  coins,
  unlockedIds: _unlockedIds,
  avengerPoints,
  leveledById,
  todayKey,
  dailyOffers,
  purchasedOfferIds,
  dailyFreeReward,
  dailyFreeClaimed,
  onBuyPack,
  onClaimDailyFree,
  onBuyDailyOffer,
}: ShopScreenProps) {
  const compact = useIsCompactMobile();
  const [packResult, setPackResult] = useState<PackOpenResult | null>(null);
  const [freeClaimBanner, setFreeClaimBanner] = useState<string | null>(null);
  const [hoveredOfferId, setHoveredOfferId] = useState<string | null>(null);
  const [spainCountdown, setSpainCountdown] = useState(() =>
    getSpainMidnightCountdown().formatted,
  );

  useEffect(() => {
    const id = window.setInterval(() => {
      setSpainCountdown(getSpainMidnightCountdown().formatted);
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const dailyLimitReached = purchasedOfferIds.length >= MAX_DAILY_OFFERS;
  const freeTargetChar =
    dailyFreeReward.kind === 'points' && dailyFreeReward.playerId
      ? ANIMAL_BY_ID[dailyFreeReward.playerId]
      : null;

  const canBuyPack = coins >= PACK_PRICE && !packResult;

  const handleOpenPack = () => {
    if (!canBuyPack) return;
    soundEngine.playClick();
    const result = onBuyPack();
    if (result) {
      setPackResult(result);
    }
  };

  const handleClaimFree = () => {
    if (dailyFreeClaimed) return;
    soundEngine.playAbility();
    onClaimDailyFree();
    if (dailyFreeReward.kind === 'coins') {
      setFreeClaimBanner(`¡Recibiste +${dailyFreeReward.amount} monedas gratis!`);
    } else if (freeTargetChar) {
      setFreeClaimBanner(
        `¡Recibiste +${dailyFreeReward.amount} Puntos de Vengador para ${freeTargetChar.name}!`,
      );
    }
  };

  return (
    <div
      className={`relative z-10 flex flex-col h-full w-full max-w-6xl mx-auto overflow-hidden ${
        compact ? 'pt-1.5 pb-1.5 px-1' : 'pt-3 pb-3'
      }`}
    >
      {/* Header */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/25 shrink-0 ${
          compact ? 'pb-1.5 pr-20' : 'pb-2.5 pr-24'
        }`}
      >
        <div>
          <div className="flex items-center gap-2">
            <ShoppingBag className={compact ? 'w-4 h-4 text-amber-400' : 'w-5 h-5 text-amber-400'} />
            <h1
              className={`font-pixel text-white tracking-wide ${
                compact ? 'text-xs' : 'text-base sm:text-xl'
              }`}
            >
              TIENDA DE ASGARD Y STARK
            </h1>
          </div>
          {!compact && (
            <p className="text-xs text-amber-100/80">
              Sobres por {PACK_PRICE.toLocaleString('es-ES')} monedas, regalo diario y 6 ofertas diarias (1 compra al día · renovación 00:00 hora española).
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 bg-[#16122B]/90 border border-amber-400/45 px-2.5 py-1 rounded-sm">
          <Clock className={compact ? 'w-3.5 h-3.5 text-amber-300' : 'w-4 h-4 text-amber-300'} />
          <span className={`font-mono text-amber-200 tabular-nums ${compact ? 'text-[10px]' : 'text-xs'}`}>
            00:00 (España) en <strong className="text-white">{spainCountdown}</strong>
          </span>
        </div>
      </div>

      {/* Main Scrollable Shop Grid */}
      <div
        className={`flex-1 overflow-y-auto pr-1 grid grid-cols-12 content-start ${
          compact ? 'gap-2 pt-2 pb-2' : 'gap-3.5 pt-3 pb-4'
        }`}
      >
        {/* TOP LEFT (col-span-7): FEATURED RED-BLUE-WHITE SOBRE VENGADOR — 1,000 MONEDAS */}
        <section
          className={`relative overflow-hidden col-span-7 flex flex-col justify-between bg-gradient-to-br from-[#280F24]/95 via-[#13193B]/95 to-[#0D1E42]/95 border-2 border-red-400/80 rounded-sm shadow-2xl ${
            compact ? 'p-2.5' : 'p-4'
          }`}
        >
          {/* Ambient holographic sheen across featured pack card */}
          <span
            aria-hidden="true"
            className="animate-holo-sheen pointer-events-none absolute -inset-y-8 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent"
          />

          <div className="relative z-10 flex items-center gap-3">
            <div className="relative shrink-0 flex items-center justify-center">
              <div
                aria-hidden="true"
                className="animate-victory-rays pointer-events-none absolute -inset-4 opacity-30 rounded-full"
                style={{
                  background:
                    'repeating-conic-gradient(from 0deg, rgba(248,113,113,0.55) 0deg 15deg, rgba(56,189,248,0.45) 15deg 30deg, transparent 30deg 45deg)',
                }}
              />
              <div
                aria-hidden="true"
                className="animate-hero-halo pointer-events-none absolute inset-0 rounded-full blur-md"
                style={{
                  background:
                    'radial-gradient(circle, rgba(250,204,21,0.42) 0%, rgba(56,189,248,0.22) 55%, transparent 75%)',
                }}
              />
              {[0, 1, 2].map((spIdx) => (
                <span
                  key={`pack-sp-${spIdx}`}
                  aria-hidden="true"
                  className="animate-hero-spark pointer-events-none absolute bottom-1 w-1.5 h-1.5 rounded-full"
                  style={{
                    left: `${22 + spIdx * 28}%`,
                    backgroundColor: spIdx === 1 ? '#FDE047' : spIdx === 0 ? '#FB7185' : '#38BDF8',
                    animationDelay: `${spIdx * 0.55}s`,
                    animationDuration: '1.8s',
                  }}
                />
              ))}
              <div className="relative z-10 animate-float-gentle">
                <AvengerPackArt
                  variant="standard"
                  size="sm"
                  phase="idle"
                />
              </div>
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div
                    className={`font-mono font-bold text-sky-300 tracking-wider ${
                      compact ? 'text-[8px]' : 'text-[10px]'
                    }`}
                  >
                    SOBRE DE CROMOS · EDICIÓN OFICIAL
                  </div>
                  <h2
                    className={`font-pixel text-white mt-0.5 truncate ${
                      compact ? 'text-xs' : 'text-base sm:text-lg'
                    }`}
                  >
                    SOBRE VENGADOR
                  </h2>
                </div>
                <div className="flex items-center gap-1 bg-amber-400/20 border border-amber-400/70 px-2 py-1 rounded-sm shrink-0">
                  <Coins className={compact ? 'w-3 h-3 text-amber-300' : 'w-3.5 h-3.5 text-amber-300'} />
                  <span
                    className={`font-pixel text-amber-300 tabular-nums ${
                      compact ? 'text-[9px]' : 'text-[11px]'
                    }`}
                  >
                    {PACK_PRICE.toLocaleString('es-ES')}
                  </span>
                </div>
              </div>

              {/* Guaranteed Loot + Probabilities */}
              <div className={`grid grid-cols-2 gap-1.5 ${compact ? 'mt-1.5' : 'mt-2.5'}`}>
                <div className="bg-[#0B1024]/90 border border-sky-400/35 rounded-sm p-1.5 sm:p-2">
                  <div className="flex items-center gap-1 text-amber-300 font-bold text-[9px] sm:text-[11px]">
                    <Coins className="w-3 h-3 shrink-0" />
                    <span>200–450 Monedas</span>
                  </div>
                  <div className="flex items-center gap-1 text-sky-300 font-bold text-[9px] sm:text-[11px] mt-1">
                    <MjolnirIcon size={12} />
                    <span>10–150 Pts (tuyos)</span>
                  </div>
                  <div className="text-[8px] text-amber-200/80 font-mono mt-0.5 leading-tight">
                    Todos al Nv.10 → +Monedas
                  </div>
                </div>

                <div className="bg-[#0B1024]/90 border border-rose-400/40 rounded-sm p-1.5 sm:p-2">
                  <div className="text-[9px] sm:text-[10px] font-bold text-rose-300 mb-0.5">
                    Nuevo Vengador:
                  </div>
                  <div className="grid grid-cols-3 gap-x-1 gap-y-0.5 font-mono text-[8px] sm:text-[9px] tabular-nums">
                    {RARITY_ORDER.map((r) => (
                      <div key={r} className="flex items-center justify-between gap-0.5">
                        <span style={{ color: RARITY_META[r].text }} className="truncate">
                          {RARITY_META[r].shortLabel.slice(0, 3)}
                        </span>
                        <span className="text-white font-bold">{PACK_DROP_RATES[r]}%</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <button
            onClick={handleOpenPack}
            disabled={!canBuyPack}
            className={`relative overflow-hidden w-full mt-2.5 flex items-center justify-center gap-2 font-pixel border-2 transition-transform active:translate-y-0.5 ${
              compact ? 'py-2 text-[10px]' : 'py-2.5 text-xs sm:text-sm'
            } ${
              canBuyPack
                ? 'bg-gradient-to-r from-red-600 via-white to-blue-600 hover:brightness-110 text-slate-950 border-white shadow-lg cursor-pointer'
                : 'bg-slate-800/85 text-slate-400 border-slate-700 cursor-not-allowed'
            }`}
          >
            {canBuyPack && (
              <span
                aria-hidden="true"
                className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/55 to-transparent"
              />
            )}
            <Sparkles className={`relative z-10 ${compact ? 'w-3.5 h-3.5' : 'w-4 h-4'}`} />
            <span className="relative z-10">
              {coins >= PACK_PRICE
                ? `COMPRAR SOBRE · ${PACK_PRICE.toLocaleString('es-ES')} MONEDAS`
                : `FALTAN ${(PACK_PRICE - coins).toLocaleString('es-ES')} MONEDAS`}
            </span>
          </button>
        </section>

        {/* TOP RIGHT (col-span-5): OFERTA DIARIA GRATIS */}
        <section
          className={`col-span-5 flex flex-col justify-between bg-gradient-to-br from-[#0F2724]/95 via-[#0E2030]/95 to-[#12162C]/95 border-2 border-emerald-400/70 rounded-sm shadow-2xl ${
            compact ? 'p-2.5' : 'p-4'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <div
                className={`font-mono font-bold text-emerald-300 tracking-wider ${
                  compact ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                REGALO DIARIO · 00:00 (ESPAÑA)
              </div>
              <h2
                className={`font-pixel text-white mt-0.5 ${
                  compact ? 'text-xs' : 'text-base sm:text-lg'
                }`}
              >
                OFERTA GRATIS
              </h2>
            </div>
            <Gift
              className={`${compact ? 'w-5 h-5' : 'w-6 h-6'} text-emerald-300 ${
                !dailyFreeClaimed ? 'animate-badge-wobble' : ''
              }`}
            />
          </div>

          <div
            className={`relative overflow-hidden flex items-center justify-center gap-3 bg-[#091522]/90 border border-emerald-400/30 rounded-sm ${
              compact ? 'my-1.5 p-2' : 'my-3 p-3'
            }`}
          >
            {dailyFreeReward.kind === 'coins' ? (
              <>
                <div
                  className={`w-11 h-11 flex items-center justify-center bg-amber-400/20 border border-amber-300 rounded-sm shrink-0 ${
                    !dailyFreeClaimed ? 'animate-float-gentle shadow-[0_0_16px_rgba(251,191,36,0.45)]' : ''
                  }`}
                >
                  <Coins className="w-6 h-6 text-amber-300" />
                </div>
                <div>
                  <div className="font-pixel text-sm sm:text-base text-amber-300 tabular-nums">
                    +{dailyFreeReward.amount}
                  </div>
                  <div className="text-[10px] sm:text-xs text-emerald-100/85">
                    Monedas gratis hoy
                  </div>
                </div>
              </>
            ) : (
              <>
                {freeTargetChar && (
                  <div className="relative flex items-center justify-center shrink-0">
                    {!dailyFreeClaimed && (
                      <span
                        aria-hidden="true"
                        className="animate-hero-halo pointer-events-none absolute -inset-1 rounded-full blur-md"
                        style={{
                          background: `radial-gradient(circle, ${
                            freeTargetChar.costume.auraColor || '#34D399'
                          }66 0%, transparent 72%)`,
                        }}
                      />
                    )}
                    <PixelAnimalCanvas
                      player={freeTargetChar}
                      size={compact ? 42 : 56}
                      animate={!dailyFreeClaimed}
                      action={!dailyFreeClaimed ? 'showcase' : 'idle'}
                      abilityActive={!dailyFreeClaimed}
                      className="relative z-10"
                    />
                  </div>
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1 font-pixel text-sm sm:text-base text-sky-300 tabular-nums">
                    <MjolnirIcon size={16} />
                    <span>+{dailyFreeReward.amount}</span>
                  </div>
                  <div className="text-[10px] sm:text-xs text-white font-semibold truncate">
                    {freeTargetChar?.name ?? 'Vengador'}
                  </div>
                  <div className="text-[9px] text-emerald-200/75">
                    Puntos de Vengador
                  </div>
                </div>
              </>
            )}
          </div>

          {freeClaimBanner && (
            <div className="animate-modal-pop mb-1.5 text-[10px] text-emerald-200 bg-emerald-950/75 border border-emerald-400/40 px-2 py-1 rounded-sm text-center">
              {freeClaimBanner}
            </div>
          )}

          <button
            onClick={handleClaimFree}
            disabled={dailyFreeClaimed}
            className={`relative overflow-hidden w-full flex items-center justify-center gap-1.5 font-pixel border-2 transition-transform active:translate-y-0.5 ${
              compact ? 'py-2 text-[10px]' : 'py-2.5 text-xs'
            } ${
              dailyFreeClaimed
                ? 'bg-emerald-950/60 text-emerald-300/70 border-emerald-500/35 cursor-default'
                : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-white shadow-md cursor-pointer'
            }`}
          >
            {!dailyFreeClaimed && (
              <span
                aria-hidden="true"
                className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
              />
            )}
            {dailyFreeClaimed ? (
              <>
                <Check className="w-4 h-4" />
                <span>RECLAMADO HOY</span>
              </>
            ) : (
              <>
                <Gift className="relative z-10 w-4 h-4" />
                <span className="relative z-10">RECLAMAR GRATIS</span>
              </>
            )}
          </button>
        </section>

        {/* BOTTOM FULL-WIDTH (col-span-12): 6 OFERTAS DIARIAS FIJAS (10–80 PTS · 1 COMPRA/DÍA · RESET 00:00 ESPAÑA) */}
        <section className="col-span-12 bg-[#11152B]/92 border-2 border-rose-500/40 rounded-sm p-3 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <MjolnirIcon size={compact ? 16 : 20} />
              <h2
                className={`font-pixel text-white ${
                  compact ? 'text-[10px]' : 'text-xs sm:text-sm'
                }`}
              >
                OFERTAS DIARIAS · SOLO TUS VENGADORES
              </h2>
            </div>
            <div className="flex items-center gap-1.5 font-mono text-[10px] text-rose-200/90">
              <Clock className="w-3 h-3 text-amber-300 shrink-0" />
              <span className="tabular-nums">
                1 compra cada una · Renovación 00:00 (España) en <strong className="text-amber-300">{spainCountdown}</strong>
              </span>
            </div>
          </div>

          {dailyOffers.length === 0 ? (
            <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 bg-amber-500/12 border border-amber-400/45 rounded-sm p-4 text-center sm:text-left">
              <Crown className="w-6 h-6 text-amber-300 shrink-0" />
              <div>
                <div className="font-pixel text-xs text-amber-300">
                  ¡TODOS TUS VENGADORES YA TIENEN PUNTOS AL MÁXIMO (NV.10)!
                </div>
                <p className="text-xs text-amber-100/80 mt-0.5">
                  Abre sobres para desbloquear nuevos Vengadores o ganar monedas extra.
                </p>
              </div>
            </div>
          ) : (
            <div
              className={`grid gap-2 ${
                compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
              }`}
            >
              {dailyOffers.map((offer, idx) => {
                const char = ANIMAL_BY_ID[offer.playerId];
                if (!char) return null;
                const meta = RARITY_META[char.rarity];
                const bought = isDailyOfferPurchased(
                  purchasedOfferIds,
                  todayKey,
                  offer.offerId,
                  char.id,
                );
                const canBuy = !bought && !dailyLimitReached && coins >= offer.coinCost;
                const ownedPts = avengerPoints[char.id] ?? 0;
                const isHoveredOffer = hoveredOfferId === offer.offerId && !bought;
                const offerAura =
                  char.costume.auraColor ||
                  char.ability?.color ||
                  char.costume.suitAccent ||
                  meta.color;

                return (
                  <div
                    key={offer.offerId}
                    onMouseEnter={() => setHoveredOfferId(offer.offerId)}
                    onMouseLeave={() =>
                      setHoveredOfferId((prev) => (prev === offer.offerId ? null : prev))
                    }
                    style={{
                      borderColor: bought ? 'rgba(52,211,153,0.45)' : `${meta.color}88`,
                      animationDelay: `${idx * 45}ms`,
                    }}
                    className={`animate-stat-tile relative overflow-hidden flex flex-col items-center justify-between rounded-sm border-2 bg-[#181D38]/95 transition-transform duration-150 ${
                      compact ? 'p-1.5' : 'p-2.5'
                    } ${bought ? 'opacity-65' : 'hover:-translate-y-1 hover:scale-[1.03]'}`}
                  >
                    <div className="w-full flex items-center justify-between text-[9px] font-mono">
                      <span style={{ color: meta.text }} className="font-bold truncate">
                        {meta.shortLabel.slice(0, 5)}
                      </span>
                      <span className="flex items-center gap-0.5 text-sky-300 tabular-nums">
                        <MjolnirIcon size={11} />
                        {ownedPts}
                      </span>
                    </div>

                    <div className="relative flex items-center justify-center">
                      {isHoveredOffer && (
                        <span
                          aria-hidden="true"
                          className="animate-hero-halo pointer-events-none absolute -inset-1 rounded-full blur-md"
                          style={{
                            background: `radial-gradient(circle, ${offerAura}77 0%, transparent 72%)`,
                          }}
                        />
                      )}
                      <PixelAnimalCanvas
                        player={char}
                        size={compact ? 48 : 66}
                        animate={!bought}
                        action={isHoveredOffer ? 'showcase' : 'idle'}
                        abilityActive={isHoveredOffer}
                        className="relative z-10"
                      />
                    </div>

                    <div className="w-full text-center mt-0.5">
                      <div
                        className={`font-pixel text-white truncate ${
                          compact ? 'text-[8px]' : 'text-[10px]'
                        }`}
                      >
                        {char.name}
                      </div>
                      <div className="flex items-center justify-center gap-1 text-sky-300 font-mono font-bold text-xs tabular-nums mt-0.5">
                        <MjolnirIcon size={13} />
                        <span>+{offer.points} pts</span>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        if (!canBuy) return;
                        soundEngine.playAbility();
                        onBuyDailyOffer(offer);
                      }}
                      disabled={!canBuy}
                      className={`relative overflow-hidden w-full mt-1.5 flex items-center justify-center gap-1 font-pixel rounded-sm border transition-transform active:scale-95 ${
                        compact ? 'py-1 text-[8px]' : 'py-1.5 text-[10px]'
                      } ${
                        bought
                          ? 'bg-emerald-950/70 text-emerald-300 border-emerald-500/50 cursor-default'
                          : canBuy
                            ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-white cursor-pointer'
                            : 'bg-slate-800 text-slate-400 border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      {canBuy && (
                        <span
                          aria-hidden="true"
                          className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/50 to-transparent"
                        />
                      )}
                      {bought ? (
                        <>
                          <Check className="w-3 h-3" />
                          <span>COMPRADO</span>
                        </>
                      ) : (
                        <>
                          <Coins className="relative z-10 w-3 h-3" />
                          <span className="relative z-10 tabular-nums">{offer.coinCost}</span>
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* ==================== NEW RED-BLUE-WHITE ANIMATED PACK OPENING MODAL ==================== */}
      {packResult && (
        <PackOpeningModal
          mode="shop"
          packResult={packResult}
          leveledById={leveledById}
          onComplete={() => setPackResult(null)}
        />
      )}
    </div>
  );
}
