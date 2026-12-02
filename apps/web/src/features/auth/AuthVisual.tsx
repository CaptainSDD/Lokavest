import { lazy, Suspense, useEffect, useState } from 'react';

const AuthDemo = lazy(() => import('./AuthDemo'));
const WIDE = '(min-width: 64rem)';

/**
 * Right-hand panel of the sign-in and sign-up pages (wide screens only): a looping demo of the app's first steps.
 * It only mounts on wide screens, so phones never load the map.
 */
export function AuthVisual() {
  const [wide, setWide] = useState(() => window.matchMedia?.(WIDE).matches ?? false);
  useEffect(() => {
    const query = window.matchMedia?.(WIDE);
    if (!query) return;
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return (
    <aside className="lokavest-auth-visual" aria-hidden="true">
      <div className="lokavest-auth-visual-photo">{wide && <Suspense fallback={null}><AuthDemo /></Suspense>}</div>
    </aside>
  );
}
