import { Fragment, lazy, Suspense, useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import { BlueprintField } from './canvases';
import { HeroMap, MAP_FLAT_INTRO_PROGRESS, type MapState } from './HeroMap';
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

const PlanDemo = lazy(() => import('../auth/AuthDemo'));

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

/**
 * The two background photos (shopfronts behind "masalah", the coffee shop behind the final CTA) are faint
 * decoration far below the first screen. CSS backgrounds download as soon as their rule applies, so on a
 * phone they used to compete with the scripts and fonts the first paint waits for. They attach once the
 * page has loaded and the browser is idle, or at the first scroll, whichever comes first.
 */
function usePhotosLater(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready) return;
    // Safari has no requestIdleCallback; a short timeout after load stands in for it.
    const hasIdle = typeof window.requestIdleCallback === 'function';
    let idle = 0;
    const go = () => setReady(true);
    const whenIdle = () => { idle = hasIdle ? window.requestIdleCallback(go, { timeout: 1500 }) : window.setTimeout(go, 300); };
    if (document.readyState === 'complete') whenIdle(); else window.addEventListener('load', whenIdle, { once: true });
    window.addEventListener('scroll', go, { once: true, passive: true });
    return () => {
      window.removeEventListener('load', whenIdle);
      window.removeEventListener('scroll', go);
      if (hasIdle) window.cancelIdleCallback(idle); else window.clearTimeout(idle);
    };
  }, [ready]);
  return ready;
}

export function SiteLanding() {
  const active = useActiveSection();
  // Start drawing just before the wave overlaps the end of the CTA.
  const end = useRef<HTMLDivElement>(null);
  const footerActive = useReached(end);
  useEffect(() => { document.title = 'Lokavest — Hitung dulu, buka usaha kemudian'; }, []);
  const photos = usePhotosLater();
  return <div className={`lv-site${photos ? ' has-photos' : ''}`}>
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

const HERO_MAP_EXTRA_HOLD = 0.06;
// The tank rests full for about two screens after the reveal (DRAIN_START), then drains over DRAIN_LENGTH,
// 1.5× the old distance so Rp30 jt visibly runs out; the track grows by the same amount.
const DRAIN_START = 0.97, DRAIN_LENGTH = 0.30;
const HERO_MAP_INTRO_END = .055;
const HERO_MAP_FULL = .175;
// Coloured map (with buildings): it first stays as it is for MAP_HOLD (≈ 1.3 screens of scroll), then
// fades to the empty dark map over FADE_LEN (≈ 3.5 screens) instead of the old .04 (≈ half a screen).
// MAP_SHIFT pushes every later stage (search, pins, reveal, tank) back by the extra distance.
const MAP_HOLD = .12, FADE_LEN = .32;
const HERO_MAP_FADE_START = HERO_MAP_FULL + MAP_HOLD;
const HERO_MAP_DARK_END = HERO_MAP_FADE_START + FADE_LEN;
const MAP_SHIFT = HERO_MAP_DARK_END - .215;
const HERO_TIMELINE_END = HERO_MAP_EXTRA_HOLD + MAP_SHIFT + DRAIN_START + DRAIN_LENGTH + 0.02;
const HERO_DIVE_STYLE = { '--lv-hero-height': `${100 + 1100 * HERO_TIMELINE_END}svh` } as CSSProperties;
const HERO_TITLE = ['Hitung dulu,', 'buka usaha kemudian.'] as const;
const HERO_TYPE_STEP = 32;
const HERO_TYPE_LINE_PAUSE = 3;
/** Second line of the hero title: each one finishes "Hitung dulu," and stays on screen ~5 s. */
const HERO_TAGLINES = [HERO_TITLE[1], 'baru sewa tempat.', 'baru keluarkan modal.', 'baru belanja stok.'] as const;
const TAG_TYPE = 45, TAG_ERASE = 25, TAG_GAP = 250, TAG_CYCLE = 5000;

/**
 * Types the current tagline, holds it, erases it and types the next, one cycle every 5 s.
 * The h1 keeps a fixed aria-label, so screen readers hear one stable title, not the loop.
 */
function TypedTagline({ startMs }: { startMs: number }) {
  const reduced = usePrefersReducedMotion();
  const [{ index, length }, setTyped] = useState({ index: 0, length: HERO_TAGLINES[0].length });
  useEffect(() => {
    if (reduced) { setTyped({ index: 0, length: HERO_TAGLINES[0].length }); return; }
    let timer = 0, i = 0, n = 0, typing = true;
    setTyped({ index: 0, length: 0 });
    const tick = () => {
      const text = HERO_TAGLINES[i]!;
      if (typing) {
        n += 1;
        if (n < text.length) timer = window.setTimeout(tick, TAG_TYPE);
        else { typing = false; timer = window.setTimeout(tick, TAG_CYCLE - text.length * (TAG_TYPE + TAG_ERASE) - TAG_GAP); }
      } else {
        n -= 1;
        if (n > 0) timer = window.setTimeout(tick, TAG_ERASE);
        else { typing = true; i = (i + 1) % HERO_TAGLINES.length; timer = window.setTimeout(tick, TAG_GAP); }
      }
      setTyped({ index: i, length: n });
    };
    timer = window.setTimeout(tick, startMs);
    return () => window.clearTimeout(timer);
  }, [reduced, startMs]);
  const text = HERO_TAGLINES[index]!;
  // The untyped rest stays in the layout (invisible), so every word already sits on its final
  // line before it is typed instead of jumping down mid-word.
  return <span className="lv-hero-tagline">
    {text.slice(0, length)}
    {!reduced && <span className="lv-hero-caret-anchor"><span className="lv-hero-caret" /></span>}
    <span className="lv-hero-untyped">{text.slice(length)}</span>
  </span>;
}

/**
 * Hero, then the problem section inside the same pinned stage (contentarchitecture pattern):
 * the dark map panel widens to the full screen, a search spreads from Simpang Lima along the
 * roads, stops, the places it found appear, and a light circle opens from the square to
 * reveal the next section. All scroll work writes CSS variables and a ref directly, with no
 * React re-render per frame.
 */
function Hero() {
  const [searchParams] = useSearchParams();
  const mapVersion = searchParams.get('map');
  const density = mapVersion === 'padat' ? 'dense' : mapVersion === 'awal' ? 'original' : 'medium';
  const dive = useDive();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const map = useRef<MapState>({ intro: 1, dive: 1, dark: 1, bfs: 1, pins: 1, reveal: 0 });

  useEffect(() => {
    if (!dive) { map.current = { intro: 1, dive: 1, dark: 1, bfs: 1, pins: 1, reveal: 0 }; return; }
    let frame = 0;
    // The stage trails the scrollbar slightly so each stage plays out instead of snapping.
    const follow = smoothFollow((progress) => {
      const node = stage.current;
      if (!node) return;
      // Extend the scroll track for the map hold. Later stages move by the same
      // amount, so the reveal and drain still use their original scroll distances.
      const p = progress * HERO_TIMELINE_END;
      const late = p - MAP_SHIFT; // stages after the colour fade, as if the fade were still .04 long
      const afterHold = late - HERO_MAP_EXTRA_HOLD;
      const intro = clamp01(p / HERO_MAP_INTRO_END);
      const d = clamp01((p - HERO_MAP_INTRO_END) / (HERO_MAP_FULL - HERO_MAP_INTRO_END));
      const fade = clamp01((p - HERO_MAP_FADE_START) / FADE_LEN);
      const mapDark = fade * fade * fade * (fade * (fade * 6 - 15) + 10); // smootherstep
      const b = clamp01((late - .215) / (.5 - .215));
      const pins = clamp01((late - 0.52) / 0.1);
      const r = clamp01((afterHold - 0.68) / 0.11);
      map.current = { intro, dive: d, dark: mapDark, bfs: b, pins, reveal: r };
      node.style.setProperty('--lv-map-dark', mapDark.toFixed(3));
      node.dataset.darkMap = intro >= MAP_FLAT_INTRO_PROGRESS ? 'true' : 'false';
      node.dataset.scrollCueHidden = d >= .5 ? 'true' : 'false';
      node.style.setProperty('--dive', d.toFixed(3));
      node.style.setProperty('--pins', pins.toFixed(3));
      node.style.setProperty('--reveal', r.toFixed(3));
      node.style.setProperty('--reveal3', (r * r * r).toFixed(4));
      node.dataset.open = r > 0 ? 'true' : 'false';
      // Ease-in: the first stretch of the drain is very slow, so Rp30 jt visibly holds before it falls.
      const dr = clamp01((afterHold - DRAIN_START) / DRAIN_LENGTH);
      node.style.setProperty('--drain', (dr * dr).toFixed(3));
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

  const scrollToMap = () => {
    const box = section.current?.getBoundingClientRect();
    if (!box) return;
    const distance = Math.max(1, box.height - window.innerHeight);
    window.scrollTo({
      top: window.scrollY + box.top + distance * (HERO_MAP_DARK_END / HERO_TIMELINE_END),
      behavior: 'smooth',
    });
  };

  return <>
    <section id="beranda" ref={section} className={`lv-hero ${dive ? 'is-dive' : ''}`} style={dive ? HERO_DIVE_STYLE : undefined} aria-labelledby="hero-title">
      <div ref={stage} className="lv-hero-stage" data-open="false">
        <div className="lv-hero-copy">
          <h1 id="hero-title" aria-label={HERO_TITLE.join(' ')}>
            <span aria-hidden="true">
              {HERO_TITLE.map((line, row) => row > 0
                ? <Fragment key={line}><br /><TypedTagline startMs={(HERO_TITLE[0].length + HERO_TYPE_LINE_PAUSE) * HERO_TYPE_STEP} /></Fragment>
                : (
                <Fragment key={line}>
                  {[...line].map((character, column) => {
                    if (character === ' ') return ' ';
                    const endOfLine = column === line.length - 1;
                    const nextStep = endOfLine ? HERO_TYPE_LINE_PAUSE + 1 : line[column + 1] === ' ' ? 2 : 1;
                    return (
                      <span
                        key={column}
                        className="lv-hero-letter"
                        style={{
                          '--lv-type-delay': `${column * HERO_TYPE_STEP}ms`,
                          '--lv-caret-hold': `${nextStep * HERO_TYPE_STEP}ms`,
                        } as CSSProperties}
                      >{character}</span>
                    );
                  })}
                </Fragment>
              ))}
            </span>
          </h1>
          <p className="lv-lead">Tandai calon lokasimu di peta, isi modal dan biaya, lalu lihat kapan usahamu balik modal dan seberapa besar risiko kasnya habis.</p>
          <div className="lv-hero-actions">
            <a href="#coba" className="lv-action">Coba contoh<Arrow /></a>
          </div>
        </div>
        <div className="lv-hero-panel">
          <HeroMap state={map} density={density} />
        </div>
        {dive && <button type="button" className="lv-map-scroll" onClick={scrollToMap} aria-label="Gulir ke peta Simpang Lima"><Arrow /></button>}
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
    follow.to(clamp01((window.innerHeight * 0.55 - box.top) / (box.height * 1.4)));
  });
  const Wrap = pinned ? 'div' : Reveal;
  return <section ref={section} id="masalah" className={`lv-section lv-problem ${pinned ? 'is-pinned' : ''}`} aria-labelledby="masalah-title">
    <div className="lv-container lv-problem-grid">
      <Wrap className="lv-problem-copy">
        <h2 id="masalah-title">Banyak usaha tutup bukan karena sepi pembeli, tapi karena <mark className="lv-mark">kasnya habis duluan</mark>.</h2>
        <div className="lv-bignum"><CountUp to={36613} format={(n) => Math.round(n).toLocaleString('id-ID')} /></div>
        <p className="lv-bignum-caption"><span>usaha mikro tercatat di Semarang pada 2024, naik 70% sejak 2020.</span></p>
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
      <Reveal className="lv-hs-head is-centered"><h2 id="cara-kerja-title">Dari ide jadi rencana.<br /><span className="lv-dim">Enam langkah sampai hasilnya.</span></h2></Reveal>
      <HowRoad />
    </div>
  </section>;
}

function TrySection() {
  return <section id="coba" className="lv-section lv-try" aria-labelledby="coba-title">
    <div className="lv-container">
      <Reveal className="lv-section-head is-centered"><h2 id="coba-title">Coba hitung rencana usahamu.</h2><p className="lv-lead">Lihat perkiraan 12 bulan saat kamu mengubah jumlah pelanggan, belanja, atau modal. Bisa dicoba tanpa akun.</p></Reveal>
      <PixelSim />
      <div className="lv-try-action"><Link to={newPlanEntry} className="lv-action">Mulai rencana usaha<Arrow /></Link></div>
    </div>
  </section>;
}

/** Beginner questions, each with a drawing of the answer. The grid is deliberately uneven: the cloud of 1.000 tries leads. */
const ASKS: { art: string; q: string; a: string; span: string }[] = [
  { art: 'score', q: 'Lokasinya bagus nggak?', a: 'Skor 0 sampai 100 dari kampus, kantor, permukiman, dan akses jalan di sekitar tokomu.', span: 's4' },
  { art: 'rivals', q: 'Berapa saingan di dekatku?', a: 'Dihitung toko sejenis dalam 800 m sampai 1,5 km.', span: 's4' },
  { art: 'buyers', q: 'Berapa yang beli per hari?', a: 'Perkiraan awal dari lokasimu. Ubah kalau sudah kamu amati sendiri.', span: 's4' },
  { art: 'costs', q: 'Biayanya berapa? Aku belum tahu.', a: 'Mulai dari angka sementara, ganti satu per satu.', span: 's5' },
  { art: 'fan', q: 'Nanti untung atau rugi?', a: 'Bukan satu tebakan: ribuan kemungkinan dicoba, dari bulan sepi sampai ramai. Kamu lihat yang terburuk, tengah, dan terbaik.', span: 's7 is-lead' },
  { art: 'even', q: 'Kapan modalku balik?', a: 'Berapa pembeli per hari supaya tidak rugi, dan bulan ke berapa modal kembali.', span: 's4' },
  { art: 'quiet', q: 'Bagaimana kalau tokonya sepi?', a: 'Turunkan pembeli dan lihat apakah kasmu masih bertahan.', span: 's5' },
  { art: 'draft', q: 'Bisa lanjut nanti?', a: 'Rencana tersimpan sebagai draft.', span: 's3' },
];

function Features() {
  return <section id="fitur" className="lv-section lv-features" aria-labelledby="fitur-title">
    <div className="lv-container">
      <Reveal className="lv-hs-head is-centered">
        <h2 id="fitur-title">Yang bisa kamu cek<br /><span className="lv-dim">sebelum buka usaha</span></h2>
      </Reveal>
      <ul className="lv-bento">{ASKS.map(({ art, q, a, span }, i) => { const Art = FEATURE_ART[art]!; return <Reveal as="li" key={art} delay={(i % 3) * 70} className={`lv-bento-tile ${span}`}>
        <figure className="lv-bento-art" aria-hidden="true"><Art /></figure>
        <div className="lv-bento-text"><h3>{q}</h3><p>{a}</p></div>
      </Reveal>; })}</ul>
    </div>
  </section>;
}

const TERMS: { icon: IconName; title: string; line: string; picture: string; Viz: () => React.ReactElement }[] = [
  { icon: 'chart', title: 'Kisaran sisa uang', line: 'Ketahui bagaimana kondisi kas usahamu ketika penjualan rendah, normal, atau tinggi', picture: 'Tiga garis perkiraan melebar seiring waktu, dengan P90 di atas, P50 di tengah, dan P10 di bawah.', Viz: VizFan },
  { icon: 'scale', title: 'Titik impas', line: 'Jumlah pembeli per hari yang dibutuhkan untuk menutup biaya usaha.', picture: 'Contoh titik impas: 14 pembeli per hari. Dari 20 ikon pembeli, 14 ditandai sebagai jumlah yang dibutuhkan.', Viz: VizBreakEven },
  { icon: 'calendar', title: 'Balik modal', line: 'Bulan saat total keuntungan usaha sudah menutup biaya awal.', picture: 'Contoh balik modal: total keuntungan melewati garis biaya awal pada bulan ke-8.', Viz: VizPayback },
  { icon: 'wallet', title: 'Peluang uang habis', line: 'Persentase simulasi yang sisa uangnya sempat turun di bawah Rp0.', picture: 'Dalam 3 dari 10 simulasi contoh, sisa uang sempat kurang dari Rp0. Peluang uang habisnya 30 persen.', Viz: VizCashOut },
];

function Glossary() {
  return <section id="istilah" className="lv-section lv-glossary" aria-labelledby="istilah-title">
    <div className="lv-container">
      <Reveal className="lv-hs-head is-centered"><h2 id="istilah-title">Empat hal penting.<br /><span className="lv-dim">Dari kas hingga balik modal.</span></h2></Reveal>
      <ul className="lv-term-grid">{TERMS.map(({ icon, title, line, picture, Viz }, i) => <Reveal as="li" key={title} delay={(i % 2) * 80} className="lv-term-card">
        <div className="lv-term-copy"><span className="lv-icon-box" aria-hidden="true"><Icon name={icon} /></span><div><h3>{title}</h3><p>{line}</p></div></div>
        <div className="lv-viz" role="img" aria-label={picture}><Viz /></div>
      </Reveal>)}</ul>
    </div>
  </section>;
}

const FAQ = [
  ['Harus login dulu?', 'Kamu bisa mencoba contoh serta memilih jenis usaha dan titik lokasi tanpa akun. Masuk saat siap menganalisis lokasimu sendiri.'],
  ['Data lokasinya dari mana?', 'Fasilitas di sekitar titikmu diambil dari OpenStreetMap dan Overture Maps. Angka penjualan dan biaya berasal dari isianmu, dengan angka sementara sebagai titik awal.'],
  ['Seberapa akurat hasilnya?', 'Hasil Lokavest adalah perkiraan dari asumsi, bukan ramalan pasti. Karena itu kami selalu menampilkan rentang, bukan satu angka. Tetap survei lokasi di jam ramai dan sepi sebelum memutuskan.'],
  ['Wilayahnya di mana saja?', 'Saat ini khusus Kota Semarang. Titik di luar batas kota akan ditolak dengan penjelasan.'],
  ['Jenis usaha apa saja?', 'Tujuh jenis: laundry, minuman atau kedai kopi, warung makan, fotokopi dan ATK, minimarket, salon atau barbershop, dan apotek.'],
  ['Kenapa ada 1.000 simulasi?', 'Karena pembeli tidak datang dengan jumlah yang sama setiap bulan. Dengan mencoba ribuan kemungkinan, kamu bisa melihat seberapa besar risikonya, bukan hanya kondisi rata-rata.'],
] as const;

/** The "Buat rencana usaha" demo from the sign-in page, in a card. It loads (map included) only once it scrolls near. */
function DemoCard() {
  const card = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    const el = card.current;
    if (!el || near) return;
    const watch = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) setNear(true); }, { rootMargin: '300px' });
    watch.observe(el);
    return () => watch.disconnect();
  }, [near]);
  return <div ref={card} className="lv-faq-demo" aria-hidden="true">{near && <Suspense fallback={null}><PlanDemo /></Suspense>}</div>;
}

function Faq() {
  return <section id="tanya" className="lv-section lv-faq" aria-labelledby="tanya-title">
    <div className="lv-container lv-faq-grid">
      <Reveal className="lv-faq-head"><h2 id="tanya-title">Yang sering ditanyakan sebelum mulai.</h2></Reveal>
      <div className="lv-faq-list">{FAQ.map(([q, a]) => <details key={q} className="lv-faq-item"><summary><span>{q}</span><span className="lv-faq-plus" aria-hidden="true">+</span></summary><p>{a}</p></details>)}</div>
      {/* Its own row under the questions: the stage is the app at desktop width, so a wide frame shows it at near its real size. */}
      <DemoCard />
    </div>
  </section>;
}

function FinalCta() {
  return <section className="lv-section lv-final" aria-labelledby="final-title">
    <div className="lv-container lv-final-inner">
      <Reveal><h2 id="final-title">Mulai dari satu titik di peta.</h2>
        <div className="lv-hero-actions">
          <Link to={newPlanEntry} className="lv-action">Mulai rencana usaha<Arrow /></Link>
        </div>
      </Reveal>
    </div>
  </section>;
}
