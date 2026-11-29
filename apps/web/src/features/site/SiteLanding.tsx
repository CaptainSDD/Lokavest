import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import { BlueprintField } from './canvases';
import { HeroMap, type MapState } from './HeroMap';
import { Icon, type IconName } from './icons';
import { FEATURE_ART } from './FeatureViz';
import { HowRoad } from './HowRoad';
import { VizBreakEven, VizCashOut, VizFan, VizPayback } from './illustrations';
import { CashTank } from './CashTank';
import { newPlanEntry } from '../home/plan-entry';
import { CountUp, Reveal, smoothFollow, usePrefersReducedMotion } from './motion';
import { PixelSim } from './PixelSim';
import { Arrow, SiteFooter, SiteHeader, type NavItem } from './SiteChrome';
import './site.css';

const NAV: NavItem[] = [
  { id: 'cara-kerja', label: 'Cara kerja' },
  { id: 'coba', label: 'Coba contoh' },
  { id: 'fitur', label: 'Fitur' },
  { id: 'istilah', label: 'Istilah' },
  { id: 'tanya', label: 'Tanya jawab' },
];

function useActiveSection(): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const visible = new Map<string, number>();
    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) visible.set(entry.target.id, entry.intersectionRatio);
        else visible.delete(entry.target.id);
      }
      const current = [...visible.entries()].sort((a, b) => b[1] - a[1])[0];
      setActive(current?.[0] ?? null);
    }, { rootMargin: '-45% 0px -45% 0px' });
    NAV.forEach(({ id }) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, []);
  return active;
}

/**
 * True once the element's top has reached the bottom of the screen, and for as long as it stays
 * above it (anything scrolled past still counts), unlike useInView, which latches.
 */
function useReached(ref: React.RefObject<Element | null>): boolean {
  const [reached, setReached] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setReached(true); return; }
    const io = new IntersectionObserver(([e]) => setReached(e?.isIntersecting ?? false), { rootMargin: '100000px 0px 120px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, [ref]);
  return reached;
}

/** 0 when the element's top reaches the viewport top, 1 when its bottom does. */
function useScrollProgress(ref: React.RefObject<HTMLElement | null>, onChange: (p: number) => void) {
  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    let frame = 0;
    const measure = () => {
      frame = 0;
      const el = ref.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      const span = Math.max(1, box.height - window.innerHeight);
      cb.current(Math.min(1, Math.max(0, -box.top / span)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
    measure();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame); };
  }, [ref]);
}

export function SiteLanding() {
  const active = useActiveSection();
  // The wave is pinned behind the page and so always "on screen"; what matters is whether the
  // page has been lifted off it, i.e. whether the end of the page is in view.
  const end = useRef<HTMLDivElement>(null);
  const footerActive = useReached(end);
  useEffect(() => { document.title = 'Lokavest — Hitung dulu, buka usaha kemudian'; }, []);
  return <div className="lv-site">
    <a className="lv-skip" href="#cara-kerja">Lewati ke isi</a>
    <SiteHeader items={NAV} active={active} />
    <main className="lv-main">
      <Hero />
      <HowItWorks />
      <TrySection />
      <Features />
      <Glossary />
      <Faq />
      <FinalCta />
    </main>
    <div ref={end} className="lv-page-end" aria-hidden="true" />
    <SiteFooter active={footerActive} />
  </div>;
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** True on wide screens with motion allowed: the pinned dive. Otherwise the page is a plain scroll. */
function useDive(): boolean {
  const reduced = usePrefersReducedMotion();
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia('(min-width: 64rem)').matches);
  useEffect(() => {
    const query = window.matchMedia('(min-width: 64rem)');
    const update = () => setWide(query.matches);
    query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide && !reduced;
}

/**
 * Hero, then the problem section inside the same pinned stage (contentarchitecture pattern):
 * the dark map panel widens to the full screen, a search spreads from Simpang Lima along the
 * roads, stops, the places it found appear, and a light circle opens from the square to
 * reveal the next section. All scroll work writes CSS variables and a ref directly, with no
 * React re-render per frame.
 */
function Hero() {
  const dive = useDive();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const map = useRef<MapState>({ dive: 1, bfs: 1, pins: 1, reveal: 0 });

  useEffect(() => {
    if (!dive) { map.current = { dive: 1, bfs: 1, pins: 1, reveal: 0 }; return; }
    let frame = 0;
    // The stage trails the scrollbar slightly so each stage plays out instead of snapping.
    const follow = smoothFollow((p) => {
      const node = stage.current;
      if (!node) return;
      // Stages never overlap, so each one is seen finishing before the next begins:
      //   0–12%   the map panel widens until it fills the screen (hero copy fades with it)
      //   18–50%  the search spreads from Simpang Lima along the roads
      //   50–56%  the search has stopped
      //   56–70%  the places it found appear one by one
      //   72–87%  the circle grows from the square until it fills the screen
      //   86–99%  the cash tank drains (CSS reads --drain)
      const d = clamp01(p / 0.12);
      const b = clamp01((p - 0.18) / 0.32);
      const pins = clamp01((p - 0.56) / 0.14);
      const r = clamp01((p - 0.72) / 0.15);
      map.current = { dive: d, bfs: b, pins, reveal: r };
      node.style.setProperty('--dive', d.toFixed(3));
      node.style.setProperty('--pins', pins.toFixed(3));
      node.style.setProperty('--reveal', r.toFixed(3));
      node.style.setProperty('--reveal3', (r * r * r).toFixed(4));
      node.dataset.open = r > 0 ? 'true' : 'false';
      node.style.setProperty('--drain', clamp01((p - 0.86) / 0.13).toFixed(3));
    }, 260);
    const apply = () => {
      frame = 0;
      const el = section.current;
      if (!el) return;
      const box = el.getBoundingClientRect();
      follow.to(clamp01(-box.top / Math.max(1, box.height - window.innerHeight)));
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };
    apply();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame); follow.stop(); };
  }, [dive]);

  return <>
    <section id="beranda" ref={section} className={`lv-hero ${dive ? 'is-dive' : ''}`} aria-labelledby="hero-title">
      <div ref={stage} className="lv-hero-stage" data-open="false">
        <div className="lv-hero-copy">
          <p className="lv-pill lv-hero-badge">Analisis kelayakan usaha berbasis lokasi</p>
          <h1 id="hero-title">Hitung dulu,<br />buka usaha kemudian.</h1>
          <p className="lv-lead">Tandai calon lokasimu di peta, isi modal dan biaya, lalu lihat kapan usahamu balik modal dan seberapa besar risiko kasnya habis. Tanpa rumus, tanpa spreadsheet.</p>
          <div className="lv-hero-actions">
            <a href="#coba" className="lv-action">Coba contoh<Arrow /></a>
          </div>
        </div>
        <div className="lv-hero-panel">
          <HeroMap state={map} />
        </div>
        {dive && <div className="lv-pin-reveal"><Problem pinned /></div>}
      </div>
    </section>
    {!dive && <Problem />}
  </>;
}

function Problem({ pinned = false }: { pinned?: boolean }) {
  const section = useRef<HTMLElement>(null);
  const reduced = usePrefersReducedMotion();
  const [follow] = useState(() => smoothFollow((p) => section.current?.style.setProperty('--drain', p.toFixed(3)), 320));
  useEffect(() => () => follow.stop(), [follow]);
  // Plain scroll (phones, reduced motion): the tank drains while the section crosses the screen.
  useScrollProgress(section, () => {
    const el = section.current;
    if (pinned || !el) return;
    if (reduced) { el.style.setProperty('--drain', '1'); return; }
    const box = el.getBoundingClientRect();
    follow.to(clamp01((window.innerHeight * 0.55 - box.top) / (box.height * 0.8)));
  });
  const Wrap = pinned ? 'div' : Reveal;
  return <section ref={section} id="masalah" className={`lv-section lv-problem ${pinned ? 'is-pinned' : ''}`} aria-labelledby="masalah-title">
    <div className="lv-container lv-problem-grid">
      <Wrap className="lv-problem-copy">
        <h2 id="masalah-title">Banyak usaha tutup bukan karena sepi pembeli, tapi karena kasnya habis duluan.</h2>
        <div className="lv-bignum"><CountUp to={36613} format={(n) => Math.round(n).toLocaleString('id-ID')} /></div>
        <p className="lv-bignum-caption"><span>USAHA MIKRO TERCATAT DI SEMARANG, 2024</span><span className="lv-tag">NAIK 70% SEJAK 2020</span></p>
        <p className="lv-source">Sumber: Sistem Informasi Usaha Mikro (Si UMI), Dinas Koperasi dan Usaha Mikro Kota Semarang.</p>
      </Wrap>
      <CashTank />
    </div>
  </section>;
}

function HowItWorks() {
  return <section id="cara-kerja" className="lv-section lv-dark lv-how" aria-labelledby="cara-kerja-title">
    <BlueprintField />
    <div className="lv-container lv-how-inner">
      <Reveal className="lv-hs-head is-centered"><span className="lv-pill is-on-dark">Cara kerja</span><h2 id="cara-kerja-title">Dari ide jadi rencana.<br /><span className="lv-dim">Enam langkah, tanpa rumus.</span></h2></Reveal>
      <HowRoad />
    </div>
  </section>;
}

function TrySection() {
  return <section id="coba" className="lv-section lv-try" aria-labelledby="coba-title">
    <div className="lv-container">
      <Reveal className="lv-section-head is-centered"><p className="lv-eyebrow">COBA SEKARANG · TANPA AKUN</p><h2 id="coba-title">Geser, lalu lihat kasmu bergerak.</h2><p className="lv-lead">Ini laundry contoh. Ubah jumlah pelanggan, harga, atau modal, dan lihat 12 bulan ke depan dihitung ulang seketika. Arahkan kursor ke kolom untuk membaca tiap bulan.</p></Reveal>
      <PixelSim />
      <div className="lv-try-action"><Link to={newPlanEntry} className="lv-action">Mulai rencana usaha<Arrow /></Link></div>
    </div>
  </section>;
}

/** Beginner questions, each with a drawing of the answer. The grid is deliberately uneven: the cloud of 1.500 tries leads. */
const ASKS: { art: string; q: string; a: string; span: string }[] = [
  { art: 'score', q: 'Lokasinya bagus nggak?', a: 'Skor 0 sampai 100 dari kampus, kantor, permukiman, dan akses jalan di sekitar tokomu.', span: 's4' },
  { art: 'rivals', q: 'Berapa saingan di dekatku?', a: 'Dihitung toko sejenis dalam 800 m sampai 1,5 km.', span: 's4' },
  { art: 'buyers', q: 'Berapa yang beli per hari?', a: 'Perkiraan awal dari lokasimu. Ubah kalau sudah kamu amati sendiri.', span: 's4' },
  { art: 'costs', q: 'Biayanya berapa? Aku belum tahu.', a: 'Mulai dari angka contoh, ganti satu per satu.', span: 's5' },
  { art: 'fan', q: 'Nanti untung atau rugi?', a: 'Bukan satu tebakan: ribuan kemungkinan dicoba, dari bulan sepi sampai ramai. Kamu lihat yang terburuk, tengah, dan terbaik.', span: 's7 is-lead' },
  { art: 'even', q: 'Kapan modalku balik?', a: 'Berapa pembeli per hari supaya tidak rugi, dan bulan ke berapa modal kembali.', span: 's4' },
  { art: 'quiet', q: 'Bagaimana kalau tokonya sepi?', a: 'Turunkan pembeli dan lihat apakah kasmu masih bertahan.', span: 's5' },
  { art: 'draft', q: 'Bisa lanjut nanti?', a: 'Rencana tersimpan sebagai draft.', span: 's3' },
];

function Features() {
  return <section id="fitur" className="lv-section lv-features" aria-labelledby="fitur-title">
    <div className="lv-container">
      <Reveal className="lv-hs-head is-centered"><span className="lv-pill">Fitur</span><h2 id="fitur-title">Semua yang biasanya butuh konsultan, dalam satu alur.</h2><p className="lv-lead">Pertanyaan yang biasa muncul sebelum buka usaha, dan gambaran jawabannya di Lokavest.</p></Reveal>
      <ul className="lv-bento">{ASKS.map(({ art, q, a, span }, i) => { const Art = FEATURE_ART[art]!; return <Reveal as="li" key={art} delay={(i % 3) * 70} className={`lv-bento-tile ${span}`}>
        <figure className="lv-bento-art" aria-hidden="true"><Art /></figure>
        <div className="lv-bento-text"><h3>{q}</h3><p>{a}</p></div>
      </Reveal>; })}</ul>
    </div>
  </section>;
}

const TERMS: { icon: IconName; title: string; line: string; picture: string; Viz: () => React.ReactElement }[] = [
  { icon: 'chart', title: 'P10 · P50 · P90', line: 'Tiga kemungkinan kasmu: berat, tengah, dan bagus.', picture: 'Tiga garis kas melebar ke kanan: P90 kondisi bagus di atas, P50 tengah, P10 kondisi berat di bawah.', Viz: VizFan },
  { icon: 'scale', title: 'Titik impas', line: 'Pembeli minimal per hari supaya tidak rugi.', picture: 'Dua puluh ikon orang; 14 pertama adalah titik impas, sisanya keuntungan.', Viz: VizBreakEven },
  { icon: 'calendar', title: 'Balik modal', line: 'Bulan ketika modal awalmu sudah kembali.', picture: 'Kolom keuntungan terkumpul naik tiap bulan dan melewati garis modal awal di bulan 8.', Viz: VizPayback },
  { icon: 'wallet', title: 'Peluang kas habis', line: 'Seberapa sering uangmu sempat menyentuh nol.', picture: 'Sepuluh dompet, tiga di antaranya kosong: peluang kas habis 30%.', Viz: VizCashOut },
];

function Glossary() {
  return <section id="istilah" className="lv-section lv-glossary" aria-labelledby="istilah-title">
    <div className="lv-container">
      <Reveal className="lv-hs-head is-centered"><span className="lv-pill">Istilah</span><h2 id="istilah-title">Empat angka.<br /><span className="lv-dim">Itu saja yang perlu kamu baca.</span></h2></Reveal>
      <ul className="lv-term-grid">{TERMS.map(({ icon, title, line, picture, Viz }, i) => <Reveal as="li" key={title} delay={(i % 2) * 80} className="lv-term-card">
        <div className="lv-viz" role="img" aria-label={picture}><Viz /></div>
        <div className="lv-feature-row"><span className="lv-icon-box"><Icon name={icon} /></span><div><h3>{title}</h3><p>{line}</p></div></div>
      </Reveal>)}</ul>
    </div>
  </section>;
}

const FAQ = [
  ['Harus login dulu?', 'Kamu bisa mencoba contoh serta memilih jenis usaha dan titik lokasi tanpa akun. Masuk saat siap menganalisis lokasimu sendiri.'],
  ['Data lokasinya dari mana?', 'Fasilitas di sekitar titikmu diambil dari OpenStreetMap dan Overture Maps. Angka penjualan dan biaya berasal dari isianmu, dengan contoh sebagai titik awal.'],
  ['Seberapa akurat hasilnya?', 'Hasil Lokavest adalah perkiraan dari asumsi, bukan ramalan pasti. Karena itu kami selalu menampilkan rentang, bukan satu angka. Tetap survei lokasi di jam ramai dan sepi sebelum memutuskan.'],
  ['Wilayahnya di mana saja?', 'Saat ini khusus Kota Semarang. Titik di luar batas kota akan ditolak dengan penjelasan.'],
  ['Jenis usaha apa saja?', 'Tujuh jenis: laundry, minuman atau kedai kopi, warung makan, fotokopi dan ATK, minimarket, salon atau barbershop, dan apotek.'],
  ['Kenapa ada 1.500 simulasi?', 'Karena pembeli tidak datang dengan jumlah yang sama setiap bulan. Dengan mencoba ribuan kemungkinan, kamu bisa melihat seberapa besar risikonya, bukan hanya kondisi rata-rata.'],
] as const;

function Faq() {
  return <section id="tanya" className="lv-section lv-faq" aria-labelledby="tanya-title">
    <div className="lv-container lv-faq-grid">
      <Reveal><p className="lv-eyebrow">TANYA JAWAB</p><h2 id="tanya-title">Yang sering ditanyakan sebelum mulai.</h2></Reveal>
      <div className="lv-faq-list">{FAQ.map(([q, a]) => <details key={q} className="lv-faq-item"><summary><span>{q}</span><span className="lv-faq-plus" aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
    </div>
  </section>;
}

function FinalCta() {
  return <section className="lv-section lv-final" aria-labelledby="final-title">
    <div className="lv-container lv-final-inner">
      <Reveal><h2 id="final-title">Usahamu layak dicoba.<br />Hitung dulu, supaya tidak menebak.</h2>
        <div className="lv-hero-actions">
          <Link to={newPlanEntry} className="lv-action">Mulai rencana usaha<Arrow /></Link>
        </div>
      </Reveal>
    </div>
  </section>;
}
