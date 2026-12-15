package uk.fuelscope.app;

import java.io.*;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.text.SimpleDateFormat;
import java.util.*;
import java.util.function.BooleanSupplier;
import java.util.function.LongConsumer;

/** Shared by the offline signing launcher, Android and the JVM tests. No bridge input. */
final class Release {
    static final String ID = "uk.fuelscope.app";
    static final String ROOT = "https://github.com/Kieranmcm07/FuelScope-Webscraper/releases/";
    static final String MANIFEST = "fuelscope-release.txt";
    static final String LATEST = ROOT + "latest/download/" + MANIFEST;
    static final int MAX_APK = 64 * 1024 * 1024, MAX_METADATA = 8192;
    static final long DAY = 86_400_000L;
    final String version, date, notes, sha;
    final int code, size, minSdk;

    Release(String version, int code, int size, String sha, int minSdk, String date, String notes) {
        require(version.matches("[0-9]{1,5}(\\.[0-9]{1,5}){1,3}") && code > 0 && code <= 2100000000);
        require(size > 0 && size <= MAX_APK && sha.matches("[0-9a-f]{64}") && minSdk >= 24 && minSdk <= 999);
        SimpleDateFormat format = new SimpleDateFormat("yyyy-MM-dd", Locale.ROOT);
        format.setLenient(false);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        require(date.matches("20\\d\\d-\\d\\d-\\d\\d") && format.parse(date, new java.text.ParsePosition(0)) != null);
        require(!notes.trim().isEmpty() && notes.length() <= 800 && !notes.matches("(?s).*[\\p{Cc}\\p{Cf}\\p{Zl}\\p{Zp}].*"));
        this.version=version; this.code=code; this.size=size; this.sha=sha;
        this.minSdk=minSdk; this.date=date; this.notes=notes;
    }

    static void require(boolean valid) {
        if (!valid) throw new IllegalArgumentException("Release verification failed");
    }
    static boolean due(boolean enabled, long last, long now) {
        return enabled && (last == 0 || now < last || now - last >= DAY);
    }
    static boolean channelAllowed(boolean approved, boolean debug, String id) {
        return approved && !debug && ID.equals(id);
    }
    static boolean mayInstall(boolean permitted, boolean foreground, boolean verified) {
        return permitted && foreground && verified;
    }
    void rejectRollback(int highestVerified) {
        require(code>=highestVerified);
    }
    boolean newer(long installed) { return code > installed; }
    static String fileName(int code) { return "FuelScope-" + code + ".apk"; }
    String url() { return ROOT + "download/android-v" + code + "/" + fileName(code); }

    // Canonical UTF-8 with LF endings. Exact re-encoding rejects extra, duplicate or reordered fields.
    String body() {
        return "schema=1\napplicationId=" + ID + "\nchannel=release\nversionName=" + version
            + "\nversionCode=" + code + "\nurl=" + url() + "\nsize=" + size + "\nsha256=" + sha
            + "\nminSdk=" + minSdk + "\nreleaseDate=" + date + "\nnotes=" + notes + "\n";
    }
    private static String field(String line) { return line.substring(line.indexOf('=') + 1); }
    static Release verify(byte[] data, PublicKey installed) throws GeneralSecurityException {
        require(data.length <= MAX_METADATA);
        String[] lines = new String(data, StandardCharsets.UTF_8).split("\n", -1);
        require(lines.length == 13);
        Release r = new Release(field(lines[3]), Integer.parseInt(field(lines[4])), Integer.parseInt(field(lines[6])),
            field(lines[7]), Integer.parseInt(field(lines[8])), field(lines[9]), field(lines[10]));
        String signature = field(lines[11]);
        require(signature.matches("(?:[a-f0-9]{2}){256,512}"));
        require(Arrays.equals(data, (r.body()+"signature="+signature+"\n").getBytes(StandardCharsets.UTF_8)));
        require(installed instanceof java.security.interfaces.RSAPublicKey
            && signature.length()/2 == (((java.security.interfaces.RSAPublicKey)installed).getModulus().bitLength()+7)/8);
        byte[] bytes = new byte[signature.length()/2];
        for (int i=0; i<bytes.length; i++) bytes[i]=(byte)Integer.parseInt(signature.substring(i*2,i*2+2),16);
        Signature verifier=Signature.getInstance("SHA256withRSA");
        verifier.initVerify(installed);
        verifier.update(r.body().getBytes(StandardCharsets.UTF_8));
        require(verifier.verify(bytes));
        return r;
    }

    // GitHub redirects the latest manifest to its tag, then to a short-lived asset URL.
    static boolean allowedRedirect(URI uri, boolean manifest) {
        if (!"https".equals(uri.getScheme()) || uri.getRawUserInfo()!=null || uri.getPort()!=-1 || uri.getRawFragment()!=null) return false;
        if (manifest && uri.toString().startsWith(ROOT) &&
            uri.toString().substring(ROOT.length()).matches("download/android-v[1-9][0-9]{0,9}/fuelscope-release\\.txt")) return true;
        return "release-assets.githubusercontent.com".equals(uri.getRawAuthority()) &&
            uri.getRawPath().matches("/github-production-release-asset/1471014363/[a-zA-Z0-9-]{1,128}");
    }

    static String hex(byte[] bytes) {
        StringBuilder result = new StringBuilder();
        for (byte b : bytes) result.append(Integer.toHexString((b & 255) | 256).substring(1));
        return result.toString();
    }
    void copy(InputStream in, OutputStream out, BooleanSupplier cancelled, LongConsumer progress)
            throws IOException, GeneralSecurityException {
        MessageDigest digest=MessageDigest.getInstance("SHA-256");
        byte[] buffer=new byte[32768];
        long count=0;
        for (int n; (n=in.read(buffer))!=-1;) {
            if (cancelled.getAsBoolean()) throw new InterruptedIOException();
            count+=n;
            require(count<=size);
            digest.update(buffer,0,n);
            out.write(buffer,0,n);
            progress.accept(count);
        }
        if (cancelled.getAsBoolean()) throw new InterruptedIOException();
        require(count==size && sha.equals(hex(digest.digest())));
    }
    void verifyPackage(String id, long installedCode, long apkCode, String name, boolean debug,
                       int sdk, byte[] installedSigner, byte[] signer) {
        require(ID.equals(id) && code>installedCode && apkCode==code && version.equals(name)
            && !debug && minSdk==sdk && installedSigner.length>0 && Arrays.equals(installedSigner,signer));
    }
}
