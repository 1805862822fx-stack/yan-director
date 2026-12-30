"""Check a downloaded YAN Director tree offline, without altering its contents."""
import os
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build


def require(ok, text):
    if not ok:
        raise ValueError(text)


def check_files():
    page = build().encode("utf-8")
    license_text = (ROOT / "LICENSE").read_bytes()
    require(b"MIT License" in license_text and license_text.strip() in page,
            "Check the MIT text in the root and generated page.")
    require((ROOT / "skills/yan-director/LICENSE").read_bytes() == license_text,
            "Skill license differs from the root.")
    require((ROOT / "index.html").read_bytes() == page,
            "index.html differs from src/. Run python build.py, then review changes.")
    require(not re.search(rb"\{\{[A-Za-z0-9.%-]+\}\}", page), "Unresolved page placeholder.")
    n = 0
    for folder in (ROOT, ROOT / "docs", ROOT / "tools", ROOT / "skills/yan-director",
                   ROOT / "skills/yan-director/references"):
        for doc in sorted(folder.glob("*.md")):
            body = doc.read_text(encoding="utf-8")
            for raw in re.findall(r"\]\(([^)\s]+)\)", body):
                url = urlsplit(raw)
                if (url.scheme == "https" and url.netloc) or raw == "http://127.0.0.1:8765/":
                    continue
                require(not url.scheme and not url.netloc, "Invalid link in " + doc.name)
                if not url.path:
                    continue
                target = (folder / unquote(url.path)).resolve()
                require(target.is_relative_to(ROOT) and target.exists(),
                        f"Broken or non-local link in {doc.name}: {raw}")
                n += 1
    print(f"OK: offline build, license copies and {n} local documentation links.", flush=True)


def main():
    try:
        check_files()
        tests = sorted(x.relative_to(ROOT).as_posix() for x in (ROOT / "tests").glob("*.test.js"))
        require(tests and any((ROOT / "tests").glob("test_*.py")), "Missing tests.")
        env = dict(os.environ, PYTHONDONTWRITEBYTECODE="1", PYTHONUTF8="1")
        for cmd in (["node", "--test", *tests],
                    [sys.executable, "-B", "-m", "unittest", "discover", "-s", "tests"]):
            subprocess.run(cmd, cwd=ROOT, env=env, check=True)
    except (ValueError, OSError, subprocess.CalledProcessError) as e:
        print(f"CHECK: {e}", file=sys.stderr)
        return 1
    print("PASS. Inspect the UI, private data, publication targets and external rights separately.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
