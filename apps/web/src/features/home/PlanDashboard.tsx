import { useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import CashChart from './CashChart';
import { investmentKeys } from './costs';
import { type Plan } from './plans';
import { savedResult, buildMetricCards } from './result-metrics';
import './cash-simulation.css';
import './plan-dashboard.css';
import { Select } from '../../components/Select';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const compactMoney = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const colors = ['#1B3769', '#438996', '#AD6D21'];
const costNames = { equipment: 'Peralatan', renovation: 'Renovasi', deposit: 'Deposit' };
const steps = ['Identitas', 'Lokasi', 'Penjualan', 'Biaya', 'Modal', 'Tinjau'];

export function PlanDashboard({ plans, recentId }: { plans: Plan[]; recentId: string | null }) {
  const rows = useMemo(() => plans.filter((plan) => !plan.example).map((plan) => ({ plan, saved: savedResult(plan) })), [plans]);
  const simulations = rows.flatMap(({ plan, saved }) => saved ? [{ plan, ...saved }] : []);
  const [selectedId, setSelectedId] = useState(recentId);
  const [activeMonth, setActiveMonth] = useState<number | null>(null);
  const selected = simulations.find(({ plan }) => plan.id === selectedId) ?? simulations[0];
  const month = selected ? Math.min(activeMonth ?? selected.horizon, selected.horizon) : 0;
  const balance = selected?.result.months[month];
  const reached = simulations.flatMap(({ result }) => result.investment > 0 && result.medianPayback !== null ? [result.medianPayback] : []);
  const average = reached.length ? reached.reduce((sum, value) => sum + value, 0) / reached.length : null;
  const riskiest = simulations.reduce<(typeof simulations)[number] | null>((highest, candidate) =>
    !highest || candidate.result.depletedProbability > highest.result.depletedProbability ? candidate : highest, null);
  const withCosts = rows.filter(({ plan }) => plan.costs);
  const total = withCosts.reduce((sum, { plan }) => sum + investmentKeys.reduce((cost, key) => cost + (plan.costs?.[key] ?? 0), 0), 0);
  const metrics = selected ? buildMetricCards(selected.result, selected.horizon) : [];
  const metric = metrics.find((card) => card.id === 'payback');
  const recent = rows.find(({ plan }) => plan.id === recentId) ?? rows[0];
  const costItems = investmentKeys.map((key, index) => ({ label: costNames[key], value: selected?.plan.costs?.[key] ?? 0, color: colors[index]! }));
  let position = 0;
  const wedges = selected && selected.result.investment > 0 ? costItems.map(({ color, value }) => {
    const start = position;
    position += value / selected.result.investment * 100;
    return color + ' ' + start + '% ' + position + '%';
  }) : [];
  return <div className="fhd">
    <section aria-labelledby="dashboard-heading">
      <h2 id="dashboard-heading">Ringkasan rencana</h2>
      <dl className="fhd-overview">
        <div><dt>Jumlah rencana</dt><dd>{rows.length}<small>{simulations.length} tersimulasi · {rows.length - simulations.length} draft</small></dd></div>
        <div><dt>Rata-rata balik modal</dt><dd>{average === null ? 'Tidak tersedia' : number.format(average) + ' bulan'}<small>{reached.length} rencana balik modal (biasanya)</small></dd></div>
        <div><dt>Risiko uang habis tertinggi</dt><dd>{riskiest ? percent.format(riskiest.result.depletedProbability) : 'Tidak tersedia'}{riskiest && <small>{riskiest.plan.name}</small>}</dd></div>
        <div><dt>Total biaya sebelum buka</dt><dd>{withCosts.length ? money.format(total) : 'Tidak tersedia'}{withCosts.length > 0 && <small>Dari biaya yang sudah diisi</small>}</dd></div>
      </dl>
    </section>
    {selected && balance ? <section aria-labelledby="dashboard-cash-heading">
      <div className="fhd-section-header">
        <h2 id="dashboard-cash-heading">Uang tunai {selected.horizon} bulan</h2>
        <div className="ui-field"><span id="dash-pick-plan">Pilih rencana</span><Select labelledBy="dash-pick-plan" value={selected.plan.id} options={simulations.map(({ plan }) => ({ value: plan.id, label: plan.name }))} onChange={(value) => { setSelectedId(value); setActiveMonth(null); }} /></div>
      </div>
      <div className="fhd-projection">
        <div className="fhd-panel">
          <ul className="fsim-legend" aria-label="Keterangan grafik"><li><i className="is-p10" />Kalau kurang laku</li><li><i className="is-p50" />Biasanya</li><li><i className="is-p90" />Kalau laris</li></ul>
          <CashChart months={selected.result.months} selected={month} onInspect={setActiveMonth} height={230} />
          <dl className="fhd-chart-metrics">{metrics.filter(({ id }) => id === 'roi' || id === 'profit-margin' || id === 'margin-of-safety').map((item) => <div key={item.id}><dt>{item.label}</dt><dd>{item.value}</dd></div>)}</dl>
          <details className="fsim-table">
            <summary>Lihat angka tiap bulan</summary>
            <label className="fsim-month-label">Bulan {month}<input type="range" min={0} max={selected.horizon} value={month} onChange={(event) => setActiveMonth(Number(event.target.value))} /></label>
            <dl className="fsim-inspector">
              <div><dt>Kalau kurang laku</dt><dd>{money.format(balance.p10)}</dd></div>
              <div><dt>Biasanya</dt><dd>{money.format(balance.p50)}</dd></div>
              <div><dt>Kalau laris</dt><dd>{money.format(balance.p90)}</dd></div>
            </dl>
            <table className="fhd-table"><caption className="fhd-sr-only">Uang tunai tiap bulan dalam rupiah</caption>
              <thead><tr><th scope="col">Bulan</th><th scope="col">Kurang laku</th><th scope="col">Biasanya</th><th scope="col">Laris</th></tr></thead>
              <tbody>{selected.result.months.map(({ month, p10, p50, p90 }) => <tr key={month}>
                <th scope="row">{month}</th><td>{money.format(p10)}</td><td>{money.format(p50)}</td><td>{money.format(p90)}</td>
              </tr>)}</tbody>
            </table>
          </details>
        </div>
        <div className="fhd-side-stack">
          <section className="fhd-panel">
            <h3>Rincian biaya sebelum buka</h3>
            <div className="fhd-investment">
              <div className={wedges.length ? 'fhd-donut' : undefined} style={wedges.length ? { '--wedges': wedges.join(', ') } as CSSProperties : undefined}>
                <p className="fhd-total"><span aria-hidden="true">{compactMoney.format(selected.result.investment)}</span><span className="fhd-sr-only">{money.format(selected.result.investment)}</span></p>
              </div>
              <dl className="fhd-costs">{costItems.map(({ label, value, color }) => <div key={label}>
                <dt><i aria-hidden="true" style={{ backgroundColor: color }} />{label}</dt><dd>{money.format(value)}</dd>
              </div>)}</dl>
            </div>
            <Link className="fsim-inline-action" to={'/beranda/rencana/' + selected.plan.id + '/biaya'}>Lihat biaya usaha</Link>
          </section>
          <div className="fhd-insights">
            <article className="fhd-panel"><h3>Ringkasan hasil</h3><p>{metric?.interpretation}</p><Link to={'/beranda/rencana/' + selected.plan.id + '/simulasi'}>Buka hasil simulasi</Link></article>
            <article className="fhd-panel"><h3>Risiko utama</h3><p>{percent.format(selected.result.depletedProbability)} kemungkinan membuat uang tunai minus. {selected.result.depletedProbability > 0 ? 'Coba turunkan penjualan dan cek uang cadanganmu.' : 'Coba naikkan biaya untuk melihat apakah uangmu tetap cukup.'}</p></article>
          </div>
        </div>
      </div>
    </section> : <p className="fh-notice">Jalankan simulasi pertama untuk melihat perkiraan uang tunai dan risiko.</p>}
    <section className="fhd-plans-section" aria-labelledby="dashboard-plans-heading">
      <div className="fhd-section-header"><h2 id="dashboard-plans-heading">Rencana terbaru</h2><Link to="/beranda/rencana">Lihat semua</Link></div>
      {recent?.plan.status === 'draft' && <p><Link className="fhd-text-link" to={'/beranda/rencana/' + recent.plan.id}>Lanjutkan {recent.plan.name}</Link></p>}
      <table className="fhd-table fhd-plans" role="table"><caption className="fhd-sr-only">Rencana terbaru beserta hasil dan statusnya</caption>
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Rencana</th><th scope="col" role="columnheader">Jenis</th><th scope="col" role="columnheader">Biaya sebelum buka</th><th scope="col" role="columnheader">Balik modal</th><th scope="col" role="columnheader">Risiko uang habis</th><th scope="col" role="columnheader">Status</th></tr></thead>
        <tbody role="rowgroup">{rows.slice(0, 10).map(({ plan, saved }) => <tr key={plan.id} role="row">
          <th scope="row" role="rowheader"><Link to={'/beranda/rencana/' + plan.id}>{plan.name}</Link></th>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Jenis usaha</span>{plan.category || '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Biaya sebelum buka</span>{plan.costs ? money.format(investmentKeys.reduce((sum, key) => sum + plan.costs![key], 0)) : '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Balik modal</span>{saved && saved.result.investment > 0 ? saved.result.medianPayback === null ? 'Belum dalam ' + saved.horizon + ' bulan' : saved.result.medianPayback + ' bulan' : '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Risiko uang habis</span>{saved ? percent.format(saved.result.depletedProbability) : '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Status</span>{saved ? 'Tersimulasi' : 'Draft · ' + steps[Math.max(0, plan.step - 2)]}</td>
        </tr>)}</tbody>
      </table>
    </section>
  </div>;
}
