package uk.fuelscope.app;

import android.app.Activity;
import android.content.Intent;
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
