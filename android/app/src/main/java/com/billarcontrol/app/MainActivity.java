package com.billarcontrol.app;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(android.os.Bundle savedInstanceState) {
        registerPlugin(LicenseDevicePlugin.class);
        super.onCreate(savedInstanceState);
    }
}
