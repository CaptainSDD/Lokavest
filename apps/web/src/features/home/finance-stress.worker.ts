import { buildStress } from './stress-view';

type Input = Parameters<typeof buildStress>;

self.addEventListener('message', ({ data }: MessageEvent<Input>) => {
  self.postMessage(buildStress(...data));
});
