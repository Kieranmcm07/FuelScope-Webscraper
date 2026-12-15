package uk.fuelscope.app;

import java.io.*;
import java.net.*;
import java.security.*;
import java.util.concurrent.TimeUnit;
import java.util.function.LongConsumer;
import javax.net.ssl.HttpsURLConnection;

/** One bounded, cancellable operation. Production connections always use system TLS. */
final class UpdateTransfer {
    interface Connector { HttpURLConnection open(URI uri) throws IOException; }
    private final Connector connector;
    private volatile HttpURLConnection active;
    private volatile boolean cancelled;
    private long deadline;

    UpdateTransfer() { this(uri -> (HttpsURLConnection)uri.toURL().openConnection()); }
    UpdateTransfer(Connector connector) { this.connector=connector; }

    void cancel() {
        cancelled=true;
        HttpURLConnection connection=active;
        if(connection!=null) new Thread(connection::disconnect,"stop-update").start();
    }
    boolean cancelled() { return cancelled; }
    private void check() throws IOException {
        if(cancelled) throw new InterruptedIOException();
        if(System.nanoTime()>deadline) throw new SocketTimeoutException();
    }

    private InputStream open(Release release) throws IOException {
        boolean manifest=release==null;
        deadline=System.nanoTime()+TimeUnit.SECONDS.toNanos(manifest?30:240);
        URI uri=URI.create(manifest?Release.LATEST:release.url());
        for(int hop=0;hop<=3;hop++){
            check();
            HttpURLConnection connection=connector.open(uri);
            active=connection;
            connection.setInstanceFollowRedirects(false);
            connection.setConnectTimeout(10000);
            connection.setReadTimeout(15000);
            connection.setUseCaches(false);
            connection.setRequestProperty("Accept-Encoding","identity");
            check();
            int status=connection.getResponseCode();
            if(status==200){
                long length=connection.getContentLengthLong();
                if(length>=0) Release.require(manifest ? length<=Release.MAX_METADATA : length==release.size);
                return connection.getInputStream();
            }
            if(status!=301 && status!=302 && status!=303 && status!=307 && status!=308)
                throw new IOException("Release service unavailable");
            String redirect=connection.getHeaderField("Location");
            connection.disconnect();
            Release.require(redirect!=null && redirect.length()<8192);
            uri=uri.resolve(redirect);
            Release.require(Release.allowedRedirect(uri,manifest));
        }
        throw new IOException("Redirect limit");
    }
    private void close(){ if(active!=null) active.disconnect(); active=null; }

    byte[] metadata() throws IOException {
        try(InputStream in=open(null);ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] buffer=new byte[1024];
            for(int n;(n=in.read(buffer))!=-1;){
                check();
                Release.require(out.size()+n<=Release.MAX_METADATA);
                out.write(buffer,0,n);
            }
            check();
            return out.toByteArray();
        } finally { close(); }
    }

    void download(Release release, File file, LongConsumer progress) throws IOException,GeneralSecurityException {
        boolean success=false;
        try{
            try(InputStream in=open(release);OutputStream out=new FileOutputStream(file)){
                release.copy(in,out,()->cancelled || System.nanoTime()>deadline,progress);
            }
            check();
            success=true;
        } finally {
            close();
            if(!success) file.delete();
        }
    }
}
