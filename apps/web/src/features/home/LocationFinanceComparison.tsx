import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { simulateCash } from './cash-engine';
import type { Plan } from './plans';
import { savedResult } from './result-metrics';
import './plan-dashboard.css';
import { Select } from '../../components/Select';

const percent = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 1 });

function months(value: number | null, horizon: number, investment: number) {
  if (investment <= 0) return 'Tidak tersedia';
  return value === null ? 'Belum dalam ' + horizon + ' bulan' : value + ' bulan';
}

export function LocationFinanceComparison({ plans, preferredId }: { plans: Plan[]; preferredId: string | null }) {
  const candidates = useMemo(() => plans.filter((plan) => plan.businessType && plan.coordinates && savedResult(plan)), [plans]);
  const [firstId, setFirstId] = useState(preferredId ?? '');
  const [secondId, setSecondId] = useState('');
  const first = candidates.find((plan) => plan.id === firstId) ?? candidates[0];
  const alternatives = candidates.filter((plan) => plan.id !== first?.id && plan.businessType === first?.businessType
    && (plan.coordinates?.lat !== first?.coordinates?.lat || plan.coordinates?.lng !== first?.coordinates?.lng));
  const second = alternatives.find((plan) => plan.id === secondId) ?? alternatives[0];
  const values = useMemo(() => {
    if (!first?.sales || !first.costs || !first.funding || !first.cashSettings || !second?.sales) return null;
    const settings = { ...first.cashSettings, salesChange: 0 };
    const common = { costs: first.costs, funding: first.funding };
    // Hold operating assumptions constant to isolate demand and ramp-up at the two points.
    const price = first.sales.price;
    const days = first.sales.days;
    const a = simulateCash({ ...common, sales: first.sales }, settings);
    const b = simulateCash({ ...common, sales: { ...second.sales, price, days } }, settings);
    return a.issues.length || b.issues.length ? null : { a, b, horizon: settings.months };
  }, [first, second]);
  const aPayback = values && values.a.investment > 0 ? values.a.medianPayback : null;
  const bPayback = values && values.b.investment > 0 ? values.b.medianPayback : null;
  const winner = aPayback != null && bPayback != null && Math.abs(aPayback - bPayback) >= 2
    ? aPayback < bPayback ? first : second
    : null;
  const row = (label: string, a: string, b: string) => <tr key={label}><th scope="row">{label}</th><td>{a}</td><td>{b}</td></tr>;

  return <section className="fhd" aria-labelledby="compare-title">
    <Link to="/beranda/rencana">Kembali ke rencana</Link>
    <div className="fh-heading"><h1 id="compare-title">Bandingkan dua lokasi</h1><p>Pilih dua rencana tersimulasi dengan kategori sama dan titik berbeda.</p></div>
    {!first ? <p>Simulasikan satu rencana untuk mulai membandingkan.</p> : <div className="fhd-section-header">
      <div className="ui-field"><span id="lfc-pick-a">Lokasi A</span><Select labelledBy="lfc-pick-a" value={first.id} options={candidates.map((plan) => ({ value: plan.id, label: plan.name }))} onChange={(value) => { setFirstId(value); setSecondId(''); }} /></div>
      {second && <div className="ui-field"><span id="lfc-pick-b">Lokasi B</span><Select labelledBy="lfc-pick-b" value={second.id} options={alternatives.map((plan) => ({ value: plan.id, label: plan.name }))} onChange={setSecondId} /></div>}
    </div>}
    {first && !second && <p>Salin rencana ini, pilih titik lain, lalu simulasikan salinannya. <Link to={'/beranda/rencana/' + first.id}>Buka rencana</Link></p>}
    {first && second && values && <div>
      <p>Kedua hitungan memakai biaya, modal, harga, hari buka, dan lama hitungan dari lokasi A. Jumlah pembeli dan waktu sampai penjualan normal mengikuti masing-masing rencana.</p>
      <table className="fhd-table">
        <caption className="fhd-sr-only">Perbandingan hasil simulasi dua lokasi</caption>
        <thead><tr><th scope="col">Yang dibandingkan</th><th scope="col">{first.name}</th><th scope="col">{second.name}</th></tr></thead>
        <tbody>
          {row('Lokasi', first.location, second.location)}
          {row('Skor lokasi', first.signal ? String(first.signal.score) : 'Tanpa data lokasi', second.signal ? String(second.signal.score) : 'Tanpa data lokasi')}
          {row('Pembeli per hari', first.sales!.customersLow + '–' + first.sales!.customersHigh, second.sales!.customersLow + '–' + second.sales!.customersHigh)}
          {row('Balik modal (kalau kurang laku)', months(values.a.payback.conservative, values.horizon, values.a.investment), months(values.b.payback.conservative, values.horizon, values.a.investment))}
          {row('Balik modal (biasanya)', months(aPayback ?? null, values.horizon, values.a.investment), months(bPayback ?? null, values.horizon, values.a.investment))}
          {row('Balik modal (kalau laris)', months(values.a.payback.optimistic, values.horizon, values.a.investment), months(values.b.payback.optimistic, values.horizon, values.a.investment))}
          {row('Risiko uang habis', percent.format(values.a.depletedProbability), percent.format(values.b.depletedProbability))}
        </tbody>
      </table>
      <p role="status">{winner ? winner.name + ' lebih cepat balik modal biasanya.'
        : aPayback == null || bPayback == null ? 'Selisih waktu balik modal belum bisa diukur dalam lama hitungan ini.'
        : 'Kedua lokasi setara dalam ketidakpastian.'}</p>
      <p>Hasil ini adalah estimasi dari isianmu. Periksa kondisi kedua lokasi sebelum menentukan pilihan.</p>
    </div>}
  </section>;
}
