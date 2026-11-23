import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.framing.app',
  appName: 'Framing',
  // The production build of apps/web. `npm run sync` rebuilds it first.
  webDir: '../web/dist',
  android: {
    // The app talks only to the HTTPS API; never allow cleartext traffic.
    allowMixedContent: false,
  },
};

export default config;
