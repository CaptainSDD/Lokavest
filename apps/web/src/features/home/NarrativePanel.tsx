import { useEffect, useState } from 'react';
import { buildFinanceNarrative, narrativeIsSafe, type BusinessType, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { fetchFinanceNarrative } from '../../lib/api';
import { useIdToken } from '../auth/useIdToken';
import './narrative-panel.css';

type RemoteNarrative = { key: string; narrative: FinanceNarrative | null };
type NarrativeState = { narrative: FinanceNarrative | null; loading: boolean; error: boolean; retry: () => void };

export function useFinanceNarrative(summary: FinanceSummary | null, businessType: BusinessType | undefined): NarrativeState {
  const idToken = useIdToken();
  const [attempt, setAttempt] = useState(0);
  const [remote, setRemote] = useState<RemoteNarrative | null>(null);
  const encoded = summary ? JSON.stringify(summary) : '';
  const key = JSON.stringify([businessType, attempt, encoded]);
  const matches = remote?.key === key;
  const enabled = Boolean(idToken && businessType && encoded);

  useEffect(() => {
    if (!idToken || !businessType || !encoded) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      const input = JSON.parse(encoded) as FinanceSummary;
      try {
        const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]);
        const narrative = await fetchFinanceNarrative(idToken, businessType, input, signal);
        if (!controller.signal.aborted) setRemote({ key, narrative: narrative && narrativeIsSafe(narrative, input) ? narrative : null });
      } catch {
        if (!controller.signal.aborted) setRemote({ key, narrative: null });
      }
    }, 700);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [key, idToken, businessType, encoded]);

  const current = enabled && matches ? remote : null;
  return {
    narrative: current?.narrative ?? (summary ? buildFinanceNarrative(summary) : null),
    loading: enabled && !matches,
    error: current !== null && current.narrative === null,
    retry: () => setAttempt((value) => value + 1),
  };
}

/** Renders the narrative's `**key phrase**` marks as underlined emphasis; odd split parts are the marked ones. */
export function Marked({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/).map((part, i) => i % 2 ? <strong key={i} className="fnarr-key">{part}</strong> : part)}</>;
}

export default function NarrativePanel({ state }: { state: NarrativeState }) {
  const { narrative, retry } = state;
  if (!narrative) return null;
  const isAi = narrative.generatedBy === 'ai';
  return <section className="fnarr" aria-labelledby="narrative-heading" aria-busy={state.loading}>
    <h2 id="narrative-heading">Penjelasan hasil</h2>
    {state.loading && <p className="fnarr-status" role="status">Menyusun penjelasan dari angka di atas…</p>}
    {narrative && <>
      <p className={`fnarr-label ${isAi ? 'is-ai' : 'is-template'}`}>{isAi ? 'AI mengurutkan saran · angka dan penjelasan berasal dari hasil simulasi.' : 'Penjelasan otomatis (template) · disusun dari rumus tetap, bukan AI.'}</p>
      {state.error && <p className="fnarr-error" role="alert">{'Layanan pengurutan saran tidak terjangkau. '}Yang tampil di bawah adalah penjelasan template dari angka yang sama. <button type="button" className="fnarr-retry" onClick={retry}>Coba lagi</button></p>}
      {!state.loading && !state.error && !isAi && <p className="fsim-metrics-intro">Saran ditampilkan menurut urutan bawaan.</p>}
      <h3><Marked text={narrative.headline} /></h3>
      <p><Marked text={narrative.summary} /></p>
      <h3>Risiko yang perlu diperhatikan</h3>
      <ul>{narrative.risks.map((risk) => <li key={risk}><Marked text={risk} /></li>)}</ul>
      <h3>Langkah berikutnya</h3>
      <ul>{narrative.nextSteps.map((step) => <li key={step}><Marked text={step} /></li>)}</ul>
      <p className="fnarr-disclaimer">Ini penjelasan atas estimasi berdasarkan asumsi, bukan jaminan hasil usaha atau nasihat keuangan.</p>
    </>}
  </section>;
}
