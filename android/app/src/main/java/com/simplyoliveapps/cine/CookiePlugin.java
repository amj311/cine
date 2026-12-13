package com.simplyoliveapps.cine;

import android.webkit.CookieManager;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.JSObject;

@CapacitorPlugin(name = "CookieManager")
public class CookiePlugin extends Plugin {

    @PluginMethod
    public void setCookie(PluginCall call) {
        String url = call.getString("url");
        String cookie = call.getString("cookie");

        if (url == null || cookie == null) {
            call.reject("Both 'url' and 'cookie' parameters are required");
            return;
        }

        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.setCookie(url, cookie);
        cookieManager.flush();

        call.resolve();
    }

    @PluginMethod
    public void getCookie(PluginCall call) {
        String url = call.getString("url");

        if (url == null) {
            call.reject("'url' parameter is required");
            return;
        }

        CookieManager cookieManager = CookieManager.getInstance();
        String cookie = cookieManager.getCookie(url);
		
		JSObject result = new JSObject();
		result.put("cookie", cookie);
		call.resolve(result);
    }

    @PluginMethod
    public void clearCookies(PluginCall call) {
        CookieManager cookieManager = CookieManager.getInstance();
        cookieManager.removeAllCookies(value -> call.resolve());
        cookieManager.flush();
    }
}
