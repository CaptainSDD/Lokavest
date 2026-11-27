import { lazy, Suspense, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, NavLink, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { signOutUser } from '../../lib/auth';
import { useAuthState } from '../auth/useAuthState';
import { examplePlans, readPlans, writePlans, type Plan } from './plans';
import { CATEGORY_OPTIONS, categoryLabel } from './finance-plan';
import { Logo } from '../site/Logo';
import './home.css';

const base = '/beranda';
const LocationStep = lazy(() => import('./LocationStep'));
const SalesStep = lazy(() => import('./SalesStep'));
const CostsStep = lazy(() => import('./CostsStep'));
const FundingStep = lazy(() => import('./FundingStep'));
const ReviewStep = lazy(() => import('./ReviewStep'));
const CashSimulation = lazy(() => import('./CashSimulation'));
const steps = ['Identitas usaha', 'Lokasi usaha', 'Perkiraan penjualan', 'Biaya usaha', 'Modal dan pinjaman', 'Tinjau asumsi'];
const money = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);

function Icon({ name }: { name: 'home' | 'plans' | 'user' | 'arrow' | 'back' | 'plus' | 'pin' }) {
  const paths = {
    home: 'm3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1Z',
    plans: 'M8 3H5a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1h-3M8 2h8v4H8ZM8 11h8M8 16h5',
    user: 'M20 21v-2a6 6 0 0 0-6-6h-4a6 6 0 0 0-6 6v2M16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    arrow: 'M4 12h16m-6-6 6 6-6 6', back: 'M20 12H4m6-6-6 6 6 6', plus: 'M12 5v14M5 12h14',
    pin: 'M20 10c0 6-8 11-8 11S4 16 4 10a8 8 0 1 1 16 0ZM15 10a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  };
  return <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

export function HomePage({ entry = false }: { entry?: boolean }) {
  const auth = useAuthState();
  if (auth.status === 'loading') return <div className="lokavest-home"><main className="fh-shell"><p role="status">Menyiapkan rencana usahamu…</p></main></div>;
  if (auth.status === 'signed-out') return <Navigate to="/login" replace />;
  const identity = auth.status === 'signed-in' ? auth.user.uid : 'preview';
  const storageKey = `framing.plans.v1:${identity}`;
  if (entry) return <Navigate to={readPlans(storageKey).length > 0 ? base : `${base}/baru`} replace />;
  return <HomeWorkspace key={identity} storageKey={storageKey} email={auth.status === 'signed-in' ? auth.user.email : null} signedIn={auth.status === 'signed-in' && !auth.user.isAnonymous} configured={auth.status === 'signed-in'} />;
}

function HomeWorkspace({ storageKey, email, signedIn, configured }: { storageKey: string; email: string | null; signedIn: boolean; configured: boolean }) {
  const [localPlans, setLocalPlans] = useState(() => readPlans(storageKey));
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('all');
  const [recentId, setRecentId] = useState(() => { try { return localStorage.getItem(`${storageKey}:recent`); } catch { return null; } });
  const location = useLocation();
  const navigate = useNavigate();
  const { id } = useParams();
  const isList = location.pathname === `${base}/rencana`;
  const isAccount = location.pathname === `${base}/akun`;
  const isNew = location.pathname === `${base}/baru`;
  const isExamples = location.pathname === `${base}/contoh`;
  const isLocation = location.pathname.endsWith('/lokasi') && id !== undefined;
  const isSales = location.pathname.endsWith('/penjualan') && id !== undefined;
  const isCosts = location.pathname.endsWith('/biaya') && id !== undefined;
  const isFunding = location.pathname.endsWith('/modal') && id !== undefined;
  const isReview = location.pathname.endsWith('/tinjau') && id !== undefined;
  const isSimulation = location.pathname.endsWith('/simulasi') && id !== undefined;
  const isIdentity = location.pathname.endsWith('/identitas') && id !== undefined;
  const all = isExamples ? examplePlans : localPlans;
  const plan = id ? [...localPlans, ...examplePlans].find((item) => item.id === id) : undefined;
  const recent = localPlans.find((item) => item.id === recentId) ?? localPlans[0];
  useEffect(() => { if (id && plan) { setRecentId(id); try { localStorage.setItem(`${storageKey}:recent`, id); } catch { /* Reading remains available without storage. */ } } }, [id, storageKey]);
  useEffect(() => { document.title = `${plan?.name ?? (isAccount ? 'Akun' : isList ? 'Rencana usaha' : isNew ? 'Rencana baru' : 'Beranda')} — Lokavest`; setNotice(typeof location.state?.notice === 'string' ? location.state.notice : ''); document.getElementById('home-main')?.focus({ preventScroll: true }); window.scrollTo(0, 0); }, [location.pathname]);

  function save(value: Plan) {
    const next = [value, ...localPlans.filter((item) => item.id !== value.id)];
    if (!writePlans(storageKey, next)) { setNotice('Draft belum tersimpan. Penyimpanan perangkat tidak tersedia. Coba izinkan penyimpanan browser.'); return false; }
    setLocalPlans(next);
    setNotice('Draft tersimpan di perangkat ini.');
    return true;
  }

  function deleteDraft(value: Plan) {
    if (value.example || value.status !== 'draft' || !localPlans.some((item) => item.id === value.id)) return false;
    const next = localPlans.filter((item) => item.id !== value.id);
    if (!writePlans(storageKey, next)) return false;
    setLocalPlans(next);
    if (recentId === value.id) {
      setRecentId(null);
      try { localStorage.removeItem(`${storageKey}:recent`); } catch { /* Home falls back to the remaining plans. */ }
    }
    navigate(base, { replace: true, state: { notice: `Draft “${value.name}” sudah dihapus dari perangkat ini.` } });
    return true;
  }

  return <div className="lokavest-home">
    <div className="fh-shell">
      <header className="fh-header">{isNew ? <span className="fh-brand"><Logo /></span> : <Link to={base} className="fh-brand" aria-label="Lokavest, beranda"><Logo /></Link>}{isNew ? <button className="fh-skip" type="submit" form="first-plan-form" name="action" value="skip" formNoValidate>Nanti saja</button> : <Link to={`${base}/akun`} className="fh-account" aria-label="Buka akun"><Icon name="user" /></Link>}</header>
      <main id="home-main" tabIndex={-1} className={isLocation || isSales || isCosts || isFunding || isReview || isSimulation ? 'fl-page' : isAccount || isNew || id ? 'fh-detail' : undefined}>
        {!isNew && <p className="fh-preview">Pratinjau · draft tersimpan di perangkat ini</p>}
        {notice && <p className="fh-notice" role="status">{notice}</p>}
        {plan && !plan.example && plan.step === 6 && !isReview && !isSimulation && <Link className="fh-back" to={`${base}/rencana/${plan.id}/tinjau`}>Kembali ke tinjauan<Icon name="back" /></Link>}
        {isSimulation ? plan && !plan.example ? <Suspense fallback={<p role="status">Menyiapkan simulasi...</p>}><CashSimulation key={plan.id} plan={plan} onSave={save} /><DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} /></Suspense> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk menjalankan simulasi." /></> : isIdentity ? plan && !plan.example ? <><PageHeading title="Identitas usaha" description="Ubah nama dan jenis usaha tanpa menghapus rincian rencanamu." /><FirstPlanForm key={plan.id} plan={plan} onContinue={(value) => { if (save(value)) navigate(`${base}/rencana/${value.id}/tinjau`); }} onSkip={() => navigate(base)} /></> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk mengubah identitas." /></> : isReview ? plan && !plan.example ? <Suspense fallback={<p role="status">Menyiapkan tinjauan...</p>}><ReviewStep key={plan.id} plan={plan} onSave={save} /><DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} /></Suspense> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk meninjau asumsi." /></> : isFunding ? plan && !plan.example ? <Suspense fallback={<p role="status">Menyiapkan modal dan pinjaman...</p>}><FundingStep key={plan.id} plan={plan} onSave={save} /><DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} /></Suspense> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk menyusun pendanaan." /></> : isCosts ? plan && !plan.example ? <Suspense fallback={<p role="status">Menyiapkan biaya usaha...</p>}><CostsStep key={plan.id} plan={plan} onSave={save} /><DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} /></Suspense> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk menyusun biaya usaha." /></> : isSales ? plan && !plan.example ? <Suspense fallback={<p role="status">Menyiapkan perkiraan penjualan…</p>}><SalesStep key={plan.id} plan={plan} onSave={save} /><DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} /></Suspense> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk menyusun perkiraan penjualan." /></> : isLocation ? plan && !plan.example ? <Suspense fallback={<p role="status">Menyiapkan pilihan lokasi…</p>}><LocationStep key={plan.id} plan={plan} onConfirm={save} /><DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} /></Suspense> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih draft milikmu untuk menentukan lokasi usaha." /></> : isAccount ? <>
          <PageHeading title="Akunmu" description="Tempatmu mengelola akses Lokavest." />
          <section className="fh-panel"><h2>{signedIn ? 'Sudah masuk' : 'Mencoba Lokavest'}</h2><p>{email ?? 'Kamu sedang menjelajahi Lokavest tanpa akun.'}</p><p className="fh-muted">Draft pada pratinjau ini tersimpan di perangkat dan belum tersinkron ke cloud. Rencana contoh bukan data akunmu.</p>
            {signedIn ? <button className="fh-primary" onClick={() => void signOutUser().then(() => navigate('/login', { replace: true })).catch(() => setNotice('Belum berhasil keluar. Periksa koneksi lalu coba lagi.'))}>Keluar dari akun<Icon name="arrow" /></button> : <Link className="fh-primary" to="/login">Masuk atau buat akun<Icon name="arrow" /></Link>}
            {!configured && <p className="fh-caption">Layanan akun belum dikonfigurasi.</p>}
          </section>
        </> : isNew ? <>
          <section className="fh-first-plan"><p className="fh-step-label">Langkah 1 dari 6 · Identitas usaha</p><progress value={1} max={6} aria-label="Langkah 1 dari 6" /><PageHeading title="Usaha apa yang ingin kamu rencanakan?" description="Mulai dari idemu. Detailnya bisa kamu lengkapi sambil jalan." /><FirstPlanForm onContinue={(value) => { if (save(value)) navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Identitas usaha tersimpan. Lengkapi lokasi usahamu.' } }); }} onSkip={(value) => { if (value && !save(value)) return; navigate(base, { state: value ? { notice: 'Isianmu tersimpan sebagai draft. Lanjutkan kapan saja.' } : null }); }} /></section>
        </> : id ? plan ? plan.step === 6 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/tinjau`} replace /> : plan.step === 5 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/modal`} replace /> : plan.step === 4 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/biaya`} replace /> : plan.step === 3 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/penjualan`} replace /> : plan.step === 2 && !plan.example ? <Navigate to={`${base}/rencana/${plan.id}/lokasi`} replace /> : <>
          <Back />
          <div className="fh-detail-heading"><Badge plan={plan} /><h1>{plan.name}</h1><p className="fh-location"><Icon name="pin" />{plan.location || 'Lokasi belum diisi'}</p></div>
          {plan.status === 'draft' && !plan.example && <DeleteDraft plan={plan} onDelete={() => deleteDraft(plan)} />}
          {!plan.example && plan.step > 2 && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/lokasi`}>Ubah lokasi usaha<Icon name="pin" /></Link>}
          {!plan.example && plan.locationConfirmed && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/penjualan`}>Ubah perkiraan penjualan<Icon name="arrow" /></Link>}
          {!plan.example && plan.sales && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/biaya`}>Ubah biaya usaha<Icon name="arrow" /></Link>}
          {!plan.example && plan.costs && <Link className="fh-secondary" to={`${base}/rencana/${plan.id}/modal`}>Ubah modal dan pinjaman<Icon name="arrow" /></Link>}
          {plan.status === 'simulated' ? <Results plan={plan} onEdit={() => { const draft = { ...plan, id: crypto.randomUUID(), name: `${plan.name} — salinan`, status: 'draft' as const, step: 1, example: false }; if (save(draft)) navigate(`${base}/rencana/${draft.id}`, { state: { notice: 'Salinan draft tersimpan di perangkat ini.' } }); }} /> : <>
            <section className="fh-progress"><div><span>Langkah {plan.step} dari 6</span><strong>{steps[plan.step - 1]}</strong></div><progress value={plan.step} max="6" aria-label="Kemajuan rencana" /><p>Lengkapi sedikit demi sedikit. Kamu bisa menyimpan draft kapan saja.</p></section>
            {plan.step === 1 ? <FirstPlanForm key={plan.id} plan={plan} onContinue={(value) => { if (save(value)) navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Identitas usaha tersimpan. Lengkapi lokasi usahamu.' } }); }} onSkip={() => navigate(base)} /> : <DraftEditor key={`${plan.id}:${plan.step}`} plan={plan} onSave={(value) => { const ok = save(value); if (ok && plan.example) navigate(`${base}/rencana/${value.id}`, { state: { notice: 'Draft tersimpan di perangkat ini.' } }); return ok; }} />}
          </>}
        </> : <><Back /><PageHeading title="Rencana tidak ditemukan." description="Pilih rencana lain dari daftar usahamu." /><Link className="fh-primary" to={`${base}/rencana`}>Lihat rencana<Icon name="arrow" /></Link></> : <>
          <div className="fh-title-row"><PageHeading title={isExamples ? 'Kenali lewat contoh.' : isList ? 'Rencana usahamu.' : localPlans.length === 0 ? 'Rencana besarmu dimulai di sini.' : <>Langkah kecil,<br />rencana besar.</>} description={isExamples ? 'Jelajahi contoh draft dan gambaran hasil sebelum membuat rencanamu sendiri.' : localPlans.length === 0 ? 'Belum ada rencana usaha. Mulai saat kamu siap.' : isList ? 'Semua ide dan perhitunganmu, dalam satu tempat.' : 'Lanjutkan rencanamu. Siapkan langkah berikutnya.'} />{localPlans.length > 0 && <Link className="fh-new" to={`${base}/baru`}><Icon name="plus" /><span>Rencana baru</span></Link>}</div>
          {!isExamples && localPlans.length === 0 ? <EmptyHome /> : !isList && !isExamples && recent ? <div className="fh-home-grid"><section aria-labelledby="recent-heading"><h2 className="fh-section-title" id="recent-heading">Lanjutkan dari sini</h2><RecentPlan plan={recent} /></section><section aria-labelledby="other-heading"><div className="fh-section-row"><h2 className="fh-section-title" id="other-heading">Rencana lainnya</h2><Link to={`${base}/rencana`}>Lihat semua<Icon name="arrow" /></Link></div><div className="fh-plan-list">{all.filter((p) => p.id !== recent.id).map((p) => <PlanRow key={p.id} plan={p} />)}</div><p className="fh-help">{localPlans.length === 1 ? 'Punya ide usaha lain? Tambahkan rencana baru saat kamu siap.' : 'Satu rencana, satu kemungkinan usaha. Bandingkan asumsi sebelum mengambil langkah.'}</p><Link className="fh-example-link" to={`${base}/contoh`}>Lihat contoh<Icon name="arrow" /></Link></section></div> : <>
            <div className="fh-filters" role="group" aria-label="Filter rencana">{[['all', 'Semua'], ['draft', 'Draft'], ['simulated', 'Sudah disimulasikan']].map(([value, label]) => <button key={value} aria-pressed={filter === value} onClick={() => setFilter(value!)}>{label}</button>)}</div>
            <div className="fh-plan-list">{all.filter((p) => filter === 'all' || p.status === filter).map((p) => <PlanRow key={p.id} plan={p} />)}</div>{all.filter((p) => filter === 'all' || p.status === filter).length === 0 && <p className="fh-notice">Belum ada rencana dengan status ini. Pilih filter Semua untuk melihat draftmu.</p>}
          </>}
        </>}
      </main>
    </div>
    {!isNew && !isLocation && !isSales && !isCosts && !isFunding && !isReview && !isIdentity && !isSimulation && <nav className="fh-nav" aria-label="Navigasi utama"><div><NavLink to={base} end><Icon name="home" />Beranda</NavLink><NavLink to={`${base}/rencana`}><Icon name="plans" />Rencana</NavLink><NavLink to={`${base}/akun`}><Icon name="user" />Akun</NavLink></div></nav>}
  </div>;
}

function EmptyHome() { return <section className="fh-empty"><h2>Satu ide sudah cukup untuk mulai.</h2><p>Kenalkan usahamu, tentukan lokasi, lalu susun asumsi keuangannya langkah demi langkah.</p><Link className="fh-primary" to={`${base}/baru`}>Buat rencana usaha<Icon name="plus" /></Link><Link className="fh-example-link" to={`${base}/contoh`}>Lihat contoh<Icon name="arrow" /></Link></section>; }
function Back() { return <Link className="fh-back" to={`${base}/rencana`}><Icon name="back" />Rencana usaha</Link>; }
function PageHeading({ title, description }: { title: React.ReactNode; description: string }) { return <div className="fh-heading"><h1>{title}</h1><p>{description}</p></div>; }
function Badge({ plan }: { plan: Plan }) { return <div className="fh-badges"><span className={`fh-badge ${plan.status === 'draft' ? 'is-draft' : ''}`}>{plan.status === 'draft' ? 'Draft' : 'Sudah disimulasikan'}</span>{plan.example && <span className="fh-example">Contoh</span>}</div>; }
function PlanRow({ plan }: { plan: Plan }) { return <Link className="fh-plan-row" to={`${base}/rencana/${plan.id}`}><div><Badge plan={plan} /><h3>{plan.name}</h3><p>{plan.location || 'Lokasi belum diisi'}</p><span className="fh-row-action">{plan.status === 'draft' ? `Lanjutkan · ${steps[plan.step - 1]}` : 'Lihat ringkasan hasil'}</span></div><Icon name="arrow" /></Link>; }
function RecentPlan({ plan }: { plan: Plan }) { return <article className="fh-recent"><Badge plan={plan} /><h2>{plan.name}</h2><p className="fh-location"><Icon name="pin" />{plan.location || 'Lokasi belum diisi'}</p>{plan.status === 'simulated' ? <><dl className="fh-metrics"><div><dt>Modal awal</dt><dd>Rp45 juta</dd></div><div><dt>Balik modal</dt><dd>18–24 <small>bulan</small></dd></div></dl><p className="fh-caption">Ilustrasi hasil · bukan perhitungan usaha nyata</p></> : <div className="fh-recent-progress"><p>Langkah {plan.step} dari 6 — {steps[plan.step - 1]}</p><progress value={plan.step} max="6" aria-label="Kemajuan draft" /></div>}<Link className="fh-primary" to={`${base}/rencana/${plan.id}`}>{plan.status === 'draft' ? 'Lanjutkan rencana' : 'Lihat hasil rencana'}<Icon name="arrow" /></Link></article>; }

function DeleteDraft({ plan, onDelete }: { plan: Plan; onDelete: () => boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  return <div className="fh-delete-action">
    <button type="button" className="fh-delete-link" onClick={() => { setFailed(false); dialog.current?.showModal(); }}>Hapus draft</button>
    <dialog ref={dialog} className="fh-delete-dialog" aria-labelledby="delete-draft-title" aria-describedby="delete-draft-description" onClick={(event) => { if (event.target === dialog.current) dialog.current?.close(); }}>
      <h2 id="delete-draft-title">Hapus draft ini?</h2>
      <p id="delete-draft-description">Draft <strong>“{plan.name}”</strong> akan dihapus dari perangkat ini. Tindakan ini tidak bisa dibatalkan.</p>
      {failed && <p className="fh-notice" role="alert">Draft belum terhapus. Penyimpanan perangkat tidak tersedia. Izinkan penyimpanan browser, lalu coba lagi.</p>}
      <div className="fh-delete-buttons">
        <button type="button" className="fh-secondary" autoFocus onClick={() => dialog.current?.close()}>Batal</button>
        <button type="button" className="fh-primary" onClick={() => { if (!onDelete()) setFailed(true); }}>Hapus draft</button>
      </div>
    </dialog>
  </div>;
}

function FirstPlanForm({ plan, onContinue, onSkip }: { plan?: Plan; onContinue: (plan: Plan) => void; onSkip: (plan: Plan | null) => void }) {
  const [name, setName] = useState(plan?.name ?? '');
  const [businessType, setBusinessType] = useState<string>(plan?.businessType ?? '');
  const [id] = useState(() => plan?.id ?? crypto.randomUUID());
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const submitter = (event.nativeEvent as SubmitEvent).submitter;
    const skip = submitter instanceof HTMLButtonElement && submitter.value === 'skip';
    const type = CATEGORY_OPTIONS.find((o) => o.value === businessType)?.value;
    const draft: Plan = { ...plan, id, name: name.trim() || 'Rencana usaha', category: type ? categoryLabel(type) : '', businessType: type, location: plan?.location ?? '', status: 'draft', step: Math.max(plan?.step ?? 1, skip ? 1 : 2) };
    if (skip) { onSkip(name.trim() || type ? draft : null); return; }
    if (!name.trim()) { const input = event.currentTarget.querySelector('input'); input?.setCustomValidity('Isi nama usaha terlebih dahulu.'); input?.reportValidity(); return; }
    onContinue(draft);
  }
  return <form id="first-plan-form" className="fh-form" onSubmit={submit}>
    <label>Nama usaha<input required maxLength={80} value={name} onChange={(e) => { e.target.setCustomValidity(''); setName(e.target.value); }} placeholder="Misalnya, Kedai Kopi Pagi" autoComplete="off" /></label>
    <label><span id="business-category-label" className="fh-control-label">Jenis usaha</span><select aria-labelledby="business-category-label" required value={businessType} onChange={(e) => setBusinessType(e.target.value)}><option value="" disabled>Pilih jenis usaha</option>{CATEGORY_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</select></label>
    <p className="fh-caption">Belum punya nama pasti? Gunakan nama sementara, nanti bisa kamu ubah.</p>
    <button className="fh-primary" type="submit" name="action" value="continue">{plan && plan.step > 1 ? 'Simpan identitas' : 'Lanjut pilih lokasi'}<Icon name="arrow" /></button>
    {!plan && <p className="fh-caption">Pilih Nanti saja untuk menjelajah. Isian yang sudah kamu lengkapi akan disimpan sebagai draft di perangkat ini.</p>}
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
    <p className="fh-caption">Tersimpan lokal setelah kamu menekan Simpan draft. Alur enam langkah dan simulasi keuangan masih dalam pengembangan.</p>
  </form>;
}

function Results({ plan, onEdit }: { plan: Plan; onEdit: () => void }) {
  const [full, setFull] = useState(false);
  return <div className="fh-results"><p className="fh-notice">Semua angka berikut adalah contoh untuk mengenalkan tampilan hasil. Belum dihitung dari lokasi atau biaya usaha.</p><section className="fh-panel"><h2>Gambaran rencanamu</h2><dl className="fh-result-metrics"><div><dt>Modal awal</dt><dd>Rp45 juta</dd></div><div><dt>Perkiraan balik modal</dt><dd>18–24 bulan</dd></div><div><dt>Peluang kas habis</dt><dd>12% <small>dalam 24 bulan</small></dd></div></dl><p className="fh-muted">Peluang kas habis menunjukkan seberapa sering kas menjadi negatif dalam skenario simulasi.</p></section><section className="fh-chart"><h2>Proyeksi kas</h2><p>Ilustrasi saldo kas median · juta rupiah</p><div className="fh-bars" role="img" aria-label="Contoh saldo kas: bulan 1 sebesar 18 juta, bulan 6 sebesar 10 juta, bulan 12 sebesar 16 juta, bulan 18 sebesar 30 juta, bulan 24 sebesar 48 juta">{[[1,18],[6,10],[12,16],[18,30],[24,48]].map(([month,value]) => <div key={month}><span>{value}</span><i style={{ height: `${value! * 2}px` }} /><small>B{month}</small></div>)}</div><p className="fh-caption">B = bulan sejak usaha dibuka</p></section><button className="fh-primary" type="button" onClick={() => setFull(!full)} aria-expanded={full} aria-controls="result-details">{full ? 'Tutup penjelasan hasil' : 'Lihat penjelasan hasil'}<Icon name="arrow" /></button>{full && <section className="fh-panel" id="result-details"><h2>Baca hasil dengan utuh</h2><p>Balik modal adalah saat akumulasi arus kas menutup investasi awal. Titik impas operasional adalah saat pendapatan menutup biaya operasional; keduanya berbeda.</p><p>Hasil final nantinya mencakup rentang kas P10/P50/P90, sensitivitas dan uji tekanan. Pada contoh {plan.name} ini, analisis tersebut belum dijalankan.</p></section>}<button className="fh-secondary" type="button" onClick={onEdit}>Salin untuk mengubah asumsi<Icon name="plus" /></button><p className="fh-caption">Simulasi ulang dan unduh PDF akan tersedia setelah mesin perhitungan siap.</p></div>;
}
