"""檢查網站文案、演練資料與連結，避免出現指定工具的名稱或縮寫。"""
import re
import unicodedata
from pathlib import Path
from urllib.parse import unquote

ROOT = Path(__file__).resolve().parents[1]
WEB = {".html", ".js", ".mjs", ".css", ".json", ".svg", ".md", ".txt"}
TERM = re.compile(r"boss[\s._-]*mod(?:[\s._-]*reborn)?(?![a-z])|(?<![a-z0-9])bmr(?![a-z0-9])", re.I)


def mentions_tool(text):
    return TERM.search(unicodedata.normalize("NFKC", unquote(text))) is not None


if __name__ == "__main__":
    matches = []
    for path in ROOT.rglob("*"):
        relative = path.relative_to(ROOT)
        if relative.parts[0] in {"_tests", "node_modules", "vendor"} or any(p.startswith(".") for p in relative.parts):
            continue
        if not path.is_file():
            continue
        if mentions_tool(str(relative)):
            matches.append(str(relative))
        if path.suffix.lower() in WEB:
            for line, value in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
                if mentions_tool(value):
                    matches.append(f"{relative}:{line}")
    if matches:
        raise SystemExit("FAIL 請移除網站中的工具名稱、縮寫或連結 " + ", ".join(matches))
    print("PASS 網站文案、演練資料與連結未出現指定工具名稱")
