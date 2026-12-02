import { useLayoutEffect, useMemo, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import CashChart from './CashChart';
import { investmentKeys } from './costs';
import { type Plan } from './plans';
import { savedResult, buildMetricCards } from './result-metrics';
import './cash-simulation.css';
import './plan-dashboard.css';
import { Select } from '../../components/Select';
import { LocationScore } from './LocationScore';

const money = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 });
const compactMoney = new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', notation: 'compact', maximumFractionDigits: 1 });
const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });
const number = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });
const colors = ['#1B3769', '#438996', '#AD6D21'];
const costNames = { equipment: 'Peralatan', renovation: 'Renovasi', deposit: 'Deposit' };
const steps = ['Identitas', 'Lokasi', 'Penjualan', 'Biaya', 'Modal', 'Tinjau'];

/** When the projection grid puts the chart beside the verdict and costs column, the chart grows to that column's
    height. The answer is read from the grid's own track count, so it always follows plan-dashboard.css's breakpoint. */
function useSideBySide() {
  const [node, setNode] = useState<HTMLElement | null>(null);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    if (!node) return;
    const update = () => setWide(getComputedStyle(node).gridTemplateColumns.trim().split(/\s+/).length > 1);
    update();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, [node]);
  return [setNode, wide] as const;
}

export function PlanDashboard({ plans, recentId }: { plans: Plan[]; recentId: string | null }) {
  const rows = useMemo(() => plans.filter((plan) => !plan.example).map((plan) => ({ plan, saved: savedResult(plan) })), [plans]);
  const simulations = rows.flatMap(({ plan, saved }) => saved ? [{ plan, ...saved }] : []);
  const [selectedId, setSelectedId] = useState(recentId);
  const [activeMonth, setActiveMonth] = useState<number | null>(null);
  const [projectionRef, sideBySide] = useSideBySide();
  const selected = simulations.find(({ plan }) => plan.id === selectedId) ?? simulations[0];
  const month = selected ? Math.min(activeMonth ?? selected.horizon, selected.horizon) : 0;
  const balance = selected?.result.months[month];
  const reached = simulations.flatMap(({ result }) => result.investment > 0 && result.medianPayback !== null ? [result.medianPayback] : []);
  const average = reached.length ? reached.reduce((sum, value) => sum + value, 0) / reached.length : null;
  // The first two figures describe every plan; risk and cost follow the plan chosen in "Pilih rencana", so they
  // never name a different plan than the one shown below them.
  const selectedCosts = selected?.plan.costs;
  const total = investmentKeys.reduce((cost, key) => cost + (selectedCosts?.[key] ?? 0), 0);
  // Payback dots sit on a 0..longest-horizon scale; risk uses the same thresholds and words as the result page.
  const span = simulations.reduce((longest, { horizon }) => Math.max(longest, horizon), 12);
  const riskValue = selected?.result.depletedProbability;
  const riskTone = riskValue === undefined ? null : riskValue < 0.1 ? { tone: 'good', label: 'Rendah' } : riskValue < 0.3 ? { tone: 'warn', label: 'Sedang' } : { tone: 'bad', label: 'Tinggi' };
  const costTotals = investmentKeys.map((key, index) => ({ key, label: costNames[key], color: colors[index]!, value: selectedCosts?.[key] ?? 0 }));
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
    {/* One band, four figures. Each figure carries a small drawing of its own data, so color means something:
        navy = done, green/amber/red = the risk tone used on the result page, the cost hues match the donut below. */}
    <section className="fhd-summary" aria-labelledby="dashboard-heading">
      <h2 id="dashboard-heading" className="fhd-sr-only">Ringkasan rencana</h2>
      <dl className="fhd-overview">
        <div>
          <dt>Rencana</dt>
          <dd><span className="fhd-figure">{rows.length}</span>
            <span className="fhd-split" aria-hidden="true">{rows.map(({ plan, saved }) => <i key={plan.id} className={saved ? 'is-done' : undefined} />)}</span>
            <small><span><b className="fhd-key is-done" />{simulations.length} tersimulasi</span><span><b className="fhd-key" />{rows.length - simulations.length} draft</span></small></dd>
        </div>
        <div>
          <dt>Rata-rata balik modal</dt>
          <dd><span className="fhd-figure">{average === null ? 'Tidak tersedia' : number.format(average) + ' bulan'}</span>
            {simulations.length > 0 && <span className="fhd-track" aria-hidden="true">
              {reached.map((value, index) => <i key={index} style={{ insetInlineStart: value / span * 100 + '%' }} />)}
              {average !== null && <b style={{ insetInlineStart: average / span * 100 + '%' }} />}
            </span>}
            <small>{simulations.length ? `${reached.length} dari ${simulations.length} rencana dalam ${span} bulan` : 'Belum ada simulasi'}</small></dd>
        </div>
        <div>
          <dt>Risiko uang habis</dt>
          <dd><span className="fhd-figure">{selected ? percent.format(selected.result.depletedProbability) : 'Tidak tersedia'}{riskTone && <em className={'fhd-tone is-' + riskTone.tone}>{riskTone.label}</em>}</span>
            {selected && <span className={'fhd-meter is-' + riskTone!.tone} aria-hidden="true"><i style={{ inlineSize: Math.max(selected.result.depletedProbability * 100, 1.5) + '%' }} /></span>}
            {selected && <small>{selected.plan.name}</small>}</dd>
        </div>
        <div>
          <dt>Total biaya sebelum buka</dt>
          <dd><span className="fhd-figure">{selectedCosts ? money.format(total) : 'Tidak tersedia'}</span>
            {total > 0 && <span className="fhd-stack" aria-hidden="true">{costTotals.map(({ key, value, color }) => value > 0 && <i key={key} style={{ flexGrow: value, backgroundColor: color }} />)}</span>}
            {total > 0 && <small className="fhd-stack-key">{costTotals.map(({ key, label, color }) => <span key={key}><b className="fhd-key" style={{ backgroundColor: color }} />{label}</span>)}</small>}</dd>
        </div>
      </dl>
    </section>
    {/* The picker drives everything in this section, so the chosen plan's name is the heading and the picker sits
        on its row; the cash heading lives on the chart it describes. */}
    {selected && balance ? <section className="fhd-plan" aria-labelledby="dashboard-plan-heading">
      <div className="fhd-section-header fhd-plan-header">
        <h2 id="dashboard-plan-heading">{selected.plan.name}{selected.plan.category && <span className="fhd-plan-meta">{selected.plan.category}</span>}</h2>
        {/* "Buka analisis" opens the full result of the plan picked here, so it sits right beside the picker. */}
        <div className="fhd-plan-actions">
          <div className="ui-field is-inline"><span id="dash-pick-plan">Pilih rencana</span><Select labelledBy="dash-pick-plan" value={selected.plan.id} options={simulations.map(({ plan }) => ({ value: plan.id, label: plan.name }))} onChange={(value) => { setSelectedId(value); setActiveMonth(null); }} /></div>
          <Link className="fh-primary fh-analysis" to={'/beranda/rencana/' + selected.plan.id + '/simulasi'}>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 20V12m7 8V4m7 16v-5M3 20h18" /></svg>
            <span>Buka analisis</span>
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6" /></svg>
          </Link>
        </div>
      </div>
      {selected.plan.signal
        ? <section className="fhd-score" aria-label={'Skor potensi lokasi ' + selected.plan.name}>
          <LocationScore key={selected.plan.id + ':' + selected.plan.signal.score} signal={selected.plan.signal}
            action={<Link className="fhd-score-link" to={'/beranda/rencana/' + selected.plan.id + '/lokasi'}>Ubah analisis lokasi</Link>} />
        </section>
        : <section className="fhd-panel fhd-score-empty"><h3>Skor potensi lokasi</h3><p>Analisis lokasi untuk rencana ini belum ada.</p><Link to={'/beranda/rencana/' + selected.plan.id + '/lokasi'}>Jalankan analisis lokasi</Link></section>}
      <div className="fhd-projection" ref={projectionRef}>
        <section className="fhd-panel" aria-labelledby="dashboard-cash-heading">
          <div className="fhd-panel-head">
            <h3 id="dashboard-cash-heading">Uang tunai {selected.horizon} bulan</h3>
            <ul className="fsim-legend" aria-label="Keterangan grafik"><li><i className="is-p10" />Kalau kurang laku</li><li><i className="is-p50" />Biasanya</li><li><i className="is-p90" />Kalau laris</li></ul>
          </div>
          <CashChart months={selected.result.months} selected={month} onInspect={setActiveMonth} height={sideBySide ? 380 : 240} />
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
        </section>
        {/* Beside the chart: first what the chart means (payback, then risk) in one panel, then the costs it started from.
            The costs panel stretches so both columns end on the same line. */}
        <div className="fhd-side-stack">
          <section className="fhd-panel fhd-verdict" aria-label={'Ringkasan dan risiko ' + selected.plan.name}>
            <article><h3>Ringkasan hasil</h3><p>{metric?.interpretation}</p>
              {/* When the opening cost comes back in each scenario, on the same 0..horizon scale and in the chart's line colours. */}
              {selected.result.investment > 0 && <>
                <ul className="fhd-payback" aria-label="Kapan balik modal di tiap kemungkinan">
                  {([['p10', 'Kalau kurang laku', selected.result.payback.conservative], ['p50', 'Biasanya', selected.result.payback.moderate], ['p90', 'Kalau laris', selected.result.payback.optimistic]] as const).map(([key, label, at]) =>
                    <li key={key} className={'is-' + key + (at === null ? ' is-missed' : '')}>
                      <span className="fhd-payback-label">{label}</span>
                      <span className="fhd-payback-track" aria-hidden="true"><i style={{ inlineSize: (at === null ? 100 : Math.max(at / selected.horizon * 100, 4)) + '%' }} /></span>
                      <span className="fhd-payback-value">{at === null ? `> ${selected.horizon} bln` : `Bulan ${at}`}</span>
                    </li>)}
                </ul>
                <p className="fhd-payback-note">{percent.format(selected.result.paybackProbability)} kemungkinan sudah balik modal dalam {selected.horizon} bulan.</p>
              </>}
            </article>
            <article><h3>Risiko utama</h3><p>{percent.format(selected.result.depletedProbability)} kemungkinan membuat uang tunai minus. {selected.result.depletedProbability > 0 ? 'Coba turunkan penjualan dan cek uang cadanganmu.' : 'Coba naikkan biaya untuk melihat apakah uangmu tetap cukup.'}</p></article>
          </section>
          <section className="fhd-panel fhd-cost-panel">
            <h3>Rincian biaya sebelum buka</h3>
            <div className="fhd-investment">
              <div className={wedges.length ? 'fhd-donut' : undefined} style={wedges.length ? { '--wedges': wedges.join(', ') } as CSSProperties : undefined}>
                <p className="fhd-total"><span aria-hidden="true">{compactMoney.format(selected.result.investment)}</span><span className="fhd-sr-only">{money.format(selected.result.investment)}</span></p>
              </div>
              <dl className="fhd-costs">{costItems.map(({ label, value, color }) => <div key={label}>
                <dt><i aria-hidden="true" style={{ backgroundColor: color }} />{label}</dt><dd>{money.format(value)}</dd>
              </div>)}</dl>
            </div>
            <Link className="fsim-inline-action" to={'/beranda/rencana/' + selected.plan.id + '/biaya'}>Ubah biaya usaha</Link>
          </section>
        </div>
      </div>
    </section> : <p className="fh-notice">Jalankan simulasi pertama untuk melihat perkiraan uang tunai dan risiko.</p>}
    <section className="fhd-plans-section" aria-labelledby="dashboard-plans-heading">
      <div className="fhd-section-header"><h2 id="dashboard-plans-heading">Rencana terbaru</h2><Link to="/beranda/rencana">Lihat semua</Link></div>
      {recent?.plan.status === 'draft' && <p><Link className="fhd-text-link" to={'/beranda/rencana/' + recent.plan.id}>Lanjutkan {recent.plan.name}</Link></p>}
      <table className="fhd-table fhd-plans" role="table"><caption className="fhd-sr-only">Rencana terbaru beserta hasil dan statusnya</caption>
        <thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">Rencana</th><th scope="col" role="columnheader">Jenis</th><th scope="col" role="columnheader">Skor lokasi</th><th scope="col" role="columnheader">Biaya sebelum buka</th><th scope="col" role="columnheader">Balik modal</th><th scope="col" role="columnheader">Risiko uang habis</th><th scope="col" role="columnheader">Status</th></tr></thead>
        <tbody role="rowgroup">{rows.slice(0, 10).map(({ plan, saved }) => <tr key={plan.id} role="row">
          <th scope="row" role="rowheader"><Link to={'/beranda/rencana/' + plan.id}>{plan.name}</Link></th>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Jenis usaha</span>{plan.category || '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Skor lokasi</span>{plan.signal ? Math.round(plan.signal.score) + ' dari 100' : '—'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Biaya sebelum buka</span>{plan.costs ? money.format(investmentKeys.reduce((sum, key) => sum + plan.costs![key], 0)) : '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Balik modal</span>{saved && saved.result.investment > 0 ? saved.result.medianPayback === null ? 'Belum dalam ' + saved.horizon + ' bulan' : saved.result.medianPayback + ' bulan' : '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Risiko uang habis</span>{saved ? percent.format(saved.result.depletedProbability) : '\u2014'}</td>
          <td role="cell"><span className="fhd-mobile-label" aria-hidden="true">Status</span>{saved ? 'Tersimulasi' : 'Draft · ' + steps[Math.max(0, plan.step - 2)]}</td>
        </tr>)}</tbody>
      </table>
    </section>
  </div>;
}
