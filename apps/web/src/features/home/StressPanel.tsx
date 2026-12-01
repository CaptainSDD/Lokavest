import { useState } from 'react';
import type { StressScenario, StressView } from './stress-view';
import TornadoChart from './TornadoChart';
import { CardIcon } from './ReportCard';
import './stress-panel.css';

/** One short question per preset, and one line saying exactly what is changed. */
const PRESETS: Record<string, { chip: string; headline: string; what: string }> = {
  'sales-30': { chip: 'Pembeli berkurang', headline: 'Kalau pembeli turun 30%', what: 'Hanya jumlah pembeli yang diubah.' },
  'fixed-20': { chip: 'Biaya naik', headline: 'Kalau biaya rutin naik 20%', what: 'Sewa, gaji, listrik, dan biaya bulanan lain naik.' },
  'ramp-3': { chip: 'Lambat ramai', headline: 'Kalau 3 bulan lebih lama sampai ramai', what: 'Jumlah pembeli saat sudah ramai tetap sama.' },
};
const LEVEL = { good: 'Rendah', warn: 'Sedang', bad: 'Tinggi' } as const;
const level = (share: number) => share < 0.1 ? 'good' as const : share < 0.3 ? 'warn' as const : 'bad' as const;
type Tone = 'good' | 'warn' | 'bad' | 'neutral';
type Point = { text: string; /** Position on the track, 0 to 1. */ at: number };

/**
 * One before-and-after answer: two labelled rows, each with its figure and a thin bar on the same scale,
 * so it reads without a legend. The bar of the problem case takes the verdict's colour.
 */
function Tile({ icon, title, now, after, verdict, tone }: { icon: 'alert' | 'clock' | 'people'; title: string; now: Point; after: Point; verdict: string; tone: Tone }) {
  return <section className={`fx-tile is-${tone}`}>
    <header><CardIcon name={icon} /><h4>{title}</h4></header>
    <dl className="fx-pair">
      {([['Sekarang', now, ''], ['Kalau terjadi', after, 'is-after']] as const).map(([name, point, kind]) => <div key={name} className={kind}>
        <dt>{name}</dt><dd>{point.text}</dd>
        <i aria-hidden="true"><b style={{ width: `${Math.min(100, Math.max(0, point.at * 100))}%` }} /></i>
      </div>)}
    </dl>
    <p className="fx-verdict">{verdict}</p>
  </section>;
}

function Scenario({ scenario, horizon }: { scenario: StressScenario; horizon: number }) {
  const { before, after } = scenario;
  const preset = PRESETS[scenario.id] ?? { chip: scenario.label, headline: scenario.label, what: '' };
  const now = Math.round(before.cashOut * 100), then = Math.round(after.cashOut * 100);
  const tone = level(after.cashOut);
  const month = (value: number | null) => value === null ? `Lebih dari ${horizon} bulan` : `Bulan ${value}`;
  const people = (value: number | null) => value === null ? 'Tidak bisa dihitung' : `${value.toLocaleString('id-ID')} per hari`;
  const peopleScale = Math.max(1, before.breakEven ?? 0, after.breakEven ?? 0) * 1.25;
  // "Never paid back" counts as just past the last month, so it compares correctly with a real month.
  const wait = (value: number | null) => value ?? horizon + 1;
  const delay = wait(after.payback) - wait(before.payback);
  const paybackVerdict = after.payback === null ? (before.payback === null ? 'Tetap belum kembali' : 'Jadi belum kembali')
    : before.payback === null ? 'Jadi bisa kembali' : delay === 0 ? 'Tidak berubah' : `${delay > 0 ? 'Mundur' : 'Lebih cepat'} ${Math.abs(delay)} bulan`;
  const extra = before.breakEven === null || after.breakEven === null ? null : after.breakEven - before.breakEven;
  const peopleVerdict = extra === null ? 'Tidak bisa dibandingkan' : extra === 0 ? 'Tidak berubah' : `${extra > 0 ? 'Perlu tambah' : 'Berkurang'} ${Math.abs(extra)} pembeli`;
  const moved = (change: number): Tone => change > 0 ? 'bad' : change < 0 ? 'good' : 'neutral';
  const headline = after.payback === null ? `modalmu belum kembali dalam ${horizon} bulan.`
    : before.payback === after.payback ? `modalmu tetap kembali di bulan ke-${after.payback}.`
    : `modalmu baru kembali di bulan ke-${after.payback}.`;
  return <article className="fx-card" aria-live="polite">
    <h3>{preset.headline}, {headline}</h3>
    <p className="fx-what">{preset.what}</p>
    <div className="fx-tiles">
      <Tile icon="alert" title="Risiko uang habis" tone={tone}
        now={{ text: `${now} dari 100`, at: now / 100 }} after={{ text: `${then} dari 100`, at: then / 100 }}
        verdict={`Tingkat risikonya: ${LEVEL[tone]}`} />
      <Tile icon="clock" title="Kapan modal kembali" tone={moved(delay)}
        now={{ text: month(before.payback), at: (before.payback ?? horizon) / horizon }} after={{ text: month(after.payback), at: (after.payback ?? horizon) / horizon }}
        verdict={paybackVerdict} />
      <Tile icon="people" title="Pembeli minimal supaya tidak rugi" tone={extra === null ? 'neutral' : moved(extra)}
        now={{ text: people(before.breakEven), at: (before.breakEven ?? 0) / peopleScale }} after={{ text: people(after.breakEven), at: (after.breakEven ?? 0) / peopleScale }}
        verdict={peopleVerdict} />
    </div>
    <p className="fx-key">Tingkat risiko: rendah di bawah 10, sedang 10–29, tinggi 30 ke atas.</p>
  </article>;
}

/** US-11: one stress preset at a time, then what matters most. Mounted once in CashSimulation. */
export default function StressPanel({ view }: { view: StressView }) {
  const { horizon, scenarios } = view;
  const [selected, setSelected] = useState(scenarios[0]?.id);
  const scenario = scenarios.find((item) => item.id === selected) ?? scenarios[0];
  const flat = view.bars.every((bar) => bar.swing === 0);
  return <section className="fstress" aria-labelledby="stress-heading">
    <div className="fx-top">
      <div><h2 id="stress-heading">Kalau keadaan memburuk</h2><p className="fx-lead">Pilih satu masalah, lalu lihat dampaknya.</p></div>
      <div className="fx-chips" role="group" aria-label="Pilih masalah">
        {scenarios.map((item) => <button key={item.id} type="button" aria-pressed={item.id === scenario?.id} onClick={() => setSelected(item.id)}>{PRESETS[item.id]?.chip ?? item.label}</button>)}
      </div>
    </div>
    {scenario && <Scenario scenario={scenario} horizon={horizon} />}
    <section className="fx-rank" aria-labelledby="rank-heading">
      <h3 id="rank-heading">Mana yang paling perlu dijaga?</h3>
      <p>Kalau satu angka ini meleset 20%, kapan modalmu kembali? Sekarang: <strong>{view.basePayback === null ? `belum dalam ${horizon} bulan` : `bulan ${view.basePayback}`}</strong>. Memburuk artinya pembeli atau harga jual turun, atau biaya naik. Nomor 1 paling berpengaruh.</p>
      {flat ? <p className="fx-flat">Berubah 20% pun, waktu modal kembali tetap sama.</p> : <TornadoChart bars={view.bars} horizon={horizon} base={view.basePayback} />}
    </section>
  </section>;
}
