"""Build the Windows standalone app and a ZIP with notices. Run from the repo root."""
import hashlib
from importlib.metadata import files, version
from pathlib import Path
import subprocess
import sys
import zipfile

from app import VERSION


def main():
    if sys.platform != "win32" or sys.maxsize < 2**32:
        raise SystemExit("Use 64-bit Windows Python on x64.")
    subprocess.run([sys.executable, "-m", "unittest", "discover", "-s", "tests"], check=True)
    subprocess.run([
        sys.executable, "-m", "PyInstaller", "--noconfirm", "--onefile",
        "--windowed", "--noupx", "--name", "FrameCue", "--icon", "static/FrameCue.ico",
        "--add-data", "static:static", "--add-data", "LICENSE:.", "app.py"
    ], check=True)
    dist = Path("dist")
    package = dist / f"FrameCue-v{VERSION}-windows-x64.zip"
    boot_license = next(p.locate() for p in files("pyinstaller") if p.name == "COPYING.txt")
    with zipfile.ZipFile(package, "w", zipfile.ZIP_DEFLATED) as out:
        out.write(dist / "FrameCue.exe", "FrameCue.exe")
        out.write("LICENSE")
        out.write("docs/VIDEO.md", "VIDEO.md")
        out.write("docs/INSTALL.md", "START-HERE.md")
        out.write(Path(sys.base_prefix) / "LICENSE.txt", "licenses/Python.txt")
        out.write(boot_license, "licenses/PyInstaller.txt")
        out.writestr("licenses/versions.txt", f"Python {sys.version.split()[0]}\n"
                     f"PyInstaller {version('pyinstaller')}\n")
    checksum = hashlib.sha256(package.read_bytes()).hexdigest()
    (dist / "SHA256SUMS.txt").write_text(f"{checksum}  {package.name}\n", "utf-8")
    print(package, checksum)


if __name__ == "__main__":
    main()
