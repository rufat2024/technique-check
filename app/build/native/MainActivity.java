package com.rufat.podhod;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(AudioFocusPlugin.class);
        registerPlugin(HrBgPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
