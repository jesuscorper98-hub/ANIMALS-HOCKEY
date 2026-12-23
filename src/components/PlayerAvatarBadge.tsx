import { Crown } from 'lucide-react';
import { ANIMAL_BY_ID } from '../data/animals';
import { parseHeroRankAvatar } from '../game/trophies';
import { PixelAnimalCanvas } from './PixelAnimalCanvas';

interface PlayerAvatarBadgeProps {
  avatarType: 'sprite' | 'custom';
  avatarValue: string;
  size?: number;
  className?: string;
}

export function PlayerAvatarBadge({
  avatarType,
  avatarValue,
  size = 44,
  className = '',
}: PlayerAvatarBadgeProps) {
  const exclusiveRankCharId =
    avatarType === 'sprite' ? parseHeroRankAvatar(avatarValue) : null;
  const isExclusiveRankAvatar = Boolean(exclusiveRankCharId);

  const spriteChar =
    avatarType === 'sprite'
      ? ANIMAL_BY_ID[exclusiveRankCharId ?? avatarValue] ?? ANIMAL_BY_ID['spider-man']
      : null;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 overflow-hidden rounded-sm border-2 flex items-center justify-center ${
        isExclusiveRankAvatar
          ? 'border-yellow-300 bg-gradient-to-b from-amber-500/45 via-indigo-950 to-purple-950 shadow-[0_0_14px_rgba(250,204,21,0.65)]'
          : 'border-sky-400/80 bg-[#0B1226]'
      } ${className}`}
    >
      {isExclusiveRankAvatar && (
        <>
          {/* Distinct gold/prismatic inner corner trim for Rank-unlocked exclusive avatars */}
          <div className="pointer-events-none absolute inset-0 border border-amber-200/70 rounded-[1px]" />
          <div className="pointer-events-none absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-amber-300 via-white to-amber-300" />
        </>
      )}

      {avatarType === 'custom' && avatarValue ? (
        <img
          src={avatarValue}
          alt="Foto de perfil"
          className="w-full h-full object-cover"
        />
      ) : spriteChar ? (
        <PixelAnimalCanvas player={spriteChar} size={Math.round(size * 0.96)} animate />
      ) : null}

      {isExclusiveRankAvatar && size >= 30 && (
        <span
          title="Foto exclusiva de Rango de Vengador"
          className="pointer-events-none absolute bottom-0 right-0 flex items-center justify-center w-3.5 h-3.5 bg-amber-400 text-slate-950 border-t border-l border-white rounded-tl-xs"
        >
          <Crown className="w-2.5 h-2.5" />
        </span>
      )}
    </div>
  );
}
