package uk.fuelscope.app;

import android.content.Context;
import android.content.pm.ApplicationInfo;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;
import java.io.InputStream;
import org.junit.Test;
import org.junit.runner.RunWith;
import static org.junit.Assert.*;

@RunWith(AndroidJUnit4.class)
public class PackageTest {
    @Test
    public void debugPackageIncludesLocalAssetsAndDisablesBackup() throws Exception {
        Context app = InstrumentationRegistry.getInstrumentation().getTargetContext();
        assertEquals("uk.fuelscope.app.debug", app.getPackageName());
        assertEquals(0, app.getApplicationInfo().flags & ApplicationInfo.FLAG_ALLOW_BACKUP);
        try (InputStream index = app.getAssets().open("public/index.html")) {
            assertTrue(index.read() >= 0);
        }
    }
}
