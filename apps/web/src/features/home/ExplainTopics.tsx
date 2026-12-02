import type { ReactNode } from 'react';
import { formatMoney, type FinanceSummary } from '@framing/scoring';
import { CardIcon } from './ReportCard';

type Topic = {
  id: string;
  icon: 'people' | 'clock' | 'wallet' | 'alert';
  tone: 'good' | 'warn' | 'bad';
  /** The topic's name, then the question a first-time owner asks. */
  title: string;
  question: string;
  /** The verdict in words, so it never depends on colour. */
  verdict: string;
  answer: string;
  story: ReactNode;
  /** Every term the story or the rest of the report uses is explained where it first matters. */
  term: { name: string; meaning: string };
};

const count = (value: number) => value.toLocaleString('id-ID');

function topics(s: FinanceSummary): Topic[] {
  const months = s.horizonMonths;
  const back = (value: number | null) => value === null ? 'belum tercapai sampai bulan ke-' + months : 'diperkirakan pada bulan ke-' + value;
  // Same rounding as the result cards: the estimate to the nearest person, the minimum up.
  const expected = Math.round(s.medianCustomersPerDay);
  const needed = Math.ceil(s.breakEvenCustomersPerDay);
  const spare = expected - needed;
  const risk = s.cashOutPct;
  const riskLevel = risk === 0 ? 'sangat rendah' : risk < 10 ? 'rendah' : risk < 30 ? 'sedang' : 'tinggi';
  // Only a scenario that lands somewhere else than the usual one is worth a sentence.
  const others = [
    { name: 'kurang menguntungkan', month: s.paybackConservative },
    { name: 'lebih menguntungkan', month: s.paybackOptimistic },
  ].filter((item) => item.month !== s.paybackModerate);
  const list: Topic[] = [
    {
      id: 'pembeli', icon: 'people', tone: spare > 0 ? 'good' : spare === 0 ? 'warn' : 'bad',
      title: 'Kecukupan pelanggan', question: 'Apakah jumlah pelangganmu mencukupi?',
      verdict: spare > 0 ? 'Mencukupi' : spare === 0 ? 'Pas-pasan' : 'Belum mencukupi',
      answer: spare > 0 ? count(spare) + ' pelanggan di atas target minimum' : spare === 0 ? 'Tepat di target minimum' : count(-spare) + ' pelanggan di bawah target minimum',
      story: <>Dengan perkiraan {count(expected)} pelanggan per hari, usahamu {spare > 0
        ? 'telah melampaui'
        : spare === 0 ? 'tepat memenuhi' : 'belum mencapai'} kebutuhan minimum {count(needed)} pelanggan per hari untuk menutup biaya usaha. {spare > 0
        ? 'Selisih ini memberikan ruang aman jika jumlah pelanggan menurun.'
        : spare === 0 ? 'Sedikit saja pelanggan berkurang, usahamu mulai merugi.'
        : 'Selama belum tercapai, kekurangannya memakan modal simpananmu.'}</>,
      term: { name: 'Biaya yang diperhitungkan', meaning: 'biaya bahan, angsuran pinjaman, serta biaya operasional seperti sewa, gaji, dan listrik. Pajak belum termasuk dalam perhitungan.' },
    },
    {
      id: 'modal', icon: 'clock', tone: s.paybackModerate === null ? 'bad' : 'good',
      title: 'Waktu pengembalian modal', question: 'Kapan modal usahamu kembali?',
      verdict: s.paybackModerate === null ? 'Belum sesuai target' : 'Sesuai target',
      answer: s.paybackModerate === null ? 'Belum balik modal dalam ' + months + ' bulan' : 'Diperkirakan balik modal pada bulan ke-' + s.paybackModerate,
      story: <>{s.paybackModerate === null
        ? <>Investasi awal sebesar <strong>{formatMoney(s.initialInvestment)}</strong> belum kembali dalam {months} bulan. Coba kurangi biaya atau tingkatkan penjualan, lalu hitung ulang.</>
        : <>Investasi awal sebesar <strong>{formatMoney(s.initialInvestment)}</strong> diperkirakan kembali pada bulan ke-{s.paybackModerate} dalam skenario moderat.</>}{others.length === 0
        ? ' Dalam kondisi kurang maupun lebih menguntungkan, hasilnya sama.'
        : others.map((item) => ' Jika kondisi usaha ' + item.name + ', balik modal ' + back(item.month) + '.').join('')}</>,
      term: { name: 'Balik modal', meaning: 'kondisi ketika akumulasi arus kas operasional telah menutup investasi awal, sebelum memperhitungkan angsuran pinjaman dan pajak.' },
    },
    {
      id: 'risiko', icon: 'wallet', tone: risk < 10 ? 'good' : risk < 30 ? 'warn' : 'bad',
      title: 'Risiko kehabisan kas', question: 'Seberapa besar risiko kehabisan kas?',
      verdict: risk < 10 ? 'Rendah' : risk < 30 ? 'Sedang' : 'Tinggi',
      answer: 'Risiko kehabisan kas ' + riskLevel,
      story: <>{risk === 0
        ? 'Selama periode simulasi ' + months + ' bulan, tidak ditemukan kondisi saldo kas negatif pada akhir bulan.'
        : 'Dari 100 simulasi selama ' + months + ' bulan, ' + risk + ' menunjukkan saldo kas negatif pada akhir bulan.'} Sisa modal sebesar <strong>{formatMoney(s.openingCash)}</strong> dapat menjadi cadangan dana untuk menghadapi penurunan penjualan.</>,
      term: { name: 'Kehabisan kas', meaning: 'kondisi ketika dana yang tersedia tidak mencukupi untuk menutup pengeluaran usaha. Tergolong rendah di bawah 10 dari 100, sedang 10–29, dan tinggi 30 ke atas. Hasil simulasi tidak menjamin usaha bebas dari risiko.' },
    },
  ];
  if (s.stress.length > 0) {
    const worst = [...s.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0]!;
    const worse = worst.cashOutPct > risk;
    const tone = !worse ? 'good' : worst.cashOutPct < 30 ? 'warn' : 'bad';
    list.push({
      id: 'waspada', icon: 'alert', tone,
      title: 'Ketahanan finansial', question: 'Bagaimana jika kondisi usaha memburuk?',
      verdict: tone === 'good' ? 'Risiko rendah' : tone === 'warn' ? 'Risiko sedang' : 'Risiko tinggi',
      answer: worse ? 'Paling rentan terhadap: ' + worst.label : 'Risiko kehabisan kas tidak meningkat dalam pengujian',
      story: worse
        ? <>Jika hal ini terjadi, risiko kehabisan kas naik dari {risk}% menjadi <strong>{worst.cashOutPct}%</strong>, dan balik modal {back(worst.paybackModerate)}. Siapkan rencana cadangan sebelum usaha dibuka.</>
        : <>Usahamu telah diuji terhadap beberapa kondisi, seperti penurunan penjualan, kenaikan biaya tetap, dan masa awal usaha yang lebih panjang. Lihat rincian dampaknya pada tab “Kalau keadaan memburuk”.</>,
      term: { name: 'Uji ketahanan finansial', meaning: 'simulasi perubahan kondisi usaha untuk mengetahui dampaknya terhadap keuangan, bukan prediksi kejadian yang pasti terjadi.' },
    });
  }
  return list;
}

/** The result told as a few questions a first-time owner would ask, each with its answer, a short story and the term it relies on. */
export default function ExplainTopics({ summary }: { summary: FinanceSummary }) {
  return <div className="fnarr-topics">
    {topics(summary).map((topic) => <article key={topic.id} className={'fnarr-topic rc is-' + topic.tone + ' on-' + topic.id}>
      <header><CardIcon name={topic.icon} /><div><h3>{topic.title}</h3><p>{topic.question}</p></div><span className="fnarr-verdict">{topic.verdict}</span></header>
      <div className="rc-panel">
        <p className="fnarr-answer">{topic.answer}</p>
        <p className="fnarr-story">{topic.story}</p>
        <p className="fnarr-term"><strong>{topic.term.name}:</strong> {topic.term.meaning}</p>
      </div>
    </article>)}
  </div>;
}
