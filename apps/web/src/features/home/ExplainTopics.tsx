import type { ReactNode } from 'react';
import { formatMoney, type FinanceSummary } from '@framing/scoring';
import { CardIcon } from './ReportCard';

type Topic = {
  id: string;
  icon: 'people' | 'clock' | 'wallet' | 'alert';
  tone: 'good' | 'warn' | 'bad';
  question: string;
  answer: string;
  /** Adds only what the answer did not already say: each fact appears once on a card. */
  story: ReactNode;
  /** Every term the story or the rest of the report uses is explained where it first matters. */
  term: { name: string; meaning: string };
};

/** The verdict in words, so it never depends on colour. */
const VERDICT = { good: 'Aman', warn: 'Hati-hati', bad: 'Perlu dibenahi' } as const;

const count = (value: number) => value.toLocaleString('id-ID');

function topics(s: FinanceSummary): Topic[] {
  const months = s.horizonMonths;
  const back = (value: number | null) => value === null ? `belum kembali sampai bulan ke-${months}` : `kembali di bulan ke-${value}`;
  // Same rounding as the result cards: the estimate to the nearest person, the minimum up.
  const expected = Math.round(s.medianCustomersPerDay);
  const needed = Math.ceil(s.breakEvenCustomersPerDay);
  const spare = expected - needed;
  const risk = s.cashOutPct;
  // Only a scenario that lands somewhere else than the usual one is worth a sentence.
  const others = [
    { name: 'penjualan sedang kurang laku', month: s.paybackConservative },
    { name: 'dagangan laris', month: s.paybackOptimistic },
  ].filter((item) => item.month !== s.paybackModerate);
  const list: Topic[] = [
    {
      id: 'pembeli', icon: 'people', tone: spare > 0 ? 'good' : spare === 0 ? 'warn' : 'bad',
      question: 'Pembelimu cukup atau belum?',
      answer: spare > 0 ? `Cukup, lebih ${count(spare)} orang per hari` : spare === 0 ? 'Pas-pasan, tanpa cadangan' : `Belum, kurang ${count(-spare)} orang per hari`,
      story: <>Di hari biasa kira-kira <strong>{count(expected)} orang</strong> membeli, sedangkan supaya tidak rugi paling sedikit perlu <strong>{count(needed)} orang</strong>. {spare > 0
        ? 'Kelebihannya jadi napas cadangan saat hari sedang sepi.'
        : spare === 0 ? 'Sedikit saja lebih sepi, kamu sudah rugi.'
        : 'Selama belum tertutup, kekurangannya memakan uang simpananmu.'}</>,
      term: { name: 'Biaya yang ditutup', meaning: 'biaya bahan, cicilan, dan biaya rutin, yaitu yang dibayar tiap bulan seperti sewa, gaji, dan listrik. Pajak belum dihitung.' },
    },
    {
      id: 'modal', icon: 'clock', tone: s.paybackModerate === null ? 'bad' : 'good',
      question: 'Kapan uangmu kembali?',
      answer: s.paybackModerate === null ? `Belum kembali dalam ${months} bulan` : `Biasanya di bulan ke-${s.paybackModerate}`,
      story: <>{s.paybackModerate === null
        ? <>Uang untuk buka usaha, <strong>{formatMoney(s.initialInvestment)}</strong>, belum terkumpul lagi. Coba tekan biaya atau tambah penjualan, lalu hitung lagi.</>
        : <>Saat itu uang untuk buka usaha, <strong>{formatMoney(s.initialInvestment)}</strong>, sudah terkumpul lagi.</>}{others.length === 0
        ? ' Kurang laku atau laris, hasilnya sama.'
        : others.map((item) => ` Kalau ${item.name}, uangnya ${back(item.month)}.`).join('')}</>,
      term: { name: 'Balik modal', meaning: 'untung usaha sudah sebesar biaya sebelum buka. Untung di sini adalah uang masuk dikurangi biaya bahan dan biaya rutin, sebelum cicilan dan pajak.' },
    },
    {
      id: 'risiko', icon: 'wallet', tone: risk < 10 ? 'good' : risk < 30 ? 'warn' : 'bad',
      question: 'Seberapa sering uangmu bisa habis?',
      answer: risk === 0 ? 'Hampir tidak pernah' : `${risk} dari 100 percobaan`,
      story: <>Kami menghitung {months} bulan usahamu berkali-kali, dengan jumlah pembeli dan harga yang naik turun. Kalau penjualan sedang seret, bantalanmu adalah sisa uang saat buka: <strong>{formatMoney(s.openingCash)}</strong>.</>,
      term: { name: 'Uang habis', meaning: 'uang tunaimu sampai minus. Tergolong rendah kalau di bawah 10 dari 100, sedang 10–29, dan tinggi 30 ke atas.' },
    },
  ];
  if (s.stress.length > 0) {
    const worst = [...s.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0]!;
    const worse = worst.cashOutPct > risk;
    list.push({
      id: 'waspada', icon: 'alert', tone: !worse ? 'good' : worst.cashOutPct < 30 ? 'warn' : 'bad',
      question: 'Apa yang paling bisa mengganggu?',
      answer: worse ? worst.label : 'Tidak ada yang menaikkan risiko',
      story: worse
        ? <>Kalau ini terjadi, risiko uang habis naik dari {risk} menjadi <strong>{worst.cashOutPct} dari 100</strong>, dan modalmu {back(worst.paybackModerate)}. Siapkan rencana cadangan sebelum buka.</>
        : <>Beberapa masalah sudah dicoba satu per satu. Rinciannya ada di tab “Kalau keadaan memburuk”.</>,
      term: { name: 'Uji coba, bukan ramalan', meaning: 'satu masalah sengaja dimasukkan ke hitungan untuk melihat dampaknya. Belum tentu itu terjadi.' },
    });
  }
  return list;
}

/** The result told as a few questions a first-time owner would ask, each with its answer, a short story and the term it relies on. */
export default function ExplainTopics({ summary }: { summary: FinanceSummary }) {
  return <div className="fnarr-topics">
    {topics(summary).map((topic) => <article key={topic.id} className={`fnarr-topic is-${topic.tone} on-${topic.id}`}>
      <header><CardIcon name={topic.icon} /><span className="fnarr-verdict">{VERDICT[topic.tone]}</span></header>
      <div><h3>{topic.question}</h3><p className="fnarr-answer">{topic.answer}</p></div>
      <p className="fnarr-story">{topic.story}</p>
      <p className="fnarr-term"><strong>{topic.term.name}:</strong> {topic.term.meaning}</p>
    </article>)}
  </div>;
}
