import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import type { CashResult } from './cash-engine';
import { fixedKeys, investmentKeys, type CostAssumptions } from './costs';
import type { FundingAssumptions } from './funding';
import type { LocationSignalSnapshot } from './plans';
import type { SalesAssumptions } from './sales';
import type { StressView } from './stress-view';
import './result-cards.css';

export type ResultTab = 'ringkasan' | 'arus-kas' | 'kelayakan' | 'uji-tekanan' | 'asumsi';

const pct = new Intl.NumberFormat('id-ID', { style: 'percent', maximumFractionDigits: 0 });
const num = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 1 });

/** "Rp41,5 jt" style for card copy; small amounts stay in full rupiah. */
export function shortMoney(value: number): string {
  const sign = value < 0 ? '−' : '';
  const abs = Math.abs(value);
  if (abs >= 1_000_000) return `${sign}Rp${num.format(Math.round(abs / 100_000) / 10)} jt`;
  if (abs >= 1_000) return `${sign}Rp${Math.round(abs / 1_000).toLocaleString('id-ID')} rb`;
  return `${sign}Rp${Math.round(abs).toLocaleString('id-ID')}`;
}

/** Out of ten, for the wallet drawing; rounds so 5% still shows one wallet. */
const outOfTen = (share: number) => Math.min(10, Math.max(share > 0 ? 1 : 0, Math.round(share * 10)));

type Props = {
  result: CashResult;
  horizon: number;
  sales: SalesAssumptions;
  salesChange: number;
  costs: CostAssumptions;
  funding: FundingAssumptions;
  signal?: LocationSignalSnapshot;
  stress: StressView | null;
  locationLink: string;
  onOpen: (tab: ResultTab) => void;
};

/**
 * The Ringkasan tab: one beginner question per card, each with a drawing of the
 * answer and the plan's own numbers. Same questions as the landing page's Fitur
 * section, so the promise there is answered here. Drawings are decorative; the
 * text under each one carries every number.
 */
export default function ResultCards({ result, horizon, sales, salesChange, costs, funding, signal, stress, locationLink, onOpen }: Props) {
  const last = result.months[result.months.length - 1]!;
  const { payback } = result;
  const quiet = stress?.scenarios.find((s) => s.id === 'sales-30') ?? null;
  const factor = 1 + salesChange / 100;
  const low = Math.round(sales.customersLow * factor);
  const high = Math.round(sales.customersHigh * factor);
  const investment = investmentKeys.reduce((sum, key) => sum + costs[key], 0);
  const fixed = fixedKeys.reduce((sum, key) => sum + costs[key], 0);
  const loan = funding.usesLoan ? funding.principal : 0;
  const paybackText = (month: number | null) => month === null ? `belum dalam ${horizon} bulan` : `bulan ke-${month}`;

  return <div className="frc-grid">
    <Card lead title="Nanti untung atau rugi?" art={<FanArt result={result} />} more="Lihat arus kas" onMore={() => onOpen('arus-kas')}>
      Kondisi tengah: kas di akhir bulan ke-{horizon} sekitar {shortMoney(last.p50)}; kondisi berat {shortMoney(last.p10)}.{' '}
      {result.depletedProbability > 0
        ? <>Sekitar {pct.format(result.depletedProbability)} kemungkinan sempat kehabisan kas.</>
        : <>Tidak ada kemungkinan yang kehabisan kas.</>}
    </Card>

    <Card title="Kapan modalku balik?" art={<EvenArt breakEven={result.breakEvenCustomers} />} more="Kelayakan" onMore={() => onOpen('kelayakan')}>
      {result.breakEvenCustomers === null ? 'Titik impas tidak tersedia untuk asumsi ini.' : `Minimal ${result.breakEvenCustomers} pembeli/hari supaya tidak rugi.`}{' '}
      Modal kembali {paybackText(payback.moderate)} (kondisi berat: {paybackText(payback.conservative)}).
    </Card>

    <Card title="Bagaimana kalau tokonya sepi?" art={<QuietArt normal={result.depletedProbability} quiet={quiet?.after.cashOut ?? null} />} more="Uji tekanan" onMore={() => onOpen('uji-tekanan')}>
      {quiet
        ? <>Kalau pembeli turun 30%, peluang kas habis jadi {pct.format(quiet.after.cashOut)} (sekarang {pct.format(result.depletedProbability)}).</>
        : 'Menghitung uji pembeli turun 30%…'}
    </Card>

    <Card title="Lokasinya bagus nggak?" art={signal ? <ScoreArt score={signal.score} /> : <NoDataArt />} more={signal ? 'Lihat lokasi' : 'Pilih lokasi'} to={locationLink}>
      {signal
        ? <>Skor {signal.score} dari 100. {signal.equivalentCompetitors > 0 ? `Setara ${num.format(signal.equivalentCompetitors)} pesaing di sekitar.` : 'Belum ada pesaing sejenis yang tercatat.'}</>
        : 'Tanpa data lokasi. Perkiraan pembeli mengikuti angka yang kamu isi.'}
    </Card>

    <Card title="Berapa yang beli per hari?" art={<BuyersArt low={low} high={high} />} more="Asumsi" onMore={() => onOpen('asumsi')}>
      Perkiraan {low}–{high} pembeli/hari{salesChange !== 0 ? ` (uji ${salesChange > 0 ? '+' : ''}${salesChange}%)` : ''}.{' '}
      {sales.rampMonths ? `Ramai penuh setelah ±${sales.rampMonths} bulan.` : 'Langsung ramai sejak bulan pertama.'}
    </Card>

    <Card title="Biayanya berapa?" art={<CostsArt costs={costs} />} more="Asumsi" onMore={() => onOpen('asumsi')}>
      Investasi awal {shortMoney(investment)}, biaya tetap {shortMoney(fixed)}/bulan.{costs.source === 'example' ? ' Berawal dari angka contoh, bisa kamu ubah.' : ''}
    </Card>

    <Card title="Cukup nggak modalku?" art={<FundsArt own={funding.ownCapital} loan={loan} investment={investment} />} more="Asumsi" onMore={() => onOpen('asumsi')}>
      {result.startingCash > 0 ? `Cukup untuk investasi, sisa kas awal ${shortMoney(result.startingCash)}.` : 'Seluruh modal terpakai untuk investasi; kas awal Rp0.'}
      {result.installment > 0 ? ` Angsuran ${shortMoney(result.installment)}/bulan.` : ''}
    </Card>
  </div>;
}

function Card({ title, art, children, more, onMore, to, lead = false }: { title: string; art: ReactNode; children: ReactNode; more: string; onMore?: () => void; to?: string; lead?: boolean }) {
  return <article className={`frc-card${lead ? ' is-lead' : ''}`}>
    <div className="frc-art">{art}</div>
    <h2>{title}</h2>
    <p>{children}</p>
    {to ? <Link className="frc-more" to={to}>{more}<Chevron /></Link>
      : <button type="button" className="frc-more" onClick={onMore}>{more}<Chevron /></button>}
  </article>;
}

function Chevron() { return <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>; }

function Frame({ children, box = '0 0 300 150' }: { children: ReactNode; box?: string }) {
  return <svg className="frc-svg" viewBox={box} fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">{children}</svg>;
}

/** P10–P90 band with the three named paths, labelled Berat / Tengah / Bagus. */
function FanArt({ result }: { result: CashResult }) {
  const { months } = result;
  const values = months.flatMap((m) => [m.p10, m.p90]);
  const min = Math.min(0, ...values), max = Math.max(...values, 1);
  const x = (i: number) => 14 + (i / Math.max(1, months.length - 1)) * 236;
  const y = (v: number) => 132 - ((v - min) / (max - min || 1)) * 96;
  const line = (key: 'p10' | 'p50' | 'p90') => months.map((m, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(m[key]).toFixed(1)}`).join('');
  const band = months.map((m, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(m.p90).toFixed(1)}`).join('')
    + [...months].reverse().map((m, i) => `L${x(months.length - 1 - i).toFixed(1)} ${y(m.p10).toFixed(1)}`).join('') + 'Z';
  const end = months[months.length - 1]!;
  const labels = [{ k: 'Bagus', v: end.p90 }, { k: 'Tengah', v: end.p50 }, { k: 'Berat', v: end.p10 }];
  let prev = -Infinity;
  const placed = labels.map((l) => { const yy = Math.max(y(l.v) + 3, prev + 12); prev = yy; return { ...l, yy }; });
  return <Frame>
    <text className="frc-cap is-ink" x="14" y="16">{result.paths.toLocaleString('id-ID')} KEMUNGKINAN DICOBA</text>
    <path className="frc-band" d={band} />
    {min < 0 && <path className="frc-zero" d={`M14 ${y(0).toFixed(1)}H250`} />}
    <path className="frc-rng" d={line('p90')} />
    <path className="frc-rng" d={line('p10')} />
    <path className="frc-mid" d={line('p50')} />
    {placed.map((l) => <text key={l.k} className={`frc-cap is-ink${l.k === 'Tengah' ? ' is-strong' : ''}`} x="256" y={l.yy}>{l.k.toUpperCase()}</text>)}
  </Frame>;
}

/** Sales line crossing the cost line at the break-even customers per day. */
function EvenArt({ breakEven }: { breakEven: number | null }) {
  return <Frame>
    <path className="frc-loss" d="M30 124L130 70V124Z" />
    <path className="frc-win" d="M130 70L280 20V70Z" />
    <path className="frc-axis" d="M30 16V124H280" />
    <path className="frc-cost" d="M30 70H280" />
    <path className="frc-sales" d="M30 124L280 20" />
    <path className="frc-axis is-dash" d="M130 70V124" />
    <circle className="frc-dot" cx="130" cy="70" r="5" />
    <text className="frc-cap" x="36" y="62">BIAYA + ANGSURAN</text>
    <text className="frc-cap is-bad" x="122" y="116" textAnchor="end">RUGI</text>
    <text className="frc-cap is-good" x="272" y="62" textAnchor="end">UNTUNG</text>
    <text className="frc-cap is-strong" x="130" y="140" textAnchor="middle">{breakEven === null ? 'TIDAK TERSEDIA' : `${breakEven} PEMBELI/HARI`}</text>
  </Frame>;
}

/** Ten wallets per row: how many run dry now, and with 30% fewer buyers. */
function QuietArt({ normal, quiet }: { normal: number; quiet: number | null }) {
  const rows: [string, number | null][] = [['NORMAL', normal], ['PEMBELI −30%', quiet]];
  return <Frame>
    {rows.map(([label, share], r) => {
      const out = share === null ? 0 : outOfTen(share);
      return <g key={label} transform={`translate(0 ${r * 68})`}>
        <text className="frc-cap" x="16" y="18">{label}</text>
        <text className={`frc-cap is-strong${out >= 3 ? ' is-bad' : ''}`} x="284" y="18" textAnchor="end">{share === null ? 'MENGHITUNG…' : `${out} DARI 10 KAS HABIS`}</text>
        {Array.from({ length: 10 }, (_, i) => <rect key={i} className={`frc-wallet${share !== null && i < out ? ' is-out' : ''}${share === null ? ' is-wait' : ''}`} x={16 + i * 27} y="28" width="22" height="26" rx="3" />)}
      </g>;
    })}
  </Frame>;
}

function ScoreArt({ score }: { score: number }) {
  const to = Math.max(0, Math.min(100, score)) / 100;
  return <Frame>
    <path className="frc-track" d="M80 124A70 70 0 0 1 220 124" />
    <path className="frc-arc" d="M80 124A70 70 0 0 1 220 124" pathLength={1} strokeDasharray={`${to} 1`} />
    <text className="frc-num" x="150" y="112" textAnchor="middle">{Math.round(score)}</text>
    <text className="frc-cap" x="150" y="134" textAnchor="middle">DARI 100</text>
  </Frame>;
}

function NoDataArt() {
  return <Frame>
    <circle className="frc-ring" cx="150" cy="76" r="44" />
    <circle className="frc-ring is-far" cx="150" cy="76" r="64" />
    <text className="frc-cap is-strong" x="150" y="80" textAnchor="middle">TANPA DATA LOKASI</text>
  </Frame>;
}

/** Triangular spread between the low and high guess, as the engine draws it. */
function BuyersArt({ low, high }: { low: number; high: number }) {
  const cols = 12;
  return <Frame>
    <text className="frc-num is-sm" x="150" y="24" textAnchor="middle">{low}–{high}</text>
    <path className="frc-axis" d="M20 122H280" />
    {Array.from({ length: cols }, (_, i) => {
      const t = (i + 0.5) / cols;
      const on = t > 0.12 && t < 0.88;
      const h = on ? 12 + (1 - Math.abs(t - 0.5) * 2.6) * 70 : 8;
      return <rect key={i} className={`frc-col${on ? ' is-on' : ''}`} x={26 + i * 21.5} y={122 - h} width="16" height={h} rx="1.5" />;
    })}
    <text className="frc-cap" x="150" y="142" textAnchor="middle">PEMBELI PER HARI</text>
  </Frame>;
}

const COST_LABELS: Record<string, string> = { equipment: 'PERALATAN', renovation: 'RENOVASI', deposit: 'DEPOSIT SEWA' };
function CostsArt({ costs }: { costs: CostAssumptions }) {
  const items = investmentKeys.map((key) => ({ key, label: COST_LABELS[key]!, value: costs[key] }));
  const top = Math.max(1, ...items.map((i) => i.value));
  return <Frame>
    {items.map((item, i) => <g key={item.key} transform={`translate(16 ${18 + i * 42})`}>
      <text className="frc-cap" x="0" y="0">{item.label}</text>
      <text className="frc-val" x="268" y="0" textAnchor="end">{shortMoney(item.value)}</text>
      <rect className="frc-bar-bg" x="0" y="8" width="268" height="10" rx="2" />
      <rect className="frc-bar" x="0" y="8" width={Math.max(2, 268 * item.value / top)} height="10" rx="2" />
    </g>)}
  </Frame>;
}

function FundsArt({ own, loan, investment }: { own: number; loan: number; investment: number }) {
  const total = Math.max(1, own + loan, investment);
  const w = (v: number) => 268 * v / total;
  return <Frame>
    <text className="frc-cap" x="16" y="20">MODAL KAMU</text>
    <text className="frc-val" x="284" y="20" textAnchor="end">{shortMoney(own + loan)}</text>
    <rect className="frc-bar" x="16" y="28" width={Math.max(2, w(own))} height="16" rx="3" />
    {loan > 0 && <rect className="frc-bar is-loan" x={16 + w(own) + 2} y="28" width={Math.max(2, w(loan) - 2)} height="16" rx="3" />}
    <text className="frc-cap" x="16" y="60">{loan > 0 ? `PRIBADI ${shortMoney(own)} · PINJAMAN ${shortMoney(loan)}` : `PRIBADI ${shortMoney(own)}`}</text>
    <text className="frc-cap" x="16" y="96">DIPAKAI INVESTASI</text>
    <text className="frc-val" x="284" y="96" textAnchor="end">{shortMoney(investment)}</text>
    <rect className="frc-bar-bg" x="16" y="104" width="268" height="16" rx="3" />
    <rect className="frc-bar is-used" x="16" y="104" width={Math.max(2, w(investment))} height="16" rx="3" />
  </Frame>;
}
