import React from 'react';

interface MjolnirIconProps {
  className?: string;
  size?: number;
}

/**
 * Pixel-art SVG of Thor's Hammer (Mjolnir) used as the icon for Puntos de Vengador.
 */
export const MjolnirIcon: React.FC<MjolnirIconProps> = ({ className = '', size = 18 }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 16 16"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    className={`shrink-0 ${className}`}
    style={{ imageRendering: 'pixelated' }}
    aria-hidden="true"
  >
    {/* Subtle lightning aura */}
    <rect x="2" y="1" width="1" height="2" fill="#38BDF8" opacity="0.9" />
    <rect x="13" y="2" width="1" height="2" fill="#38BDF8" opacity="0.9" />
    <rect x="1" y="6" width="1" height="1" fill="#7DD3FC" opacity="0.8" />
    {/* Hammer head beveled silver/uru metal */}
    <rect x="3" y="2" width="10" height="1" fill="#E2E8F0" />
    <rect x="2" y="3" width="12" height="5" fill="#94A3B8" />
    <rect x="3" y="3" width="10" height="2" fill="#F1F5F9" />
    <rect x="3" y="7" width="10" height="1" fill="#475569" />
    <rect x="2" y="4" width="1" height="3" fill="#64748B" />
    <rect x="13" y="4" width="1" height="3" fill="#475569" />
    {/* Engraved golden rune + cyan energy core */}
    <rect x="6" y="4" width="4" height="3" fill="#334155" />
    <rect x="7" y="4" width="2" height="3" fill="#38BDF8" />
    <rect x="7" y="5" width="2" height="1" fill="#FDE047" />
    {/* Collar */}
    <rect x="6" y="8" width="4" height="1" fill="#F59E0B" />
    {/* Leather-wrapped handle */}
    <rect x="7" y="9" width="2" height="5" fill="#78350F" />
    <rect x="7" y="10" width="2" height="1" fill="#B45309" />
    <rect x="7" y="12" width="2" height="1" fill="#B45309" />
    {/* Pommel & leather strap */}
    <rect x="6" y="14" width="4" height="1" fill="#CBD5E1" />
    <rect x="9" y="15" width="2" height="1" fill="#92400E" />
  </svg>
);
