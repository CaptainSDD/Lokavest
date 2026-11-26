import { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { OnboardingDiagram } from './OnboardingDiagrams';
import { completeOnboarding, hasCompletedOnboarding, ONBOARDING_STEPS, stepIndex } from './progress';
import './onboarding.css';

const SCREENS = [
  {
    title: <>Kenali potensi<br />lokasimu.</>,
    name: 'Kenali potensi lokasimu',
    description: 'Pilih lokasi dan jenis usaha untuk memahami peluang pelanggan dan pesaing di sekitarnya.',
  },
  {
    title: <>Rencanakan<br />modalmu.</>,
    name: 'Rencanakan modalmu',
    description: 'Dari peralatan sampai biaya bulanan, susun kebutuhan dan sumber modal sesuai rencana usahamu.',
  },
  {
    title: <>Lihat berbagai<br />kemungkinan.</>,
    name: 'Lihat berbagai kemungkinan',
    description: 'Simulasikan arus kas dan waktu balik modal. Pahami risiko dari asumsi yang bisa kamu ubah.',
  },
] as const;

export function LokavestEntry() {
  const [completed] = useState(hasCompletedOnboarding);
  return completed ? <Navigate to="/login" replace /> : <Onboarding />;
}

export function Onboarding() {
  const [params, setParams] = useSearchParams();
  const index = stepIndex(params.get('langkah'));
  const screen = SCREENS[index]!;
  const step = ONBOARDING_STEPS[index]!;
  const navigate = useNavigate();
  const heading = useRef<HTMLHeadingElement>(null);
  const previousIndex = useRef(index);

  useEffect(() => {
    document.title = 'Lokavest — Rencanakan langkah usahamu';
    if (previousIndex.current !== index) {
      heading.current?.focus({ preventScroll: true });
      window.scrollTo({ top: 0, behavior: 'instant' });
      previousIndex.current = index;
    }
  }, [index]);

  const chooseStep = (next: number) => {
    if (next < 0 || next >= ONBOARDING_STEPS.length || next === index) return;
    setParams({ langkah: ONBOARDING_STEPS[next]! });
  };

  const finish = () => {
    completeOnboarding();
    navigate('/login', { replace: true });
  };

  return (
    <main className="lokavest-onboarding" aria-label="Perkenalan Lokavest">
      <div className="onboarding-screen">
        <header className="onboarding-header">
          <div className="onboarding-brand-group">
            {index > 0 && (
              <button className="onboarding-back" type="button" onClick={() => chooseStep(index - 1)} aria-label="Langkah sebelumnya">
                <Arrow direction="back" />
              </button>
            )}
            <span className="onboarding-brand">Lokavest<span aria-hidden="true">.</span></span>
          </div>
          <button className="onboarding-skip" type="button" onClick={finish}>Lewati</button>
        </header>

        <div className="onboarding-scene" data-step={step}>
          <div className="onboarding-scene-content" key={step}>
            <OnboardingDiagram step={step} />
          </div>
        </div>

        <section className="onboarding-copy" aria-labelledby="onboarding-heading">
          <h1 id="onboarding-heading" tabIndex={-1} ref={heading}>{screen.title}</h1>
          <p>{screen.description}</p>
        </section>

        <footer className="onboarding-footer">
          <nav className="onboarding-progress" aria-label="Langkah perkenalan">
            {SCREENS.map((item, page) => (
              <button
                key={item.name}
                type="button"
                aria-label={`${page + 1} dari ${SCREENS.length}: ${item.name}`}
                aria-current={page === index ? 'step' : undefined}
                onClick={() => chooseStep(page)}
              >
                <span aria-hidden="true" />
              </button>
            ))}
          </nav>
          <button className="onboarding-next" type="button" onClick={index === SCREENS.length - 1 ? finish : () => chooseStep(index + 1)}>
            <span>{index === SCREENS.length - 1 ? 'Buat rencana usaha' : 'Lanjut'}</span>
            <Arrow />
          </button>
        </footer>
      </div>
    </main>
  );
}

function Arrow({ direction = 'forward' }: { direction?: 'back' | 'forward' }) {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      {direction === 'back' ? <path d="M20 12H4m6-6-6 6 6 6" /> : <path d="M4 12h16m-6-6 6 6-6 6" />}
    </svg>
  );
}
