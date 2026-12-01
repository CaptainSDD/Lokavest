import { exampleCosts, fixedKeys, investmentKeys } from '../home/costs';

const rupiah = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 0 });

// The same teaching example the landing receipt uses, so the numbers have a source
// and stay labelled "contoh". Nothing here is a real user's plan.
const example = exampleCosts('Laundry');
const startup = investmentKeys.reduce((sum, key) => sum + example[key], 0);
const monthly = fixedKeys.reduce((sum, key) => sum + example[key], 0);

/**
 * What an account keeps: a plan with its numbers, drawn as the brand receipt.
 * Signup only: a returning visitor's own plan is behind the sign-in, so an example
 * there contradicts itself. Full on the wide-screen photo panel; `compact` is the
 * two-row strip phones see between the deck and the form. Decorative to assistive
 * tech: the deck above it already says the same thing in words.
 */
export function PlanReceipt({ compact = false }: { compact?: boolean }) {
  return (
    <div className={compact ? 'lokavest-auth-receipt lokavest-auth-receipt--compact' : 'lokavest-auth-receipt'} aria-hidden="true">
      <div className="lokavest-auth-receipt-head">
        <span className="lokavest-auth-receipt-tag">Contoh</span>
        <span>{compact ? 'Laundry · tersimpan di akunmu' : 'Yang tersimpan di akunmu'}</span>
      </div>
      {!compact && <p className="lokavest-auth-receipt-title">Laundry kiloan</p>}
      <dl>
        <div>
          <dt>Modal awal{!compact && <small>Alat, renovasi, deposit sewa</small>}</dt>
          <dd>Rp{rupiah.format(startup)}</dd>
        </div>
        <div>
          <dt>Biaya tetap{!compact && <small>Sewa, gaji, listrik, internet</small>}</dt>
          <dd>Rp{rupiah.format(monthly)}<small>/bulan</small></dd>
        </div>
      </dl>
      {!compact && <p className="lokavest-auth-receipt-foot">Lanjutkan dari perangkat mana pun.</p>}
    </div>
  );
}
