import { Capacitor } from '@capacitor/core';
import { CookieManager } from '../capacitor-plugins/cookie-manager';

const APP_URL = 'https://cine.simplyoliveapps.com';
const COOKIE_NAME = 'stofbt';

/**
 * Check if running inside Capacitor (Android/iOS app)
 */
export function isCapacitor(): boolean {
	return Capacitor.getPlatform() === 'android' || Capacitor.getPlatform() === 'ios';
}

/**
 * Store the auth token so it persists across app restarts
 */
export async function storeAuthToken(token: string | null): Promise<void> {
	if (!isCapacitor()) return;
	
	try {
		if (token) {
			await CookieManager.setCookie({
				url: APP_URL,
				cookie: `${COOKIE_NAME}=${token}; Path=/`,
			});
			// Also store in localStorage for quick access
			localStorage.setItem('auth_token', token);
		} else {
			await CookieManager.clearCookies({});
			localStorage.removeItem('auth_token');
		}
	} catch (error) {
		console.error('Failed to manage cookie:', error);
	}
}

/**
 * Restore the auth token from localStorage and inject it into the WebView
 */
export async function restoreAuthToken(): Promise<void> {
	if (!isCapacitor()) return;
	
	const token = localStorage.getItem('auth_token');
	if (token) {
		try {
			await storeAuthToken(token);
		} catch (error) {
			console.error('Failed to restore auth token:', error);
			localStorage.removeItem('auth_token');
		}
	}
}

/**
 * Clear the auth token on sign out
 */
export async function clearAuthToken(): Promise<void> {
	if (!isCapacitor()) return;
	
	try {
		await storeAuthToken(null);
	} catch (error) {
		console.error('Failed to clear auth token:', error);
	}
}
