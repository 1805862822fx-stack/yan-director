"""Build the offline desktop workbench. Python 3, no dependencies."""
from pathlib import Path
root = Path(__file__).resolve().parent
def build():
    src = root / "src"
    page = (src / "shell.html").read_text(encoding="utf-8")
    for name in ["style.css", "director.js", "room.js", "sheet.js", "sheet-ui.js", "bridge.js", "review.js", "feedback.js", "agent.js", "pack.js", "stage.js", "room-ui.js", "screening.js", "rehearsal.js", "app.js"]:
        body = (src / name).read_text(encoding="utf-8")
        if name.endswith(".js") and "</script" in body.lower():
            raise ValueError(name)
        page = page.replace("{{" + name + "}}", body)
    return page.replace("{{LICENSE}}", (root / "LICENSE").read_text(encoding="utf-8").rstrip())
if __name__ == "__main__":
    (root / "index.html").write_bytes(build().encode("utf-8"))
