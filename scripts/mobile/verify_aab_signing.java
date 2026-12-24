import java.io.OutputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.MessageDigest;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.jar.JarFile;
import java.util.regex.Pattern;

/** Verify Android App Bundle payload coverage against the expected signer. */
class VerifyAabSigning {
    private static final Set<String> REQUIRED =
            Set.of("BundleConfig.pb", "base/manifest/AndroidManifest.xml");
    private static final Pattern SIGNING_METADATA =
            Pattern.compile("META-INF/(MANIFEST\\.MF|[^/]+\\.(SF|RSA|DSA|EC)|SIG-[^/]+)");

    public static void main(String[] args) throws Exception {
        if (args.length != 2) {
            System.err.println("Usage: java verify_aab_signing.java bundle.aab expected-signer.der");
            System.exit(2);
        }

        X509Certificate expected;
        try (var input = Files.newInputStream(Path.of(args[1]))) {
            expected = (X509Certificate) CertificateFactory.getInstance("X.509").generateCertificate(input);
        }
        expected.checkValidity();
        byte[] expectedDer = expected.getEncoded();
        int verified = 0;
        var names = new HashSet<String>();
        var verifiedRequired = new HashSet<String>();

        try (var bundle = new JarFile(Path.of(args[0]).toFile(), true)) {
            var entries = bundle.entries();
            while (entries.hasMoreElements()) {
                var entry = entries.nextElement();
                String name = entry.getName();
                if (!names.add(name)) throw new SecurityException("Duplicate bundle entry");
                if (entry.isDirectory() || SIGNING_METADATA.matcher(name.toUpperCase(Locale.ROOT)).matches()) {
                    continue;
                }

                // JAR integrity is checked only while reading the complete entry.
                try (var content = bundle.getInputStream(entry)) {
                    content.transferTo(OutputStream.nullOutputStream());
                }
                var signers = entry.getCodeSigners();
                if (signers == null || signers.length != 1) {
                    throw new SecurityException("Payload entry without exactly one verified signer");
                }
                var signer = signers[0].getSignerCertPath().getCertificates().get(0);
                if (!MessageDigest.isEqual(expectedDer, signer.getEncoded())) {
                    throw new SecurityException("Unexpected payload signer");
                }
                if (REQUIRED.contains(name)) verifiedRequired.add(name);
                verified++;
            }
        }

        if (!verifiedRequired.equals(REQUIRED)) {
            throw new SecurityException("Required Android App Bundle entries were not verified");
        }
        System.out.println("AAB signature verified for " + verified + " payload entries.");
    }
}
