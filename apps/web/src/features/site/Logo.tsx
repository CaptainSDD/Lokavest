// 120 px wide: the mark is drawn at 32–40 CSS px, so this stays sharp at 3× density for 5 KB
// (the 640 × 570 source PNG is 172 KB). Regenerate from lokavest-fox.png if the art changes.
import fox from '../../assets/lokavest-fox-120.webp';
import './logo.css';

/** The Lokavest mark: the fox with rising-chart eyes, beside the wordmark. Source art is 640 × 570. */
export function Logo({ size = 32 }: { size?: number }) {
  return <span className="lv-logo"><img className="lv-logo-mark" src={fox} width={size} height={Math.round(size * 570 / 640)} alt="" /><span>Lokavest</span></span>;
}
