package uk.fuelscope.app;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.util.zip.ZipFile;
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
    private static String stage="initialise release tool";
    private static void step(String name) { stage=name; System.out.println("[release] "+name); }
    private static final class ToolFailure extends IOException {
        ToolFailure(String name,int code) { super(name+" exited with code "+code); }
    }

    private static final class ValidationFailure extends IllegalArgumentException {
        ValidationFailure(String message) { super(message); }
    }
    private static void check(boolean ok,String message) {
        if(!ok) throw new ValidationFailure(message);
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
        int exit=process.waitFor();
        if(exit!=0) throw new ToolFailure(Path.of(args[0]).getFileName().toString(),exit);
        return output;
    }
    private static void inspect(Path apk, int code, String name, boolean updates) throws Exception {
        check(Files.isRegularFile(apk,LinkOption.NOFOLLOW_LINKS) && Files.size(apk)>0 && Files.size(apk)<=Release.MAX_APK,
            "Missing APK, unexpected symbolic link or invalid APK size.");
        String info=run(SDK.resolve("aapt.exe").toString(),"dump","badging",apk.toString());
        check(info.contains("package: name='"+Release.ID+"' versionCode='"+code+"' versionName='"+name+"'")
            && !info.contains("application-debuggable") && info.contains("sdkVersion:'24'")
            && info.contains("targetSdkVersion:'36'") && info.contains("android.permission.REQUEST_INSTALL_PACKAGES")==updates,
            "Wrong application ID, version, debug flag, SDK or installer permission.");
        check(apkUpdates(apk)==updates,"Packaged BuildConfig.UPDATES differs from the approved update channel. Rebuild with the correct option.");
    }
    // Read the actual packaged BuildConfig boolean, not stale generated Java or Gradle files.
    // DEX static values are encoded in static-field order; omitted trailing values default to false.
    private static int uleb(ByteBuffer b) {
        int v=0;
        for(int i=0;i<5;i++) { int n=b.get()&255; v|=(n&127)<<(7*i); if((n&128)==0)return v; }
        throw new IllegalArgumentException("Invalid DEX integer.");
    }
    private static String dexString(ByteBuffer b,int index) {
        check(index>=0 && index<b.getInt(56),"Invalid DEX string index.");
        ByteBuffer r=b.duplicate().order(ByteOrder.LITTLE_ENDIAN);
        r.position(b.getInt(b.getInt(60)+4*index)); uleb(r);
        StringBuilder value=new StringBuilder();
        for(int n;(n=r.get()&255)!=0;) { check(value.length()<4096,"Unexpected DEX identifier length."); value.append((char)n); }
        return value.toString();
    }
    private static Boolean dexUpdates(byte[] data) {
        ByteBuffer b=ByteBuffer.wrap(data).order(ByteOrder.LITTLE_ENDIAN);
        check(data.length>=112 && b.getInt(0)==0x0a786564 && b.getInt(32)==data.length && b.getInt(40)==0x12345678,"Unsupported DEX header.");
        int classes=b.getInt(96), table=b.getInt(100);
        check(classes>=0 && table>=0 && table+32L*classes<=data.length,"Invalid DEX class table.");
        for(int i=0;i<classes;i++) {
            int c=table+32*i, type=b.getInt(c);
            if(!dexString(b,b.getInt(b.getInt(68)+4*type)).equals("Luk/fuelscope/app/BuildConfig;"))continue;
            ByteBuffer fields=b.duplicate().order(ByteOrder.LITTLE_ENDIAN);
            fields.position(b.getInt(c+24)); int count=uleb(fields); uleb(fields); uleb(fields); uleb(fields);
            int field=0, target=-1;
            for(int j=0;j<count;j++) {
                field+=uleb(fields); uleb(fields);
                int f=b.getInt(84)+8*field;
                if(dexString(b,b.getInt(f+4)).equals("UPDATES")) {
                    int fieldType=b.getShort(f+2)&65535;
                    check(dexString(b,b.getInt(b.getInt(68)+4*fieldType)).equals("Z"),"UPDATES is not boolean.");
                    target=j;
                }
            }
            check(target>=0,"Packaged BuildConfig.UPDATES missing.");
            int offset=b.getInt(c+28);
            if(offset==0)return false;
            ByteBuffer values=b.duplicate().order(ByteOrder.LITTLE_ENDIAN); values.position(offset);
            int n=uleb(values); check(n<=count,"Invalid DEX static value count.");
            if(target>=n)return false;
            for(int j=0;j<=target;j++) {
                int h=values.get()&255, kind=h&31, arg=h>>>5;
                if(j==target) { check(kind==31 && arg<=1,"Invalid UPDATES boolean value."); return arg==1; }
                // BuildConfig constants are scalar primitives or strings. Reject any unexpected array/annotation.
                if(kind==30 || kind==31)continue;
                check(kind!=28 && kind!=29,"Unsupported BuildConfig static value.");
                values.position(values.position()+arg+1);
            }
        }
        return null;
    }
    private static boolean apkUpdates(Path apk) throws IOException {
        Boolean flag=null;
        try(ZipFile zip=new ZipFile(apk.toFile())) {
            for(var entries=zip.entries();entries.hasMoreElements();) {
                var entry=entries.nextElement();
                if(!entry.getName().matches("classes[0-9]*\\.dex"))continue;
                check(entry.getSize()>0 && entry.getSize()<=Release.MAX_APK,"Invalid DEX size.");
                byte[] data;
                try(InputStream in=zip.getInputStream(entry)) {data=in.readNBytes(Release.MAX_APK+1);}
                check(data.length==entry.getSize(),"Unexpected DEX length.");
                Boolean found=dexUpdates(data);
                if(found!=null) {check(flag==null,"Duplicate BuildConfig classes."); flag=found;}
            }
        }
        check(flag!=null,"Packaged BuildConfig missing."); return flag;
    }
    private static Certificate certificateFromReport(String report) throws Exception {
        String begin="-----BEGIN CERTIFICATE-----", end="-----END CERTIFICATE-----";
        int start=report.indexOf(begin), finish=report.indexOf(end);
        check(start>=0 && finish>start && report.indexOf(begin,start+begin.length())<0 &&
            report.lines().anyMatch("Number of signers: 1"::equals),"Unexpected APK signer count or missing certificate.");
        String body=report.substring(start+begin.length(),finish).replaceAll("\\s+","");
        byte[] der=Base64.getDecoder().decode(body);
        return java.security.cert.CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(der));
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
        step("independently verify APK signature and certificate");
        String report=run(BIN.resolve("java.exe").toString(),"-jar",SDK.resolve("lib/apksigner.jar").toString(),
            "verify","--verbose","--print-certs-pem",apk.toString());
        Certificate cert=certificateFromReport(report);
        check(fingerprint(cert).equals(pin),"APK signer differs from your stored public fingerprint.");
        step("verify signed APK metadata and update configuration");
        inspect(apk,code,name,updates);
        step("verify signed release manifest and checksum");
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
        step("inspect unsigned APK metadata and packaged update configuration");
        inspect(unsigned,code,name,updates);
        System.out.println("Unsigned APK SHA-256: "+Release.hex(MessageDigest.getInstance("SHA-256").digest(Files.readAllBytes(unsigned))));
        System.out.println("Signing "+Release.ID+" "+name+" ("+code+"). Public update checks enabled in build: "+updates);
        System.out.println("Compare this public fingerprint with your offline record: "+pin);
        step("check verified output directory and version history");
        Files.createDirectories(VERIFIED);
        try(var entries=Files.list(VERIFIED)){
            check(entries.map(path->path.getFileName().toString()).filter(n->n.matches("verified-[0-9]+"))
                .noneMatch(n->Long.parseLong(n.substring(9))>=code),
                "An equal or higher verified code already exists. Check published versions and increment versionCode.");
        }
        step("owner approval and release notes");
        confirm("SIGN RELEASE");
        String date=CONSOLE.readLine("Owner-selected release date (YYYY-MM-DD): ");
        String notes=CONSOLE.readLine("Short public release notes (one line, max 800 characters): ");
        new Release(name,code,1,"0".repeat(64),24,date,notes);
        Path verified=VERIFIED;
        Path destination=verified.resolve("verified-"+code);
        check(!Files.exists(destination),"Verified output already exists. Increase versionCode before another release.");
        step("read keystore password securely");
        char[] password=CONSOLE.readPassword("Keystore password: ");
        check(password!=null && password.length>0,"Password required.");
        Path staging=null;
        try {
            step("unlock PKCS12 keystore");
            KeyStore store=unlock(password);
            Certificate cert=store.getCertificate(ALIAS);
            check(fingerprint(cert).equals(pin),"Signing certificate changed. Restore the original key and fingerprint.");
            step("recover private key in memory");
            PrivateKey privateKey=(PrivateKey)store.getKey(ALIAS,password);
            check(privateKey!=null,"No private key for the approved certificate.");
            step("create isolated staging directory");
            staging=Files.createTempDirectory(verified,"unverified-");
            Path apk=staging.resolve(Release.fileName(code));
            String java=BIN.resolve("java.exe").toString(),jar=SDK.resolve("lib/apksigner.jar").toString();
            step("invoke Android apksigner with explicit PKCS12 and UTF-8 password input");
            // No secrets in command line, environment, logs or temporary password files.
            // Pipe only the password to stdin; discard child output to avoid leaking sensitive data.
            Process signer=new ProcessBuilder(java,"-jar",jar,"sign","--ks",KEY.toString(),"--ks-type","PKCS12","--ks-key-alias",ALIAS,
                "--ks-pass","stdin","--key-pass","stdin","--pass-encoding","UTF-8","--v4-signing-enabled","false","--out",apk.toString(),unsigned.toString())
                .redirectErrorStream(true).redirectOutput(ProcessBuilder.Redirect.DISCARD).start();
            try {
                try(Writer writer=new OutputStreamWriter(signer.getOutputStream(),StandardCharsets.UTF_8)){
                    writer.write(password);writer.write('\n');writer.write(password);writer.write('\n');
                }
                int exit=signer.waitFor();
                if(exit!=0) throw new ToolFailure("apksigner sign",exit);
            } finally {if(signer.isAlive())signer.destroyForcibly();}
            step("verify newly signed APK");
            String result=run(java,"-jar",jar,"verify","--verbose","--print-certs",apk.toString());
            check(result.contains("Signer #1 certificate SHA-256 digest: "+pin) && result.contains("Number of signers: 1"),
                "Unexpected APK signer.");
            step("inspect newly signed APK");
            inspect(apk,code,name,updates);
            step("hash APK and sign release manifest");
            byte[] bytes=Files.readAllBytes(apk);
            String sha=Release.hex(MessageDigest.getInstance("SHA-256").digest(bytes));
            Release release=new Release(name,code,bytes.length,sha,24,date,notes);
            Signature signature=Signature.getInstance("SHA256withRSA");
            signature.initSign(privateKey);
            signature.update(release.body().getBytes(StandardCharsets.UTF_8));
            String metadata=release.body()+"signature="+Release.hex(signature.sign())+"\n";
            Release.verify(metadata.getBytes(StandardCharsets.UTF_8),cert.getPublicKey());
            step("write staged release manifest and checksum");
            Files.writeString(staging.resolve(Release.MANIFEST),metadata);
            Files.writeString(staging.resolve(apk.getFileName()+".sha256"),sha+"  "+apk.getFileName()+"\n");
            verifyFolder(staging,code,name,updates,pin);
            step("promote verified release without replacing existing output");
            Files.move(staging,destination);
            System.out.println("Verified: "+destination.resolve(apk.getFileName())+"\nSHA-256: "+sha+"\nNothing published or installed.");
        } finally {
            Arrays.fill(password,'\0');
            if(staging!=null && Files.exists(staging,LinkOption.NOFOLLOW_LINKS)) {
                // Retain failed staging for diagnosis; it is never a verified release.
                System.err.println("Unverified staging retained. Do not distribute it: "+staging);
            }
        }
    }
    public static void main(String[] args) {
        try {
            Properties props=new Properties();
            try(InputStream in=Files.newInputStream(Path.of("android/version.properties"))){props.load(in);}
            int code=Integer.parseInt(props.getProperty("versionCode"));
            String name=props.getProperty("versionName");
            boolean enabled=args.length>1?"true".equals(args[1]):"true".equals(props.getProperty("enableUpdates"));
            if("approve".equals(args[0])) {step("owner approval for update-enabled build");approve(code,name);return;}
            if("inspect".equals(args[0])) {
                step("inspect unsigned APK metadata and packaged update configuration");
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
            else if("retry".equals(args[0])) {
                step("verify existing update-enabled unsigned APK before retry");
                inspect(OUTPUT.resolve("app-release-unsigned.apk"),code,name,true);
                step("owner approval for retry of update-enabled build");
                approve(code,name);
                sign(code,name,true,pin);
            } else throw new IllegalArgumentException("Unknown release command.");
        } catch(Exception failed) {
            System.err.println("Release operation failed at: "+stage+" ("+failed.getClass().getSimpleName()+")");
            // Only print our own controlled validation/exit-code messages, never arbitrary exception text.
            if(failed instanceof ToolFailure) System.err.println(failed.getMessage());
            else if(failed instanceof ValidationFailure) System.err.println(failed.getMessage());
            else if(failed instanceof IllegalArgumentException) System.err.println("Invalid release data or format.");
            else if(failed instanceof java.nio.file.AccessDeniedException) System.err.println("Access denied. Check Windows permissions or file locks.");
            else if(failed instanceof java.nio.file.FileSystemException) System.err.println("Filesystem operation failed. Check free space and file locks.");
            else if(failed instanceof IOException) System.err.println("I/O operation failed. Check the reported stage, local files or keystore access.");
            else if(failed instanceof GeneralSecurityException) System.err.println("Cryptographic operation failed. Preserve the existing signing identity.");
            System.exit(1);
        }
    }
}
