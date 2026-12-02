import { Component, lazy, Suspense, useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { morph } from './view-morph';
import { createPortal } from 'react-dom';
import { fetchAnalysis } from '../../lib/api';
import { currentIdToken } from '../../lib/auth';
import { isInsideSemarangBoundary } from '../../lib/semarang-boundary';
import { useAuthState } from '../auth/useAuthState';
import { isCoordinate, type Coordinate, type LocationSignalSnapshot, type Plan } from './plans';
import { invalidateLocationSignal } from './plan-state';
import { MAX_PIN_ACCURACY_METERS, getCurrentPosition, positionError, searchPlaces, type CurrentPosition, type PlaceResult } from './location-services';
import { LocationScore, LocationTracing } from './LocationScore';
import { PlanStepper, StepActions } from './StepChrome';
import { refuse } from './refuse';
import { FORM_TOAST_MS, Toast } from './Toast';
import './location-step.css';

const LocationMap = lazy(() => import('./LocationMap'));

export default function LocationStep({ plan, onConfirm, onSignal, mapDock, onRequireSignIn, guestIdentityPath }: {
  plan: Plan;
  onConfirm: (plan: Plan) => boolean;
  onSignal: (patch: (current: Plan) => Plan | null) => boolean;
  mapDock: HTMLElement | null;
  onRequireSignIn?: () => void;
  guestIdentityPath?: string;
}) {
  const navigate = useNavigate();
  const [point, setPoint] = useState<Coordinate | null>(plan.coordinates ?? null);
  const [address, setAddress] = useState(plan.location);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<PlaceResult[]>([]);
  const [searchState, setSearchState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [searchError, setSearchError] = useState('');
  const [locating, setLocating] = useState(false);
  const [position, setPosition] = useState<CurrentPosition | null>(null);
  const [positionMessage, setPositionMessage] = useState<PositionNote | null>(null);
  const [saved, setSaved] = useState(plan.locationConfirmed === true);
  const [saveError, setSaveError] = useState('');
  const [warnings, setWarnings] = useState<string[]>([]);
  const [done, setDone] = useState<string[]>([]);
  const [analysis, setAnalysis] = useState<{ state: 'idle' | 'loading' | 'done' | 'failed'; message: string }>(plan.signal ? { state: 'done', message: '' } : { state: 'idle', message: '' });
  const auth = useAuthState();
  const account = auth.status === 'signed-in' && !auth.user.isAnonymous ? auth.user : null;
  const searchController = useRef<AbortController | null>(null);
  const analysisController = useRef<AbortController | null>(null);
  const searchVersion = useRef(0);
  const selectionVersion = useRef(0);
  const mounted = useRef(true);
  const positionPending = useRef(false);
  const summary = useRef<HTMLElement>(null);
  const searchInput = useRef<HTMLInputElement>(null);
  const addressInput = useRef<HTMLTextAreaElement>(null);
  const focusAddress = useRef(false);
  const [editing, setEditing] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  useEffect(() => { if (searchOpen) searchInput.current?.focus(); }, [searchOpen]);
  // Arriving at this step: put the caret in the address search on desktop, where it sits beside the map.
  // On narrow screens the search is below the map, so autofocus would jump the page and open the keyboard.
  useEffect(() => {
    if (plan.coordinates || !window.matchMedia?.('(min-width: 60rem)').matches) return;
    // A task, not a frame: HomePage focuses <main> in the same commit, and frames stall in hidden tabs.
    const timer = window.setTimeout(() => searchInput.current?.focus({ preventScroll: true }));
    return () => window.clearTimeout(timer);
  }, []);
  useEffect(() => { if (focusAddress.current && addressInput.current) { focusAddress.current = false; addressInput.current.focus(); } });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; searchController.current?.abort(); analysisController.current?.abort(); }; }, []);

  function resetAnalysis() {
    analysisController.current?.abort();
    setAnalysis({ state: 'idle', message: '' });
  }

  function select(next: Coordinate, label = '') {
    selectionVersion.current++;
    resetAnalysis();
    setPoint(next); setSearchOpen(false); setAddress(label); setSaved(false); setEditing(false); setSaveError(''); setResults([]);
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
    positionPending.current = true; setLocating(true); setPositionMessage(null); setPosition(null);
    const version = selectionVersion.current;
    try {
      const current = await getCurrentPosition();
      if (!mounted.current) return;
      if (current.accuracy > MAX_PIN_ACCURACY_METERS) {
        setPositionMessage({ tone: 'warn', title: 'Posisi masih perkiraan kasar', body: `Akurasi sekitar ${Math.round(current.accuracy)} meter. Tandai tempat usahamu di peta atau cari alamatnya.` });
        return;
      }
      if (!isInsideSemarangBoundary(current.point)) {
        setPositionMessage({ tone: 'warn', title: 'Posisimu di luar Kota Semarang', body: 'Cari alamat usaha atau pilih titik di dalam kota.' });
        return;
      }
      setPosition(current);
      if (version === selectionVersion.current && (current.point.lat !== point?.lat || current.point.lng !== point?.lng)) {
        select(current.point);
      }
      setPositionMessage({ tone: 'ok', title: 'Posisimu ditemukan', body: `Akurasi sekitar ${Math.round(current.accuracy)} meter. Geser pin ke tempat usahamu jika berbeda dari posisimu sekarang.` });
    } catch (error) { if (mounted.current) setPositionMessage({ tone: 'warn', title: 'Lokasi belum bisa dibaca', body: positionError(error) }); }
    finally { positionPending.current = false; if (mounted.current) setLocating(false); }
  }
  async function runAnalysis(saved: Plan, at: Coordinate) {
    if (!saved.businessType) { setAnalysis({ state: 'failed', message: 'Pilih jenis usaha dulu agar lokasi bisa dianalisis. Kamu tetap bisa lanjut dengan input manual.' }); return; }
    if (!account) return;
    const controller = new AbortController();
    analysisController.current?.abort();
    analysisController.current = controller;
    const timeout = AbortSignal.timeout(20_000);
    const requestSignal = AbortSignal.any([controller.signal, timeout]);
    setAnalysis({ state: 'loading', message: '' });
    try {
      const idToken = await currentIdToken(account);
      requestSignal.throwIfAborted();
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
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const problem = !point || !isCoordinate(point) ? 'Belum memilih titik lokasi usaha'
      : !isInsideSemarangBoundary(point) ? 'Titik ini di luar Kota Semarang. Geser pin ke dalam kota'
        : !address.trim() ? 'Belum mengisi alamat atau patokan usaha' : '';
    if (problem || !point) { setWarnings([problem]); refuse(event.currentTarget, addressInput.current); return; }
    setWarnings([]);
    const samePoint = point.lat === plan.coordinates?.lat && point.lng === plan.coordinates?.lng;
    const base = samePoint ? plan : invalidateLocationSignal(plan);
    if (onRequireSignIn) {
      if (onConfirm({ ...base, coordinates: point, location: address.trim(), locationConfirmed: false })) onRequireSignIn();
      else setSaveError('Lokasi belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.');
      return;
    }
    const next: Plan = { ...base, coordinates: point, location: address.trim(), locationConfirmed: true, step: Math.max(plan.step, 3) };
    if (!onConfirm(next)) {
      setSaveError('Lokasi belum tersimpan. Izinkan penyimpanan browser lalu coba lagi. Pilihanmu tetap ada di halaman ini.'); return;
    }
    setSaved(true); setEditing(false); setSaveError(''); setDone(['Lokasi tersimpan. Skor lokasinya sedang dihitung.']); summary.current?.focus();
    void runAnalysis(next, point);
  }
  const searchBlock = <>
    <form className="fl-search" onSubmit={(event) => void search(event)} aria-busy={searchState === 'loading'}>
      <label htmlFor="business-address-search">Cari alamat atau nama tempat</label>
      <div className="fl-search-row"><input ref={searchInput} id="business-address-search" type="search" maxLength={200} autoComplete="off" placeholder="Misalnya, Jalan Pandanaran, Semarang" value={query} onChange={(event) => { setQuery(event.target.value); searchController.current?.abort(); searchVersion.current++; setSearchState('idle'); setSearchError(''); setResults([]); }} /><button type="submit" disabled={searchState === 'loading'}>{searchState === 'loading' ? 'Mencari…' : 'Cari'}</button></div>
    </form>
    {searchError && <p className="fl-error" role="alert">{searchError}</p>}
    {results.length > 0 && <ul className="fl-search-results" aria-label="Hasil pencarian alamat">{results.map((result, index) => <li key={`${result.point.lat}:${result.point.lng}:${index}`}><button type="button" onClick={() => { focusAddress.current = true; select(result.point, result.label); setSearchState('idle'); }}>{result.label}<span>Pilih lokasi ini</span></button></li>)}</ul>}
    {searchState === 'done' && results.length > 0 && <p className="visually-hidden" role="status">{results.length} alamat ditemukan di Kota Semarang.</p>}
    {searchState === 'done' && results.length === 0 && <p className="fl-message" role="status">Alamat tidak ditemukan di Kota Semarang. Coba nama jalan atau patokan lain, atau pilih titik di peta.</p>}
    <button className="fh-secondary fl-locate" type="button" onClick={() => void locate()} disabled={locating} aria-busy={locating}><LocateIcon />{locating ? 'Mencari posisimu…' : 'Gunakan lokasi saat ini'}</button>
  </>;
  // With a pin chosen, the search is one real button that opens in place. The device-position note sits next to it, since "Gunakan lokasi saat ini" lives in the search.
  const positionNote = positionMessage && <PositionCallout note={positionMessage} />;
  const picker = searchOpen
    ? <div className="fl-research">{searchBlock}{positionNote}<button type="button" className="fl-research-close" onClick={() => setSearchOpen(false)}><CloseIcon />Tutup pencarian</button></div>
    : <>{positionNote}<button type="button" className="fh-secondary fl-locate fl-research-toggle" onClick={() => setSearchOpen(true)}><SearchIcon />Cari alamat lain</button></>;
  const map = <MapBoundary><Suspense fallback={<div className="fl-map-loading" role="status">Menyiapkan peta…</div>}><LocationMap point={point} currentPosition={position} onPick={(next) => select(next)} analysis={saved ? analysis.state : 'idle'} /></Suspense></MapBoundary>;
  return <section className="fl-location-step">
    <Toast duration={FORM_TOAST_MS} messages={warnings} onClose={() => setWarnings([])} />
    <Toast duration={FORM_TOAST_MS} tone="success" messages={done} onClose={() => setDone([])} />
    {mapDock && createPortal(map, mapDock)}
    <PlanStepper plan={plan} current={2} guestIdentityPath={guestIdentityPath} />
    <div className="fh-heading"><h1>Di mana usahamu akan berjalan?</h1>{!point && <p>Cari alamat atau klik langsung lokasi pada peta. Sesuaikan titiknya dengan lokasi usaha yang kamu rencanakan.</p>}</div>
    {!point && searchBlock}
    {!point && positionMessage && <PositionCallout note={positionMessage} />}
    <div className="fl-workspace">
      <div className="fl-map-column">
        {!mapDock && map}
        {position && <p className="fh-caption">Pin oranye menandai usaha. Titik dan lingkaran biru menandai posisi dan akurasi perangkat.</p>}
      </div>
      {point && <section className="fl-selection" aria-labelledby="selected-business-location" tabIndex={-1} ref={summary}>
        <h2 id="selected-business-location">{saved && !editing ? 'Lokasi tersimpan' : 'Lokasi usaha'}</h2>
        {point && saved && !editing && <div className="fl-address-row">
          <PinIcon />
          <p className="fl-address">{address}</p>
          <button type="button" className="fl-edit" onClick={() => { focusAddress.current = true; setEditing(true); }}>Ubah<span className="visually-hidden"> alamat</span></button>
        </div>}
        {(!saved || editing) && <div className="fl-pick">
          <p className="fl-group-title">Titik lokasi</p>
          <p className="fl-group-hint">Geser pin di peta, atau cari alamat lain. Setelah titiknya pas, lengkapi alamat atau patokan di bawah.</p>
          {picker}
        </div>}
        {point && (!saved || editing) && <form id="location-confirm" noValidate onSubmit={confirm} className="fl-confirm">
          <label htmlFor="selected-location-address">Alamat atau patokan usaha</label>
          <textarea ref={addressInput} id="selected-location-address" required maxLength={300} rows={2} value={address} onChange={(event) => { setAddress(event.target.value); setSaved(false); setSaveError(''); selectionVersion.current++; resetAnalysis(); }} placeholder="Lengkapi nama jalan atau patokan agar mudah dikenali" />
          <details className="fl-coord-details"><summary>Koordinat titik</summary><p className="fl-coordinate">{point.lat.toFixed(6)}, {point.lng.toFixed(6)}</p></details>
          {saveError && <p role="alert" className="fl-error">{saveError}</p>}
          {saved && <button type="button" className="fl-cancel-edit" onClick={() => { setEditing(false); summary.current?.focus(); }}>Batal ubah</button>}
        </form>}
        {saved && !editing && <div className="fl-saved">
          {analysis.state === 'loading' && <LocationTracing />}
          {analysis.state === 'failed' && <p className="fl-error" role="alert">{analysis.message}</p>}
          {plan.signal && analysis.state !== 'loading' && <LocationScore key={`${plan.signal.score}:${plan.signal.confidence}`} signal={plan.signal} />}
        </div>}
        {saved && !editing && <div className="fl-pick">{picker}</div>}
      </section>}
    </div>
    {point && <StepActions>
      {saved && !editing && analysis.state === 'loading'
        // Analysis still running (max 20 s, then it fails into "lanjut dengan input manual"): no way forward until it settles.
        ? <button className="fh-primary" type="button" disabled aria-busy="true">Menganalisis lokasi…<Arrow /></button>
        : saved && !editing
        ? <Link className="fh-primary" to={`/beranda/rencana/${plan.id}/penjualan`} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return; event.preventDefault(); morph(() => navigate(`/beranda/rencana/${plan.id}/penjualan`, { state: { notice: 'Lokasi tersimpan. Sekarang isi perkiraan penjualanmu.' } })); }}>Lanjut ke penjualan<Arrow /></Link>
        : <button className="fh-primary" type="submit" form="location-confirm" disabled={locating || searchState === 'loading'}>{saved ? 'Simpan perubahan lokasi' : account || onRequireSignIn ? 'Analisis lokasi' : 'Konfirmasi lokasi'}<Arrow /></button>}
    </StepActions>}
  </section>;
}

function PinIcon() { return <svg className="fl-address-pin" width="20" height="24" viewBox="0 0 40 48" aria-hidden="true"><path d="M20 45S4 28 4 19a16 16 0 1 1 32 0c0 9-16 26-16 26Z" fill="#E3A13B" stroke="#F6F8FB" strokeWidth="3" /><circle cx="20" cy="19" r="5" fill="#F6F8FB" /></svg>; }
type PositionNote = { tone: 'ok' | 'warn'; title: string; body: string };
/** Device-position result as a titled callout: amber when the user has to act, quiet when it simply worked. */
function PositionCallout({ note }: { note: PositionNote }) {
  return <div className={`fl-callout is-${note.tone}`} role="status">
    <span className="fl-callout-mark" aria-hidden="true">{note.tone === 'warn' ? 'i' : <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="m2.5 6.2 2.3 2.3 4.7-5" /></svg>}</span>
    <p><strong>{note.title}</strong>{note.body}</p>
  </div>;
}
function SearchIcon() { return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4.5 4.5" /></svg>; }
function CloseIcon() { return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>; }
function LocateIcon() { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="7" /><circle cx="12" cy="12" r="2" /><path d="M12 1v4m0 14v4M1 12h4m14 0h4" /></svg>; }
function Arrow({ back = false }: { back?: boolean }) { return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d={back ? 'M20 12H4m6-6-6 6 6 6' : 'M4 12h16m-6-6 6 6-6 6'} /></svg>; }
class MapBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() { return this.state.failed ? <div className="fl-map-loading"><p>Peta belum bisa dibuka. Coba muat ulang peta atau cari alamat usahamu.</p><button className="fh-secondary" type="button" onClick={() => this.setState({ failed: false })}>Muat ulang peta</button></div> : this.props.children; }
}
