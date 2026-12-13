import { Capacitor, registerPlugin } from '@capacitor/core';

interface TvDevicePlugin {
	isTv(): Promise<{ isTv: boolean }>;
}

const tvDevice = registerPlugin<TvDevicePlugin>('TvDevice');

export async function isTvDevice(): Promise<boolean> {
	if (Capacitor.getPlatform() !== 'android') {
		return false;
	}

	const result = await tvDevice.isTv();
	return result.isTv;
}
