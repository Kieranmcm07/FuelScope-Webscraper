package uk.fuelscope.app;

import android.app.AlertDialog;
import android.app.PendingIntent;
import android.content.*;
import android.content.pm.*;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.lang.ref.WeakReference;
import java.net.SocketTimeoutException;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.cert.CertificateFactory;
import java.util.concurrent.*;

/** The bridge has no URL, filename, version, signer or Intent parameters. */
@CapacitorPlugin(name="FuelScopeUpdates")
public final class FuelScopeUpdates extends Plugin {
    private final ExecutorService worker=Executors.newSingleThreadExecutor();
    private SharedPreferences prefs;
    private File cache;
    private PublicKey key;
    private byte[] signer;
    private boolean enabled;
    private long installedCode=BuildConfig.VERSION_CODE;
    private String installedName=BuildConfig.VERSION_NAME;
    private volatile boolean foreground, destroyed;
    private volatile int session=-1;
    private Release offer;
    private File verified;
    private UpdateTransfer transfer;
    private String phase="idle", message="";
    private int percent;

    @Override public void load(){
        prefs=getContext().getSharedPreferences("apk-updates",Context.MODE_PRIVATE);
        cache=new File(getContext().getCacheDir(),"apk-updates");
        if(!Release.channelAllowed(BuildConfig.UPDATES,BuildConfig.DEBUG,getContext().getPackageName()))return;
        try {
            PackageManager pm=getContext().getPackageManager();
            PackageInfo current=pm.getPackageInfo(Release.ID,flags());
            installedCode=versionCode(current);
            installedName=current.versionName;
            if((current.applicationInfo.flags & ApplicationInfo.FLAG_DEBUGGABLE)!=0)return;
            signer=certificate(current);
            key=CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(signer)).getPublicKey();
            if(!"RSA".equals(key.getAlgorithm()))return;
            enabled=true;
            InstallResult.owner=new WeakReference<>(this);
            File[] leftovers=cache.listFiles();
            if(leftovers!=null)for(File file:leftovers)if(file.getName().endsWith(".apk"))file.delete();
            String cached=prefs.getString("manifest","");
            if(!cached.isEmpty()){
                Release r=Release.verify(cached.getBytes(StandardCharsets.UTF_8),key);
                if(eligible(r)){
                    offer=r;
                    message="Previously checked release. Check again for the latest version.";
                }
            }
        } catch(Exception invalid){ message="Release verification unavailable. Check the installed build."; }
    }

    private static long versionCode(PackageInfo info){
        return Build.VERSION.SDK_INT>=28?info.getLongVersionCode():info.versionCode;
    }
    private static int flags(){
        return Build.VERSION.SDK_INT>=28 ? PackageManager.GET_SIGNING_CERTIFICATES : PackageManager.GET_SIGNATURES;
    }
    private static byte[] certificate(PackageInfo info){
        android.content.pm.Signature[] signatures=Build.VERSION.SDK_INT>=28
            ? info.signingInfo.getApkContentsSigners() : info.signatures;
        Release.require(signatures!=null && signatures.length==1);
        return signatures[0].toByteArray();
    }
    private boolean eligible(Release r){return r.newer(installedCode)&&r.minSdk<=Build.VERSION.SDK_INT;}
    private long last(){return prefs.getLong("last",0);}
    private boolean automatic(){return prefs.getBoolean("auto",false);}
    private boolean allowed(){
        return Build.VERSION.SDK_INT<26 || getContext().getPackageManager().canRequestPackageInstalls();
    }
    private boolean visible(){return foreground && !destroyed && !getActivity().isFinishing();}
    private void ui(Runnable task){
        if(!destroyed)getActivity().runOnUiThread(()->{if(!destroyed)task.run();});
    }

    private JSObject snapshot(){
        JSObject state=new JSObject().put("name",installedName).put("code",installedCode)
            .put("channel",BuildConfig.DEBUG?"debug":"release").put("enabled",enabled)
            .put("automatic",automatic()).put("last",last()).put("phase",phase)
            .put("message",message).put("percent",percent).put("permitted",enabled && allowed());
        long later=prefs.getLong("later",0);
        if(System.currentTimeMillis()<later){
            state.put("message","Deferred for 24 hours. Check manually to see it sooner.");
        } else if(offer!=null){
            state.put("reminder",later>0?later:prefs.getLong("reminder",0));
            state.put("offer",new JSObject().put("version",offer.version).put("code",offer.code)
                .put("date",offer.date).put("notes",offer.notes).put("size",offer.size));
        }
        return state;
    }
    private void emit(){notifyListeners("status",snapshot());}
    private void state(String next,String text){phase=next;message=text;emit();}
    private void discard(){if(verified!=null){verified.delete();verified=null;}}
    private void stop(){
        if(transfer!=null){transfer.cancel();transfer=null;state("idle","Transfer cancelled.");}
    }
    @Override protected void handleOnResume(){
        foreground=true;
        if(!enabled)return;
        emit();
        long now=System.currentTimeMillis();
        if(now>=prefs.getLong("later",0) && Release.due(automatic(),last(),now) && phase.equals("idle")) check();
    }
    @Override protected void handleOnPause(){foreground=false;stop();}
    @Override protected void handleOnDestroy(){
        destroyed=true;
        if(transfer!=null)transfer.cancel();
        discard();
        worker.shutdownNow();
        if(InstallResult.owner.get()==this)InstallResult.owner.clear();
    }

    @PluginMethod public void status(PluginCall call){ui(()->call.resolve(snapshot()));}
    @PluginMethod public void action(PluginCall call){
        ui(()->{
            if(!enabled || !visible()){call.reject("Updates unavailable");return;}
            String action=call.getString("action","");
            if(action.equals("cancel"))stop();
            else if(action.equals("auto")){
                prefs.edit().putBoolean("auto",call.getBoolean("value",false)).apply();
                emit();
            } else if(phase.equals("idle") || phase.equals("ready")){
                switch(action){
                    case "check": check();break;
                    case "later":
                        prefs.edit().putLong("later",System.currentTimeMillis()+Release.DAY).apply();
                        discard();
                        state("idle","Deferred for 24 hours. Check manually to see it sooner.");
                        break;
                    case "permission":
                        if(offer!=null && Build.VERSION.SDK_INT>=26 && !allowed()){
                            try{
                                getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                                    Uri.parse("package:"+Release.ID)));
                            }catch(RuntimeException denied){state(phase,"Android installation settings unavailable.");}
                        }
                        break;
                    case "download":
                        if(offer!=null && verified==null && allowed()){
                            Release selected=offer;
                            new AlertDialog.Builder(getActivity()).setTitle("Download FuelScope "+selected.version+"?")
                                .setMessage("This may use mobile data. Android will ask separately before installing.")
                                .setNegativeButton("Cancel",null).setPositiveButton("Download",(dialog,which)->{
                                    if(visible() && selected==offer && phase.equals("idle")) download(selected);
                                }).show();
                        }
                        break;
                    case "install":
                        if(Release.mayInstall(allowed(),visible(),verified!=null && offer!=null && phase.equals("ready")))install(offer,verified);
                        break;
                }
            }
            call.resolve();
        });
    }

    private void check(){
        discard();offer=null;
        long now=System.currentTimeMillis(),later=prefs.getLong("later",0);
        SharedPreferences.Editor attempt=prefs.edit().putLong("last",now).remove("manifest").remove("later");
        if(later>0 && now>=later)attempt.putLong("reminder",later);
        attempt.apply();
        UpdateTransfer operation=transfer=new UpdateTransfer();
        state("checking","Checking GitHub Releases…");
        worker.execute(()->{
            try {
                byte[] data=operation.metadata();
                Release candidate=Release.verify(data,key);
                candidate.rejectRollback(prefs.getInt("highestVerified",0));
                ui(()->{
                    if(transfer!=operation)return;
                    transfer=null;
                    prefs.edit().putString("manifest",new String(data,StandardCharsets.UTF_8)).putInt("highestVerified",candidate.code).apply();
                    if(eligible(candidate))offer=candidate;
                    state("idle",offer!=null?"A signed update is available.":candidate.newer(installedCode)
                        ?"The newer release needs a later Android version.":"No newer release found.");
                });
            }catch(Exception error){failed(operation,error);}
        });
    }
    private void failed(UpdateTransfer operation,Exception error){
        ui(()->{
            if(transfer!=operation)return;
            transfer=null;
            state("idle",error instanceof SocketTimeoutException || error instanceof InterruptedIOException
                ?"Connection timed out. Try again later.":error instanceof IOException
                ?"Update service or storage unavailable. Check your connection and free space."
                :"Release verification failed. Keep your current version.");
        });
    }
    private void verifyArchive(Release r, File file){
        PackageInfo apk=getContext().getPackageManager().getPackageArchiveInfo(file.getAbsolutePath(),flags());
        Release.require(apk!=null && apk.applicationInfo!=null);
        r.verifyPackage(apk.packageName,installedCode,versionCode(apk),
            apk.versionName,(apk.applicationInfo.flags & ApplicationInfo.FLAG_DEBUGGABLE)!=0,
            apk.applicationInfo.minSdkVersion,signer,certificate(apk));
    }
    private void download(Release selected){
        UpdateTransfer operation=transfer=new UpdateTransfer();
        percent=0;
        state("downloading","Downloading the signed release…");
        worker.execute(()->{
            File file=null;
            try{
                if(!cache.isDirectory() && !cache.mkdirs())throw new IOException();
                file=File.createTempFile("release-",".apk",cache);
                int[] previous={0};
                operation.download(selected,file,bytes->{
                    int current=(int)(bytes*100/selected.size);
                    if(current!=previous[0]){
                        previous[0]=current;
                        ui(()->{if(transfer==operation){percent=current;emit();}});
                    }
                });
                verifyArchive(selected,file);
                File complete=file;
                getActivity().runOnUiThread(()->{
                    if(destroyed || transfer!=operation){complete.delete();return;}
                    transfer=null;
                    verified=complete;
                    state("ready","Package, version, checksum and signing identity verified.");
                });
            }catch(Exception error){if(file!=null)file.delete();failed(operation,error);}
        });
    }

    private void install(Release selected,File file){
        state("installing","Waiting for Android approval…");
        worker.execute(()->{
            PackageInstaller installer=getContext().getPackageManager().getPackageInstaller();
            try{
                verifyArchive(selected,file);
                PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
                params.setAppPackageName(Release.ID);
                params.setSize(selected.size);
                if(Build.VERSION.SDK_INT>=31)params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
                session=installer.createSession(params);
                try(PackageInstaller.Session target=installer.openSession(session)){
                    try(InputStream in=new FileInputStream(file); OutputStream out=target.openWrite("base.apk",0,selected.size)){
                        selected.copy(in,out,()->!foreground || destroyed,n->{});
                        target.fsync(out);
                    }
                    if(!foreground || destroyed || !allowed())throw new SecurityException();
                    Intent status=new Intent(getContext(),InstallResult.class).setAction(Release.ID+".UPDATE."+session);
                    int flags=PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0);
                    PendingIntent callback=PendingIntent.getBroadcast(getContext(),session,status,flags);
                    target.commit(callback.getIntentSender());
                }
            }catch(Exception denied){
                if(destroyed && session>=0)try{installer.abandonSession(session);}catch(RuntimeException ignored){}
                ui(()->finished("Installation could not start. Check Android approval and free space."));
            } finally {file.delete();}
        });
    }
    boolean owns(int id){return id>=0 && id==session;}
    boolean showApproval(Intent prompt){
        if(!visible())return false;
        try{getActivity().startActivity(prompt);return true;}
        catch(RuntimeException blocked){return false;}
    }
    void finished(String text){
        int id=session;session=-1;
        if(id>=0)try{getContext().getPackageManager().getPackageInstaller().abandonSession(id);}catch(RuntimeException ignored){}
        discard();
        state("idle",text);
    }
}
