import { useEffect, useState } from 'react';
import { buildFinanceNarrative, narrativeIsSafe, type BusinessType, type FinanceNarrative, type FinanceSummary } from '@framing/scoring';
import { fetchFinanceNarrative } from '../../lib/api';
import { useIdToken } from '../auth/useIdToken';
import ReportCard from './ReportCard';
import ExplainTopics from './ExplainTopics';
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
 * Risks the topic cards already tell (cash running out, too few buyers, the worst problem) are not listed a second
 * time. Anything else, including a risk type added later, is still shown. The PDF keeps the full list.
 */
function untoldRisks(risks: string[], summary: FinanceSummary) {
  const worst = [...summary.stress].sort((a, b) => b.cashOutPct - a.cashOutPct)[0];
  return risks.filter((risk) => !risk.startsWith('**Risiko uang habis') && !risk.startsWith('**Pembelimu belum cukup')
    && !(worst && risk.startsWith(`${worst.label}:`)));
}

/**
 * First what the result means, topic by topic (built from the calculation), then the fixed advice: what to do,
 * and what to watch. When an AI model wrote the explanation, its short summary leads the topics. The headline
 * and the factual summary are not repeated here because the cards above already show those numbers; the PDF prints them.
 */
export default function NarrativePanel({ state, summary }: { state: NarrativeState; summary: FinanceSummary | null }) {
  const { narrative, retry } = state;
  if (!narrative || !summary) return null;
  const notes = untoldRisks(narrative.risks, summary);
  return <section className="fnarr" aria-labelledby="narrative-heading" aria-busy={state.loading}>
    <h2 id="narrative-heading">Apa artinya hasil ini</h2>
    {state.loading && <p className="fnarr-status" role="status">Menyusun penjelasan…</p>}
    {state.error && <p className="fnarr-error" role="alert">Penjelasan AI belum tersedia, jadi yang tampil versi otomatis. <button type="button" className="fnarr-retry" onClick={retry}>Coba lagi</button></p>}
    <p className="fnarr-lead">Hal yang paling ingin kamu tahu.</p>
    {narrative.generatedBy === 'ai' && <p className="fnarr-ai"><strong>Rangkuman dari asisten AI.</strong> <Marked text={narrative.explanation} /></p>}
    <ExplainTopics summary={summary} />
    <div className="fnarr-actions">
      <ReportCard heading="h3" icon="check" title="Yang perlu kamu lakukan" line="Kerjakan satu per satu sebelum mulai." wide>
        <ol>{narrative.nextSteps.map((step) => <li key={step}><Marked text={step} /></li>)}</ol>
        {notes.length > 0 && <div className="fnarr-notes"><strong>Perlu diingat</strong><ul>{notes.map((note) => <li key={note}><Marked text={note} /></li>)}</ul></div>}
      </ReportCard>
    </div>
    <p className="fnarr-disclaimer">
      {narrative.generatedBy === 'ai'
        ? 'Penjelasan ditulis asisten AI hanya pada bagian rangkuman, dengan angka dari mesin hitung Lokavest. Bagian lain dan saran disusun otomatis. '
        : 'Penjelasan dan saran ini disusun otomatis dari hasil hitunganmu. '}
      Ini perkiraan, bukan jaminan.
    </p>
  </section>;
}
