import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { CASH_SEED, simulateCash, type CashMonth } from '../home/cash-engine';
import { exampleCosts, fixedKeys, investmentKeys } from '../home/costs';
import { usePrefersReducedMotion } from './motion';

const COSTS = exampleCosts('Laundry');
const EXAMPLE = {
  investment: investmentKeys.reduce((s, k) => s + COSTS[k], 0),
  fixed: fixedKeys.reduce((s, k) => s + COSTS[k], 0),
  hpp: COSTS.hpp,
};

const rupiah = (n: number) => `${n < 0 ? '−' : ''}Rp${new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 }).format(Math.abs(n) / 1_000_000)} jt`;
const ROWS_UP = 10;
const ROWS_DOWN = 4;
const DEMO_STEP_MS = 700;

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

/** Plain answer to "is my cash below zero this month?" for the hover card. */
export function minusLabel(m: CashMonth): string {
  if (m.p50 < 0) return 'Ya, di kondisi tengah';
  if (m.p10 < 0) return 'Mungkin, di kondisi berat';
  return 'Tidak';
}

/** The demo's slider positions at tick `k`: slow, smooth swings inside the slider ranges. */
export function demoState(k: number) {
  return {
    customers: Math.round(20 + 13 * Math.sin(k * 0.22)),
    price: 30_000 + Math.round(7 * Math.sin(k * 0.13 + 1)) * 1_000,
    capital: 30_000_000 + Math.round(6 * Math.sin(k * 0.09 + 2)) * 1_000_000,
  };
}

type Tip = { i: number; x: number; y: number; flip: boolean };

export function PixelSim() {
  const reduced = usePrefersReducedMotion();
  const [customers, setCustomers] = useState(20);
  const [price, setPrice] = useState(30_000);
  const [capital, setCapital] = useState(30_000_000);
  const [mode, setMode] = useState<'demo' | 'user'>('demo');
  const [tip, setTip] = useState<Tip | null>(null);
  const [onScreen, setOnScreen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const tick = useRef(0);
  const result = useMemo(() => simulateExample(customers, price, capital), [customers, price, capital]);
  const months = result.months.slice(1);
  const peak = Math.max(1, ...months.map((m) => Math.max(Math.abs(m.p90), Math.abs(m.p10))));
  const unit = peak / ROWS_UP;
  const shown: CashMonth | undefined = tip === null ? months[months.length - 1] : months[tip.i];
  const status = result.depletedProbability >= 0.3 ? 'is-danger' : result.depletedProbability > 0 ? 'is-warning' : 'is-success';
  const playing = mode === 'demo' && !reduced;

  useEffect(() => {
    const node = root.current;
    if (!node || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e?.isIntersecting ?? false), { threshold: 0.25 });
    io.observe(node);
    return () => io.disconnect();
  }, []);

  // The demo only runs while the section is on screen and nobody is reading the chart.
  useEffect(() => {
    if (!playing || !onScreen || tip) return;
    const timer = window.setInterval(() => {
      tick.current += 1;
      const s = demoState(tick.current);
      setCustomers(s.customers); setPrice(s.price); setCapital(s.capital);
    }, DEMO_STEP_MS);
    return () => window.clearInterval(timer);
  }, [playing, onScreen, tip]);

  const take = () => setMode('user');
  const showTip = (i: number) => (e: ReactPointerEvent<HTMLSpanElement>) => {
    const box = wrap.current?.getBoundingClientRect();
    const cell = e.currentTarget.getBoundingClientRect();
    if (!box) return;
    setTip({ i, x: cell.left - box.left + cell.width / 2, y: e.clientY - box.top, flip: i >= 7 });
  };

  return <div className="lv-sim" ref={root}>
    <header className="lv-sim-header">
      <h3>Contoh laundry kiloan</h3>
      <div className="lv-sim-mode">
        <p aria-live="polite">{playing ? 'Demo berjalan otomatis. Ubah angka untuk mencoba.' : 'Hasil mengikuti angkamu.'}</p>
        {!playing && !reduced && <button type="button" className="lv-mode-replay" onClick={() => { setMode('demo'); setTip(null); }}>Putar demo lagi</button>}
      </div>
    </header>
    <div className="lv-sim-controls">
      <Slider id="sim-cust" label="Pelanggan per hari" value={customers} min={4} max={40} step={1} onChange={setCustomers} onTake={take} show={`${customers} orang`} />
      <Slider id="sim-price" label="Belanja per pelanggan" value={price} min={15_000} max={60_000} step={1_000} onChange={setPrice} onTake={take} show={`Rp${price.toLocaleString('id-ID')}`} />
      <Slider id="sim-cap" label="Modal awal" value={capital} min={20_000_000} max={60_000_000} step={1_000_000} onChange={setCapital} onTake={take} show={rupiah(capital)} />
      <p className="lv-sim-costs">Biaya contoh: {rupiah(EXAMPLE.investment)} untuk mesin, renovasi, dan jaminan sewa, {rupiah(EXAMPLE.fixed)} per bulan, serta Rp{EXAMPLE.hpp.toLocaleString('id-ID')} per transaksi.</p>
      <div className="lv-sim-summary">
        <h4>Ringkasan hasil</h4>
        <dl className="lv-sim-metrics" aria-live={playing ? 'off' : 'polite'}>
          <div><dt>Peluang uang habis</dt><dd className={status}>{Math.round(result.depletedProbability * 100)}%</dd></div>
          <div><dt>Balik modal</dt><dd>{result.medianPayback === null ? <>Belum <small>dalam 12 bulan</small></> : `Bulan ${result.medianPayback}`}</dd></div>
          <div><dt>Pelanggan agar impas</dt><dd>{result.breakEvenCustomers === null ? 'Tidak tercapai' : <>{result.breakEvenCustomers} <small>orang/hari</small></>}</dd></div>
        </dl>
      </div>
    </div>
    <div className="lv-sim-output">
      <h4>Sisa uang usaha per bulan</h4>
      <div className="lv-pixwrap" ref={wrap} onPointerLeave={() => setTip(null)}>
        <div className="lv-pixels" role="img" aria-label={`Saldo kas contoh selama 12 bulan. Sumbu tegak: saldo kas dalam jutaan rupiah, dari ${rupiah(-ROWS_DOWN * unit)} sampai ${rupiah(ROWS_UP * unit)}. Sumbu datar: bulan ke-1 sampai 12. Bulan 12: P10 ${rupiah(months[11]!.p10)}, P50 ${rupiah(months[11]!.p50)}, P90 ${rupiah(months[11]!.p90)}.`}>
          {Array.from({ length: ROWS_UP + ROWS_DOWN }, (_, r) => {
            const jt = (n: number) => `${n < 0 ? '−' : '+'}Rp${Math.round(Math.abs(n) / 1_000_000)} jt`;
            const label = r === 0 ? jt(ROWS_UP * unit) : r === Math.round(ROWS_UP / 2) ? jt((ROWS_UP / 2) * unit) : r === ROWS_UP + ROWS_DOWN - 1 ? jt(-ROWS_DOWN * unit) : '';
            const cls = r === ROWS_UP + ROWS_DOWN - 1 ? 'is-bottom' : r === Math.round(ROWS_UP / 2) ? 'is-mid' : '';
            const row = [
              <span key={`y${r}`} className={`lv-ylabel ${cls}`} aria-hidden="true">{label}</span>,
              ...months.map((m, i) => {
                const level = (ROWS_UP - r - 0.5) * unit;
                const inBand = level <= m.p90 && level >= m.p10;
                const solid = m.p50 >= 0 ? level >= 0 && level <= m.p50 : level < 0 && level >= m.p50;
                const tone = solid ? (level < 0 ? 'is-neg' : 'is-solid') : inBand ? 'is-band' : '';
                return <span key={`${r}-${m.month}`} className={`lv-cell ${tone} ${tip?.i === i ? 'is-hover' : ''}`} onPointerEnter={showTip(i)} />;
              }),
            ];
            // The zero line is its own row, unbroken across the columns, so plus and minus read at a glance.
            return r === ROWS_UP ? [<span key="zl" className="lv-ylabel is-zero" aria-hidden="true">Rp0</span>, <span key="za" className="lv-zero-axis" aria-hidden="true" />, ...row] : row;
          })}
          <span className="lv-ylabel" aria-hidden="true" />
          {months.map((m, i) => <span key={`x${m.month}`} className={`lv-xlabel ${tip?.i === i ? 'is-hover' : ''}`} aria-hidden="true">{m.month}</span>)}
          <span className="lv-xtitle" aria-hidden="true">Bulan setelah usaha buka</span>
        </div>
        {tip && shown && <div className={`lv-sim-tip ${tip.flip ? 'is-flip' : ''}`} style={{ left: tip.x, top: tip.y }} aria-hidden="true">
          <b>Bulan {shown.month}</b>
          <span><i className="is-solid" />Perkiraan tengah<em>{rupiah(shown.p50)}</em></span>
          <span><i className="is-band" />Kisaran perkiraan<em>{rupiah(shown.p10)} s.d. {rupiah(shown.p90)}</em></span>
          <span><i className="is-neg" />Kekurangan uang<em>{minusLabel(shown)}</em></span>
        </div>}
      </div>
      <p className="lv-axis-note">Di bawah garis Rp0, usaha perlu dana tambahan.</p>
      {shown && <p className="sr-only" aria-live={playing && !tip ? 'off' : 'polite'}>Bulan {shown.month}: kas tengah (P50) {rupiah(shown.p50)}, rentang {rupiah(shown.p10)} sampai {rupiah(shown.p90)}, kas minus: {minusLabel(shown)}.</p>}
      <p className="lv-legend-row"><span><i className="is-solid" />Perkiraan tengah</span><span><i className="is-band" />Kisaran perkiraan</span><span><i className="is-neg" />Kekurangan uang</span></p>
    </div>
  </div>;
}

function Slider({ id, label, value, min, max, step, onChange, onTake, show }: { id: string; label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; onTake: () => void; show: string }) {
  return <label className="lv-slider" htmlFor={id}><span>{label}<b>{show}</b></span>
    <input id={id} type="range" min={min} max={max} step={step} value={value} onPointerDown={onTake} onKeyDown={(e) => { if (e.key !== 'Tab') onTake(); }} onChange={(e) => { onTake(); onChange(Number(e.target.value)); }} aria-valuetext={show} /></label>;
}
