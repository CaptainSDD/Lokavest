import { useEffect, useState } from 'react';
import { buildStress, type StressView } from './stress-view';

type Work = Parameters<typeof buildStress>;

export function useStressView(work: Work | null): StressView | null {
  const [finished, setFinished] = useState<{ work: Work; result: StressView } | null>(null);

  useEffect(() => {
    if (!work) return;
    let worker: Worker | undefined;
    let fallback: ReturnType<typeof setTimeout> | undefined;
    const runLocally = () => {
      worker?.terminate();
      fallback = setTimeout(() => setFinished({ work, result: buildStress(...work) }), 0);
    };

    try {
      worker = new Worker(new URL('./finance-stress.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data }: MessageEvent<StressView>) => setFinished({ work, result: data });
      worker.onerror = runLocally;
      worker.postMessage(work);
    } catch {
      runLocally();
    }

    return () => { worker?.terminate(); clearTimeout(fallback); };
  }, [work]);

  return finished?.work === work ? finished.result : null;
}
