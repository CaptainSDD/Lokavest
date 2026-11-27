import { useMemo, useState } from 'react';
import { CASH_SEED, simulateCash, type CashMonth } from '../home/cash-engine';
import { exampleCosts, fixedKeys, investmentKeys } from '../home/costs';

const COSTS = exampleCosts('Laundry');
const EXAMPLE = {
  investment: investmentKeys.reduce((s, k) => s + COSTS[k], 0),
  fixed: fixedKeys.reduce((s, k) => s + COSTS[k], 0),
  hpp: COSTS.hpp,
};

const rupiah = (n: number) => `${n < 0 ? '−' : ''}Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(n) / 1_000_000)} jt`;
const ROWS_UP = 10;
const ROWS_DOWN = 4;

/** Example laundry, run through the same cash engine as the app. Nothing here is the visitor's data. */
export function simulateExample(customers: number, price: number, capital: number) {
  const costs = COSTS;
  const spread = Math.max(1, Math.round(customers * 0.5));
  return simulateCash(
    { sales: { price, customersLow: Math.max(0, customers - spread), customersHigh: customers + spread, days: 26, source: 'example' }, costs, funding: { ownCapital: capital, usesLoan: false } },
    { months: 12, salesChange: 0, seed: CASH_SEED },
    600,
  );
}

export function PixelSim() {
  const [customers, setCustomers] = useState(20);
  const [price, setPrice] = useState(30_000);
  const [capital, setCapital] = useState(30_000_000);
  const [hover, setHover] = useState<number | null>(null);
  const result = useMemo(() => simulateExample(customers, price, capital), [customers, price, capital]);
  const months = result.months.slice(1);
  const peak = Math.max(1, ...months.map((m) => Math.max(Math.abs(m.p90), Math.abs(m.p10))));
  const unit = peak / ROWS_UP;
  const shown: CashMonth | undefined = hover === null ? months[months.length - 1] : months[hover];
  const status = result.depletedProbability >= 0.3 ? 'is-danger' : result.depletedProbability > 0 ? 'is-warning' : 'is-success';
  return <div className="lv-sim">
    <div className="lv-sim-controls">
      <p className="lv-tag">CONTOH · LAUNDRY KILOAN</p>
      <Slider id="sim-cust" label="Pelanggan per hari" value={customers} min={4} max={40} step={1} onChange={setCustomers} show={`${customers} orang`} />
      <Slider id="sim-price" label="Rata-rata belanja" value={price} min={15_000} max={60_000} step={1_000} onChange={setPrice} show={`Rp${price.toLocaleString('id-ID')}`} />
      <Slider id="sim-cap" label="Modal yang kamu punya" value={capital} min={20_000_000} max={60_000_000} step={1_000_000} onChange={setCapital} show={rupiah(capital)} />
      <p className="lv-fine">Biaya contoh: investasi {rupiah(EXAMPLE.investment)} (mesin, renovasi, deposit), biaya tetap {rupiah(EXAMPLE.fixed)}/bulan, HPP Rp{EXAMPLE.hpp.toLocaleString('id-ID')} per transaksi. Di aplikasi, semua angka ini kamu ganti dengan milikmu.</p>
    </div>
    <div className="lv-sim-output">
      <div className="lv-sim-metrics" aria-live="polite">
        <div><dt>Peluang kas habis</dt><dd className={status}>{Math.round(result.depletedProbability * 100)}%</dd></div>
        <div><dt>Balik modal</dt><dd>{result.medianPayback === null ? 'Belum dalam 12 bln' : `Bulan ${result.medianPayback}`}</dd></div>
        <div><dt>Titik impas</dt><dd>{result.breakEvenCustomers === null ? 'Tidak tercapai' : `${result.breakEvenCustomers} org/hari`}</dd></div>
      </div>
      <div className="lv-pixels" role="img" aria-label={`Saldo kas contoh selama 12 bulan. Bulan 12: P10 ${rupiah(months[11]!.p10)}, P50 ${rupiah(months[11]!.p50)}, P90 ${rupiah(months[11]!.p90)}.`} onPointerLeave={() => setHover(null)}>
        {months.map((m, i) => <div key={m.month} className={`lv-pixcol ${hover === i ? 'is-hover' : ''}`} onPointerEnter={() => setHover(i)}>
          {Array.from({ length: ROWS_UP + ROWS_DOWN }, (_, r) => {
            const level = (ROWS_UP - r - 0.5) * unit;
            const inBand = level <= m.p90 && level >= m.p10;
            const solid = m.p50 >= 0 ? level >= 0 && level <= m.p50 : level < 0 && level >= m.p50;
            return <span key={r} className={`${solid ? (level < 0 ? 'is-neg' : 'is-solid') : inBand ? 'is-band' : ''} ${r === ROWS_UP ? 'is-zero' : ''}`} />;
          })}
          <small>{m.month}</small>
        </div>)}
      </div>
      {shown && <p className="lv-sim-read" aria-live="polite"><b>Bulan {shown.month}</b> · kas tengah (P50) {rupiah(shown.p50)} · rentang {rupiah(shown.p10)} s.d. {rupiah(shown.p90)}</p>}
      <p className="lv-legend-row"><i className="is-solid" />Kas tengah (P50) <i className="is-band" />Rentang P10–P90 <i className="is-neg" />Kas minus</p>
    </div>
  </div>;
}

function Slider({ id, label, value, min, max, step, onChange, show }: { id: string; label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; show: string }) {
  return <label className="lv-slider" htmlFor={id}><span>{label}<b>{show}</b></span>
    <input id={id} type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-valuetext={show} /></label>;
}
