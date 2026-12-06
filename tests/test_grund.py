from conftest import ROOT

FONTS = ["plex-sans-300", "plex-sans-400", "plex-sans-600", "plex-mono-400"]


def test_typsnitt_finns():
    for namn in FONTS:
        f = ROOT / "fonts" / f"{namn}.woff2"
        assert f.exists(), f
        data = f.read_bytes()
        assert len(data) > 10_000, f
        assert data[:4] == b"wOF2", f


def test_css_laddar_inget_externt():
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    for bit in ("http://", "https://", "@import"):
        assert bit not in css, bit


def test_css_har_fargerna():
    css = (ROOT / "style.css").read_text(encoding="utf-8").lower()
    for farg in ("#f6f4ee", "#1d2733", "#d9622b"):
        assert farg in css, farg


def _luminans(hexfarg):
    v = [int(hexfarg[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    v = [c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4 for c in v]
    return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]


def test_aktiv_text_har_kontrast():
    import re
    css = (ROOT / "style.css").read_text(encoding="utf-8")
    m = re.search(r"--accent-text:\s*(#[0-9a-fA-F]{6})", css)
    assert m, "--accent-text saknas"
    l1, l2 = _luminans(m.group(1)), _luminans("#f6f4ee")
    kontrast = (max(l1, l2) + 0.05) / (min(l1, l2) + 0.05)
    assert kontrast >= 4.5, kontrast
    regel = re.search(r"\.tjanst\.aktiv button\s*\{([^}]*)\}", css)
    assert regel and "var(--accent-text)" in regel.group(1)


def test_jekyll_publicerar_inte_interna_filer():
    cfg = (ROOT / "_config.yml").read_text(encoding="utf-8")
    for namn in ("tests", "CLAUDE.md", "README.md", "_skisser", "docs"):
        assert namn in cfg, namn
