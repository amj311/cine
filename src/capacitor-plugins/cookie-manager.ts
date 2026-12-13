import { registerPlugin } from '@capacitor/core';

export interface CookieManagerPlugin {
  /**
   * Set a cookie for a specific URL
   */
  setCookie(options: { url: string; cookie: string }): Promise<void>;
  
  /**
   * Get cookies for a specific URL
   */
  getCookie(options: { url: string }): Promise<{ cookie: string }>;
  
  /**
   * Clear all cookies
   */
  clearCookies(options?: {}): Promise<void>;
}

const CookieManager = registerPlugin<CookieManagerPlugin>('CookieManager', {
  web: null,
});

export { CookieManager };
