import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent, useCallback } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { signOutUser } from '../../lib/auth';
import { useAuthState } from '../auth/useAuthState';
import { examplePlans, readPlanStore, writePlanStore, type Plan } from './plans';
import { usePlans } from './usePlans';
import { isPlanStep, PlanWizard } from './PlanWizard';
import { invalidateLocationSignal } from './plan-state';
import { guestPlanKey, newPlanEntry, planEntryLocation, requestedPlanId } from './plan-entry';
import type { User } from 'firebase/auth';
import { savedResult } from './result-metrics';
import MetricCards from './MetricCards';
import { PlanScene, PlanSky } from './PlanScene';
import { Select } from '../../components/Select';
import { morph, settleMorph } from './view-morph';
import { CATEGORY_OPTIONS, categoryLabel } from './finance-plan';
import { Logo } from '../site/Logo';
import { NewPlanStepper, PlanStepper, STEP_ROUTES, stepNumber } from './StepChrome';
import { EntryVisual } from './EntryVisual';
import { refuse } from './refuse';
import { FORM_TOAST_MS, Toast } from './Toast';
import { createPortal } from 'react-dom';
import { DockProvider, RingDock, type DockData } from './DockCards';
import { EditStepCard } from './EditStepCard';
import { useWide } from './useWide';
import './glass-workspace.css';
import './home.css';
import './workspace.css';
import EmptyIllustration from './EmptyIllustration';
import { NetworkBackground } from '../../components/NetworkBackground';

const base = '/beranda';
const BusinessComparison = lazy(() => import('./BusinessComparison').then(({ BusinessComparison }) => ({ default: BusinessComparison })));
const PlanDashboard = lazy(() => import('./PlanDashboard').then(({ PlanDashboard }) => ({ default: PlanDashboard })));
const LocationMap = lazy(() => import('./LocationMap'));
const steps = ['Identitas usaha', 'Lokasi usaha', 'Perkiraan penjualan', 'Biaya usaha', 'Modal dan pinjaman', 'Tinjau asumsi'];
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

function Icon({ name }: { name: 'home' | 'plans' | 'user' | 'arrow' | 'back' | 'plus' | 'pin' | 'compare' | 'chart' }) {
  const paths = {
    home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    plans: 'M8 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-3M8 2h8v4H8ZM8 11h8M8 16h5',
    user: 'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    arrow: 'M4 12h16m-6-6 6 6-6 6', back: 'M20 12H4m6-6-6 6 6 6', plus: 'M12 5v14M5 12h14',
    pin: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    compare: 'M5 20V12m7 8V4m7 16v-5M3 20h18',
    chart: 'M3 3v18h18M7 15l4-4 3 3 6-7',
  };
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

type NavItem = { to: string; label: string; icon: Parameters<typeof Icon>[0]['name']; end?: boolean };

/** Lokavest brand as a navbar: the brand button toggles the menu, which starts open where there is room beside the map. */
/** The one floating dropdown menu used on every workspace page; it starts closed everywhere. */
function MapNav({ items }: { items: NavItem[] }) {
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const root = useRef<HTMLElement>(null);
  // The menu outlives page changes (same component), so close it on every navigation,
  // on a click outside it, and on Escape, like any dropdown.
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const outside = (event: PointerEvent) => { if (!root.current?.contains(event.target as Node)) setOpen(false); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  return <nav ref={root} className="fh-mapnav" aria-label="Menu Lokavest">
    <button type="button" className="fh-mapnav-toggle" aria-expanded={open} aria-controls="fh-mapnav-menu" onClick={() => setOpen((value) => !value)}>
      <Logo /><span className="fh-mapnav-chevron" aria-hidden="true" /><span className="visually-hidden">{open ? 'Tutup menu' : 'Buka menu'}</span>
    </button>
    <div className="fh-mapnav-body" data-open={open}>
      <ul id="fh-mapnav-menu" inert={!open}>
        {items.map((item) => <li key={item.to}><NavLink to={item.to} end={item.end}><Icon name={item.icon} />{item.label}</NavLink></li>)}
      </ul>
    </div>
  </nav>;
}

export function HomePage({ entry = false, publicPlan = false }: { entry?: boolean; publicPlan?: boolean }) {
  const auth = useAuthState();
  const { id, step } = useParams();
  if (auth.status === 'loading') return <div className="lokavest-home"><main className="fh-shell"><p role="status">Menyiapkan rencana usahamu…</p></main></div>;
  const account = auth.status === 'signed-in' && !auth.user.isAnonymous ? auth.user : null;
  if (publicPlan) {
    if (id && step !== 'lokasi') return <Navigate to={newPlanEntry} replace />;
    if (account && !id) return <Navigate to={`${base}/baru`} replace />;
    return account
      ? <HomeWorkspace key={account.uid} storageKey={`framing.plans.v1:${account.uid}`} account={account} handoffId={id} />
      : <HomeWorkspace key="guest-plan" storageKey={guestPlanKey} account={null} guest />;
  }
  if (!account && !(import.meta.env.DEV && auth.status === 'unavailable')) return <Navigate to="/login" replace />;
  const identity = account?.uid ?? 'preview';
  return <HomeWorkspace key={identity} storageKey={`framing.plans.v1:${identity}`} account={account} entry={entry} />;
}

const planStatus = {
  syncing: 'Menyinkronkan ke akun…',
  synced: 'Tersimpan di akunmu',
  pending: 'Belum tersinkron, dicoba lagi nanti',
};

function HomeWorkspace({ storageKey, account, entry = false, guest = false, handoffId }: {
  storageKey: string; account: User | null; entry?: boolean; guest?: boolean; handoffId?: string;
}) {
  const repository = usePlans(storageKey, account, guest ? 'sessionStorage' : 'localStorage');
  const { save } = repository;
  const localPlans = repository.plans;
  const [notice, setNotice] = useState('');
  const [failure, setFailure] = useState<string[]>([]);
  const done = useMemo(() => (notice ? [notice] : []), [notice]);
  const [filter, setFilter] = useState('all');
  const [mapDock, setMapDock] = useState<HTMLDivElement | null>(null);
  const [entryPreview, setEntryPreview] = useState({ name: '', category: '' });
  const [nameEditing, setNameEditing] = useState(false);
  const [handoffFailed, setHandoffFailed] = useState(false);
  const [handoffAttempts, setHandoffAttempts] = useState(0);
  const [panelHidden, setPanelHidden] = useState(false);
  const [resultDock, setResultDock] = useState<HTMLDivElement | null>(null);
  const [dock, setDock] = useState<DockData | null>(null);
  /** Steps publish what their result cards show; the same cards stay on screen and only the numbers change. */
  const publishDock = useCallback((value: DockData | null) => setDock((previous) => JSON.stringify(previous) === JSON.stringify(value) ? previous : value), []);
  const leaveDialog = useRef<HTMLDialogElement>(null);
  const wide = useWide();
  const mainRef = useRef<HTMLElement>(null);
  const [recentId, setRecentId] = useState(() => { try { return localStorage.getItem(`${storageKey}:recent`); } catch { return null; } });
  const location = useLocation();
  const navigate = useNavigate();
  const { id, step } = useParams();
  const isCompare = location.pathname === base + '/bandingkan';
  const isList = location.pathname === `${base}/rencana`;
  const isAccount = location.pathname === `${base}/akun`;
  const isNew = location.pathname === (guest ? newPlanEntry : `${base}/baru`);
  const guestDraftId = guest && isNew ? requestedPlanId(location.search) : null;
  const guestDraft = guestDraftId ? localPlans.find((item) => item.id === guestDraftId) : undefined;
  const isExamples = location.pathname === `${base}/contoh`;
  const stepIsValid = isPlanStep(step);
  const isIdentity = step === 'identitas';
  const showEditor = id !== undefined && (stepIsValid || isIdentity);
  const all = isExamples ? examplePlans : localPlans;
  const plan = id ? [...localPlans, ...examplePlans].find((item) => item.id === id) : undefined;
  // The identity step uses the same page as creating a plan (stepper, form, storefront), not the map workspace.
  const entryLayout = isNew || Boolean(isIdentity && plan && !plan.example);
  const mapWorkspace = Boolean(plan && showEditor && step !== 'simulasi' && !entryLayout);
  const locationStep = mapWorkspace && step === 'lokasi';
  const resultWorkspace = step === 'simulasi';
  // Desktop sales to review steps: full locked map behind a glass panel.
  const glass = mapWorkspace && step !== 'lokasi' && wide;
  const ringStep = glass && (step === 'biaya' || step === 'modal' || step === 'tinjau');
  const deskPage = !entryLayout && !showEditor;
  const isDashboard = location.pathname === base;
  // Plan list and report: a quiet city map behind the page, the page content on one glass card.
  const glassDesk = isList || isDashboard;
  const name = account?.displayName?.trim() || account?.email?.split('@')[0];
  useEffect(() => {
    if (!handoffId) return;
    const store = readPlanStore(guestPlanKey, 'sessionStorage');
    const draft = store.plans.find((item) => item.id === handoffId);
    if (!localPlans.some((item) => item.id === handoffId) && (!draft?.coordinates || !draft.businessType || !save(draft))) {
      setHandoffFailed(true);
      return;
    }
    if (draft) writePlanStore(guestPlanKey, { ...store, plans: store.plans.filter((item) => item.id !== handoffId) }, 'sessionStorage');
    navigate(`${base}/rencana/${handoffId}/lokasi`, { replace: true, state: { notice: 'Pilihan lokasi dan jenis usaha siap. Klik Analisis lokasi untuk melanjutkan.' } });
  }, [handoffId, handoffAttempts, localPlans, navigate, save]);

  // A minimized panel is a choice for this screen only; every other step opens it again.
  useEffect(() => { setPanelHidden(false); }, [id, step]);

  useEffect(() => {
    if (guest || handoffId || !id || !plan || plan.example) return;
    setRecentId(id);
    try { localStorage.setItem(storageKey + ':recent', id); } catch { /* Reading remains available. */ }
  }, [guest, handoffId, id, plan?.id, plan?.example, storageKey]);

  useEffect(() => {
    document.title = (plan?.name ?? (isAccount ? 'Akun' : isList ? 'Rencana usaha' : isNew ? 'Rencana baru' : isCompare ? 'Bandingkan usaha' : 'Laporan')) + ' — Lokavest';
  }, [plan?.name, isAccount, isList, isNew, isCompare]);

  useEffect(() => {
    setNotice(typeof location.state?.notice === 'string' ? location.state.notice : '');
    // A notice is one-shot: drop it from the history entry so reload and Back do not replay it.
    if (location.state?.notice) window.history.replaceState({ ...window.history.state, usr: null }, '');
    mainRef.current?.focus({ preventScroll: true });
    settleMorph();
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [location.pathname, location.state]);

  function deleteDraft(value: Plan, to = base) {
    if (value.example || !localPlans.some((item) => item.id === value.id)) return false;
    if (!repository.remove(value.id)) { setFailure(['Rencana belum terhapus. Periksa penyimpanan browser.']); return false; }
    if (recentId === value.id) {
      setRecentId(null);
      try { localStorage.removeItem(`${storageKey}:recent`); } catch { /* Home falls back to the remaining plans. */ }
    }
    navigate(to, { replace: true, state: { notice: `Rencana “${value.name}” sudah dihapus dari perangkat ini.` } });
    return true;
  }

  if (entry) {
    if (repository.status === 'syncing' && localPlans.length === 0) return <div className="lokavest-home"><main className="fh-shell"><p role="status">Memuat rencana akun…</p></main></div>;
    return <Navigate to={localPlans.length > 0 ? base : `${base}/baru`} replace />;
  }

  if (handoffId) return <div className="lokavest-home"><main className="fh-shell">
    {handoffFailed ? <><p role="alert">{repository.issue || 'Pilihan lokasi tidak dapat dipulihkan di tab ini.'}</p>
      <button className="fh-secondary" type="button" onClick={() => { setHandoffFailed(false); setHandoffAttempts((value) => value + 1); }}>Coba lagi</button>{' '}
      <Link to={`${base}/baru`}>Buat rencana baru</Link></> : <p role="status">Memulihkan pilihan lokasimu…</p>}
  </main></div>;

  const goToLocation = () => { if (plan) morph(() => navigate(`${base}/rencana/${plan.id}/lokasi`)); };
  /** Leaving a form with unsaved numbers asks first. */
  const editLocation = () => { if (document.querySelector('#home-main [data-unsaved="true"]')) leaveDialog.current?.showModal(); else goToLocation(); };
  const workspaceStyle = mapWorkspace ? (step === 'lokasi' ? 'is-map-workspace is-location-workspace' : glass ? `is-map-workspace is-glass-workspace is-glass-${step}` : 'is-map-workspace is-form-workspace')
    : resultWorkspace ? 'is-result-workspace' : deskPage ? 'is-desk-workspace' : 'is-entry-workspace';
  // "Saved on this device" and "saved to your account" are noise; only in-flight or failed sync states are shown.
  const syncStatus = repository.status === 'device' || repository.status === 'synced' ? null : <p className="fh-preview" role="status">{planStatus[repository.status]}{repository.status === 'pending' && <> <button type="button" onClick={repository.retry}>Coba lagi</button></>}</p>;
  const saveIssue = repository.issue && <p role="alert" className="fh-notice">{repository.issue}</p>;
  /** Step 1 page: the stepper, the identity form and the storefront. Used for a new plan and for editing identity later. */
  const entryContent = (existing?: Plan) => <>
    <section className="fh-first-plan" aria-labelledby="first-plan-title">
      {existing ? <PlanStepper plan={existing} current={1} guestIdentityPath={guest ? `${newPlanEntry}?rencana=${existing.id}` : undefined} /> : <NewPlanStepper />}
      <div className="fh-first-plan-heading">
        <h1 id="first-plan-title">{existing ? 'Identitas usaha' : 'Rencana usaha baru'}</h1>
      </div>
      <FirstPlanForm
        key={existing?.id ?? guestDraft?.id}
        plan={existing ?? guestDraft}
        onPreview={setEntryPreview}
        onEditing={setNameEditing}
        feedback={<>{saveIssue}{repository.status === 'pending' && syncStatus}</>}
        onContinue={(value) => {
          if (!save(value)) return;
          // Always forward to the next step; the brand and the map morph into their location-step places.
          const state = { notice: 'Identitas usaha tersimpan. Sekarang pilih lokasinya.' };
          if (guest) morph(() => navigate(planEntryLocation(value.id), { state }));
          else morph(() => navigate(`${base}/rencana/${value.id}/lokasi`, { state }));
        }}
        onSkip={existing || guest ? undefined : (value) => {
          if (value && !save(value)) return;
          navigate(base, { state: value ? { notice: 'Isianmu tersimpan sebagai draf. Lanjutkan kapan saja.' } : null });
        }}
      />
    </section>
    <EntryVisual name={entryPreview.name} category={entryPreview.category} editing={nameEditing} onEdit={() => document.getElementById('business-name')?.focus()} />
  </>;
  return <DockProvider value={publishDock}><div className={`lokavest-home ${workspaceStyle}${glassDesk ? ' is-glass-desk' : ''}`}>
    <Toast tone="success" duration={showEditor && step !== 'simulasi' ? FORM_TOAST_MS : undefined} messages={done} onClose={() => setNotice('')} />
    {/* Failures use the red warning pop-up the form steps already use. */}
    <Toast messages={failure} onClose={() => setFailure([])} />
    <a className="fh-skip-link" href="#home-main">Lompat ke isian</a>
    {(entryLayout || glassDesk) && <div className={glassDesk ? 'fh-bgmap is-desk-map' : 'fh-bgmap'}><Suspense fallback={null}><LocationMap point={null} thumbnail /></Suspense></div>}
    {/* The cursor-following dot network, only on pages that have no map behind them. */}
    {!mapWorkspace && !entryLayout && !glassDesk && <NetworkBackground />}
    <div className="fh-shell">
      {/* Same floating menu, same items in the same order, on every page; guests get the short list. */}
      <header className="fh-header is-nav"><MapNav items={guest
        ? [{ to: '/', label: 'Beranda', icon: 'home', end: true }, { to: '/login', label: 'Masuk', icon: 'user' }]
        : [{ to: `${base}/baru`, label: 'Buat Rencana Usaha', icon: 'plus' }, { to: base, label: 'Laporan', icon: 'chart', end: true }, { to: `${base}/rencana`, label: 'Daftar Usaha', icon: 'plans', end: true }, { to: `${base}/bandingkan`, label: 'Bandingkan Usaha', icon: 'compare' }, { to: `${base}/akun`, label: 'Akun', icon: 'user' }]} /></header>
      {/* Desk pages: the greeting and the page's main action sit at the right end of the menu row. It sits outside the
          sticky header so it scrolls away with the page instead of floating over the content. */}
      {deskPage && !guest && name && <div className="fh-header-end">
        { <Link className="fh-greeting" to={`${base}/akun`} aria-label={`Halo, ${name}. Buka akun`}><span className="fh-greeting-text">Halo, <strong>{name}</strong></span><span className="fh-avatar" aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span></Link>}
      </div>}
      {/* On wide screens the result page puts its tabs and actions here, on the menu's row (see CashSimulation). */}
      {resultWorkspace && <div className="fh-tabs-slot"><div id="result-tabs-slot" /><div id="result-tools-slot" /></div>}
      {mapWorkspace && plan && <div className="fh-side">
        <div ref={setMapDock} className="fh-map-canvas">
          {step !== 'lokasi' && <Suspense fallback={<p className="fl-map-loading" role="status">Menyiapkan peta…</p>}><LocationMap key={glass ? 'glass' : 'thumb'} point={plan.coordinates ?? null} thumbnail /></Suspense>}
        </div>
        {!locationStep && <div className={glass ? 'fh-map-stack' : 'fh-side-info'}>{!glass && <aside className="fh-map-context" aria-label="Lokasi rencana">
          <span>Lokasi usaha</span>
          <strong>{plan.location || 'Titik belum disimpan'}</strong>
          {plan.coordinates && <span className="fh-map-coordinates">{plan.coordinates.lat.toFixed(5)}, {plan.coordinates.lng.toFixed(5)}</span>}
          <p>{plan.category || 'Jenis usaha belum dipilih'}</p>
          <Link to={`${base}/rencana/${plan.id}/lokasi`} onClick={(event) => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return; event.preventDefault(); editLocation(); }}>Ubah titik lokasi</Link>
        </aside>}{glass && <div ref={setResultDock} className="fh-result-dock" />}</div>}
      </div>}
      {/* The dock only has a box on the location step (desktop): it carries the minimize handle on the panel's left edge, outside the panel's own scroll clipping. */}
      <div className={`fh-panel-dock${locationStep && panelHidden ? ' is-minimized' : ''}`}>
      <main ref={mainRef} id="home-main" tabIndex={-1} className={mapWorkspace ? 'fh-work-panel fl-page' : stepIsValid ? 'fl-page' : entryLayout ? 'fh-detail fh-entry-card' : isAccount || id ? 'fh-detail' : undefined}>
        {!entryLayout && <>{!guest && !(locationStep && repository.status === 'device') && syncStatus}{saveIssue}</>}
        {id && !plan && repository.status === 'syncing' ? <p role="status">Memuat rencana akun…</p> : isCompare ? <Suspense fallback={<p role="status">Menyiapkan perbandingan...</p>}>
        <BusinessComparison plans={localPlans} preferredId={new URLSearchParams(location.search).get('rencana')} />
        </Suspense> : showEditor ? plan && !plan.example ? (
          isIdentity ? entryContent(plan) : stepIsValid && (!plan.example && plan.step < stepNumber(step) ? <Navigate to={`${base}/rencana/${plan.id}/${STEP_ROUTES[Math.max(0, plan.step - 1)]}`} replace /> : <PlanWizard step={step} plan={plan} onSave={save} mapDock={mapDock} resultDock={glass ? resultDock : null}
            onSignal={(patch) => repository.update(plan.id, patch)}
            onRequireSignIn={guest ? () => navigate(`/login?rencana=${plan.id}`) : undefined}
            guestIdentityPath={guest ? `${newPlanEntry}?rencana=${plan.id}` : undefined}
            actions={guest || step === 'tinjau' || step === 'simulasi' ? null : <DeletePlan plan={plan} fromAccount={account !== null} onDelete={() => deleteDraft(plan)} />} />)
        ) : <>{guest ? <Link className="fh-back" to={newPlanEntry}>Mulai rencana usaha</Link> : <Back />}<PageHeading title="Rencana tidak ditemukan." description={guest ? 'Mulai rencana baru di tab ini.' : 'Pilih rencana yang tersimpan.'} /></> : isAccount ? <>
          <PageHeading title="Akunmu" description="Tempatmu mengelola akses Lokavest." />
          <section className="fh-panel"><h2>{account ? 'Sudah masuk' : 'Pratinjau lokal'}</h2><p>{account?.email ?? 'Penyimpanan tersedia di perangkat ini.'}</p>
            {account && <button className="fh-primary" onClick={() => void signOutUser().then(() => navigate('/login', { replace: true })).catch(() => setFailure(['Belum berhasil keluar. Periksa koneksi lalu coba lagi.']))}>Keluar dari akun<Icon name="arrow" /></button>}
          </section>
        </> : isNew ? entryContent() : id ? plan ? plan.step === 6 && !plan.example && plan.status !== 'simulated' ? <Navigate to={`${base}/rencana/${plan.id}/tinjau`} replace /> : plan.step === 5 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/modal`} replace /> : plan.step === 4 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/biaya`} replace /> : plan.step === 3 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/penjualan`} replace /> : plan.step === 2 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/lokasi`} replace /> : <>
          {/* Title on the left, the drawings at its top right; the edit buttons get the full row underneath. */}
          <div className="fh-detail-top">
            <div><Back />
              <div className="fh-detail-heading"><Badge plan={plan} /><h1>{plan.name}</h1><p className="fh-location"><Icon name="pin" />{plan.location || 'Lokasi belum diisi'}</p></div>
            </div>
            <div className="fh-detail-art"><PlanSky /><PlanScene name={plan.name} type={plan.businessType} /></div>
          </div>
          <div className="fh-edit-row"><div className="fh-edit-links">
            {!plan.example && plan.step > 2 && <EditStepCard step="lokasi" to={`${base}/rencana/${plan.id}/lokasi`} />}
            {!plan.example && plan.locationConfirmed && <EditStepCard step="penjualan" to={`${base}/rencana/${plan.id}/penjualan`} />}
            {!plan.example && plan.sales && <EditStepCard step="biaya" to={`${base}/rencana/${plan.id}/biaya`} />}
            {!plan.example && plan.costs && <EditStepCard step="modal" to={`${base}/rencana/${plan.id}/modal`} />}
          </div></div>
          {plan.status === 'simulated' ? <Results plan={plan} onEdit={() => { const draft = { ...plan, id: crypto.randomUUID(), name: `${plan.name} — salinan`, status: 'draft' as const, step: 3, example: false }; if (save(draft)) navigate(`${base}/rencana/${draft.id}/lokasi`, { state: { notice: 'Salinan draft tersimpan di perangkat ini.' } }); }} /> : <>
            <section className="fh-progress"><div><span>Langkah {plan.step} dari 6</span><strong>{steps[plan.step - 1]}</strong></div><progress value={plan.step} max="6" aria-label="Kemajuan rencana" /><p>Lengkapi sedikit demi sedikit. Kamu bisa menyimpan draft kapan saja.</p></section>
            {plan.step === 1 ? <FirstPlanForm key={plan.id} plan={plan} onContinue={(value) => { if (save(value)) navigate(`${base}/rencana/${value.id}`); }} /> : <DraftEditor key={`${plan.id}:${plan.step}`} plan={plan} onSave={(value) => { const ok = save(value); if (ok && plan.example) navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Draft tersimpan di perangkat ini.' } }); return ok; }} />}
          </>}
          {!plan.example && <DeletePlan plan={plan} fromAccount={account !== null} onDelete={() => deleteDraft(plan)} />}
        </> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih rencana lain dari daftar usahamu." /><Link className="fh-primary" to={`${base}/rencana`}>Lihat rencana<Icon name="arrow" /></Link></> : <>
          <div className={isDashboard ? 'fh-title-row is-dashboard' : 'fh-title-row'}><PageHeading title={isExamples ? 'Contoh rencana' : isList ? 'Rencana usaha' : 'Laporan'} description={isExamples ? 'Lihat contoh draft dan gambaran hasil sebelum membuat rencana sendiri.' : isList ? 'Lanjutkan draft atau buka hasil simulasi.' : undefined} />
            {localPlans.length > 0 && <div className="fh-page-actions">
              {isList && localPlans.length > 1 && <Link className="fh-secondary fh-compare-link" to={`${base}/bandingkan`}><Icon name="compare" />Bandingkan usaha</Link>}
            </div>}
          </div>
          {!isExamples && localPlans.length === 0 ? <EmptyHome /> : !isList && !isExamples ? <Suspense fallback={<p role="status">Menyiapkan ringkasan\u2026</p>}><PlanDashboard plans={localPlans} recentId={recentId} /></Suspense> : <>
            <div className="fh-filters" role="group" aria-label="Filter rencana">{[['all', 'Semua'], ['draft', 'Draft'], ['simulated', 'Sudah disimulasikan']].map(([value, label]) => <button key={value} data-status={value} aria-pressed={filter === value} onClick={() => setFilter(value!)}>{label}<span className="fh-count">{all.filter((p) => value === 'all' || p.status === value).length}</span></button>)}</div>
            <div className="fh-plan-list">{all.filter((p) => filter === 'all' || p.status === filter).map((p) => <PlanRow key={p.id} plan={p} fromAccount={account !== null} onDelete={() => deleteDraft(p, `${base}/rencana`)} />)}</div>{all.filter((p) => filter === 'all' || p.status === filter).length === 0 && <p className="fh-notice">Belum ada rencana dengan status ini. Pilih filter Semua untuk melihat draftmu.</p>}
          </>}
        </>}
      </main>
      {locationStep && <button type="button" className="fh-panel-handle" aria-controls="home-main" aria-expanded={!panelHidden}
        aria-label={panelHidden ? 'Tampilkan panel rencana' : 'Sembunyikan panel rencana'} title={panelHidden ? 'Tampilkan panel' : 'Sembunyikan panel'}
        onClick={() => setPanelHidden((value) => !value)}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
      </button>}
      </div>
    </div>
    {mapWorkspace && !locationStep && <dialog ref={leaveDialog} className="fh-delete-dialog" aria-labelledby="leave-title" aria-describedby="leave-description" onClick={(event) => { if (event.target === leaveDialog.current) leaveDialog.current?.close(); }}>
      <h2 id="leave-title">Tetap ubah lokasi?</h2>
      <p id="leave-description">Isian di halaman ini belum disimpan dan akan hilang.</p>
      <div className="fh-delete-buttons">
        <button type="button" className="fh-secondary" autoFocus onClick={() => leaveDialog.current?.close()}>Tetap di sini</button>
        <button type="button" className="fh-primary" onClick={() => { leaveDialog.current?.close(); goToLocation(); }}>Ubah lokasi</button>
      </div>
    </dialog>}
    {!isNew && !showEditor && <nav className="fh-nav" aria-label="Navigasi utama"><div><NavLink to={base} end><Icon name="chart" />Laporan</NavLink><NavLink to={`${base}/rencana`}><Icon name="plans" />Rencana</NavLink><NavLink to={`${base}/akun`}><Icon name="user" />Akun</NavLink></div></nav>}
    {ringStep && resultDock && dock && createPortal(<RingDock data={dock} base={base + '/rencana/' + (plan?.id ?? '')} />, resultDock)}
  </div></DockProvider>;
}

/** Nothing planned yet: one picture, one sentence of what happens next, and the two ways forward side by side. */
function EmptyHome() {
  return <section className="fh-empty">
    <EmptyIllustration />
    <h2>Belum ada rencana usaha</h2>
    <p>Buat rencana usaha pertamamu untuk mengetahui kebutuhan modal, potensi keuntungan, dan perkiraan waktu balik modal.</p>
    <div className="fh-empty-actions">
      <Link className="fh-primary" to={`${base}/baru`}>Buat rencana usaha<Icon name="plus" /></Link>
      <Link className="fh-secondary fh-example-link" to={`${base}/contoh`}>Lihat contoh<Icon name="arrow" /></Link>
    </div>
  </section>;
}
function Back() { return <Link className="fh-back" to={`${base}/rencana`}><Icon name="back" />Rencana usaha</Link>; }
function PageHeading({ title, description }: { title: React.ReactNode; description?: string }) { return <div className="fh-heading"><h1>{title}</h1>{description && <p>{description}</p>}</div>; }
function Badge({ plan }: { plan: Plan }) { return <div className="fh-badges"><span className={`fh-badge ${plan.status === 'draft' ? 'is-draft' : ''}`}>{plan.status === 'draft' ? 'Draft' : 'Sudah disimulasikan'}</span>{plan.example && <span className="fh-example">Contoh</span>}</div>; }
/** The row opens the plan; the bin beside the arrow deletes it, after a confirmation. They are siblings, because a button must not sit inside a link. */
/** One saved plan: what it is, where it is, how far it got, and one clear next action. */
function PlanRow({ plan, fromAccount, onDelete }: { plan: Plan; fromAccount: boolean; onDelete: () => boolean }) {
  const draft = plan.status === 'draft';
  return <div className="fh-plan-row">
    <Link className="fh-plan-link" to={`${base}/rencana/${plan.id}`}>
      <span className={`fh-plan-tile${draft ? ' is-draft' : ''}`} aria-hidden="true"><Icon name={draft ? 'plans' : 'chart'} /></span>
      <div className="fh-plan-main">
        <div className="fh-plan-title"><h3>{plan.name}</h3><Badge plan={plan} /></div>
        <p className="fh-plan-kind">{plan.category || 'Jenis usaha belum dipilih'}</p>
        <p className="fh-plan-place"><Icon name="pin" /><span>{plan.location || 'Lokasi belum diisi'}</span></p>
      </div>
      <div className="fh-plan-next">
        {draft && <><span className="fh-plan-step">{plan.step - 1} dari 6 langkah selesai</span><progress value={plan.step - 1} max={6} aria-label="Kemajuan rencana" /></>}
        <span className={`fh-row-action${draft ? ' is-draft' : ''}`}>{draft ? `Lanjutkan · ${steps[plan.step - 1]}` : 'Lihat ringkasan hasil'}<Icon name="arrow" /></span>
      </div>
    </Link>
    {!plan.example && <DeletePlan compact plan={plan} fromAccount={fromAccount} onDelete={onDelete} />}
  </div>;
}

/** A bin for deleting, as opposed to the cross used for cancelling a plan in progress. */
function TrashIcon() {
  return <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M6 9l1 10a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-10M10 11v6m4-6v6" />
    <g className="fh-trash-lid"><path d="M4 7h16M9 7V4.5h6V7" /></g>
  </svg>;
}

/** A circle with a cross: the action cancels the plan, so it is drawn as "cancel" and not as a bin. */
function CancelIcon() {
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <circle cx="12" cy="12" r="9" /><path d="m9 9 6 6M15 9l-6 6" />
  </svg>;
}

/** `compact`: just a bin icon for a plan list row, worded as deleting. Otherwise the wide "Batalkan rencana" button inside a step. */
function DeletePlan({ plan, fromAccount, onDelete, compact = false }: { plan: Plan; fromAccount: boolean; onDelete: () => boolean; compact?: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const open = () => { setFailed(false); dialog.current?.showModal(); };
  return <div className={compact ? 'fh-row-tools' : 'fh-delete-action'}>
    {compact
      ? <button type="button" className="fh-row-delete" onClick={open} aria-label={`Hapus rencana ${plan.name}`} title="Hapus rencana"><TrashIcon /></button>
      : <button type="button" className="fh-delete-link" onClick={open}><CancelIcon />Batalkan rencana</button>}
    <dialog ref={dialog} className="fh-delete-dialog" aria-labelledby="delete-draft-title" aria-describedby="delete-draft-description" onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <h2 id="delete-draft-title">{compact ? 'Hapus rencana ini?' : 'Batalkan rencana ini?'}</h2>
      <p id="delete-draft-description">Rencana <strong>“{plan.name}”</strong> beserta seluruh data yang telah kamu isi akan dihapus secara permanen.{fromAccount && ' Penghapusan ikut tersinkron ke perangkat lain.'}</p>
      {failed && <p className="fh-notice" role="alert">Rencana belum bisa {compact ? 'dihapus' : 'dibatalkan'}. Penyimpanan perangkat tidak tersedia. Izinkan penyimpanan browser, lalu coba lagi.</p>}
      <div className="fh-delete-buttons">
        <button type="button" className="fh-secondary" autoFocus onClick={() => dialog.current?.close()}>{compact ? 'Batal' : 'Kembali ke rencana'}</button>
        <button type="button" className="fh-primary" onClick={() => { if (!onDelete()) setFailed(true); }}>{compact ? 'Hapus rencana' : 'Ya, batalkan rencana'}</button>
      </div>
    </dialog>
  </div>;
}

function FirstPlanForm({ plan, feedback, onContinue, onSkip, onPreview, onEditing }: {
  plan?: Plan;
  onEditing?: (editing: boolean) => void;
  onPreview?: (preview: { name: string; category: string }) => void;
  feedback?: React.ReactNode;
  onContinue: (plan: Plan) => void;
  onSkip?: (plan: Plan | null) => void;
}) {
  const [name, setName] = useState(plan?.name ?? '');
  const [businessType, setBusinessType] = useState<string>(plan?.businessType ?? '');
  const [id] = useState(() => plan?.id ?? crypto.randomUUID());
  const [attempted, setAttempted] = useState(false);
  const [warnings, setWarnings] = useState<string[]>([]);
  const nameInput = useRef<HTMLInputElement>(null);
  const typeInput = useRef<HTMLButtonElement>(null);
  const nameValue = name.trim();
  const previewCategory = CATEGORY_OPTIONS.find((option) => option.value === businessType)?.label ?? '';
  useEffect(() => { onPreview?.({ name: nameValue, category: previewCategory }); }, [nameValue, previewCategory]);
  const type = CATEGORY_OPTIONS.find((option) => option.value === businessType)?.value;
  const hasInput = Boolean(nameValue || type);
  const missingName = attempted && !nameValue;
  const missingType = attempted && !type;

  function draft(step: 1 | 2): Plan {
    const previous = plan && plan.businessType !== type ? invalidateLocationSignal(plan) : plan;
    return {
      ...previous,
      id,
      name: nameValue || 'Rencana usaha',
      category: type ? categoryLabel(type) : '',
      businessType: type,
      location: plan?.location ?? '',
      status: 'draft',
      step: Math.max(plan?.step ?? 1, step),
    };
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!nameValue || !type) {
      setAttempted(true);
      setWarnings([...(nameValue ? [] : ['Belum mengisi nama usaha']), ...(type ? [] : ['Belum memilih jenis usaha'])]);
      refuse(event.currentTarget, (nameValue ? typeInput : nameInput).current);
      return;
    }
    onContinue(draft(2));
  }
  return <form className="fh-form fh-identity-form" noValidate onSubmit={submit}>
    <div className="fh-identity-field">
      <label htmlFor="business-name">Nama usaha</label>
      <input id="business-name" ref={nameInput} onFocus={() => onEditing?.(true)} onBlur={() => onEditing?.(false)} required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Misalnya, Kedai Kopi Pagi" autoComplete="off" aria-invalid={missingName || undefined} aria-describedby={missingName ? 'business-name-error' : undefined} />
      {missingName && <p className="fh-field-error" id="business-name-error" role="alert">Isi nama usaha terlebih dahulu.</p>}
    </div>
    <div className="fh-identity-field">
      <label htmlFor="business-category">Jenis usaha</label>
      <Select id="business-category" buttonRef={typeInput} value={businessType} options={CATEGORY_OPTIONS} onChange={setBusinessType} placeholder="Pilih jenis usaha" invalid={missingType} describedBy={missingType ? 'business-category-error' : undefined} />
      {missingType && <p className="fh-field-error" id="business-category-error" role="alert">Pilih salah satu jenis usaha.</p>}
    </div>
    {feedback}
    <Toast duration={FORM_TOAST_MS} messages={warnings} onClose={() => setWarnings([])} />
    <div className="fh-identity-actions">
      <button className="fh-primary" type="submit">Lanjut pilih lokasi<Icon name="arrow" /></button>
      {onSkip && <div className="fh-skip-row">
        <button className="fh-skip" type="button" onClick={() => onSkip(hasInput ? draft(1) : null)}>Nanti saja</button>
      </div>}
    </div>
  </form>;
}

function DraftEditor({ plan, onSave }: { plan?: Plan; onSave: (plan: Plan) => boolean }) {
  const [name, setName] = useState(plan?.name ?? '');
  const [businessType, setBusinessType] = useState<string>(plan?.businessType ?? '');
  const [location, setLocation] = useState(plan?.location ?? '');
  const [rent, setRent] = useState(String(plan?.rent ?? ''));
  const [operating, setOperating] = useState(String(plan?.operating ?? ''));
  const [saved, setSaved] = useState(false);
  function submit(event: FormEvent) {
    event.preventDefault();
    if (!name.trim()) {
      const input = event.currentTarget.querySelector('input');
      input?.setCustomValidity('Isi nama usaha terlebih dahulu.');
      input?.reportValidity();
      return;
    }
    const ok = onSave({ ...plan, id: plan?.example ? crypto.randomUUID() : plan?.id ?? crypto.randomUUID(), example: false, name: name.trim(), category: CATEGORY_OPTIONS.find((o) => o.value === businessType)?.label ?? plan?.category ?? '', businessType: CATEGORY_OPTIONS.find((o) => o.value === businessType)?.value, location: location.trim(), locationConfirmed: location.trim() === plan?.location && plan?.locationConfirmed === true, status: 'draft', step: plan?.step ?? 1, rent: Number(rent), operating: Number(operating) });
    setSaved(ok);
  }
  return <form className="fh-form" onSubmit={submit} onChange={() => setSaved(false)}>
    {plan?.example && <p className="fh-notice">Ini draft contoh. Saat disimpan, Lokavest membuat salinan draft di perangkatmu.</p>}
    <label>Nama usaha<input required maxLength={80} value={name} onChange={(e) => { e.target.setCustomValidity(''); setName(e.target.value); }} placeholder="Misalnya, Kedai Kopi Pagi" /></label>
    <div className="fh-select-field"><span id="business-category-label" className="fh-control-label">Jenis usaha</span><Select labelledBy="business-category-label" value={businessType} options={CATEGORY_OPTIONS} onChange={setBusinessType} placeholder="Pilih jenis usaha" /></div>
    <label>Lokasi usaha<input maxLength={160} value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Kecamatan atau alamat usaha" /><span>{plan?.example ? 'Simpan salinan draft untuk menentukan titik di peta.' : 'Untuk menyesuaikan titik di peta, pilih Ubah lokasi usaha di atas.'}</span></label>
    {plan && plan.step >= 4 && !plan.costs && <fieldset><legend>Biaya operasional per bulan</legend><label>Sewa tempat (Rp)<input type="number" min="0" max="1000000000000" step="1" value={rent} onChange={(e) => setRent(e.target.value)} placeholder="0" /></label><label>Biaya tetap lainnya (Rp)<input type="number" min="0" max="1000000000000" step="1" value={operating} onChange={(e) => setOperating(e.target.value)} placeholder="0" /></label><p className="fh-cost-total">Total biaya tetap <strong>{money(Number(rent) + Number(operating))}/bulan</strong></p></fieldset>}
    <button className="fh-primary" type="submit">{saved ? 'Simpan perubahan lagi' : 'Simpan draft'}<Icon name="arrow" /></button>
    <p className="fh-caption">Simpan draft untuk melanjutkan rencana ini kapan saja.</p>
  </form>;
}

function Results({ plan, onEdit }: { plan: Plan; onEdit: () => void }) {
  const saved = useMemo(() => savedResult(plan), [plan]);
  const base = `${'/beranda'}/rencana/${plan.id}`;
  return <div className="fh-results">
    {saved ? <>
      <p className="fh-notice">Hasil di bawah dihitung dari isian yang kamu simpan ({saved.horizon} bulan). Ini estimasi, bukan jaminan hasil usaha.</p>
      <MetricCards result={saved.result} horizon={saved.horizon} />
      <Link className="fh-primary" to={`${base}/simulasi`}>Buka simulasi lengkap<Icon name="arrow" /></Link>
    </> : <p className="fh-notice">{plan.example ? 'Ini rencana contoh untuk mengenalkan tampilan. Belum ada angka hasil; buat rencanamu sendiri untuk melihat hasil yang dihitung.' : 'Hasil belum bisa ditampilkan karena simulasi belum disimpan atau asumsi sudah berubah.'}</p>}
    {!plan.example && !saved && <Link className="fh-primary" to={`${base}/simulasi`}>Jalankan simulasi<Icon name="arrow" /></Link>}
    {saved && <Link className="fh-secondary" to={'/beranda/bandingkan?rencana=' + encodeURIComponent(plan.id)}>Bandingkan usaha<Icon name="arrow" /></Link>}
    <button className="fh-secondary" type="button" onClick={onEdit}>Salin untuk ubah lokasi atau asumsi<Icon name="plus" /></button>
  </div>;
}
