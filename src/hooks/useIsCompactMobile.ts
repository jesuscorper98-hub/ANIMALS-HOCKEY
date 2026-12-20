import { useEffect, useState } from 'react';

function checkIsCompactMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window.innerWidth;
  const h = window.innerHeight;
  const isTouch =
    'ontouchstart' in window ||
    (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0);
  return h <= 520 || (w <= 940 && h <= 600) || (isTouch && h <= 620);
}

export function useIsCompactMobile(): boolean {
  const [compact, setCompact] = useState<boolean>(() => checkIsCompactMobile());

  useEffect(() => {
    const update = () => setCompact(checkIsCompactMobile());
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
    };
  }, []);

  return compact;
}
