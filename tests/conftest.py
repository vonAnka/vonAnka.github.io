import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
EDGE = Path(r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe")


def _edge(args, timeout=60):
    return subprocess.run(
        [str(EDGE), "--headless=new", "--disable-gpu", "--hide-scrollbars",
         "--no-first-run", "--allow-file-access-from-files", *args],
        stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=timeout,
    )


def edge_dump(url: str, width: int = 1280, height: int = 900, budget: int = 3000) -> str:
    """Kör Edge headless och returnerar DOM:en efter att skripten fått köra."""
    r = _edge([f"--window-size={width},{height}", f"--virtual-time-budget={budget}", "--dump-dom", url])
    return r.stdout


def edge_shot(url: str, out: Path, width: int, height: int) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    _edge([f"--window-size={width},{height}", "--virtual-time-budget=3000", f"--screenshot={out}", url])
