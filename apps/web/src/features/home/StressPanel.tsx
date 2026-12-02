import { useState } from 'react';
import type { StressScenario, StressView } from './stress-view';
import TornadoChart from './TornadoChart';
import { CardIcon } from './ReportCard';
import './stress-panel.css';

/** One short question per preset, and one line saying exactly what is changed. */
const PRESETS: Record<string, { chip: string; headline: string; what: string }> = {
  'sales-30': { chip: 'Penurunan penjualan', headline: 'Jika penjualan turun 30%', what: 'Pengujian ini hanya mengubah jumlah pelanggan. Parameter lainnya tetap sama.' },
  'fixed-20': { chip: 'Kenaikan biaya tetap', headline: 'Jika biaya tetap naik 20%', what: 'Pengujian ini menaikkan biaya tetap bulanan seperti sewa, gaji, dan listrik. Parameter lainnya tetap sama.' },
  'ramp-3': { chip: 'Pertumbuhan pelanggan lebih lambat', headline: 'Jika pertumbuhan pelanggan 3 bulan lebih lambat', what: 'Pengujian ini memperlambat pertumbuhan pelanggan selama 3 bulan. Jumlah pelanggan saat usaha sudah ramai tetap sama.' },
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
      {([['Sebelum pengujian', now, ''], ['Setelah pengujian', after, 'is-after']] as const).map(([name, point, kind]) => <div key={name} className={kind}>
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
  const month = (value: number | null) => value === null ? `Lebih dari ${horizon} bulan` : `Bulan ke-${value}`;
  const people = (value: number | null) => value === null ? 'Tidak bisa dihitung' : `${value.toLocaleString('id-ID')} transaksi/hari`;
  const peopleScale = Math.max(1, before.breakEven ?? 0, after.breakEven ?? 0) * 1.25;
  // "Never paid back" counts as just past the last month, so it compares correctly with a real month.
  const wait = (value: number | null) => value ?? horizon + 1;
  const delay = wait(after.payback) - wait(before.payback);
  const paybackVerdict = after.payback === null ? (before.payback === null ? 'Tetap belum balik modal' : 'Jadi belum balik modal')
    : before.payback === null ? 'Jadi bisa balik modal' : delay === 0 ? 'Waktu balik modal tidak berubah' : `Balik modal ${Math.abs(delay)} bulan lebih ${delay > 0 ? 'lama' : 'cepat'}`;
  const extra = before.breakEven === null || after.breakEven === null ? null : after.breakEven - before.breakEven;
  const peopleVerdict = extra === null ? 'Tidak bisa dibandingkan' : extra === 0 ? 'Target minimum penjualan tetap sama' : `Target minimum ${extra > 0 ? 'naik' : 'turun'} ${Math.abs(extra)} transaksi/hari`;
  const moved = (change: number): Tone => change > 0 ? 'bad' : change < 0 ? 'good' : 'neutral';
  const headline = after.payback === null ? `waktu balik modal belum tercapai dalam ${horizon} bulan.`
    : before.payback === after.payback ? `waktu balik modal tetap pada bulan ke-${after.payback}.`
    : `waktu balik modal diperkirakan menjadi bulan ke-${after.payback}.`;
  return <article className="fx-card" aria-live="polite">
    <h3>{preset.headline}, {headline}</h3>
    <p className="fx-what">{preset.what}</p>
    <div className="fx-tiles">
      <Tile icon="alert" title="Risiko kehabisan kas" tone={tone}
        now={{ text: `${now}%`, at: now / 100 }} after={{ text: `${then}%`, at: then / 100 }}
        verdict={level(before.cashOut) === tone ? `Risiko tetap ${LEVEL[tone].toLowerCase()}` : `Risiko ${after.cashOut > before.cashOut ? 'meningkat' : 'menurun'} menjadi ${LEVEL[tone].toLowerCase()}`} />
      <Tile icon="clock" title="Waktu balik modal" tone={moved(delay)}
        now={{ text: month(before.payback), at: (before.payback ?? horizon) / horizon }} after={{ text: month(after.payback), at: (after.payback ?? horizon) / horizon }}
        verdict={paybackVerdict} />
      <Tile icon="people" title="Titik impas penjualan (BEP)" tone={extra === null ? 'neutral' : moved(extra)}
        now={{ text: people(before.breakEven), at: (before.breakEven ?? 0) / peopleScale }} after={{ text: people(after.breakEven), at: (after.breakEven ?? 0) / peopleScale }}
        verdict={peopleVerdict} />
    </div>
    <p className="fx-key">Kategori risiko kehabisan kas: rendah (di bawah 10%), sedang (10% hingga kurang dari 30%), dan tinggi (30% atau lebih).</p>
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
      <div><h2 id="stress-heading">Analisis Risiko Finansial</h2><p className="fx-lead">Pilih kondisi yang ingin kamu uji untuk mengetahui dampaknya terhadap keuangan usaha.</p></div>
      <div className="fx-chips" role="group" aria-label="Pilih kondisi pengujian">
        {scenarios.map((item) => <button key={item.id} type="button" aria-pressed={item.id === scenario?.id} onClick={() => setSelected(item.id)}>{PRESETS[item.id]?.chip ?? item.label}</button>)}
      </div>
    </div>
    {scenario && <Scenario scenario={scenario} horizon={horizon} />}
    <section className="fx-rank" aria-labelledby="rank-heading">
      <h3 id="rank-heading">Analisis Sensitivitas Usaha</h3>
      <p>Ketahui faktor yang paling memengaruhi waktu balik modal usahamu. Sistem menguji perubahan sebesar 20% pada setiap parameter secara terpisah, seperti jumlah pelanggan, harga jual, dan biaya usaha. Waktu balik modal awal diperkirakan pada <strong>{view.basePayback === null ? `belum tercapai dalam ${horizon} bulan` : `bulan ke-${view.basePayback}`}</strong>. Faktor dengan dampak terbesar ditampilkan pada urutan teratas.</p>
      {flat ? <p className="fx-flat">Perubahan 20% tidak mengubah waktu balik modal.</p> : <TornadoChart bars={view.bars} horizon={horizon} base={view.basePayback} />}
    </section>
  </section>;
}
