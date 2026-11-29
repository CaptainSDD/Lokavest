import { lazy, Suspense, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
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
import { CATEGORY_OPTIONS, categoryLabel } from './finance-plan';
import { Logo } from '../site/Logo';
import './home.css';
import './workspace.css';
import foxMascot from './fox-mascot.png';

const base = '/beranda';
const LocationFinanceComparison = lazy(() => import('./LocationFinanceComparison').then(({ LocationFinanceComparison }) => ({ default: LocationFinanceComparison })));
const PlanDashboard = lazy(() => import('./PlanDashboard').then(({ PlanDashboard }) => ({ default: PlanDashboard })));
const LocationMap = lazy(() => import('./LocationMap'));
const steps = ['Identitas usaha', 'Lokasi usaha', 'Perkiraan penjualan', 'Biaya usaha', 'Modal dan pinjaman', 'Tinjau asumsi'];
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

function Icon({ name }: { name: 'home' | 'plans' | 'user' | 'arrow' | 'back' | 'plus' | 'pin' | 'compare' }) {
  const paths = {
    home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    plans: 'M8 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-3M8 2h8v4H8ZM8 11h8M8 16h5',
    user: 'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    arrow: 'M4 12h16m-6-6 6 6-6 6', back: 'M20 12H4m6-6-6 6 6 6', plus: 'M12 5v14M5 12h14',
    pin: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
    compare: 'M5 20V12m7 8V4m7 16v-5M3 20h18',
  };
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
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
  device: 'Tersimpan di perangkat ini',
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
  const [filter, setFilter] = useState('all');
  const [mapDock, setMapDock] = useState<HTMLDivElement | null>(null);
  const [handoffFailed, setHandoffFailed] = useState(false);
  const [handoffAttempts, setHandoffAttempts] = useState(0);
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
  const mapWorkspace = Boolean(plan && showEditor && step !== 'simulasi');
  const resultWorkspace = step === 'simulasi';
  const showRail = !isNew && !showEditor;
  const isDashboard = location.pathname === base;
  const activePlan = localPlans.find((item) => item.id === recentId) ?? localPlans[0];
  const locationRoute = activePlan?.businessType ? `${base}/rencana/${activePlan.id}/lokasi` : `${base}/baru`;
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

  useEffect(() => {
    if (guest || handoffId || !id || !plan || plan.example) return;
    setRecentId(id);
    try { localStorage.setItem(storageKey + ':recent', id); } catch { /* Reading remains available. */ }
  }, [guest, handoffId, id, plan?.id, plan?.example, storageKey]);

  useEffect(() => {
    document.title = (plan?.name ?? (isAccount ? 'Akun' : isList ? 'Rencana usaha' : isNew ? 'Rencana baru' : isCompare ? 'Bandingkan lokasi' : 'Beranda')) + ' — Lokavest';
  }, [plan?.name, isAccount, isList, isNew, isCompare]);

  useEffect(() => {
    setNotice(typeof location.state?.notice === 'string' ? location.state.notice : '');
    mainRef.current?.focus({ preventScroll: true });
    mainRef.current?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  }, [location.pathname, location.state]);

  function deleteDraft(value: Plan) {
    if (value.example || !localPlans.some((item) => item.id === value.id)) return false;
    if (!repository.remove(value.id)) { setNotice('Rencana belum terhapus. Periksa penyimpanan browser.'); return false; }
    if (recentId === value.id) {
      setRecentId(null);
      try { localStorage.removeItem(`${storageKey}:recent`); } catch { /* Home falls back to the remaining plans. */ }
    }
    navigate(base, { replace: true, state: { notice: `Rencana “${value.name}” sudah dihapus dari perangkat ini.` } });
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

  const workspaceStyle = mapWorkspace ? (step === 'lokasi' ? 'is-map-workspace is-location-workspace' : 'is-map-workspace is-form-workspace')
    : resultWorkspace ? 'is-result-workspace' : showRail ? 'is-desk-workspace' : 'is-entry-workspace';
  const syncStatus = <p className="fh-preview" role="status">{planStatus[repository.status]}{repository.status === 'pending' && <> <button type="button" onClick={repository.retry}>Coba lagi</button></>}</p>;
  const saveIssue = repository.issue && <p role="alert" className="fh-notice">{repository.issue}</p>;
  return <div className={`lokavest-home ${workspaceStyle}`}>
    <a className="fh-skip-link" href="#home-main">Lompat ke isian</a>
    {showRail && <aside className="fh-rail">
      <Link to={base} className="fh-rail-brand" aria-label="Lokavest, beranda"><Logo size={30} /></Link>
      <nav aria-label="Ruang kerja">
        <NavLink to={base} end><Icon name="home" />Beranda</NavLink>
        <Link to={locationRoute}><Icon name="pin" />Analisis lokasi</Link>
        <NavLink to={`${base}/rencana`} end><Icon name="plans" />Rencana usaha</NavLink>
        <NavLink to={`${base}/bandingkan`}><Icon name="compare" />Bandingkan lokasi</NavLink>
      </nav>
      <NavLink className="fh-rail-account" to={`${base}/akun`}><Icon name="user" />Akun</NavLink>
    </aside>}
    <div className="fh-shell">
      <header className="fh-header">{guest ? <Link to="/" className="fh-brand" aria-label="Lokavest, beranda"><Logo /></Link> : isNew ? <span className="fh-brand"><Logo /></span> : <>
        <Link to={base} className="fh-brand" aria-label="Lokavest, beranda"><Logo /></Link>
        <Link to={`${base}/akun`} className="fh-account" aria-label="Buka akun"><Icon name="user" /></Link>
      </>}</header>
      {mapWorkspace && plan && <>
        <div ref={setMapDock} className="fh-map-canvas">
          {step !== 'lokasi' && <Suspense fallback={<p className="fl-map-loading" role="status">Menyiapkan peta…</p>}><LocationMap point={plan.coordinates ?? null} thumbnail /></Suspense>}
        </div>
        <aside className="fh-map-context" aria-label="Lokasi rencana">
          <span>Lokasi usaha</span>
          <strong>{plan.location || 'Titik belum disimpan'}</strong>
          {plan.coordinates && <span className="fh-map-coordinates">{plan.coordinates.lat.toFixed(5)}, {plan.coordinates.lng.toFixed(5)}</span>}
          <p>{plan.category || 'Jenis usaha belum dipilih'}</p>
          {step !== 'lokasi' && <Link to={`${base}/rencana/${plan.id}/lokasi`}>Ubah titik lokasi</Link>}
        </aside>
      </>}
      <main ref={mainRef} id="home-main" tabIndex={-1} className={mapWorkspace ? 'fh-work-panel fl-page' : stepIsValid ? 'fl-page' : isAccount || isNew || id ? 'fh-detail' : undefined}>
        {!isNew && <>{!guest && syncStatus}{saveIssue}</>}
        {notice && <p className="fh-notice" role="status">{notice}</p>}
        {id && !plan && repository.status === 'syncing' ? <p role="status">Memuat rencana akun…</p> : isCompare ? <Suspense fallback={<p role="status">Menyiapkan perbandingan...</p>}>
          <LocationFinanceComparison plans={localPlans} preferredId={new URLSearchParams(location.search).get('rencana')} />
        </Suspense> : showEditor ? plan && !plan.example ? (
          isIdentity ? <>
            <PageHeading title="Identitas usaha" description="Ubah nama dan jenis usaha." />
            <FirstPlanForm key={plan.id} plan={plan} onContinue={(value) => {
              if (save(value)) navigate(base + '/rencana/' + value.id + (value.businessType === plan.businessType ? '/tinjau' : '/lokasi'));
            }} />
          </> : stepIsValid && <PlanWizard step={step} plan={plan} onSave={save} mapDock={mapDock}
            onSignal={(patch) => repository.update(plan.id, patch)}
            onRequireSignIn={guest ? () => navigate(`/login?rencana=${plan.id}`) : undefined}
            guestIdentityPath={guest ? `${newPlanEntry}?rencana=${plan.id}` : undefined}
            actions={guest || step === 'tinjau' || step === 'simulasi' ? null : <DeletePlan plan={plan} fromAccount={account !== null} onDelete={() => deleteDraft(plan)} />} />
        ) : <>{guest ? <Link className="fh-back" to={newPlanEntry}>Mulai rencana usaha</Link> : <Back />}<PageHeading title="Rencana tidak ditemukan." description={guest ? 'Mulai rencana baru di tab ini.' : 'Pilih rencana yang tersimpan.'} /></> : isAccount ? <>
          <PageHeading title="Akunmu" description="Tempatmu mengelola akses Lokavest." />
          <section className="fh-panel"><h2>{account ? 'Sudah masuk' : 'Pratinjau lokal'}</h2><p>{account?.email ?? 'Penyimpanan tersedia di perangkat ini.'}</p>
            {account && <button className="fh-primary" onClick={() => void signOutUser().then(() => navigate('/login', { replace: true })).catch(() => setNotice('Belum berhasil keluar. Periksa koneksi lalu coba lagi.'))}>Keluar dari akun<Icon name="arrow" /></button>}
          </section>
        </> : isNew ? <>
          <section className="fh-first-plan" aria-labelledby="first-plan-title">
            <div className="fh-first-plan-heading">
              <h1 id="first-plan-title">Rencana usaha baru</h1>
              <img className="fh-mascot" src={foxMascot} width="640" height="570" alt="" />
            </div>
            <p className="fh-step-label" id="first-plan-step">Langkah 1 dari 6 · Identitas usaha</p>
            <progress value={1} max={6} aria-labelledby="first-plan-step" />
            <FirstPlanForm
              key={guestDraft?.id}
              plan={guestDraft}
              feedback={<>{saveIssue}{repository.status === 'pending' && syncStatus}</>}
              onContinue={(value) => {
                if (!save(value)) return;
                if (guest) navigate(planEntryLocation(value.id));
                else navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Identitas usaha tersimpan. Lengkapi lokasi usahamu.' } });
              }}
              onSkip={guest ? undefined : (value) => {
                if (value && !save(value)) return;
                navigate(base, { state: value ? { notice: 'Isianmu tersimpan sebagai draf. Lanjutkan kapan saja.' } : null });
              }}
            />
          </section>
        </> : id ? plan ? plan.step === 6 && !plan.example && plan.status !== 'simulated' ? <Navigate to={`${base}/rencana/${plan.id}/tinjau`} replace /> : plan.step === 5 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/modal`} replace /> : plan.step === 4 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/biaya`} replace /> : plan.step === 3 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/penjualan`} replace /> : plan.step === 2 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/lokasi`} replace /> : <>
          <Back />
          <PlanSky />
          <div className="fh-detail-heading"><Badge plan={plan} /><h1>{plan.name}</h1><p className="fh-location"><Icon name="pin" />{plan.location || 'Lokasi belum diisi'}</p></div>
          {!plan.example && <DeletePlan plan={plan} fromAccount={account !== null} onDelete={() => deleteDraft(plan)} />}
          <div className="fh-edit-row"><div className="fh-edit-links">
            {!plan.example && plan.step > 2 && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/lokasi`}>Ubah lokasi usaha<Icon name="pin" /></Link>}
            {!plan.example && plan.locationConfirmed && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/penjualan`}>Ubah perkiraan penjualan<Icon name="arrow" /></Link>}
            {!plan.example && plan.sales && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/biaya`}>Ubah biaya usaha<Icon name="arrow" /></Link>}
            {!plan.example && plan.costs && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/modal`}>Ubah modal dan pinjaman<Icon name="arrow" /></Link>}
          </div><PlanScene name={plan.name} /></div>
          {plan.status === 'simulated' ? <Results plan={plan} onEdit={() => { const draft = { ...plan, id: crypto.randomUUID(), name: `${plan.name} — salinan`, status: 'draft' as const, step: 3, example: false }; if (save(draft)) navigate(`${base}/rencana/${draft.id}/lokasi`, { state: { notice: 'Salinan draft tersimpan di perangkat ini.' } }); }} /> : <>
            <section className="fh-progress"><div><span>Langkah {plan.step} dari 6</span><strong>{steps[plan.step - 1]}</strong></div><progress value={plan.step} max="6" aria-label="Kemajuan rencana" /><p>Lengkapi sedikit demi sedikit. Kamu bisa menyimpan draft kapan saja.</p></section>
            {plan.step === 1 ? <FirstPlanForm key={plan.id} plan={plan} onContinue={(value) => { if (save(value)) navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Identitas usaha tersimpan. Lengkapi lokasi usahamu.' } }); }} /> : <DraftEditor key={`${plan.id}:${plan.step}`} plan={plan} onSave={(value) => { const ok = save(value); if (ok && plan.example) navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Draft tersimpan di perangkat ini.' } }); return ok; }} />}
          </>}
        </> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih rencana lain dari daftar usahamu." /><Link className="fh-primary" to={`${base}/rencana`}>Lihat rencana<Icon name="arrow" /></Link></> : <>
          <div className="fh-title-row"><PageHeading title={isExamples ? 'Contoh rencana' : isList ? 'Rencana usaha' : name ? `Halo, ${name}` : 'Beranda'} description={isExamples ? 'Lihat contoh draft dan gambaran hasil sebelum membuat rencana sendiri.' : isList ? 'Lanjutkan draft atau buka hasil simulasi.' : 'Ringkasan rencana usahamu.'} />
            {localPlans.length > 0 && <div className="fh-page-actions">
              {isDashboard && activePlan?.status === 'simulated' && <Link className="fh-secondary" to={`${base}/rencana/${activePlan.id}/simulasi`}>Buka analisis</Link>}
              {isList && localPlans.length > 1 && <Link className="fh-secondary" to={`${base}/bandingkan`}>Bandingkan lokasi</Link>}
              <Link className="fh-primary" to={`${base}/baru`}><Icon name="plus" /><span>Buat rencana usaha</span></Link>
            </div>}
          </div>
          {!isExamples && localPlans.length === 0 ? <EmptyHome /> : !isList && !isExamples ? <Suspense fallback={<p role="status">Menyiapkan ringkasan\u2026</p>}><PlanDashboard plans={localPlans} recentId={recentId} /></Suspense> : <>
            <div className="fh-filters" role="group" aria-label="Filter rencana">{[['all', 'Semua'], ['draft', 'Draft'], ['simulated', 'Sudah disimulasikan']].map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value!)}>{label}</button>)}</div>
            <div className="fh-plan-list">{all.filter((p) => filter === 'all' || p.status === filter).map((p) => <PlanRow key={p.id} plan={p} />)}</div>{all.filter((p) => filter === 'all' || p.status === filter).length === 0 && <p className="fh-notice">Belum ada rencana dengan status ini. Pilih filter Semua untuk melihat draftmu.</p>}
          </>}
        </>}
      </main>
    </div>
    {!isNew && !showEditor && <nav className="fh-nav" aria-label="Navigasi utama"><div><NavLink to={base} end><Icon name="home" />Beranda</NavLink><NavLink to={`${base}/rencana`}><Icon name="plans" />Rencana</NavLink><NavLink to={`${base}/akun`}><Icon name="user" />Akun</NavLink></div></nav>}
  </div>;
}

function EmptyHome() { return <section className="fh-empty"><img className="fh-mascot" src={foxMascot} width="640" height="570" alt="" /><h2>Belum ada rencana usaha</h2><p>Tentukan lokasi dan susun asumsi keuangan untuk simulasi pertamamu.</p><Link className="fh-primary" to={`${base}/baru`}>Buat rencana usaha<Icon name="plus" /></Link><Link className="fh-example-link" to={`${base}/contoh`}>Lihat contoh<Icon name="arrow" /></Link></section>; }
function Back() { return <Link className="fh-back" to={`${base}/rencana`}><Icon name="back" />Rencana usaha</Link>; }
function PageHeading({ title, description }: { title: React.ReactNode; description: string }) { return <div className="fh-heading"><h1>{title}</h1><p>{description}</p></div>; }
function Badge({ plan }: { plan: Plan }) { return <div className="fh-badges"><span className={`fh-badge ${plan.status === 'draft' ? 'is-draft' : ''}`}>{plan.status === 'draft' ? 'Draft' : 'Sudah disimulasikan'}</span>{plan.example && <span className="fh-example">Contoh</span>}</div>; }
function PlanRow({ plan }: { plan: Plan }) { return <Link className="fh-plan-row" to={`${base}/rencana/${plan.id}`}><div><Badge plan={plan} /><h3>{plan.name}</h3><p>{plan.location || 'Lokasi belum diisi'}</p><span className="fh-row-action">{plan.status === 'draft' ? `Lanjutkan · ${steps[plan.step - 1]}` : 'Lihat ringkasan hasil'}</span></div><Icon name="arrow" /></Link>; }

function DeletePlan({ plan, fromAccount, onDelete }: { plan: Plan; fromAccount: boolean; onDelete: () => boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  return <div className="fh-delete-action">
    <button type="button" className="fh-delete-link" onClick={() => { setFailed(false); dialog.current?.showModal(); }}>Hapus rencana</button>
    <dialog ref={dialog} className="fh-delete-dialog" aria-labelledby="delete-draft-title" aria-describedby="delete-draft-description" onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <h2 id="delete-draft-title">Hapus rencana ini?</h2>
      <p id="delete-draft-description">Rencana <strong>“{plan.name}”</strong> akan dihapus {fromAccount ? 'dari akun dan perangkat yang tersinkron' : 'dari perangkat ini'}. Tindakan ini tidak bisa dibatalkan.</p>
      {failed && <p className="fh-notice" role="alert">Draft belum terhapus. Penyimpanan perangkat tidak tersedia. Izinkan penyimpanan browser, lalu coba lagi.</p>}
      <div className="fh-delete-buttons">
        <button type="button" className="fh-secondary" autoFocus onClick={() => dialog.current?.close()}>Batal</button>
        <button type="button" className="fh-primary" onClick={() => { if (!onDelete()) setFailed(true); }}>Hapus rencana</button>
      </div>
    </dialog>
  </div>;
}

function FirstPlanForm({ plan, feedback, onContinue, onSkip }: {
  plan?: Plan;
  feedback?: React.ReactNode;
  onContinue: (plan: Plan) => void;
  onSkip?: (plan: Plan | null) => void;
}) {
  const [name, setName] = useState(plan?.name ?? '');
  const [businessType, setBusinessType] = useState<string>(plan?.businessType ?? '');
  const [id] = useState(() => plan?.id ?? crypto.randomUUID());
  const [attempted, setAttempted] = useState(false);
  const nameInput = useRef<HTMLInputElement>(null);
  const typeInput = useRef<HTMLSelectElement>(null);
  const nameValue = name.trim();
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
      (nameValue ? typeInput : nameInput).current?.focus();
      return;
    }
    onContinue(draft(2));
  }
  return <form className="fh-form fh-identity-form" noValidate onSubmit={submit}>
    <div className="fh-identity-field">
      <label htmlFor="business-name">Nama usaha</label>
      <input id="business-name" ref={nameInput} required maxLength={80} value={name} onChange={(event) => setName(event.target.value)} placeholder="Misalnya, Kedai Kopi Pagi" autoComplete="off" aria-invalid={missingName || undefined} aria-describedby={missingName ? 'business-name-error business-name-help' : 'business-name-help'} />
      {missingName && <p className="fh-field-error" id="business-name-error" role="alert">Isi nama usaha terlebih dahulu.</p>}
      <p className="fh-field-help" id="business-name-help">Boleh pakai nama sementara.</p>
    </div>
    <div className="fh-identity-field">
      <label htmlFor="business-category">Jenis usaha</label>
      <select id="business-category" ref={typeInput} required value={businessType} onChange={(event) => setBusinessType(event.target.value)} aria-invalid={missingType || undefined} aria-describedby={missingType ? 'business-category-error' : undefined}>
        <option value="" disabled>Pilih jenis usaha</option>
        {CATEGORY_OPTIONS.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      {missingType && <p className="fh-field-error" id="business-category-error" role="alert">Pilih salah satu jenis usaha.</p>}
    </div>
    {feedback}
    <div className="fh-identity-actions">
      <button className="fh-primary" type="submit">{plan && plan.step > 1 ? 'Simpan identitas' : 'Lanjut pilih lokasi'}<Icon name="arrow" /></button>
      {onSkip && <div className="fh-skip-row">
        <button className="fh-skip" type="button" aria-describedby={hasInput ? 'first-plan-skip-help' : undefined} onClick={() => onSkip(hasInput ? draft(1) : null)}>Nanti saja</button>
        {hasInput && <p className="fh-field-help" id="first-plan-skip-help">Isianmu akan disimpan sebagai draf.</p>}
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
    <label><span id="business-category-label" className="fh-control-label">Jenis usaha</span><select aria-labelledby="business-category-label" value={businessType} onChange={(e) => setBusinessType(e.target.value)}><option value="" disabled>Pilih jenis usaha</option>{CATEGORY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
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
      <p className="fh-notice">Hasil di bawah dihitung dari asumsi yang kamu simpan ({saved.horizon} bulan). Ini estimasi berdasarkan asumsi, bukan jaminan hasil usaha.</p>
      <MetricCards result={saved.result} horizon={saved.horizon} />
      <Link className="fh-primary" to={`${base}/simulasi`}>Buka simulasi lengkap<Icon name="arrow" /></Link>
    </> : <p className="fh-notice">{plan.example ? 'Ini rencana contoh untuk mengenalkan tampilan. Belum ada angka hasil; buat rencanamu sendiri untuk melihat hasil yang dihitung.' : 'Hasil belum bisa ditampilkan karena simulasi belum disimpan atau asumsi sudah berubah.'}</p>}
    {!plan.example && !saved && <Link className="fh-primary" to={`${base}/simulasi`}>Jalankan simulasi<Icon name="arrow" /></Link>}
    {saved && <Link className="fh-secondary" to={'/beranda/bandingkan?rencana=' + encodeURIComponent(plan.id)}>Bandingkan lokasi<Icon name="arrow" /></Link>}
    <button className="fh-secondary" type="button" onClick={onEdit}>Salin untuk ubah lokasi atau asumsi<Icon name="plus" /></button>
  </div>;
}
