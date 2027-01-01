"""Check a downloaded YAN Director tree offline, without altering its contents."""
import os
from hashlib import sha256
from html.parser import HTMLParser
from pathlib import Path
import re
import subprocess
import sys
from urllib.parse import unquote, urlsplit

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from build import build


class HomeLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.urls = []
        self.ids = set()

    def handle_starttag(self, tag, attrs):
        for key, val in attrs:
            if key in {"src", "href", "poster"} and val:
                self.urls.append(val)
            if key == "id":
                self.ids.add(val)


def check_home():
    html = HomeLinks()
    html.feed((ROOT / "start.html").read_text(encoding="utf-8"))
    html.close()
    require({"index.html", "index.html#sheet", "index.html#cards"}.issubset(html.urls),
            "Missing workbench entry from start.html.")
    for raw in html.urls:
        url = urlsplit(raw)
        target = (ROOT / unquote(url.path)).resolve()
        require(not url.scheme and not url.netloc and target.is_relative_to(ROOT)
                and (target.is_file() if url.path else url.fragment in html.ids),
                f"Offline home link missing or external: {raw}")
    return len(html.urls)


def check_exhibits():
    expected = {
        "motion.mp4": "28876ed7924f2d8555454b4a2fa91c670203f5c0c336847ae630986e4ab4a6c8",
        "target-seedance25.txt": "c6a83e1f581bfc9d9f43cc102790cc83fcef90c98912917e141a1012b14fd79d",
    }
    folder = ROOT / "examples/hands"
    require({f.name for f in folder.iterdir()} == set(expected) | {"README.md"},
            "Check the list of separately documented archive files.")
    for name, digest in expected.items():
        require(sha256((folder / name).read_bytes()).hexdigest() == digest,
                "Archive item differs from documented original: " + name)
    terms = (ROOT / "THIRD_PARTY.md").read_text(encoding="utf-8")
    require(all("examples/hands/" + k in terms for k in expected),
            "Check the two license exclusions in THIRD_PARTY.md.")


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
    for folder in (ROOT, ROOT / "docs", ROOT / "tools", ROOT / "examples/hands", ROOT / "skills/yan-director",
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
    links = check_home()
    check_exhibits()
    print(f"OK: offline build, license copies, {n} documentation links, "
          f"{links} home links, 2 archive checksums.", flush=True)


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
