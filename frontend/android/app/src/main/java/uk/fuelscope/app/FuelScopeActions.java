package uk.fuelscope.app;

import android.app.Activity;
import android.content.Intent;
import android.media.AudioManager;
import android.os.Build;
import android.os.VibrationAttributes;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

@CapacitorPlugin(name = "FuelScopeActions")
public class FuelScopeActions extends Plugin {
    static boolean validExport(String kind, String content) {
        return ("png".equals(kind) || "csv".equals(kind) || "json".equals(kind))
            && !content.isEmpty() && content.length() <= 6 * 1024 * 1024;
    }

    private volatile boolean paused;

    @Override
    protected void handleOnPause() { paused = true; }

    @Override
    protected void handleOnResume() { paused = false; }

    // Open only this installation's App info page. No permission is requested here.
    @PluginMethod
    public void openLocationSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.fromParts("package", getContext().getPackageName(), null));
            getActivity().startActivity(intent);
            call.resolve();
        } catch (RuntimeException unavailable) {
            call.reject("App settings unavailable");
        }
    }

    // Read on demand only. No hardware identifiers or volume changes.
    @PluginMethod
    public void mediaStatus(PluginCall call) {
        AudioManager audio = getContext().getSystemService(AudioManager.class);
        JSObject info = new JSObject();
        if (audio != null) {
            info.put("muted", audio.isStreamMute(AudioManager.STREAM_MUSIC));
            info.put("level", audio.getStreamVolume(AudioManager.STREAM_MUSIC));
            info.put("max", audio.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
        }
        call.resolve(info);
    }

    // The stock plugin's one-shot vibration has no usage tag. On API 33+ let
    // Android apply the user's touch settings, including intensity, directly.
    @SuppressWarnings("deprecation")
    @PluginMethod
    public void touchPulse(PluginCall call) {
        int ms = call.getInt("duration", 0);
        if (ms < 1 || ms > 50) {
            call.reject("Invalid duration");
            return;
        }
        try {
            call.resolve(new JSObject().put("result", requestPulse(ms)));
        } catch (SecurityException denied) {
            call.resolve(new JSObject().put("result", "disabled"));
        }
    }

    @SuppressWarnings("deprecation")
    private String requestPulse(int ms) {
        Vibrator motor = getContext().getSystemService(Vibrator.class);
        String result;
        if (motor == null || !motor.hasVibrator()) {
            result = "unavailable";
        } else if (paused) {
            result = "inactive";
        } else if (Build.VERSION.SDK_INT >= 33) {
            motor.vibrate(VibrationEffect.createOneShot(ms, VibrationEffect.DEFAULT_AMPLITUDE),
                new VibrationAttributes.Builder().setUsage(VibrationAttributes.USAGE_TOUCH).build());
            result = "requested";
        } else {
            int enabled = Settings.System.getInt(getContext().getContentResolver(),
                Settings.System.HAPTIC_FEEDBACK_ENABLED, 1);
            result = enabled == 0 ? "disabled" : "capacitor";
        }
        return result;
    }

    // Android chooses the Maps handler or browser. Never navigate the privileged local WebView.
    @PluginMethod
    public void open(PluginCall call) {
        Uri uri = Uri.parse(call.getString("url", ""));
        if (!"https".equals(uri.getScheme()) || uri.getHost() == null || uri.getUserInfo() != null) {
            call.reject("Invalid link");
            return;
        }
        try {
            getActivity().startActivity(new Intent(Intent.ACTION_VIEW, uri).addCategory(Intent.CATEGORY_BROWSABLE));
            call.resolve();
        } catch (RuntimeException unavailable) {
            call.reject("No handler available");
        }
    }

    // A single in-memory payload. Never put the backup contents into an Intent or saved state.
    private byte[] pending;

    @PluginMethod
    public synchronized void save(PluginCall call) {
        String kind = call.getString("kind", "");
        String content = call.getString("content", "");
        if (pending != null || !validExport(kind, content)) {
            call.reject("Export busy, empty or too large");
            return;
        }
        String type;
        String name;
        switch (kind) {
            case "csv": type = "text/csv"; name = "FuelScope-refuels.csv"; break;
            case "json": type = "application/json"; name = "fuelscope-personal.json"; break;
            case "png": type = "image/png"; name = "FuelScope-station.png"; break;
            default: call.reject("Unsupported export"); return;
        }
        try {
            pending = kind.equals("png") ? Base64.decode(content, Base64.DEFAULT) : content.getBytes(StandardCharsets.UTF_8);
            call.getData().remove("content");
            Intent picker = new Intent(Intent.ACTION_CREATE_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE)
                .setType(type).putExtra(Intent.EXTRA_TITLE, name);
            picker.putExtra(Intent.EXTRA_LOCAL_ONLY, true);
            startActivityForResult(call, picker, "writeDocument");
        } catch (RuntimeException unavailable) {
            pending = null;
            call.reject("Unable to open the file picker");
        }
    }

    @ActivityCallback
    private synchronized void writeDocument(PluginCall call, ActivityResult result) {
        byte[] bytes = pending;
        pending = null;
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (bytes == null || uri == null || !"content".equals(uri.getScheme())) {
            call.reject("Please prepare the export again");
            return;
        }
        getBridge().execute(() -> {
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "w")) {
                if (out == null) throw new java.io.IOException();
                out.write(bytes);
            } catch (Exception failed) {
                call.reject("Unable to write the file");
                return;
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }
}
