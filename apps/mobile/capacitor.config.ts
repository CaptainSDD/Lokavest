import type { CapacitorConfig } from '@capacitor/cli';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

const nativeGoogleConfigured = existsSync(join(__dirname, 'android/app/google-services.json'));

const config: CapacitorConfig = {
  appId: 'id.framing.app',
  appName: 'Lokavest',
  // The production build of apps/web. `npm run sync` rebuilds it first.
  webDir: '../web/dist',
  // The native Firebase plugin requires a default Firebase app at startup.
  // Keep unconfigured preview builds usable; a later sync picks up the file.
  includePlugins: ['@capacitor/geolocation', ...(nativeGoogleConfigured ? ['@capacitor-firebase/authentication'] : [])],
  plugins: {
    FirebaseAuthentication: {
      skipNativeAuth: true,
      providers: ['google.com'],
    },
  },
  android: {
    // The app talks only to the HTTPS API; never allow cleartext traffic.
    allowMixedContent: false,
  },
};

export default config;
