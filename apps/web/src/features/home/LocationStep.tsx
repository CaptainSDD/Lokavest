import { Component, lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { fetchAnalysis } from '../../lib/api';
import { isInsideSemarangBoundary } from '../../lib/semarang-boundary';
import { useIdToken } from '../auth/useIdToken';
import { isCoordinate, type Coordinate, type LocationSignalSnapshot, type Plan } from './plans';
import { invalidateLocationSignal } from './plan-state';
import { getCurrentPosition, positionError, searchPlaces, type CurrentPosition, type PlaceResult } from './location-services';
import './location-step.css';

const LocationMap = lazy(() => import('./LocationMap'));

export default function LocationStep({ plan, onConfirm, onSignal }: {
  plan: Plan;
  onConfirm: (plan: Plan) => boolean;
  onSignal: (patch: (current: Plan) => Plan | null) => boolean;
}) {
  const [point, setPoint] = useState<Coordinate | null>(plan.coordinates ?? null);
  const [address, setAddress] = useState(plan.location);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [searchError, setSearchError] = useState('');
  const [locating, setLocating] = useState(false);
  const [position, setPosition] = useState<CurrentPosition | null>(null);
  const [positionMessage, setPositionMessage] = useState('');
  const [saved, setSaved] = useState(plan.locationConfirmed === true);
  const [saveError, setSaveError] = useState('');
  const [manualLat, setManualLat] = useState(String(plan.coordinates?.lat ?? ''));
  const [manualLng, setManualLng] = useState(String(plan.coordinates?.lng ?? ''));
  const [manualError, setManualError] = useState('');
  const [analysis, setAnalysis] = useState<{ state: 'idle' | 'loading' | 'done' | 'failed'; message: string }>(plan.signal ? { state: 'done', message: '' } : { state: 'idle', message: '' });
  const idToken = useIdToken();
  const searchController = useRef<AbortController | null>(null);
  const analysisController = useRef<AbortController | null>(null);
  const searchVersion = useRef(0);
  const selectionVersion = useRef(0);
  const mounted = useRef(true);
  const positionPending = useRef(false);
  const summary = useRef<HTMLElement>(null);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; searchController.current?.abort(); analysisController.current?.abort(); }; }, []);

  function resetAnalysis() {
    analysisController.current?.abort();
    setAnalysis({ state: 'idle', message: '' });
  }

  function select(next: Coordinate, label = '') {
    selectionVersion.current++;
    resetAnalysis();
    setPoint(next); setAddress(label); setSaved(false); setSaveError(''); setResults([]);
    setManualLat(String(next.lat)); setManualLng(String(next.lng));
  }
  async function search(event: FormEvent) {
    event.preventDefault();
    if (query.trim().length < 3) { setSearchError('Isi minimal 3 karakter, misalnya nama jalan dan kota.'); setSearchState('error'); return; }
    searchController.current?.abort();
    const controller = new AbortController(); searchController.current = controller;
    const version = ++searchVersion.current;
    setSearchState('loading'); setSearchError(''); setResults([]);
    try {
      const found = await searchPlaces(query, controller.signal);
      if (mounted.current && version === searchVersion.current) { setResults(found); setSearchState('done'); }
    } catch {
      if (mounted.current && version === searchVersion.current && !controller.signal.aborted) { setSearchState('error'); setSearchError('Alamat belum bisa dicari. Periksa koneksi lalu coba lagi, atau pilih titik langsung di peta.'); }
    }
  }
  async function locate() {
    if (positionPending.current) return;
    positionPending.current = true; setLocating(true); setPositionMessage(''); setPosition(null);
    const version = selectionVersion.current;
    try {
      const current = await getCurrentPosition();
      if (!mounted.current) return;
      setPosition(current);
      if (version === selectionVersion.current) select(current.point);
      setPositionMessage(`Posisimu ditemukan. Akurasi sekitar ${Math.round(current.accuracy)} meter. Pastikan pin berada di tempat usaha, bukan sekadar posisimu sekarang.`);
    } catch (error) { if (mounted.current) setPositionMessage(positionError(error)); }
    finally { positionPending.current = false; if (mounted.current) setLocating(false); }
  }
  async function runAnalysis(saved: Plan, at: Coordinate) {
    if (!saved.businessType) { setAnalysis({ state: 'failed', message: 'Pilih jenis usaha dulu agar lokasi bisa dianalisis. Kamu tetap bisa lanjut dengan input manual.' }); return; }
    if (!idToken) { setAnalysis({ state: 'failed', message: 'Analisis lokasi perlu akun yang sudah masuk. Kamu tetap bisa lanjut dengan input manual; hasilnya diberi label "tanpa data lokasi".' }); return; }
    const controller = new AbortController();
    analysisController.current?.abort();
    analysisController.current = controller;
    const timeout = AbortSignal.timeout(20_000);
    const requestSignal = AbortSignal.any([controller.signal, timeout]);
    setAnalysis({ state: 'loading', message: '' });
    try {
      const result = await fetchAnalysis(idToken, at, saved.businessType, false, undefined, requestSignal);
      requestSignal.throwIfAborted();
      const signal: LocationSignalSnapshot = {
        demandFit: result.components.demandFit.value, saturationRatio: result.competition.saturationRatio, confidence: result.score.confidence,
        score: result.score.value, scoreRange: result.score.range, equivalentCompetitors: result.competition.equivalentCount,
        facilityCount: result.evidence.facilityCount, headline: result.narrative.headline,
      };
      const applied = onSignal((current) => current.businessType === saved.businessType
        && current.locationConfirmed && current.coordinates?.lat === at.lat && current.coordinates.lng === at.lng
        ? { ...current, signal } : null);
      setAnalysis(applied
        ? { state: 'done', message: '' }
        : { state: 'failed', message: 'Analisis belum tersimpan. Konfirmasi lagi atau lanjut dengan perkiraan manual.' });
    } catch (error) {
      if (controller.signal.aborted) return;
      const status = timeout.aborted ? 504 : (error as { status?: number }).status;
      setAnalysis({ state: 'failed', message: status === 422 ? 'Data di sekitar titik ini terlalu sedikit untuk dianalisis. Kamu tetap bisa lanjut dengan input manual.' : status === 504 ? 'Sumber data peta terlalu lama merespons. Coba konfirmasi lagi, atau lanjut dengan input manual.' : 'Analisis lokasi belum bisa dijalankan. Periksa koneksi atau lanjut dengan input manual; hasilnya diberi label "tanpa data lokasi".' });
    }
  }
  function confirm(event: FormEvent) {
    event.preventDefault();
    if (!point || !isCoordinate(point)) { setSaveError('Pilih titik lokasi usaha terlebih dahulu.'); return; }
    if (!isInsideSemarangBoundary(point)) { setSaveError('Titik ini di luar batas Kota Semarang. Lokavest saat ini hanya menganalisis lokasi di dalam Kota Semarang. Geser pin ke dalam kota.'); return; }
    if (!address.trim()) { setSaveError('Isi alamat atau patokan usaha terlebih dahulu.'); return; }
    const samePoint = point.lat === plan.coordinates?.lat && point.lng === plan.coordinates?.lng;
    const base = samePoint ? plan : invalidateLocationSignal(plan);
    const next: Plan = { ...base, coordinates: point, location: address.trim(), locationConfirmed: true, step: Math.max(plan.step, 3) };
    if (!onConfirm(next)) {
      setSaveError('Lokasi belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); return;
    }
    setSaved(true); setSaveError(''); summary.current?.focus();
    void runAnalysis(next, point);
  }
  return <section className="fl-location-step">
    <Link className="fh-back" to="/beranda"><Arrow back />Kembali ke Beranda</Link>
    <p className="fh-step-label">Langkah 2 dari 6 · Lokasi usaha</p>
    <progress value={2} max={6} aria-label="Langkah 2 dari 6" />
    <div className="fh-heading"><h1>Di mana usahamu akan berjalan?</h1><p>Cari alamat, lalu sesuaikan pin di tempat usaha yang kamu inginkan.</p></div>
    <form className="fl-search" onSubmit={(event) => void search(event)} aria-busy={searchState === 'loading'}>
      <label htmlFor="business-address-search">Cari alamat atau nama tempat</label>
      <div className="fl-search-row"><input id="business-address-search" type="search" maxLength={200} autoComplete="off" placeholder="Misalnya, Jl. Pandanaran, Semarang" value={query} onChange={(event) => { setQuery(event.target.value); searchController.current?.abort(); searchVersion.current++; setSearchState('idle'); setSearchError(''); setResults([]); }} /><button type="submit" disabled={searchState === 'loading'}>{searchState === 'loading' ? 'Mencari…' : 'Cari'}</button></div>
    </form>
    {searchError && <p className="fl-error" role="alert">{searchError}</p>}
    {results.length > 0 && <ul className="fl-search-results" aria-label="Hasil pencarian alamat">{results.map((result, index) => <li key={`${result.point.lat}:${result.point.lng}:${index}`}><button type="button" onClick={() => { select(result.point, result.label); setSearchState('idle'); }}>{result.label}<span>Pilih lokasi ini</span></button></li>)}</ul>}
    {searchState === 'done' && results.length === 0 && <p className="fl-message" role="status">Alamat tidak ditemukan. Tambahkan nama kota, coba kata lain, atau pilih titik di peta.</p>}
    <button className="fh-secondary fl-locate" type="button" onClick={() => void locate()} disabled={locating} aria-busy={locating}><LocateIcon />{locating ? 'Mencari posisimu…' : 'Gunakan lokasi saat ini'}</button>
    {positionMessage && <p className="fl-message" role="status">{positionMessage}</p>}
    <div className="fl-workspace">
      <div className="fl-map-column">
        <p className="fl-map-hint">Ketuk peta atau geser pin. Untuk memilih dengan keyboard, geser peta memakai tombol panah lalu pilih tengah peta.</p>
        <MapBoundary><Suspense fallback={<div className="fl-map-loading" role="status">Menyiapkan peta…</div>}><LocationMap point={point} currentPosition={position} onPick={(next) => select(next)} /></Suspense></MapBoundary>
        {!point && <p className="fh-caption">Peta awal menampilkan Kota Semarang. Belum ada lokasi usaha yang dipilih.</p>}
        {position && <p className="fh-caption">Pin merah = usaha · titik dan lingkaran biru = posisi serta akurasi perangkat</p>}
        <details className="fl-manual"><summary>Masukkan koordinat secara manual</summary><form onSubmit={(event) => { event.preventDefault(); const next = { lat: Number(manualLat), lng: Number(manualLng) }; if (!manualLat.trim() || !manualLng.trim() || !isCoordinate(next)) { setManualError('Lintang harus −90 sampai 90 dan bujur −180 sampai 180. Gunakan titik untuk desimal.'); return; } setManualError(''); select(next); }}><label htmlFor="manual-latitude">Lintang</label><input id="manual-latitude" type="number" min="-90" max="90" step="any" required value={manualLat} onChange={(event) => setManualLat(event.target.value)} /><label htmlFor="manual-longitude">Bujur</label><input id="manual-longitude" type="number" min="-180" max="180" step="any" required value={manualLng} onChange={(event) => setManualLng(event.target.value)} />{manualError && <p role="alert" className="fl-error">{manualError}</p>}<button className="fh-secondary" type="submit">Gunakan koordinat</button></form></details>
      </div>
      <section className="fl-selection" aria-labelledby="selected-business-location" tabIndex={-1} ref={summary}>
        <h2 id="selected-business-location">{saved ? 'Lokasi tersimpan' : 'Lokasi pilihanmu'}</h2>
        {point ? <>
          <p className="fl-coordinate">{point.lat.toFixed(6)}, {point.lng.toFixed(6)}</p>
          <form onSubmit={confirm} className="fl-confirm">
            <label htmlFor="selected-location-address">Alamat atau patokan usaha</label>
            <textarea id="selected-location-address" required maxLength={300} rows={3} value={address} onChange={(event) => { setAddress(event.target.value); setSaved(false); setSaveError(''); selectionVersion.current++; resetAnalysis(); }} placeholder="Lengkapi nama jalan atau patokan agar mudah dikenali" />
            <p className="fh-caption">Alamat hasil pencarian bersifat perkiraan. Periksa posisi pin sebelum menyimpan.</p>
            {saveError && <p role="alert" className="fl-error">{saveError}</p>}
            <button className="fh-primary" type="submit" disabled={locating || searchState === 'loading'}>{saved ? 'Simpan lokasi lagi' : 'Konfirmasi lokasi'}<Arrow /></button>
          </form>
        </> : <p className="fl-empty-selection">Belum ada titik dipilih. Cari alamat, gunakan posisi saat ini, atau ketuk peta untuk mulai.</p>}
        {saved && <div className="fl-saved" role="status"><p>Alamat dan posisi pin tersimpan di draft ini.</p>{analysis.state === 'loading' && <p>Menganalisis fasilitas dan pesaing di sekitar titik… ini bisa makan beberapa detik.</p>}{analysis.state === 'done' && plan.signal && <p>Analisis lokasi selesai: skor {plan.signal.score} (kisaran {plan.signal.scoreRange[0]}–{plan.signal.scoreRange[1]}), {plan.signal.equivalentCompetitors.toFixed(1)} pesaing setara. Perkiraan pelanggan akan diisi dari sini.</p>}{analysis.state === 'failed' && <p className="fl-error" role="alert">{analysis.message}</p>}<Link className="fh-primary" to={`/beranda/rencana/${plan.id}/penjualan`} onClick={analysis.state === 'loading' ? resetAnalysis : undefined}>{analysis.state === 'loading' ? 'Lanjut dengan input manual' : 'Lanjut ke penjualan'}<Arrow /></Link><Link className="fh-secondary" to="/beranda">Kembali ke Beranda</Link></div>}
      </section>
    </div>
    <p className="fl-provider-note">Pencarian alamat oleh <a href="https://photon.komoot.io" target="_blank" rel="noreferrer">Photon</a>, berbasis data OpenStreetMap. Ketersediaan alamat dapat berbeda di setiap area.</p>
  </section>;
}

function LocateIcon() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 1v4m0 14v4M1 12h4m14 0h4" /></svg>; }
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <div className="fl-map-loading"><p>Peta belum bisa dibuka. Coba muat ulang peta, cari alamat, atau masukkan koordinat manual.</p><button className="fh-secondary" type="button" onClick={() => this.setState({ failed: false })}>Muat ulang peta</button></div> : this.props.children; }
}
