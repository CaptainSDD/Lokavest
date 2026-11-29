import fox from '../../assets/lokavest-fox.png';
import './logo.css';

/** The Lokavest mark: the fox with rising-chart eyes, beside the wordmark. Source art is 640 × 570. */
export function Logo({ size = 32 }: { size?: number }) {
  return <span className="lv-logo"><img className="lv-logo-mark" src={fox} width={size} height={Math.round(size * 570 / 640)} alt="" /><span>Lokavest</span></span>;
}
