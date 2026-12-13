import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.simplyoliveapps.cine',
  appName: 'OlivePlex',
  webDir: 'dist',
  server: {
    url: 'https://cine.simplyoliveapps.com',
    cleartext: false,
	androidScheme: 'http',
  }
};

export default config;
