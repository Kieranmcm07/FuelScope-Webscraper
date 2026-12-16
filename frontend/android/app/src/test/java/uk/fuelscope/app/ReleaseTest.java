package uk.fuelscope.app;

import java.io.*;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.security.*;
import org.junit.*;
import org.junit.rules.TemporaryFolder;
import static org.junit.Assert.*;

public class ReleaseTest {
    @Rule public TemporaryFolder temp=new TemporaryFolder();
    private static KeyPair issuer;
    private static Release release;
    private static final byte[] data={1,2,3,4};

    @BeforeClass public static void fixtures() throws Exception {
        KeyPairGenerator rsa=KeyPairGenerator.getInstance("RSA");
        rsa.initialize(2048);
        issuer=rsa.generateKeyPair(); // Ephemeral fixture only, never written to disk.
        release=new Release("1.3",4,data.length,Release.hex(MessageDigest.getInstance("SHA-256").digest(data)),
            24,"2026-12-15","Test fixture = local only");
    }
    private static byte[] sign(String body) throws Exception {
        Signature signer=Signature.getInstance("SHA256withRSA");
        signer.initSign(issuer.getPrivate());
        signer.update(body.getBytes(StandardCharsets.UTF_8));
        return (body+"signature="+Release.hex(signer.sign())+"\n").getBytes(StandardCharsets.UTF_8);
    }
    @Test public void signedMetadataAndInstalledCode() throws Exception {
        Release r=Release.verify(sign(release.body()),issuer.getPublic());
        assertEquals(release.url(),r.url());
        assertTrue(r.newer(3));assertFalse(r.newer(4));assertFalse(r.newer(5));
        assertFalse(Release.channelAllowed(true,true,Release.ID));
        assertFalse(Release.channelAllowed(true,false,Release.ID+".debug"));
        assertFalse(Release.channelAllowed(false,false,Release.ID));
        assertTrue(Release.channelAllowed(true,false,Release.ID));
    }
    @Test public void releaseFiveCanAcceptSixOnlyWithTheSameIdentity() throws Exception {
        Release next=new Release("1.3.0",6,data.length,release.sha,24,"2026-12-16","Local fixture");
        Release verified=Release.verify(sign(next.body()),issuer.getPublic());
        assertTrue(verified.newer(5));
        assertFalse(verified.newer(6));
        assertEquals(Release.ROOT+"download/android-v6/FuelScope-6.apk",verified.url());
        verified.verifyPackage("uk.fuelscope.app",5,6,"1.3.0",false,24,data,data);
        assertThrows(IllegalArgumentException.class,()->verified.verifyPackage(
            "uk.fuelscope.app",5,6,"1.3.0",false,24,data,new byte[]{42}));
        assertThrows(IllegalArgumentException.class,()->verified.verifyPackage(
            "uk.fuelscope.app.debug",5,6,"1.3.0-debug",true,24,data,data));
    }

    @Test public void consecutiveReleasesAndReplayedMetadata() throws Exception {
        Release next=new Release("1.2.2",5,data.length,release.sha,24,"2026-12-15","Local fixture");
        Release first=Release.verify(sign(release.body()),issuer.getPublic());
        Release second=Release.verify(sign(next.body()),issuer.getPublic());
        second.rejectRollback(first.code);
        assertTrue(second.newer(first.code));
        assertFalse(second.newer(second.code));
        assertThrows(IllegalArgumentException.class,()->first.rejectRollback(second.code));
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        second.copy(new ByteArrayInputStream(data),out,()->false,n->{});
        assertArrayEquals(data,out.toByteArray());
        second.verifyPackage(Release.ID,first.code,5,"1.2.2",false,24,data,data);
    }
    @Test public void evenSignedMalformedFieldsAreRefused() throws Exception {
        String s=release.body();
        for(String bad:new String[]{s.replace(Release.ID,"other.app"),s.replace("channel=release","channel=debug"),
                s.replace("schema=1","schema=2"),s.replace("https://","http://"),s.replace("github.com","github.com.evil"),
                s.replace(release.url(),release.url()+"?extra=1"),s.replace("12-15","02-31"),s.replace("size=4","size=999999999"),
                s+"versionCode=10\n",s.replace("minSdk=24","minSdk=1"),s.replace("versionCode=4","versionCode=-1")}){
            assertThrows(IllegalArgumentException.class,()->Release.verify(sign(bad),issuer.getPublic()));
        }
        assertThrows(IllegalArgumentException.class,()->Release.verify(new byte[8193],issuer.getPublic()));
    }
    @Test public void tamperedOrUntrustedManifestRejected() throws Exception {
        byte[] metadata=sign(release.body());
        KeyPairGenerator other=KeyPairGenerator.getInstance("RSA");
        for(int bits:new int[]{2048,3072}){
            other.initialize(bits);
            PublicKey wrong=other.generateKeyPair().getPublic();
            assertThrows(IllegalArgumentException.class,()->Release.verify(metadata,wrong));
        }
        metadata[release.body().indexOf("fixture")]='X';
        assertThrows(IllegalArgumentException.class,()->Release.verify(metadata,issuer.getPublic()));
    }
    @Test public void verifyArchiveIdentity() {
        release.verifyPackage(Release.ID,3,4,"1.3",false,24,data,data);
        assertThrows(IllegalArgumentException.class,()->release.verifyPackage("other",3,4,"1.3",false,24,data,data));
        assertThrows(IllegalArgumentException.class,()->release.verifyPackage(Release.ID,4,4,"1.3",false,24,data,data));
        assertThrows(IllegalArgumentException.class,()->release.verifyPackage(Release.ID,3,5,"1.3",false,24,data,data));
        assertThrows(IllegalArgumentException.class,()->release.verifyPackage(Release.ID,3,4,"1.3",true,24,data,data));
        assertThrows(IllegalArgumentException.class,()->release.verifyPackage(Release.ID,3,4,"1.3",false,24,data,new byte[]{2}));
    }
    @Test public void consentAndDailyChecks() {
        assertFalse(Release.mayInstall(false,true,true));
        assertFalse(Release.mayInstall(true,false,true));
        assertFalse(Release.mayInstall(true,true,false));
        assertTrue(Release.mayInstall(true,true,true));
        assertFalse(Release.due(false,0,Release.DAY));
        assertFalse(Release.due(true,1,Release.DAY));
        assertTrue(Release.due(true,1,Release.DAY+1));
    }
    private static HttpURLConnection mock(URI uri,int status,String location,byte[] body) throws IOException {
        return new HttpURLConnection(uri.toURL()){
            @Override public void disconnect(){}
            @Override public boolean usingProxy(){return false;}
            @Override public void connect(){}
            @Override public int getResponseCode(){return status;}
            @Override public String getHeaderField(String field){return location;}
            @Override public long getContentLengthLong(){return -1;}
            @Override public InputStream getInputStream(){return new ByteArrayInputStream(body);}
        };
    }
    @Test public void redirectChainConstrainedToOwnerAndAsset() throws Exception {
        String asset="https://release-assets.githubusercontent.com/github-production-release-asset/1471014363/abc-123?token=fixture";
        String tag=Release.ROOT+"download/android-v4/"+Release.MANIFEST;
        byte[] manifest=sign(release.body());
        UpdateTransfer t=new UpdateTransfer(uri->{
            if(uri.toString().equals(Release.LATEST))return mock(uri,302,tag,null);
            if(uri.toString().equals(tag))return mock(uri,302,asset,null);
            assertEquals(asset,uri.toString());
            return mock(uri,200,null,manifest);
        });
        assertArrayEquals(manifest,t.metadata());
        for(String redirect:new String[]{asset.replace("1471014363","23"),asset.replace("https","http"),"https://evil.example/","https://github.com@evil.example/a",tag+"?x"}){
            assertThrows(IllegalArgumentException.class,()->new UpdateTransfer(uri->mock(uri,302,redirect,null)).metadata());
        }
    }
    @Test public void networkOrServiceFailure() {
        assertThrows(SocketTimeoutException.class,()->new UpdateTransfer(uri->{throw new SocketTimeoutException();}).metadata());
        assertThrows(IOException.class,()->new UpdateTransfer(uri->mock(uri,503,null,null)).metadata());
        assertThrows(IllegalArgumentException.class,()->new UpdateTransfer(uri->mock(uri,200,null,new byte[8193])).metadata());
    }
    @Test public void cancelledOrCorruptDownloadsLeaveNoFiles() throws Exception {
        File apk=new File(temp.getRoot(),"release.apk");
        UpdateTransfer t=new UpdateTransfer(uri->mock(uri,200,null,data));
        assertThrows(InterruptedIOException.class,()->t.download(release,apk,n->t.cancel()));
        assertFalse(apk.exists());
        for(byte[] bad:new byte[][]{new byte[]{0,2,3,4},new byte[0],new byte[5]}){
            assertThrows(IllegalArgumentException.class,()->new UpdateTransfer(uri->mock(uri,200,null,bad)).download(release,apk,n->{}));
            assertFalse(apk.exists());
        }
        new UpdateTransfer(uri->mock(uri,200,null,data)).download(release,apk,n->{});
        assertArrayEquals(data,Files.readAllBytes(apk.toPath()));
    }
}
