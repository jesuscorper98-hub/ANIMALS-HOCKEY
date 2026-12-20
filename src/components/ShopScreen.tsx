import { useMemo, useState } from 'react';
import { Coins, Gift, Sparkles, Check, ShoppingBag, X } from 'lucide-react';
import { ANIMAL_BY_ID, RARITY_META, RARITY_ORDER } from '../data/animals';
import { PACK_DROP_RATES, PACK_PRICE } from '../game/progression';
import type {
  DailyFreeReward,
  DailyShopOffer,
  PackOpenResult,
} from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { MjolnirIcon } from './MjolnirIcon';
import { soundEngine } from '../game/soundEngine';
import { useIsCompactMobile } from '../hooks/useIsCompactMobile';

interface ShopScreenProps {
  coins: number;
  avengerPoints: Record<string, number>;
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
  avengerPoints,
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
  const [packOpening, setPackOpening] = useState(false);
  const [freeClaimBanner, setFreeClaimBanner] = useState<string | null>(null);

  const purchasedSet = useMemo(() => new Set(purchasedOfferIds), [purchasedOfferIds]);
  const freeTargetChar =
    dailyFreeReward.kind === 'points' && dailyFreeReward.playerId
      ? ANIMAL_BY_ID[dailyFreeReward.playerId]
      : null;

  const canBuyPack = coins >= PACK_PRICE && !packOpening;

  const handleOpenPack = () => {
    if (!canBuyPack) return;
    soundEngine.playClick();
    setPackOpening(true);
    window.setTimeout(() => {
      const result = onBuyPack();
      setPackOpening(false);
      if (result) {
        if (result.newCharacter) {
          soundEngine.playGoalHorn();
        } else {
          soundEngine.playAbility();
        }
        setPackResult(result);
      }
    }, 340);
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
              Consigue nuevos Vengadores en Sobres, recoge tu regalo diario y compra Puntos de Vengador con el Martillo de Thor.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2 bg-[#16122B]/90 border border-amber-400/40 px-2.5 py-1 rounded-sm">
          <MjolnirIcon size={compact ? 14 : 18} />
          <span className={`font-mono text-sky-200 ${compact ? 'text-[10px]' : 'text-xs'}`}>
            Puntos de Vengador = Mejora NV 1 → 10
          </span>
        </div>
      </div>

      {/* Main Scrollable Shop Grid */}
      <div
        className={`flex-1 overflow-y-auto pr-1 grid grid-cols-12 content-start ${
          compact ? 'gap-2 pt-2 pb-2' : 'gap-3.5 pt-3 pb-4'
        }`}
      >
        {/* TOP LEFT (col-span-7): FEATURED SOBRE VENGADOR — 5,000 MONEDAS */}
        <section
          className={`col-span-7 flex flex-col justify-between bg-gradient-to-br from-[#23102B]/95 via-[#181230]/95 to-[#101C36]/95 border-2 border-amber-400/75 rounded-sm shadow-2xl ${
            compact ? 'p-2.5' : 'p-4'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <div
                className={`font-mono font-bold text-amber-300 tracking-wider ${
                  compact ? 'text-[9px]' : 'text-[11px]'
                }`}
              >
                ÚNICA FORMA DE DESBLOQUEAR VENGADORES
              </div>
              <h2
                className={`font-pixel text-white mt-0.5 ${
                  compact ? 'text-xs' : 'text-lg sm:text-xl'
                }`}
              >
                SOBRE VENGADOR
              </h2>
            </div>
            <div className="flex items-center gap-1.5 bg-amber-400/15 border border-amber-400/60 px-2 py-1 rounded-sm shrink-0">
              <Coins className={compact ? 'w-3.5 h-3.5 text-amber-300' : 'w-4 h-4 text-amber-300'} />
              <span
                className={`font-pixel text-amber-300 tabular-nums ${
                  compact ? 'text-[10px]' : 'text-xs'
                }`}
              >
                {PACK_PRICE.toLocaleString('es-ES')}
              </span>
            </div>
          </div>

          {/* Guaranteed Loot + Probabilities */}
          <div
            className={`grid grid-cols-2 gap-1.5 ${compact ? 'my-1.5' : 'my-3'}`}
          >
            <div className="bg-[#0E1124]/90 border border-amber-400/30 rounded-sm p-2">
              <div className="flex items-center gap-1.5 text-amber-300 font-bold text-[10px] sm:text-xs">
                <Coins className="w-3.5 h-3.5 shrink-0" />
                <span>200 – 450 Monedas</span>
              </div>
              <div className="flex items-center gap-1.5 text-sky-300 font-bold text-[10px] sm:text-xs mt-1">
                <MjolnirIcon size={14} />
                <span>10 – 150 Puntos Vengador</span>
              </div>
              {!compact && (
                <p className="text-[10px] text-slate-300/80 mt-1">
                  En 1 héroe concreto o repartidos entre varios.
                </p>
              )}
            </div>

            <div className="bg-[#0E1124]/90 border border-rose-400/35 rounded-sm p-2">
              <div className="text-[10px] sm:text-[11px] font-bold text-rose-300 mb-1">
                Probabilidad Nuevo Vengador:
              </div>
              <div className="grid grid-cols-3 gap-x-1.5 gap-y-0.5 font-mono text-[9px] sm:text-[10px] tabular-nums">
                {RARITY_ORDER.map((r) => (
                  <div key={r} className="flex items-center justify-between gap-0.5">
                    <span style={{ color: RARITY_META[r].text }} className="truncate">
                      {RARITY_META[r].shortLabel.slice(0, 4)}
                    </span>
                    <span className="text-white font-bold">{PACK_DROP_RATES[r]}%</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <button
            onClick={handleOpenPack}
            disabled={!canBuyPack}
            className={`w-full flex items-center justify-center gap-2 font-pixel border-2 transition-transform active:translate-y-0.5 ${
              compact ? 'py-2 text-[10px]' : 'py-3 text-xs sm:text-sm'
            } ${
              canBuyPack
                ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 hover:brightness-110 text-slate-950 border-white shadow-lg cursor-pointer'
                : 'bg-slate-800/85 text-slate-400 border-slate-700 cursor-not-allowed'
            }`}
          >
            <Sparkles className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
            <span>
              {packOpening
                ? 'ABRIENDO SOBRE...'
                : coins >= PACK_PRICE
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
                REGALO DIARIO · CADA DÍA
              </div>
              <h2
                className={`font-pixel text-white mt-0.5 ${
                  compact ? 'text-xs' : 'text-base sm:text-lg'
                }`}
              >
                OFERTA GRATIS
              </h2>
            </div>
            <Gift className={compact ? 'w-5 h-5 text-emerald-300' : 'w-6 h-6 text-emerald-300'} />
          </div>

          <div
            className={`flex items-center justify-center gap-3 bg-[#091522]/90 border border-emerald-400/30 rounded-sm ${
              compact ? 'my-1.5 p-2' : 'my-3 p-3'
            }`}
          >
            {dailyFreeReward.kind === 'coins' ? (
              <>
                <div className="w-11 h-11 flex items-center justify-center bg-amber-400/20 border border-amber-300 rounded-sm shrink-0">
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
                  <PixelAnimalCanvas
                    player={freeTargetChar}
                    size={compact ? 42 : 56}
                    animate={!dailyFreeClaimed}
                  />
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
            <div className="mb-1.5 text-[10px] text-emerald-200 bg-emerald-950/75 border border-emerald-400/40 px-2 py-1 rounded-sm text-center">
              {freeClaimBanner}
            </div>
          )}

          <button
            onClick={handleClaimFree}
            disabled={dailyFreeClaimed}
            className={`w-full flex items-center justify-center gap-1.5 font-pixel border-2 transition-transform active:translate-y-0.5 ${
              compact ? 'py-2 text-[10px]' : 'py-2.5 text-xs'
            } ${
              dailyFreeClaimed
                ? 'bg-emerald-950/60 text-emerald-300/70 border-emerald-500/35 cursor-default'
                : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950 border-white shadow-md cursor-pointer'
            }`}
          >
            {dailyFreeClaimed ? (
              <>
                <Check className="w-4 h-4" />
                <span>RECLAMADO HOY</span>
              </>
            ) : (
              <>
                <Gift className="w-4 h-4" />
                <span>RECLAMAR GRATIS</span>
              </>
            )}
          </button>
        </section>

        {/* BOTTOM FULL-WIDTH (col-span-12): OFERTAS DIARIAS DE PUNTOS DE VENGADOR */}
        <section className="col-span-12 bg-[#11152B]/92 border-2 border-rose-500/40 rounded-sm p-3 shadow-xl">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <MjolnirIcon size={compact ? 16 : 20} />
              <h2
                className={`font-pixel text-white ${
                  compact ? 'text-[10px]' : 'text-xs sm:text-sm'
                }`}
              >
                OFERTAS DIARIAS · PUNTOS DE VENGADOR
              </h2>
            </div>
            <span className="font-mono text-[10px] text-rose-200/80">
              Cambian todos los días
            </span>
          </div>

          <div
            className={`grid gap-2 ${
              compact ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
            }`}
          >
            {dailyOffers.map((offer) => {
              const char = ANIMAL_BY_ID[offer.playerId];
              if (!char) return null;
              const meta = RARITY_META[char.rarity];
              const bought = purchasedSet.has(offer.offerId);
              const affordable = coins >= offer.coinCost && !bought;
              const ownedPts = avengerPoints[char.id] ?? 0;

              return (
                <div
                  key={offer.offerId}
                  style={{ borderColor: bought ? 'rgba(148,163,184,0.25)' : `${meta.color}88` }}
                  className={`flex flex-col items-center justify-between rounded-sm border-2 bg-[#181D38]/95 ${
                    compact ? 'p-1.5' : 'p-2.5'
                  } ${bought ? 'opacity-65' : ''}`}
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

                  <PixelAnimalCanvas
                    player={char}
                    size={compact ? 48 : 66}
                    animate={!bought}
                  />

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
                    onClick={() => {
                      if (!affordable) return;
                      soundEngine.playAbility();
                      onBuyDailyOffer(offer);
                    }}
                    disabled={!affordable}
                    className={`w-full mt-1.5 flex items-center justify-center gap-1 font-pixel rounded-sm border transition-colors ${
                      compact ? 'py-1 text-[8px]' : 'py-1.5 text-[10px]'
                    } ${
                      bought
                        ? 'bg-emerald-950/60 text-emerald-300 border-emerald-500/40 cursor-default'
                        : affordable
                          ? 'bg-amber-400 hover:bg-amber-300 text-slate-950 border-white cursor-pointer'
                          : 'bg-slate-800 text-slate-400 border-slate-700 cursor-not-allowed'
                    }`}
                  >
                    {bought ? (
                      <>
                        <Check className="w-3 h-3" />
                        <span>COMPRADO</span>
                      </>
                    ) : (
                      <>
                        <Coins className="w-3 h-3" />
                        <span className="tabular-nums">{offer.coinCost}</span>
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ==================== PACK OPENING REVEAL MODAL ==================== */}
      {packResult && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/85 backdrop-blur-xs"
          onClick={() => setPackResult(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-xl bg-gradient-to-b from-[#1D1336] to-[#0D1326] border-2 border-amber-400 rounded-sm p-4 sm:p-5 shadow-2xl max-h-[92vh] overflow-y-auto"
          >
            <button
              onClick={() => {
                soundEngine.playClick();
                setPackResult(null);
              }}
              aria-label="Cerrar sobre"
              className="absolute top-3 right-3 p-1.5 bg-[#2A1D4D] hover:bg-[#3A2869] text-white rounded-sm cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="text-center mb-3">
              <div className="font-mono text-[10px] text-amber-300 tracking-widest">
                RECOMPENSAS DEL SOBRE VENGADOR
              </div>
              <h2 className="font-pixel text-base sm:text-xl text-white mt-0.5">
                {packResult.newCharacter
                  ? '¡NUEVO VENGADOR DESBLOQUEADO!'
                  : '¡BOTÍN DE VENGADOR RECIBIDO!'}
              </h2>
            </div>

            {/* New Character Banner if won! */}
            {packResult.newCharacter && (
              <div
                style={{
                  borderColor: RARITY_META[packResult.newCharacter.rarity].color,
                  backgroundColor: RARITY_META[packResult.newCharacter.rarity].bgSoft,
                }}
                className="flex items-center gap-4 p-3 mb-3 border-2 rounded-sm"
              >
                <PixelAnimalCanvas
                  player={packResult.newCharacter}
                  size={compact ? 74 : 96}
                  animate
                  action="celebrate"
                />
                <div className="min-w-0">
                  <div
                    className="font-mono text-xs font-bold"
                    style={{ color: RARITY_META[packResult.newCharacter.rarity].color }}
                  >
                    {RARITY_META[packResult.newCharacter.rarity].shortLabel} ·{' '}
                    {packResult.newCharacter.isGoalkeeper ? 'PORTERO' : packResult.newCharacter.role}
                  </div>
                  <div className="font-pixel text-base sm:text-lg text-white truncate">
                    {packResult.newCharacter.name}
                  </div>
                  <div className="text-xs text-slate-200/90 mt-0.5">
                    {packResult.newCharacter.ability
                      ? `Habilidad: ${packResult.newCharacter.ability.name}`
                      : 'Portero especialista listo para defender tu red'}
                  </div>
                </div>
              </div>
            )}

            {/* Coins + Thor Hammer Points Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-3">
              <div className="flex items-center gap-3 bg-[#10162E] border border-amber-400/45 p-2.5 rounded-sm">
                <Coins className="w-6 h-6 text-amber-300 shrink-0" />
                <div>
                  <div className="font-pixel text-sm text-amber-300 tabular-nums">
                    +{packResult.coinsWon} MONEDAS
                  </div>
                  <div className="text-[11px] text-slate-300">Añadidas a tu tesoro</div>
                </div>
              </div>

              <div className="bg-[#10162E] border border-sky-400/45 p-2.5 rounded-sm">
                <div className="flex items-center gap-1.5 text-sky-300 font-pixel text-[11px] mb-1.5">
                  <MjolnirIcon size={15} />
                  <span>PUNTOS DE VENGADOR</span>
                </div>
                <div className="space-y-1">
                  {packResult.pointsAwards.map((award, i) => {
                    const c = ANIMAL_BY_ID[award.playerId];
                    if (!c) return null;
                    return (
                      <div
                        key={`${award.playerId}-${i}`}
                        className="flex items-center justify-between text-xs"
                      >
                        <span className="text-white truncate pr-2">{c.name}</span>
                        <span className="font-mono font-bold text-sky-300 tabular-nums shrink-0">
                          +{award.amount} pts
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                soundEngine.playClick();
                setPackResult(null);
              }}
              className="w-full py-2.5 font-pixel text-xs bg-amber-400 hover:bg-amber-300 text-slate-950 border-2 border-white cursor-pointer"
            >
              CONTINUAR
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
