"""Offline tests with disposable keys and synthetic bundle-shaped ZIP files."""
import os
from pathlib import Path
import shutil
import subprocess
import tempfile
import unittest
from zipfile import ZipFile

VERIFIER = Path(__file__).with_name("verify_aab_signing.java").resolve()
JAVA = shutil.which("java")
KEYTOOL = shutil.which("keytool")
JARSIGNER = (
    [shutil.which("jarsigner")]
    if shutil.which("jarsigner")
    else [JAVA, "-m", "jdk.jartool/sun.security.tools.jarsigner.Main"]
)
TEMP_PASSWORD = "test-only-passphrase"


@unittest.skipUnless(JAVA and KEYTOOL, "JDK needed for disposable signing fixtures")
class AabSigningTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        workspace = tempfile.TemporaryDirectory()
        cls.addClassCleanup(workspace.cleanup)
        cls.root = Path(workspace.name)
        cls.env = {**os.environ, "TEST_KEY_PASSWORD": TEMP_PASSWORD}
        for name in ("expected", "other"):
            path = str(cls.root / f"{name}.p12")
            subprocess.run(
                [KEYTOOL, "-genkeypair", "-noprompt", "-storetype", "PKCS12",
                 "-keystore", path, "-alias", name, "-keyalg", "RSA", "-keysize", "2048",
                 "-dname", f"CN={name} disposable test", "-validity", "2",
                 "-storepass:env", "TEST_KEY_PASSWORD", "-keypass:env", "TEST_KEY_PASSWORD"],
                env=cls.env, capture_output=True, text=True, timeout=30, check=True,
            )
            subprocess.run(
                [KEYTOOL, "-exportcert", "-keystore", path, "-alias", name,
                 "-storepass:env", "TEST_KEY_PASSWORD", "-file", str(cls.root / f"{name}.der")],
                env=cls.env, capture_output=True, text=True, timeout=30, check=True,
            )

    def bundle(self, name, *, signer=None, has_manifest=True):
        path = self.root / f"{name}.aab"
        with ZipFile(path, "w") as bundle:
            bundle.writestr("BundleConfig.pb", b"synthetic bundle config")
            if has_manifest:
                bundle.writestr("base/manifest/AndroidManifest.xml", b"synthetic manifest")
            bundle.writestr("base/assets/example.txt", b"synthetic content")
            bundle.writestr("META-INF/other/content.txt", b"ordinary metadata")
        if signer:
            subprocess.run(
                [*JARSIGNER, "-keystore", str(self.root / f"{signer}.p12"),
                 "-storepass:env", "TEST_KEY_PASSWORD", "-keypass:env", "TEST_KEY_PASSWORD",
                 str(path), signer],
                env=self.env, capture_output=True, text=True, timeout=30, check=True,
            )
        return path

    def verify(self, bundle):
        return subprocess.run(
            [JAVA, str(VERIFIER), str(bundle), str(self.root / "expected.der")],
            capture_output=True, text=True, timeout=30, check=False,
        )

    def test_accepts_all_entries_from_expected_signer(self):
        result = self.verify(self.bundle("signed", signer="expected"))
        self.assertEqual(0, result.returncode, result.stderr)
        self.assertIn("4 payload entries", result.stdout)

    def test_rejects_unsigned_bundle(self):
        result = self.verify(self.bundle("unsigned"))
        self.assertNotEqual(0, result.returncode)
        self.assertIn("without exactly one verified signer", result.stderr)

    def test_rejects_other_signer(self):
        result = self.verify(self.bundle("wrong-signer", signer="other"))
        self.assertNotEqual(0, result.returncode)
        self.assertIn("Unexpected payload signer", result.stderr)

    def test_rejects_signed_archive_without_bundle_manifest(self):
        result = self.verify(self.bundle("missing-manifest", signer="expected", has_manifest=False))
        self.assertNotEqual(0, result.returncode)
        self.assertIn("Required Android App Bundle entries", result.stderr)


if __name__ == "__main__":
    unittest.main()
