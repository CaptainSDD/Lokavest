import { useEffect, useMemo, useState } from 'react';
import { buildFinanceNarrative, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { fetchFinanceNarrative } from '../../lib/api';
import { useIdToken } from '../auth/useIdToken';
import type { CashInput, CashResult } from './cash-engine';
import type { Plan } from './plans';
import { buildFinanceSummary } from './narrative-summary';
import { buildStress, type StressSettings } from './stress-view';
import './narrative-panel.css';

type State = { status: 'loading' } | { status: 'ready'; narrative: FinanceNarrative } | { status: 'error'; narrative: FinanceNarrative };

/**
 * US-12 narrative: a plain-Indonesian reading of the result on screen. The page
 * never waits for it: the numbers above are already shown, and when the server
 * or the model fails the same deterministic template is built in the browser.
 */
export default function NarrativePanel({ plan, input, settings, result, horizon, onShown }: { plan: Plan; input: CashInput; settings: StressSettings; result: CashResult; horizon: number; onShown?: (narrative: FinanceNarrative | null) => void }) {
  const idToken = useIdToken();
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<State>({ status: 'loading' });
  const { months, salesChange, seed, priceChange, fixedChange } = settings;
  const summary = useMemo<FinanceSummary | null>(() => {
    const stress = buildStress({ sales: input.sales, costs: input.costs, funding: input.funding }, { months, salesChange, seed, priceChange, fixedChange }, result.finance);
    return buildFinanceSummary({ category: plan.category, signal: plan.signal, sales: input.sales, salesChange, result, horizon, stress });
  }, [plan.category, plan.signal, input.sales, input.costs, input.funding, months, salesChange, seed, priceChange, fixedChange, result, horizon]);
  const key = summary === null ? '' : JSON.stringify(summary);
  // Lets the PDF export use exactly the explanation on screen (null while loading).
  const hasSummary = summary !== null;
  useEffect(() => { onShown?.(!hasSummary || state.status === 'loading' ? null : state.narrative); }, [onShown, hasSummary, state]);

  useEffect(() => {
    if (summary === null) return;
    if (idToken === null) { setState({ status: 'error', narrative: buildFinanceNarrative(summary) }); return; }
    setState({ status: 'loading' });
    const controller = new AbortController();
    // Sliders can move quickly; wait until they settle before asking the server.
    const timer = setTimeout(() => {
      fetchFinanceNarrative(idToken, summary, controller.signal).then(
        (narrative) => setState({ status: 'ready', narrative }),
        () => { if (!controller.signal.aborted) setState({ status: 'error', narrative: buildFinanceNarrative(summary) }); },
      );
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
    // `key` stands for the summary's content; `summary` itself changes identity on every render of its inputs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, idToken, attempt]);

  if (summary === null) return <section className="fnarr" aria-labelledby="narrative-heading"><h2 id="narrative-heading">Penjelasan hasil</h2><p className="fsim-concern">Penjelasan belum tersedia karena titik impas tidak bisa dihitung dari asumsi ini. Naikkan harga jual atau turunkan biaya, lalu simulasikan lagi.</p></section>;

  const narrative = state.status === 'loading' ? null : state.narrative;
  const isAi = state.status === 'ready' && narrative?.generatedBy === 'ai';
  return <section className="fnarr" aria-labelledby="narrative-heading" aria-busy={state.status === 'loading'}>
    <h2 id="narrative-heading">Penjelasan hasil</h2>
    {state.status === 'loading' && <p className="fnarr-status" role="status">Menyusun penjelasan dari angka di atas…</p>}
    {narrative && <>
      <p className={`fnarr-label ${isAi ? 'is-ai' : 'is-template'}`}>{isAi ? 'Penjelasan AI · semua angkanya sudah dicocokkan dengan hasil simulasi di atas.' : 'Penjelasan otomatis (template) · disusun dari rumus tetap, bukan AI.'}</p>
      {state.status === 'error' && <p className="fnarr-error" role="alert">{idToken === null ? 'Masuk ke akunmu untuk memakai penjelasan AI. ' : 'Layanan penjelasan tidak terjangkau. '}Yang tampil di bawah adalah penjelasan template dari angka yang sama.{idToken !== null && <> <button type="button" className="fnarr-retry" onClick={() => setAttempt((n) => n + 1)}>Coba lagi</button></>}</p>}
      {state.status === 'ready' && !isAi && <p className="fsim-metrics-intro">AI sedang tidak tersedia atau jawabannya tidak lolos pemeriksaan angka, jadi memakai penjelasan template.</p>}
      <h3>{narrative.headline}</h3>
      <p>{narrative.summary}</p>
      <h3>Risiko yang perlu diperhatikan</h3>
      <ul>{narrative.risks.map((risk) => <li key={risk}>{risk}</li>)}</ul>
      <h3>Langkah berikutnya</h3>
      <ul>{narrative.nextSteps.map((step) => <li key={step}>{step}</li>)}</ul>
      <p className="fnarr-disclaimer">Ini penjelasan atas estimasi berdasarkan asumsi, bukan jaminan hasil usaha atau nasihat keuangan.</p>
    </>}
  </section>;
}
