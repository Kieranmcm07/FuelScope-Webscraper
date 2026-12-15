package uk.fuelscope.app;

import android.content.*;
import android.content.pm.PackageInstaller;
import java.lang.ref.WeakReference;

/** Non-exported. Only the OS gets the explicit per-session status PendingIntent. */
public final class InstallResult extends BroadcastReceiver {
    static WeakReference<FuelScopeUpdates> owner=new WeakReference<>(null);

    @Override public void onReceive(Context context, Intent result) {
        FuelScopeUpdates updates=owner.get();
        if(updates==null || !updates.owns(result.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1))) return;
        int status=result.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION){
            Intent prompt=result.getParcelableExtra(Intent.EXTRA_INTENT);
            if(prompt!=null && updates.showApproval(prompt))return;
            updates.finished("Android approval unavailable. Return to About to retry.");
            return;
        }
        switch(status){
            case PackageInstaller.STATUS_SUCCESS: updates.finished("Android accepted the update."); break;
            case PackageInstaller.STATUS_FAILURE_ABORTED: updates.finished("Installation cancelled or declined."); break;
            case PackageInstaller.STATUS_FAILURE_BLOCKED: updates.finished("Installation blocked by device security or policy. Keep protections enabled."); break;
            case PackageInstaller.STATUS_FAILURE_STORAGE: updates.finished("Android needs more free space."); break;
            case PackageInstaller.STATUS_FAILURE_CONFLICT: updates.finished("Package conflict. Keep the existing app and its data."); break;
            default: updates.finished("Android could not install this update. Keep your current version.");
        }
    }
}
