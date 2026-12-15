"""正式版與解析器已經共用實作。再用同一份 golden 測試對照改版前的獨立實作。"""
from pathlib import Path
from shutil import copyfile
from tempfile import TemporaryDirectory
import subprocess

from test_drill_golden import ROOT, TEST


if __name__ == "__main__":
    with TemporaryDirectory() as tmp:
        root = Path(tmp)
        copyfile(ROOT / "_tests/fixtures/nael-main.js", root / "arena-nael.js")
        for path in ("arena-core.js", "nael-icons.js", "arena-drill.js", "data/drills/ucob-p2-nael1.json"):
            (root / path).parent.mkdir(parents=True, exist_ok=True)
            copyfile(ROOT / path, root / path)
        subprocess.run(["node", "--input-type=module"], input=TEST, text=True, cwd=root, check=True)
