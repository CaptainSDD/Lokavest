import { useEffect, useState } from 'react';
import { buildFinanceNarrative, narrativeIsSafe, type BusinessType, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { fetchFinanceNarrative } from '../../lib/api';
import { useIdToken } from '../auth/useIdToken';
import ReportCard from './ReportCard';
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

/** Renders the narrative's `**key phrase**` marks in bold; odd split parts are the marked ones. */
export function Marked({ text }: { text: string }) {
  return <>{text.split(/\*\*(.+?)\*\*/).map((part, i) => i % 2 ? <strong key={i} className="fnarr-key">{part}</strong> : part)}</>;
}

/**
 * Only the advice: what to do, then what to watch. The narrative's conclusion paragraph is not repeated
 * here because the cards above already show those numbers; the PDF still prints it.
 */
export default function NarrativePanel({ state }: { state: NarrativeState }) {
  const { narrative, retry } = state;
  if (!narrative) return null;
  return <section className="fnarr" aria-labelledby="narrative-heading" aria-busy={state.loading}>
    <h2 id="narrative-heading">Saran untukmu</h2>
    {state.loading && <p className="fnarr-status" role="status">Menyusun saran…</p>}
    {state.error && <p className="fnarr-error" role="alert">Urutan saran belum bisa disesuaikan. <button type="button" className="fnarr-retry" onClick={retry}>Coba lagi</button></p>}
    <div className="fnarr-pair">
      <ReportCard heading="h3" icon="check" title="Yang perlu kamu lakukan" line="Kerjakan satu per satu sebelum mulai.">
        <ol>{narrative.nextSteps.map((step) => <li key={step}><Marked text={step} /></li>)}</ol>
      </ReportCard>
      <ReportCard heading="h3" icon="alert" title="Hati-hati dengan ini" line="Hal yang bisa membuat uangmu habis.">
        <ul>{narrative.risks.map((risk) => <li key={risk}><Marked text={risk} /></li>)}</ul>
      </ReportCard>
    </div>
    <p className="fnarr-disclaimer">
      {narrative.generatedBy === 'ai'
        ? 'Saran ini disusun asisten AI dari hasil hitunganmu, lalu diurutkan sesuai yang paling penting. '
        : 'Saran ini disusun otomatis dari hasil hitunganmu. '}
      Ini perkiraan, bukan jaminan.
    </p>
  </section>;
}
