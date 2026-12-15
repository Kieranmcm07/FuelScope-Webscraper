package uk.fuelscope.app;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.file.*;
import java.security.*;
import java.security.cert.Certificate;
import java.util.*;

/** Windows launcher helper. Gradle and the frontend never receive signing credentials. */
public final class SignRelease {
    private static final Path HOME=Path.of(System.getProperty("user.home"),".fuelscope","signing");
    private static final Path KEY=HOME.resolve("release.p12"), PIN=HOME.resolve("certificate.sha256");
    private static final Path BIN=Path.of(System.getProperty("java.home"),"bin");
    private static final Path SDK=Path.of(System.getenv("SDK"));
    private static final Path OUTPUT=Path.of("android/app/build/outputs/apk/release").toAbsolutePath();
    private static final Path VERIFIED=Path.of("android/app/build/verified-apks").toAbsolutePath();
    private static final String ALIAS="fuelscope";
    private static final Console CONSOLE=System.console();

    private static void check(boolean ok,String message) {
        if(!ok) throw new IllegalArgumentException(message);
    }
    private static void confirm(String text) {
        check(CONSOLE!=null && text.equals(CONSOLE.readLine("Type %s to approve, or press Enter to stop: ",text)), "Cancelled. Use an interactive Command Prompt.");
    }
    private static String fingerprint(Certificate certificate) throws Exception {
        return Release.hex(MessageDigest.getInstance("SHA-256").digest(certificate.getEncoded()));
    }
    private static KeyStore unlock(char[] password) throws Exception {
        KeyStore store=KeyStore.getInstance("PKCS12");
        try(InputStream stream=Files.newInputStream(KEY)){store.load(stream,password);}
        check(store.size()==1 && store.isKeyEntry(ALIAS),"Unexpected signing alias.");
        return store;
    }
    private static void create() throws Exception {
        check(!Files.exists(HOME),"Signing directory already exists. Preserve it. Never recreate a lost key.");
        System.out.println("This creates a permanent, irreplaceable signing identity at "+KEY);
        confirm("CREATE PERMANENT KEY");
        Files.createDirectories(HOME.getParent());
        Files.createDirectory(HOME);
        Process process=new ProcessBuilder(BIN.resolve("keytool.exe").toString(),"-genkeypair","-keystore",KEY.toString(),
            "-storetype","PKCS12","-alias",ALIAS,"-keyalg","RSA","-keysize","3072","-sigalg","SHA256withRSA",
            "-validity","12000","-dname","CN=FuelScope").inheritIO().start();
        check(process.waitFor()==0,"Key creation did not complete. Inspect the signing directory before any further action.");
        char[] password=CONSOLE.readPassword("Repeat the password to verify and record the public certificate fingerprint: ");
        try {
            String pin=fingerprint(unlock(password).getCertificate(ALIAS));
            Files.writeString(PIN,pin+"\n",StandardOpenOption.CREATE_NEW);
            System.out.println("Certificate SHA-256: "+pin+"\nBack up the signing folder and protect the password separately.");
        } finally {Arrays.fill(password,'\0');}
    }
    private static String run(String... args) throws Exception {
        Process process=new ProcessBuilder(args).redirectErrorStream(true).start();
        String output=new String(process.getInputStream().readAllBytes(),StandardCharsets.UTF_8);
        check(process.waitFor()==0,"Android build tool verification failed.");
        return output;
    }
    private static void inspect(Path apk, int code, String name, boolean updates) throws Exception {
        String info=run(SDK.resolve("aapt.exe").toString(),"dump","badging",apk.toString());
        check(info.contains("package: name='"+Release.ID+"' versionCode='"+code+"' versionName='"+name+"'")
            && !info.contains("application-debuggable") && info.contains("sdkVersion:'24'")
            && info.contains("targetSdkVersion:'36'") && info.contains("android.permission.REQUEST_INSTALL_PACKAGES")==updates,
            "Wrong application ID, version, debug flag, SDK or installer permission.");
    }
    // Re-check a finished folder independently, using only the public certificate pin.
    private static void verifyFolder(Path folder,int code,String name,boolean updates,String pin) throws Exception {
        Path apk=folder.resolve(Release.fileName(code));
        Path manifest=folder.resolve(Release.MANIFEST);
        Path checksum=folder.resolve(apk.getFileName()+".sha256");
        try(var entries=Files.list(folder)){
            check(!Files.isSymbolicLink(folder) && entries.count()==3,"Expected exactly three release files.");
        }
        for(Path file:List.of(apk,manifest,checksum))
            check(Files.isRegularFile(file,LinkOption.NOFOLLOW_LINKS),"Missing file or unexpected symbolic link.");
        check(Files.size(apk)<=Release.MAX_APK && Files.size(manifest)<=Release.MAX_METADATA && Files.size(checksum)<256,
            "Unexpected release file size.");
        String report=run(BIN.resolve("java.exe").toString(),"-jar",SDK.resolve("lib/apksigner.jar").toString(),
            "verify","--verbose","--print-certs-pem",apk.toString());
        int start=report.indexOf("-----BEGIN CERTIFICATE-----");
        check(start>=0 && report.lines().anyMatch("Number of signers: 1"::equals),"Unexpected APK signer count.");
        Certificate cert=java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(
            new ByteArrayInputStream(report.substring(start).getBytes(StandardCharsets.US_ASCII)));
        check(fingerprint(cert).equals(pin),"APK signer differs from your stored public fingerprint.");
        inspect(apk,code,name,updates);
        Release r=Release.verify(Files.readAllBytes(manifest),cert.getPublicKey());
        check(r.code==code && r.version.equals(name) && r.minSdk==24,"Manifest does not match the APK.");
        try(InputStream in=Files.newInputStream(apk)){
            r.copy(in,OutputStream.nullOutputStream(),()->false,n->{});
        }
        check(Files.readString(checksum).equals(r.sha+"  "+apk.getFileName()+"\n"),"Incorrect checksum file.");
        System.out.println("Certificate SHA-256: "+pin+"\nAPK SHA-256: "+r.sha);
        System.out.println("Verified "+Release.ID+" "+name+" ("+code+") with update support: "+updates);
        if(updates)System.out.println("Review for tag android-v"+code+" at "+Release.ROOT);
    }
    private static void approve(int code,String name) {
        System.out.println("Enable signed GitHub updates in "+Release.ID+" "+name+" ("+code+")?");
        System.out.println(Release.ROOT+"\nRequires an approved source and distribution policy review.");
        System.out.println("Only user-approved downloads and Android-approved installation. No uploads.");
        confirm("ENABLE UPDATES");
    }
    private static void sign(int code,String name,boolean updates,String pin) throws Exception {
        Path unsigned=OUTPUT.resolve("app-release-unsigned.apk");
        inspect(unsigned,code,name,updates);
        System.out.println("Signing "+Release.ID+" "+name+" ("+code+"). Public update checks enabled in build: "+updates);
        System.out.println("Compare this public fingerprint with your offline record: "+pin);
        Files.createDirectories(VERIFIED);
        try(var entries=Files.list(VERIFIED)){
            check(entries.map(path->path.getFileName().toString()).filter(n->n.matches("verified-[0-9]+"))
                .noneMatch(n->Long.parseLong(n.substring(9))>=code),
                "An equal or higher verified code already exists. Check published versions and increment versionCode.");
        }
        confirm("SIGN RELEASE");
        String date=CONSOLE.readLine("Owner-selected release date (YYYY-MM-DD): ");
        String notes=CONSOLE.readLine("Short public release notes (one line, max 800 characters): ");
        new Release(name,code,1,"0".repeat(64),24,date,notes);
        Path verified=VERIFIED;
        Path destination=verified.resolve("verified-"+code);
        check(!Files.exists(destination),"Verified output already exists. Increase versionCode before another release.");
        char[] password=CONSOLE.readPassword("Keystore password: ");
        check(password!=null && password.length>0,"Password required.");
        try {
            KeyStore store=unlock(password);
            Certificate cert=store.getCertificate(ALIAS);
            check(fingerprint(cert).equals(pin),"Signing certificate changed. Restore the original key and fingerprint.");
            Path staging=Files.createTempDirectory(verified,"unverified-");
            Path apk=staging.resolve(Release.fileName(code));
            String java=BIN.resolve("java.exe").toString(),jar=SDK.resolve("lib/apksigner.jar").toString();
            Process signer=new ProcessBuilder(java,"-jar",jar,"sign","--ks",KEY.toString(),"--ks-key-alias",ALIAS,
                "--ks-pass","stdin","--v4-signing-enabled","false","--out",apk.toString(),unsigned.toString())
                .redirectError(ProcessBuilder.Redirect.INHERIT).redirectOutput(ProcessBuilder.Redirect.INHERIT).start();
            try(Writer writer=new OutputStreamWriter(signer.getOutputStream(),StandardCharsets.UTF_8)){
                writer.write(password);writer.write('\n');
            }
            check(signer.waitFor()==0,"APK signing failed.");
            String result=run(java,"-jar",jar,"verify","--verbose","--print-certs",apk.toString());
            check(result.contains("Signer #1 certificate SHA-256 digest: "+pin) && result.contains("Number of signers: 1"),
                "Unexpected APK signer.");
            inspect(apk,code,name,updates);
            byte[] bytes=Files.readAllBytes(apk);
            String sha=Release.hex(MessageDigest.getInstance("SHA-256").digest(bytes));
            Release release=new Release(name,code,bytes.length,sha,24,date,notes);
            Signature signature=Signature.getInstance("SHA256withRSA");
            signature.initSign((PrivateKey)store.getKey(ALIAS,password));
            signature.update(release.body().getBytes(StandardCharsets.UTF_8));
            String metadata=release.body()+"signature="+Release.hex(signature.sign())+"\n";
            Release.verify(metadata.getBytes(StandardCharsets.UTF_8),cert.getPublicKey());
            Files.writeString(staging.resolve(Release.MANIFEST),metadata);
            Files.writeString(staging.resolve(apk.getFileName()+".sha256"),sha+"  "+apk.getFileName()+"\n");
            verifyFolder(staging,code,name,updates,pin);
            Files.move(staging,destination);
            System.out.println("Verified: "+destination.resolve(apk.getFileName())+"\nSHA-256: "+sha+"\nNothing published or installed.");
        } finally {Arrays.fill(password,'\0');}
    }
    public static void main(String[] args) {
        try {
            Properties props=new Properties();
            try(InputStream in=Files.newInputStream(Path.of("android/version.properties"))){props.load(in);}
            int code=Integer.parseInt(props.getProperty("versionCode"));
            String name=props.getProperty("versionName");
            boolean enabled=args.length>1?"true".equals(args[1]):"true".equals(props.getProperty("enableUpdates"));
            if("approve".equals(args[0])) {approve(code,name);return;}
            if("inspect".equals(args[0])) {
                inspect(OUTPUT.resolve("app-release-unsigned.apk"),code,name,enabled);
                System.out.println("Unsigned metadata verified only.");return;
            }
            Path root=Path.of("..").toRealPath();
            Path parent=HOME;
            while(!Files.exists(parent)) parent=parent.getParent();
            check(!parent.toRealPath().startsWith(root) && !HOME.startsWith(root),"Signing directory must be outside the repository.");
            if("create".equals(args[0])) {create();return;}
            check(Files.isRegularFile(PIN,LinkOption.NOFOLLOW_LINKS) &&
                ("verify".equals(args[0]) || Files.isRegularFile(KEY,LinkOption.NOFOLLOW_LINKS)),
                "No release key and fingerprint at "+HOME+". Restore your backup, or for the first key only run build-release.bat --create-key with owner approval.");
            String pin=Files.readString(PIN).trim();
            check(pin.matches("[a-f0-9]{64}"),"Invalid certificate fingerprint.");
            if("verify".equals(args[0])){
                Path folder=VERIFIED.resolve("verified-"+code);
                verifyFolder(folder,code,name,true,pin);
                System.out.println("Ready for owner review: "+folder+"\nNothing published.");
                return;
            }
            check(!KEY.toRealPath().startsWith(root),"Signing material must be outside the repository.");
            if("check".equals(args[0]))System.out.println("Signing files present. Identity is verified after secure password entry.");
            else if("sign".equals(args[0]))sign(code,name,enabled,pin);
        } catch(Exception failed) {
            System.err.println(failed instanceof IllegalArgumentException ? failed.getMessage() :
                "Release operation failed. Check the signing folder, password, version and Android SDK tools.");
            System.exit(1);
        }
    }
}
