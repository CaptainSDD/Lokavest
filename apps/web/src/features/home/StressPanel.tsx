import { useState, type CSSProperties } from 'react';
import type { StressScenario, StressView } from './stress-view';
import TornadoChart from './TornadoChart';
import './stress-panel.css';

/** One short question per preset, and one line saying exactly what is changed. */
const PRESETS: Record<string, { chip: string; headline: string; what: string }> = {
  'sales-30': { chip: 'Pembeli berkurang', headline: 'Kalau pembeli turun 30%', what: 'Hanya jumlah pembeli yang diubah.' },
  'fixed-20': { chip: 'Biaya naik', headline: 'Kalau biaya rutin naik 20%', what: 'Sewa, gaji, listrik, dan biaya bulanan lain naik.' },
  'ramp-3': { chip: 'Lambat ramai', headline: 'Kalau 3 bulan lebih lama sampai ramai', what: 'Jumlah pembeli saat sudah ramai tetap sama.' },
};
const LEVEL = { good: 'Rendah', warn: 'Sedang', bad: 'Tinggi' } as const;
const level = (share: number) => share < 0.1 ? 'good' as const : share < 0.3 ? 'warn' as const : 'bad' as const;
const width = (value: number, scale: number) => ({ '--fs-width': `${scale > 0 ? Math.min(100, value / scale * 100) : 0}%` }) as CSSProperties;

/** "Now" against "if it gets worse": two thick bars, each with its value written beside its name. */
function Compare({ title, rows }: { title: string; rows: { name: string; text: string; value: number; scale: number; never?: boolean }[] }) {
  return <section className="fx-compare">
    <h4>{title}</h4>
    <dl>{rows.map((row, index) => <div key={row.name} className={`${index === 0 ? 'is-now' : 'is-after'}${row.never ? ' is-never' : ''}`}>
      <dt>{row.name}</dt><dd>{row.text}</dd><i aria-hidden="true" style={width(row.value, row.scale)} />
    </div>)}</dl>
  </section>;
}

function Scenario({ scenario, horizon }: { scenario: StressScenario; horizon: number }) {
  const { before, after } = scenario;
  const preset = PRESETS[scenario.id] ?? { chip: scenario.label, headline: scenario.label, what: '' };
  const now = Math.round(before.cashOut * 100), then = Math.round(after.cashOut * 100);
  const tone = level(after.cashOut);
  const month = (value: number | null) => value === null ? `Belum dalam ${horizon} bulan` : `Bulan ${value}`;
  const people = (value: number | null) => value === null ? 'Tidak bisa dihitung' : `${value.toLocaleString('id-ID')} pembeli/hari`;
  const peopleScale = Math.max(1, before.breakEven ?? 0, after.breakEven ?? 0);
  const headline = after.payback === null ? `modalmu belum kembali dalam ${horizon} bulan.`
    : before.payback === after.payback ? `modalmu tetap kembali di bulan ke-${after.payback}.`
    : `modalmu baru kembali di bulan ke-${after.payback}.`;
  return <article className="fx-card" aria-live="polite">
    <h3>{preset.headline}, {headline}</h3>
    <p className="fx-what">{preset.what}</p>

    <section className={`fx-gauge is-${tone}`}>
      <p className="fx-gauge-head"><span>Risiko uang habis<small>sekarang {now} dari 100</small></span><strong>{then}<small> dari 100</small></strong></p>
      {/* Ten steps coloured by level: the first tenth is low, up to thirty is medium, the rest is high. */}
      <div className="fx-steps" aria-hidden="true">
        {Array.from({ length: 10 }, (_, i) => <i key={i} className={`${i < 1 ? 'is-good' : i < 3 ? 'is-warn' : 'is-bad'}${i < Math.ceil(then / 10) ? ' is-on' : ''}`} />)}
        <b style={{ left: `${Math.min(96, Math.max(4, then))}%` }}>{then}</b>
      </div>
      <ul className="fx-key"><li className="is-good">Rendah: di bawah 10</li><li className="is-warn">Sedang: 10–29</li><li className="is-bad">Tinggi: 30 ke atas</li></ul>
      <p className="fx-level">Tingkat risikonya: <strong>{LEVEL[tone]}</strong></p>
    </section>

    <Compare title="Kapan modal kembali" rows={[
      { name: 'Sekarang', text: month(before.payback), value: before.payback ?? horizon, scale: horizon, never: before.payback === null },
      { name: 'Kalau terjadi', text: month(after.payback), value: after.payback ?? horizon, scale: horizon, never: after.payback === null },
    ]} />
    <Compare title="Pembeli minimal supaya tidak rugi" rows={[
      { name: 'Sekarang', text: people(before.breakEven), value: before.breakEven ?? 0, scale: peopleScale },
      { name: 'Kalau terjadi', text: people(after.breakEven), value: after.breakEven ?? 0, scale: peopleScale },
    ]} />
  </article>;
}

/** US-11: one stress preset at a time, then what matters most. Mounted once in CashSimulation. */
export default function StressPanel({ view }: { view: StressView }) {
  const { horizon, scenarios } = view;
  const [selected, setSelected] = useState(scenarios[0]?.id);
  const scenario = scenarios.find((item) => item.id === selected) ?? scenarios[0];
  const flat = view.bars.every((bar) => bar.swing === 0);
  return <section className="fstress" aria-labelledby="stress-heading">
    <h2 id="stress-heading">Kalau keadaan memburuk</h2>
    <p className="fx-lead">Pilih satu masalah, lalu lihat dampaknya.</p>
    <div className="fx-chips" role="group" aria-label="Pilih masalah">
      {scenarios.map((item) => <button key={item.id} type="button" aria-pressed={item.id === scenario?.id} onClick={() => setSelected(item.id)}>{PRESETS[item.id]?.chip ?? item.label}</button>)}
    </div>
    {scenario && <Scenario scenario={scenario} horizon={horizon} />}
    <section className="fx-rank" aria-labelledby="rank-heading">
      <h3 id="rank-heading">Cek ini dulu</h3>
      <p>Diurutkan dari yang paling berpengaruh ke waktu modal kembali. Sekarang: <strong>{view.basePayback === null ? `belum dalam ${horizon} bulan` : `bulan ${view.basePayback}`}</strong>.</p>
      {flat ? <p className="fx-flat">Berubah 20% pun, waktu modal kembali tetap sama.</p> : <TornadoChart bars={view.bars} horizon={horizon} />}
    </section>
  </section>;
}
