import { useEffect, useState } from 'react';
import { Trophy, RotateCcw, Home, Award, AlertCircle, CheckCircle2, Globe, Swords } from 'lucide-react';
import { RARITY_META } from '../data/animals';
import type { MatchGradeResult, MatchSummaryData } from '../types/game';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';
import { PlayerAvatarBadge } from './PlayerAvatarBadge';
import { soundEngine } from '../game/soundEngine';

interface PostMatchScreenProps {
  summary: MatchSummaryData;
  onPlayAgain: () => void;
  onReturnMenu: () => void;
}

const AWARD_LABELS: Record<string, string> = {
  francotirador_polar: 'Francotirador Polar',
  muro_invencible: 'Muro Invencible',
  maestro_tactico: 'Maestro Táctico',
  guerrero_imparable: 'Guerrero Imparable',
  espiritu_deportivo: 'Espíritu Deportivo',
};

export function PostMatchScreen({
  summary,
  onPlayAgain,
  onReturnMenu,
}: PostMatchScreenProps) {
  const won = summary.forcedOutcome
    ? summary.forcedOutcome === 'win'
    : summary.playerGoals > summary.aiGoals;
  const draw = summary.forcedOutcome
    ? summary.forcedOutcome === 'draw'
    : summary.playerGoals === summary.aiGoals;
  const isOnline = Boolean(summary.isOnline);
  const isFriendly = Boolean(summary.isFriendly);

  const [grade, setGrade] = useState<MatchGradeResult | null>(null);
  const [gradeLoading, setGradeLoading] = useState(true);
  const [gradeError, setGradeError] = useState<string | null>(null);

  useEffect(() => {
    if (won) soundEngine.playVictory();
    else soundEngine.playDefeat();
  }, [won]);

  // Request calibrated post-match performance grade via Gemini Decision 2
  useEffect(() => {
    let cancelled = false;
    async function fetchGrade() {
      setGradeLoading(true);
      setGradeError(null);
      try {
        const res = await fetch('/api/decisions/match-grade', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerGoals: summary.playerGoals,
            aiGoals: summary.aiGoals,
            difficulty: summary.difficulty,
            shotsTaken: summary.shotsTaken,
            cleanTackles: summary.cleanTackles,
            foulsCommitted: summary.foulsCommitted,
            abilitiesUsed: summary.abilitiesUsed,
            possessionPct: summary.possessionPct,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'No se pudo obtener la calificación del comisario.');
        }
        if (!cancelled) setGrade(data as MatchGradeResult);
      } catch (err) {
        if (!cancelled) {
          setGradeError(
            err instanceof Error ? err.message : 'Error al evaluar el partido.',
          );
        }
      } finally {
        if (!cancelled) setGradeLoading(false);
      }
    }
    fetchGrade();
    return () => {
      cancelled = true;
    };
  }, [summary]);

  const title = won
    ? isFriendly
      ? '¡VICTORIA AMISTOSA!'
      : isOnline
        ? '¡VICTORIA ONLINE!'
        : '¡VICTORIA GLACIAL!'
    : draw
      ? isFriendly
        ? '¡EMPATE AMISTOSO!'
        : '¡EMPATE EN EL HIELO!'
      : isFriendly
        ? 'FIN DEL AMISTOSO'
        : isOnline
          ? 'DERROTA ONLINE'
          : 'DERROTA EN LA PISTA';

  const rivalDisplay = summary.opponentName ? `@${summary.opponentName}` : 'RIVAL';

  const subtitle = isFriendly
    ? won
      ? `Venciste en este amistoso contra ${rivalDisplay} ${summary.opponentTag ?? ''}.`
      : draw
        ? `Empate amistoso contra ${rivalDisplay} ${summary.opponentTag ?? ''}.`
        : `${rivalDisplay} ${summary.opponentTag ?? ''} se llevó este duelo amistoso.`
    : isOnline
      ? won
        ? summary.forfeitReason
          ? `Victoria automática ante ${rivalDisplay} ${summary.opponentTag ?? ''} con todas las recompensas.`
          : `Venciste en directo a ${rivalDisplay} ${summary.opponentTag ?? ''}.`
        : draw
          ? `Empate en tiempo real contra ${rivalDisplay} ${summary.opponentTag ?? ''}.`
          : summary.forfeitReason
            ? `Derrota automática frente a ${rivalDisplay} ${summary.opponentTag ?? ''}.`
            : `${rivalDisplay} ${summary.opponentTag ?? ''} se llevó este duelo online.`
      : won
        ? `Dominaste el hielo frente al equipo ${RARITY_META[summary.difficulty].label}.`
        : draw
          ? 'Partido igualado hasta el último segundo.'
          : 'Ajusta tu alineación o desbloquea nuevas cartas para la revancha.';

  const accentBorder = won
    ? 'border-emerald-400'
    : draw
      ? 'border-sky-400'
      : 'border-rose-400';

  const heroPlayer = summary.playerTeam[summary.playerTeam.length - 1] ?? summary.playerTeam[0];

  const victoryConfetti = won
    ? [
        { left: '6%', color: '#FACC15', dur: '3.2s', delay: '0s', x: '24px', rot: '520deg', w: 7, h: 12 },
        { left: '14%', color: '#38BDF8', dur: '3.8s', delay: '0.4s', x: '-22px', rot: '-460deg', w: 6, h: 10 },
        { left: '23%', color: '#34D399', dur: '3.1s', delay: '0.9s', x: '32px', rot: '610deg', w: 8, h: 6 },
        { left: '34%', color: '#FFFFFF', dur: '4.0s', delay: '0.2s', x: '-16px', rot: '420deg', w: 6, h: 11 },
        { left: '45%', color: '#F59E0B', dur: '3.4s', delay: '1.2s', x: '20px', rot: '-540deg', w: 7, h: 9 },
        { left: '56%', color: '#38BDF8', dur: '3.6s', delay: '0.6s', x: '-28px', rot: '490deg', w: 8, h: 6 },
        { left: '67%', color: '#FACC15', dur: '3.0s', delay: '1.4s', x: '18px', rot: '580deg', w: 6, h: 12 },
        { left: '78%', color: '#34D399', dur: '3.9s', delay: '0.3s', x: '-24px', rot: '-510deg', w: 7, h: 8 },
        { left: '87%', color: '#FB7185', dur: '3.3s', delay: '1.0s', x: '26px', rot: '460deg', w: 6, h: 10 },
        { left: '94%', color: '#FACC15', dur: '3.7s', delay: '0.5s', x: '-18px', rot: '600deg', w: 8, h: 7 },
      ]
    : [];

  return (
    <div className="relative z-20 flex items-center justify-center h-full w-full p-4 bg-[#061120]/92 backdrop-blur-xs overflow-y-auto overflow-x-hidden">
      {/* Celebratory Victory Confetti Cascade (compositor-only transforms) */}
      {won && (
        <div className="pointer-events-none fixed inset-0 overflow-hidden z-0">
          {victoryConfetti.map((c, idx) => (
            <span
              key={idx}
              className="animate-confetti-fall absolute top-0 rounded-[1px]"
              style={
                {
                  left: c.left,
                  width: c.w,
                  height: c.h,
                  backgroundColor: c.color,
                  animationDelay: c.delay,
                  '--cf-dur': c.dur,
                  '--cf-x': c.x,
                  '--cf-r': c.rot,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      <div
        className={`animate-modal-pop relative z-10 w-full max-w-3xl bg-[#0D1E34] border-2 ${accentBorder} rounded-sm p-5 sm:p-7 shadow-2xl space-y-5`}
      >
        {/* Top Banner */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pb-4 border-b border-sky-400/20">
          <div className="flex items-center gap-4">
            {heroPlayer && (
              <div className="relative overflow-hidden bg-[#081526] border border-sky-400/35 p-2 rounded-sm shrink-0">
                {won && (
                  <div
                    aria-hidden="true"
                    className="animate-victory-rays pointer-events-none absolute -inset-8 opacity-35"
                    style={{
                      background:
                        'repeating-conic-gradient(from 0deg, rgba(250,204,21,0.65) 0deg 15deg, transparent 15deg 30deg)',
                    }}
                  />
                )}
                <div className="relative z-10">
                  <PixelAnimalCanvas
                    player={heroPlayer}
                    size={84}
                    animate
                    action={won ? 'celebrate' : 'look_at_user'}
                  />
                </div>
              </div>
            )}
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-sky-300 mb-1">
                {isFriendly ? (
                  <Swords className="w-4 h-4 text-sky-400" />
                ) : isOnline ? (
                  <Globe className="w-4 h-4 text-emerald-400" />
                ) : (
                  <Trophy className="w-4 h-4 text-amber-400" />
                )}
                <span>
                  {isFriendly
                    ? 'FINAL DEL PARTIDO · AMISTOSO 1V1 (SIN COPAS)'
                    : isOnline
                      ? 'FINAL DEL PARTIDO · ONLINE 1V1 REAL'
                      : `FINAL DEL PARTIDO · IA ${RARITY_META[summary.difficulty].shortLabel}`}
                </span>
              </div>
              <h1
                className={`font-pixel text-2xl sm:text-3xl ${
                  won ? 'text-emerald-300' : draw ? 'text-sky-200' : 'text-rose-300'
                }`}
              >
                {title}
              </h1>
              <p className="text-xs sm:text-sm text-sky-200/80 mt-1">{subtitle}</p>
            </div>
          </div>

          {/* Final Scorebox */}
          <div className="animate-score-pop flex items-center gap-4 bg-[#081424] border border-sky-400/35 px-5 py-3 rounded-sm shrink-0 shadow-[0_0_20px_rgba(56,189,248,0.16)]">
            <div className="text-center">
              <div className="text-[10px] font-mono text-sky-300">TÚ</div>
              <div className="font-pixel text-3xl text-white tabular-nums">
                {summary.playerGoals}
              </div>
            </div>
            <div className="font-pixel text-xl text-sky-400/60">-</div>
            <div className="text-center">
              <div className="text-[10px] font-mono text-rose-300 truncate max-w-[100px]">
                {isOnline ? rivalDisplay : 'IA'}
              </div>
              <div className="font-pixel text-3xl text-white tabular-nums">
                {summary.aiGoals}
              </div>
            </div>
          </div>
        </div>

        {/* Online Real Opponent Profile + Forfeit Banner */}
        {isOnline && summary.opponentName && (
          <div className="flex flex-wrap items-center justify-between gap-3 bg-[#091526] border border-sky-400/30 px-3.5 py-2.5 rounded-sm">
            <div className="flex items-center gap-2.5 min-w-0">
              <PlayerAvatarBadge
                avatarType={summary.opponentAvatarType ?? 'sprite'}
                avatarValue={summary.opponentAvatarValue ?? 'spider-man'}
                size={36}
              />
              <div className="min-w-0">
                <div className="text-[9px] font-mono text-sky-300/80">
                  RIVAL EN LINEA {summary.opponentIsGuest ? '· INVITADO' : '· CUENTA GOOGLE'}
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-xs sm:text-sm text-white truncate">
                    @{summary.opponentName}
                  </span>
                  {summary.opponentTag && (
                    <span className="px-1.5 py-0.5 bg-amber-400/20 border border-amber-400/50 text-amber-300 font-mono text-[10px] font-bold rounded-xs">
                      {summary.opponentTag}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {summary.forfeitReason && (
              <div
                className={`flex items-center gap-1.5 px-2.5 py-1 border font-mono text-[11px] rounded-xs ${
                  won
                    ? 'bg-emerald-950/90 border-emerald-400/60 text-emerald-200'
                    : 'bg-rose-950/90 border-rose-400/60 text-rose-200'
                }`}
              >
                {won ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span>{summary.forfeitReason}</span>
              </div>
            )}
          </div>
        )}

        {/* Stats Row */}
        <div className="grid grid-cols-2 sm:grid-cols-6 gap-2 text-center font-mono tabular-nums">
          {[
            isFriendly
              ? ['COPAS', 'SIN COPAS', 'text-slate-300']
              : [
                  'COPAS GLOBAL',
                  summary.trophyOutcome
                    ? `${summary.trophyOutcome.globalDelta >= 0 ? '+' : ''}${summary.trophyOutcome.globalDelta}`
                    : won
                      ? '+8'
                      : draw
                        ? '0'
                        : isOnline
                          ? '-1'
                          : '-4',
                  (summary.trophyOutcome?.globalDelta ?? 0) > 0
                    ? 'text-yellow-300'
                    : (summary.trophyOutcome?.globalDelta ?? 0) < 0
                      ? 'text-rose-400'
                      : 'text-slate-300',
                ],
            isFriendly
              ? ['RECOMPENSA', 'AMISTOSO', 'text-sky-300']
              : ['MONEDAS', `+${summary.coinsEarned}`, 'text-amber-300'],
            ['TIROS', String(summary.shotsTaken), 'text-sky-200'],
            ['ENTRADAS', String(summary.cleanTackles), 'text-emerald-300'],
            ['FALTAS', String(summary.foulsCommitted), 'text-rose-300'],
            ['HABILIDADES', String(summary.abilitiesUsed), 'text-violet-300'],
          ].map(([label, val, cls], idx) => (
            <div
              key={label}
              style={{ animationDelay: `${80 + idx * 45}ms` }}
              className="animate-stat-tile bg-[#091526] border border-sky-400/15 py-2 px-1.5 rounded-sm"
            >
              <div className="text-[9px] text-sky-300/65">{label}</div>
              <div className={`text-base sm:text-lg font-bold mt-0.5 ${cls}`}>{val}</div>
            </div>
          ))}
        </div>

        {/* Friendly Notice (Zero Trophies / Zero Coins) */}
        {isFriendly && (
          <div className="bg-[#0B1C34] border border-sky-400/45 p-3 sm:p-4 rounded-sm flex items-center gap-3">
            <Swords className="w-5 h-5 text-sky-300 shrink-0" />
            <div>
              <div className="font-pixel text-[10px] sm:text-xs text-sky-300">
                PARTIDO AMISTOSO · SIN COPAS NI MONEDAS
              </div>
              <p className="text-xs text-slate-300 mt-0.5">
                Los partidos amistosos contra amigos son solo para jugar y divertirse: no otorgan ni quitan trofeos ni recompensas.
              </p>
            </div>
          </div>
        )}

        {/* Trophy Payout Breakdown (Global + Per-Avenger Online Distribution) */}
        {!isFriendly && summary.trophyOutcome && (
          <div className="bg-gradient-to-br from-[#131937] via-[#0B152A] to-[#0A1324] border border-amber-400/45 p-3 sm:p-4 rounded-sm space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="font-pixel text-[10px] sm:text-xs text-amber-300">
                  {isOnline
                    ? 'REPARTO DE TROFEOS ONLINE (GLOBAL + VENGADORES)'
                    : 'TROFEOS DEL CAMINO GLOBAL (VS IA)'}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-xs tabular-nums">
                <span className="text-slate-300">
                  Global: <strong className="text-white">{summary.trophyOutcome.globalAfter.toLocaleString('es-ES')}</strong>
                </span>
                <span
                  className={`font-bold ${
                    summary.trophyOutcome.globalDelta > 0
                      ? 'text-emerald-300'
                      : summary.trophyOutcome.globalDelta < 0
                        ? 'text-rose-400'
                        : 'text-slate-400'
                  }`}
                >
                  ({summary.trophyOutcome.globalDelta >= 0 ? '+' : ''}
                  {summary.trophyOutcome.globalDelta})
                </span>
              </div>
            </div>

            {isOnline && summary.trophyOutcome.heroDeltas.length > 0 ? (
              <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                {summary.trophyOutcome.heroDeltas.map((hd) => {
                  const char = summary.playerTeam.find((c) => c.id === hd.playerId);
                  if (!char) return null;
                  const rankedUp = hd.rankAfter > hd.rankBefore;
                  return (
                    <div
                      key={hd.playerId}
                      className={`flex flex-col items-center p-1.5 rounded-sm border text-center ${
                        rankedUp
                          ? 'bg-amber-500/20 border-yellow-300 shadow-[0_0_12px_rgba(250,204,21,0.35)]'
                          : 'bg-[#081022] border-sky-400/20'
                      }`}
                    >
                      <PixelAnimalCanvas player={char} size={40} animate={rankedUp} />
                      <div className="font-pixel text-[8px] text-white truncate w-full mt-0.5">
                        {char.name}
                      </div>
                      <div
                        className={`font-mono font-bold text-xs tabular-nums ${
                          hd.delta > 0
                            ? 'text-emerald-300'
                            : hd.delta < 0
                              ? 'text-rose-400'
                              : 'text-slate-400'
                        }`}
                      >
                        {hd.delta > 0 ? `+${hd.delta}` : hd.delta} 🏆
                      </div>
                      <div className="font-mono text-[9px] text-amber-200/85 tabular-nums">
                        {hd.after} · R{hd.rankAfter}
                      </div>
                      {rankedUp && (
                        <div className="font-pixel text-[7px] text-yellow-300 mt-0.5">
                          ¡SUBE RANGO!
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-[11px] text-sky-200/80">
                Los partidos contra la IA suman <strong className="text-emerald-300">+8</strong> o restan <strong className="text-rose-300">-4</strong> copas solo en el Camino Global. ¡Juega <strong className="text-amber-300">ONLINE</strong> para subir el Rango individual de tus Vengadores!
              </div>
            )}
          </div>
        )}

        {/* Calibrated Match Evaluation via Gemini Decision 2 */}
        <div className="bg-[#091627] border border-sky-400/25 p-4 rounded-sm">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="font-pixel text-xs text-sky-300 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              ACTA DEL COMISARIO DE PISTA
            </span>
            {grade && (
              <span className="text-xs font-mono text-sky-200/75 tabular-nums">
                Nota {grade.gradeScore.toFixed(1)}/{grade.gradeMax} · Certeza{' '}
                {Math.round(grade.gradeConfidence * 100)}%
              </span>
            )}
          </div>

          {gradeLoading && (
            <div className="text-xs text-sky-200/70">
              Calculando evaluación calibrada del partido...
            </div>
          )}

          {gradeError && (
            <div className="flex items-center gap-2 text-xs text-rose-300">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{gradeError}</span>
            </div>
          )}

          {grade && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="bg-[#0D1E34] px-3 py-2 rounded-sm border border-sky-400/15">
                <div className="text-[10px] text-sky-300/70">RANGO DEL PARTIDO</div>
                <div className="font-bold text-amber-300 mt-0.5">
                  {grade.gradeLegend[Math.round(grade.gradeScore)] ?? 'Competitivo'}
                </div>
              </div>
              <div className="bg-[#0D1E34] px-3 py-2 rounded-sm border border-sky-400/15">
                <div className="text-[10px] text-sky-300/70">ESTILO DESTACADO</div>
                <div className="font-bold text-sky-200 mt-0.5">
                  {AWARD_LABELS[grade.playstyleAward] ?? grade.playstyleAward} (
                  {Math.round(grade.playstyleConfidence * 100)}%)
                </div>
              </div>
              <div className="bg-[#0D1E34] px-3 py-2 rounded-sm border border-sky-400/15 flex items-center gap-2">
                {grade.fairPlay ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                )}
                <div>
                  <div className="text-[10px] text-sky-300/70">JUEGO LIMPIO</div>
                  <div className="font-bold text-white tabular-nums">
                    {grade.fairPlay ? 'Distinción Fair Play' : 'Juego Agresivo'} (
                    {Math.round(grade.fairPlayProb * 100)}%)
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-1">
          <button
            onClick={() => {
              soundEngine.playClick();
              onReturnMenu();
            }}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-3 font-pixel text-xs bg-[#142B47] hover:bg-[#1C3B61] text-sky-100 border border-sky-400/35 cursor-pointer whitespace-nowrap"
          >
            <Home className="w-4 h-4" />
            <span>VOLVER AL MENÚ</span>
          </button>
          <button
            onClick={() => {
              soundEngine.playClick();
              onPlayAgain();
            }}
            className="relative overflow-hidden w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 font-pixel text-xs bg-sky-500 hover:bg-sky-400 text-slate-950 border-2 border-sky-200 cursor-pointer whitespace-nowrap active:translate-y-0.5 transition-transform"
          >
            <span
              aria-hidden="true"
              className="animate-cta-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent"
            />
            {isFriendly ? (
              <Swords className="relative z-10 w-4 h-4" />
            ) : isOnline ? (
              <Globe className="relative z-10 w-4 h-4" />
            ) : (
              <RotateCcw className="relative z-10 w-4 h-4" />
            )}
            <span className="relative z-10">
              {isFriendly
                ? 'VOLVER A LA SALA'
                : isOnline
                  ? 'BUSCAR OTRO RIVAL'
                  : 'JUGAR OTRA VEZ'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
