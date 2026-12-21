import { ANIMAL_BY_ID } from '../data/animals';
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
  const spriteChar =
    avatarType === 'sprite'
      ? ANIMAL_BY_ID[avatarValue] ?? ANIMAL_BY_ID['spider-man']
      : null;

  return (
    <div
      style={{ width: size, height: size }}
      className={`relative shrink-0 overflow-hidden rounded-sm border-2 border-sky-400/80 bg-[#0B1226] flex items-center justify-center ${className}`}
    >
      {avatarType === 'custom' && avatarValue ? (
        <img
          src={avatarValue}
          alt="Foto de perfil"
          className="w-full h-full object-cover"
        />
      ) : spriteChar ? (
        <PixelAnimalCanvas player={spriteChar} size={Math.round(size * 0.96)} animate />
      ) : null}
    </div>
  );
}
