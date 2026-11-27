import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import { PixelField, SpiralCanvas, type SpiralState } from './canvases';
import { CountUp, Odometer, Reveal, Shuffle, usePrefersReducedMotion } from './motion';
import { PixelSim } from './PixelSim';
import { Arrow, SiteFooter, SiteHeader, type NavItem } from './SiteChrome';
import './site.css';

const NAV: NavItem[] = [
  { id: 'cara-kerja', label: 'CARA KERJA' },
  { id: 'coba', label: 'COBA' },
  { id: 'fitur', label: 'FITUR' },
  { id: 'istilah', label: 'ISTILAH' },
  { id: 'tanya', label: 'TANYA' },
];

function useActiveSection(ids: string[]): string | null {
  const [active, setActive] = useState<string | null>(null);
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((e) => e.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActive(visible.target.id);
    }, { rootMargin: '-45% 0px -45% 0px' });
    ids.forEach((id) => { const el = document.getElementById(id); if (el) observer.observe(el); });
    return () => observer.disconnect();
  }, [ids]);
  return active;
}

/** True while the element is on screen (unlike useInView, which latches). */
function useVisibleNow(ref: React.RefObject<Element | null>): boolean {
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === 'undefined') { setVisible(true); return; }
    const io = new IntersectionObserver(([e]) => setVisible(e?.isIntersecting ?? false), { rootMargin: '120px 0px 0px 0px' });
    io.observe(node);
    return () => io.disconnect();
  }, [ref]);
  return visible;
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
  const active = useActiveSection(NAV.map((n) => n.id));
  const spacer = useRef<HTMLDivElement>(null);
  const footerActive = useVisibleNow(spacer);
  useEffect(() => { document.title = 'Lokavest — Hitung dulu, buka usaha kemudian'; }, []);
  return <div className="lv-site">
    <a className="lv-skip" href="#cara-kerja">Lewati ke isi</a>
    <SiteHeader items={NAV} active={active} />
    <main>
      <Hero />
      <HowItWorks />
      <TrySection />
      <Features />
      <Glossary />
      <Faq />
      <FinalCta />
    </main>
    <div ref={spacer}><SiteFooter active={footerActive} /></div>
  </div>;
}

function SplitCta({ to, left, right }: { to: string; left: string; right: string }) {
  return <Link to={to} className="lv-split lv-odo-host"><span className="lv-split-a"><Odometer text={left} /></span><span className="lv-split-b"><Odometer text={right} /><i className="lv-dot" aria-hidden="true" /></span></Link>;
}

const RECEIPT = [
  ['SEWA DIBAYAR DI MUKA', '6–12 BULAN SEKALIGUS'],
  ['DEPOSIT TEMPAT', 'UANG TERTAHAN'],
  ['STOK AWAL', 'SEBELUM PEMBELI DATANG'],
  ['BULAN-BULAN SEPI DI AWAL', 'PELANGGAN BELUM KENAL'],
  ['GAJI SAAT SEPI', 'TETAP DIBAYAR'],
  ['CICILAN PINJAMAN', 'TIAP BULAN, LAKU ATAU TIDAK'],
  ['PESAING DI GANG SEBELAH', 'MEMBAGI PEMBELI'],
] as const;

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
 * scrolling zooms the spiral into its core, the dark panel widens to the full screen, and a
 * light circle opens from the core to reveal the next section. All scroll work writes CSS
 * variables and a ref directly, with no React re-render per frame.
 */
function Hero() {
  const dive = useDive();
  const section = useRef<HTMLElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const spiral = useRef<SpiralState>({ dive: 0, zoom: 0, reveal: 0 });
  const [lit, setLit] = useState(-1);
  const litRef = useRef(-1);

  useEffect(() => {
    if (!dive) return;
    let frame = 0;
    const apply = () => {
      frame = 0;
      const el = section.current, node = stage.current;
      if (!el || !node) return;
      const box = el.getBoundingClientRect();
      const p = clamp01(-box.top / Math.max(1, box.height - window.innerHeight));
      // Three stages that never overlap, so each one is seen finishing before the next begins:
      //   1. 0–22%   the dark panel widens until it fills the screen (hero copy fades with it)
      //   2. 22–62%  the text keeps zooming; no circle yet
      //   3. 62–93%  the circle grows from the centre until it fills the screen
      const d = clamp01(p / 0.22);
      const z = clamp01((p - 0.22) / 0.4);
      const r = clamp01((p - 0.62) / 0.31);
      spiral.current.dive = d; spiral.current.zoom = z; spiral.current.reveal = r;
      node.style.setProperty('--dive', d.toFixed(3));
      node.style.setProperty('--reveal', r.toFixed(3));
      node.style.setProperty('--reveal3', (r * r * r).toFixed(4));
      node.dataset.open = r > 0 ? 'true' : 'false';
      const next = Math.floor(clamp01((p - 0.93) / 0.06) * (RECEIPT.length + 1)) - 1;
      if (next !== litRef.current) { litRef.current = next; setLit(next); }
    };
    const schedule = () => { if (!frame) frame = requestAnimationFrame(apply); };
    apply();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => { window.removeEventListener('scroll', schedule); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame); };
  }, [dive]);

  return <>
    <section id="beranda" ref={section} className={`lv-hero ${dive ? 'is-dive' : ''}`} aria-labelledby="hero-title">
      <div ref={stage} className="lv-hero-stage" data-open="false">
        <div className="lv-hero-copy">
          <p className="lv-eyebrow">SIMULATOR KELAYAKAN USAHA · KOTA SEMARANG</p>
          <h1 id="hero-title">Hitung dulu,<br />buka usaha kemudian.</h1>
          <p className="lv-lead">Tandai calon lokasimu di peta, isi modal dan biaya, lalu lihat kapan usahamu balik modal dan seberapa besar risiko kasnya habis. Tanpa rumus, tanpa spreadsheet.</p>
          <div className="lv-hero-actions">
            <SplitCta to="/mulai" left="MULAI" right="SIMULASI" />
            <a href="#coba" className="lv-btn-soft lv-odo-host"><Odometer text="COBA CONTOH" /></a>
          </div>
          <p className="lv-scroll-cue"><span className="lv-cue-ring" aria-hidden="true" />SCROLL UNTUK MENYELAM</p>
        </div>
        <div className="lv-hero-panel">
          <SpiralCanvas state={spiral} />
          <div className="lv-hero-panel-tag" aria-hidden="true"><span>LOKASI</span><span>×</span><span>INVESTASI</span></div>
        </div>
        {dive && <div className="lv-pin-reveal"><Problem pinned lit={lit} /></div>}
      </div>
    </section>
    {!dive && <Problem />}
  </>;
}

function Problem({ pinned = false, lit: litExternal = -1 }: { pinned?: boolean; lit?: number }) {
  const receipt = useRef<HTMLDivElement>(null);
  const [litSelf, setLitSelf] = useState(-1);
  useScrollProgress(receipt, () => {
    if (pinned) return;
    const box = receipt.current?.getBoundingClientRect();
    if (!box) return;
    const p = clamp01((window.innerHeight * 0.85 - box.top) / (box.height + window.innerHeight * 0.3));
    setLitSelf(Math.floor(p * (RECEIPT.length + 1)) - 1);
  });
  const lit = pinned ? litExternal : litSelf;
  const Wrap = pinned ? 'div' : Reveal;
  return <section id="masalah" className={`lv-section lv-problem ${pinned ? 'is-pinned' : ''}`} aria-labelledby="masalah-title">
    <div className="lv-container lv-problem-grid">
      <Wrap className="lv-problem-copy">
        <h2 id="masalah-title">Banyak usaha tutup bukan karena sepi pembeli, tapi karena kasnya habis duluan.</h2>
        <p className="lv-lead">Modal sering cuma dihitung untuk buka. Padahal bulan-bulan pertama justru paling berat: pembeli belum banyak, tagihan sudah jalan.</p>
        <div className="lv-bignum"><CountUp to={36613} format={(n) => Math.round(n).toLocaleString('id-ID')} /></div>
        <p className="lv-bignum-caption"><span>USAHA MIKRO TERCATAT DI SEMARANG, 2024</span><span className="lv-tag">NAIK 70% SEJAK 2020</span></p>
        <p className="lv-source">Sumber: Sistem Informasi Usaha Mikro (Si UMI), Dinas Koperasi dan Usaha Mikro Kota Semarang.</p>
      </Wrap>
      <div className="lv-receipt" ref={receipt} aria-label="Biaya yang sering lupa dihitung">
        <div className="lv-receipt-head"><span>YANG SERING LUPA DIHITUNG</span><span>SEBELUM BUKA</span></div>
        <ul>{RECEIPT.map(([label, note], i) => <li key={label} className={i <= lit ? 'is-lit' : ''}><span>{label}</span><span className="lv-dots" aria-hidden="true" /><span>{note}</span></li>)}</ul>
        <div className="lv-receipt-foot"><span>SEMUANYA DIHITUNG OLEH</span><span>LOKAVEST</span></div>
      </div>
    </div>
  </section>;
}

const STEPS = [
  ['001 / PILIH JENIS USAHA', 'Laundry, kedai kopi, warung makan, fotokopi dan ATK, minimarket, salon atau barbershop, atau apotek. Tiap jenis punya pola biaya dan pembeli sendiri.'],
  ['002 / TANDAI TITIKNYA', 'Pilih lokasi di peta Kota Semarang. Lokavest membaca fasilitas di sekitarnya: kampus, kantor, permukiman, akses jalan, pesaing, dan risiko seperti dekat sungai.'],
  ['003 / PERKIRAKAN PEMBELI', 'Dari hasil lokasi, Lokavest memberi rentang pelanggan per hari, saat sepi sampai ramai. Kamu bebas mengubahnya sesuai pengamatanmu.'],
  ['004 / CATAT BIAYANYA', 'Mesin, renovasi, deposit, harga pokok per transaksi, sewa, gaji, listrik. Belum tahu angkanya? Mulai dari contoh, lalu sesuaikan.'],
  ['005 / ATUR MODAL', 'Berapa uangmu sendiri, berapa pinjaman, bunga, dan tenornya. Cicilan bulanan langsung terhitung.'],
  ['006 / LIHAT MASA DEPAN KASMU', 'Lokavest menjalankan 1.500 kemungkinan untuk 12 atau 24 bulan ke depan. Hasilnya: rentang saldo kas, kapan balik modal, dan peluang kas habis.'],
] as const;

function HowItWorks() {
  return <section id="cara-kerja" className="lv-section lv-dark lv-how" aria-labelledby="cara-kerja-title">
    <PixelField />
    <div className="lv-container lv-how-inner">
      <Reveal><p className="lv-eyebrow is-on-dark">CARA KERJA · ENAM LANGKAH</p><h2 id="cara-kerja-title">Dari ide di kepala jadi rencana yang bisa dihitung.</h2></Reveal>
      <ol className="lv-steps">{STEPS.map(([title, body], i) => <Reveal as="li" key={title} delay={i * 60} className={`lv-step is-${i % 3}`}><h3>{title}</h3><p>{body}</p></Reveal>)}</ol>
      <p className="lv-hint is-on-dark">Gerakkan kursor di atas huruf-huruf ini. Setiap kata adalah hal yang Lokavest timbang.</p>
    </div>
  </section>;
}

function TrySection() {
  return <section id="coba" className="lv-section lv-try" aria-labelledby="coba-title">
    <div className="lv-container">
      <Reveal className="lv-section-head is-centered"><p className="lv-eyebrow">COBA SEKARANG · TANPA AKUN</p><h2 id="coba-title">Geser, lalu lihat kasmu bergerak.</h2><p className="lv-lead">Ini laundry contoh. Ubah jumlah pelanggan, harga, atau modal, dan lihat 12 bulan ke depan dihitung ulang seketika. Arahkan kursor ke kolom untuk membaca tiap bulan.</p></Reveal>
      <PixelSim />
    </div>
  </section>;
}

const FEATURES = [
  ['SKOR LOKASI 0–100', 'Lima penilaian: permintaan, akses, persaingan, fasilitas pendukung, dan risiko. Selalu dengan rentang, karena data peta tidak pernah sempurna.'],
  ['PESAING TERDEKAT', 'Berapa usaha sejenis dalam radius 800–1.500 m, dan seberapa padat persaingannya untuk jenis usahamu.'],
  ['PELANGGAN DARI LOKASI', 'Rentang pembeli per hari dihitung dari kecocokan lokasi dan tekanan pesaing, lengkap dengan rumusnya.'],
  ['CONTOH BIAYA', 'Belum punya angka? Isi bagian kosong dengan contoh, lalu ubah satu per satu. Contoh selalu diberi label.'],
  ['SIMULASI 1.500 JALUR', 'Bukan satu tebakan, tapi ribuan kemungkinan. Kamu melihat kondisi buruk, tengah, dan baik sekaligus.'],
  ['TITIK IMPAS & BALIK MODAL', 'Berapa pembeli per hari agar tidak rugi, dan di bulan ke berapa modal awalmu kembali.'],
  ['UJI "KALAU SEPI"', 'Geser pelanggan turun sampai 50% dan lihat apakah kasmu masih bertahan.'],
  ['DRAFT YANG BISA DILANJUT', 'Rencana tersimpan sebagai draft. Berhenti kapan saja, lanjutkan nanti.'],
] as const;

function Features() {
  return <section id="fitur" className="lv-section lv-features" aria-labelledby="fitur-title">
    <div className="lv-container">
      <Reveal className="lv-section-head"><p className="lv-eyebrow">FITUR</p><h2 id="fitur-title">Semua yang biasanya butuh konsultan, dalam satu alur.</h2></Reveal>
      <ul className="lv-tiles">{FEATURES.map(([title, body], i) => <Reveal as="li" key={title} delay={(i % 4) * 70} className="lv-tile"><span className="lv-tile-pixels" aria-hidden="true">{Array.from({ length: 16 }, (_, k) => <i key={k} style={{ '--k': (k * 7 + i * 3) % 16 } as CSSProperties} />)}</span><h3><Shuffle text={title} /></h3><p>{body}</p></Reveal>)}</ul>
    </div>
  </section>;
}

const TERMS = [
  { id: 'p', tab: 'P10 · P50 · P90', title: 'Tiga garis, tiga kemungkinan.', body: 'P50 adalah kemungkinan tengah: separuh simulasi lebih baik, separuh lebih buruk. P10 adalah kondisi berat: hanya 1 dari 10 simulasi yang lebih buruk. P90 adalah kondisi bagus: hanya 1 dari 10 yang lebih baik. Rencanakan modalmu dengan melihat P10.', bars: [3, 6, 9] },
  { id: 'impas', tab: 'TITIK IMPAS', title: 'Jumlah pembeli supaya tidak rugi.', body: 'Berapa pelanggan per hari yang kamu butuhkan agar omzet menutup harga pokok dan biaya tetap bulanan. Di bawah angka ini, usaha rugi di hari biasa.', bars: [4, 4, 9] },
  { id: 'balik', tab: 'BALIK MODAL', title: 'Bulan ketika modal awalmu kembali.', body: 'Saat keuntungan yang terkumpul sudah menutup semua biaya sebelum buka: mesin, renovasi, deposit. Bisa juga "belum balik modal" dalam 12 atau 24 bulan, dan Lokavest akan bilang terus terang.', bars: [2, 5, 8] },
  { id: 'habis', tab: 'PELUANG KAS HABIS', title: 'Seberapa sering uangmu menyentuh nol.', body: 'Dari 1.500 simulasi, berapa persen yang saldo kasnya sempat nol atau minus. 30% artinya kira-kira 3 dari 10 kemungkinan masa depan, kamu perlu dana tambahan.', bars: [7, 3, 1] },
] as const;

function Glossary() {
  const [current, setCurrent] = useState(0);
  const term = TERMS[current]!;
  return <section id="istilah" className="lv-section lv-glossary" aria-labelledby="istilah-title">
    <div className="lv-container lv-glossary-grid">
      <Reveal><p className="lv-eyebrow">ISTILAH</p><h2 id="istilah-title">Empat angka yang perlu kamu pahami.</h2><p className="lv-lead">Tidak perlu belajar akuntansi. Cukup kenali empat angka ini, dan kamu bisa membaca hasil Lokavest sendiri.</p></Reveal>
      <div className="lv-terms">
        <div role="tablist" aria-label="Istilah" className="lv-term-tabs">{TERMS.map((t, i) => <button key={t.id} id={`tab-${t.id}`} role="tab" type="button" aria-selected={i === current} aria-controls={`panel-${t.id}`} tabIndex={i === current ? 0 : -1} className="lv-tagbtn is-light" onClick={() => setCurrent(i)} onKeyDown={(e) => { if (e.key === 'ArrowRight') setCurrent((current + 1) % TERMS.length); if (e.key === 'ArrowLeft') setCurrent((current + TERMS.length - 1) % TERMS.length); }}><Shuffle text={t.tab} /></button>)}</div>
        <div role="tabpanel" id={`panel-${term.id}`} aria-labelledby={`tab-${term.id}`} className="lv-term-panel" key={term.id}>
          <div className="lv-term-bars" aria-hidden="true">{term.bars.map((h, i) => <span key={i}>{Array.from({ length: 10 }, (_, k) => <i key={k} className={9 - k < h ? 'is-on' : ''} />)}</span>)}</div>
          <h3>{term.title}</h3><p>{term.body}</p>
        </div>
      </div>
    </div>
  </section>;
}

const FAQ = [
  ['Harus login dulu?', 'Tidak untuk melihat halaman ini dan mencoba simulasi contoh. Akun diperlukan saat kamu mulai menyusun rencana sendiri dan menganalisis titik lokasimu, supaya rencanamu bisa disimpan.'],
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
        <div className="lv-hero-actions"><SplitCta to="/mulai" left="MULAI" right="SEKARANG" /><Link to="/signup" className="lv-btn-arrow is-light"><span className="lv-btn-label"><Shuffle text="BUAT AKUN" /></span><span className="lv-btn-cell"><Arrow /></span></Link></div>
      </Reveal>
    </div>
  </section>;
}
