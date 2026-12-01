import { useEffect, useState } from 'react';

const query = '(min-width: 64rem)';

/** True on desktop-sized screens, where the map workspace has room for floating panels. */
export function useWide() {
  const [wide, setWide] = useState(() => window.matchMedia?.(query).matches ?? false);
  useEffect(() => {
    const media = window.matchMedia?.(query);
    if (!media) return;
    const update = () => setWide(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  return wide;
}
