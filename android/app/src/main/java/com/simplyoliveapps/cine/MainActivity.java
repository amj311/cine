package com.simplyoliveapps.cine;

import android.os.Bundle;
import android.webkit.CookieManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    private static final String APP_URL = "https://cine.simplyoliveapps.com";
    private static final String COOKIE_NAME = "stofbt";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        // Register native plugins
        registerPlugin(CookiePlugin.class);
        registerPlugin(TvDevicePlugin.class);

        super.onCreate(savedInstanceState);
        hideSystemBars();

        // Inject stored cookie into WebView on startup
        injectStoredCookie();
    }

    @Override
    public void onResume() {
        super.onResume();
        hideSystemBars();
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) {
            hideSystemBars();
        }
    }

    private void hideSystemBars() {
        WindowInsetsControllerCompat controller =
                WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.setSystemBarsBehavior(
                WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
        controller.hide(WindowInsetsCompat.Type.systemBars());
    }

    private void injectStoredCookie() {
        String token = getStoredToken();
        if (token != null && !token.isEmpty()) {
            CookieManager cookieManager = CookieManager.getInstance();
            // Set the signed cookie value
            cookieManager.setCookie(APP_URL, COOKIE_NAME + "=" + token + "; Path=/");
            cookieManager.flush();
        }
    }

    private String getStoredToken() {
        try {
            return SharedPreferencesHelper.getInstance(this).getString("auth_token", null);
        } catch (Exception e) {
            return null;
        }
    }
}
