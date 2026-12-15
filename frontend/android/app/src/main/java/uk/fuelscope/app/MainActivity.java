package uk.fuelscope.app;

import android.os.Bundle;
import androidx.activity.EdgeToEdge;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    protected void onCreate(Bundle state) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(FuelScopeActions.class);
        registerPlugin(FuelScopeUpdates.class);
        super.onCreate(state);
        EdgeToEdge.enable(this);
    }
}
