"""Build the offline desktop workbench. Python 3, no dependencies."""
from pathlib import Path
root = Path(__file__).resolve().parent
def build():
    src = root / "src"
    page = (src / "shell.html").read_text(encoding="utf-8")
    for name in ["style.css", "director.js", "agent.js", "pack.js", "stage.js", "app.js"]:
        body = (src / name).read_text(encoding="utf-8")
        if name.endswith(".js") and "</script" in body.lower():
            raise ValueError(name)
        page = page.replace("{{" + name + "}}", body)
    return page
if __name__ == "__main__":
    (root / "index.html").write_bytes(build().encode("utf-8"))
