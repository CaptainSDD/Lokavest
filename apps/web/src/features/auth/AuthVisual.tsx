import rukoPagi from '../../assets/ruko-pagi.webp';
import { PlanReceipt } from './PlanReceipt';

/**
 * Right-hand panel of the sign-in and sign-up pages (wide screens only). The photo is
 * mood and is meant to be swapped; the receipt on top (signup only) says what an account keeps.
 */
export function AuthVisual({ receipt }: { receipt: boolean }) {
  return (
    <aside className="lokavest-auth-visual" aria-hidden="true">
      <figure className="lokavest-auth-visual-photo">
        <img src={rukoPagi} alt="" width={1536} height={1024} decoding="async" />
        {receipt && <figcaption><PlanReceipt /></figcaption>}
      </figure>
    </aside>
  );
}
