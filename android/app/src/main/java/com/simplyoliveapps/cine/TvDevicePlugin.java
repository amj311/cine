package com.simplyoliveapps.cine;

import android.content.res.Configuration;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "TvDevice")
public class TvDevicePlugin extends Plugin {

    @PluginMethod
    public void isTv(PluginCall call) {
        int uiModeType = getContext().getResources().getConfiguration().uiMode
                & Configuration.UI_MODE_TYPE_MASK;
        boolean isTv = uiModeType == Configuration.UI_MODE_TYPE_TELEVISION
                || Build.MODEL.startsWith("AFT");

        JSObject result = new JSObject();
        result.put("isTv", isTv);
        call.resolve(result);
    }
}
