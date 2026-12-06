import re
from html.parser import HTMLParser
from pathlib import Path

import pytest

from conftest import ROOT

SIDOR = {"sv": ROOT / "index.html", "en": ROOT / "en" / "index.html"}
VOID = {"meta", "link", "img", "br", "hr", "input", "source", "path", "rect", "circle", "line", "polygon", "use"}
LINKEDIN = "https://www.linkedin.com/in/andreas-johansson-a860b188/"


class Nod:
    def __init__(self, tag, attrs, parent=None):
        self.tag, self.attrs, self.parent, self.barn, self.text = tag, dict(attrs), parent, [], ""

    def alla(self):
        for b in self.barn:
            yield b
            yield from b.alla()

    def hitta(self, tag=None, **attrs):
        def ok(n):
            if tag and n.tag != tag:
                return False
            for k, v in attrs.items():
                k = k.rstrip("_").replace("_", "-")
                if k == "class":
                    if v not in n.attrs.get("class", "").split():
                        return False
                elif n.attrs.get(k) != v:
                    return False
            return True
        return [n for n in self.alla() if ok(n)]

    def fulltext(self):
        return self.text + "".join(b.fulltext() for b in self.barn)

    def forfader(self):
        p = self.parent
        while p:
            yield p
            p = p.parent


class Parser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.rot = Nod("#rot", [])
        self.cur = self.rot

    def handle_starttag(self, tag, attrs):
        n = Nod(tag, [(k, v or "") for k, v in attrs], self.cur)
        self.cur.barn.append(n)
        if tag not in VOID:
            self.cur = n

    def handle_startendtag(self, tag, attrs):
        self.cur.barn.append(Nod(tag, [(k, v or "") for k, v in attrs], self.cur))

    def handle_endtag(self, tag):
        n = self.cur
        while n is not self.rot and n.tag != tag:
            n = n.parent
        if n is not self.rot:
            self.cur = n.parent

    def handle_data(self, data):
        self.cur.text += data


def las(sprak):
    p = Parser()
    p.feed(SIDOR[sprak].read_text(encoding="utf-8"))
    return p.rot


@pytest.fixture(params=["sv", "en"])
def sida(request):
    return request.param, las(request.param)


def test_sprak(sida):
    sprak, rot = sida
    assert rot.hitta("html")[0].attrs["lang"] == sprak
    alt = {n.attrs["hreflang"]: n.attrs["href"] for n in rot.hitta("link", rel="alternate")}
    assert alt == {"sv": "https://vonanka.github.io/", "en": "https://vonanka.github.io/en/"}


def test_flaggor(sida):
    sprak, rot = sida
    flaggor = rot.hitta("a", class_="flagga")
    assert len(flaggor) == 2
    for f in flaggor:
        assert f.hitta("svg"), "flaggan ska vara inbäddad SVG"
    per_sprak = {f.attrs["hreflang"]: f for f in flaggor}
    vantat = {"sv": {"sv": "./", "en": "en/"}, "en": {"sv": "../", "en": "./"}}[sprak]
    assert {k: f.attrs["href"] for k, f in per_sprak.items()} == vantat
    assert per_sprak[sprak].attrs.get("aria-current") == "page"
    annat = "en" if sprak == "sv" else "sv"
    assert "aria-current" not in per_sprak[annat].attrs
    text = SIDOR[sprak].read_text(encoding="utf-8")
    assert not re.search("[\U0001F1E6-\U0001F1FF]", text)


def test_samma_struktur():
    for sprak in SIDOR:
        rot = las(sprak)
        for sid in ("tjanster", "om", "kontakt"):
            assert rot.hitta("section", id=sid), (sprak, sid)
        former = [li.attrs.get("data-form") for li in rot.hitta("li", class_="tjanst")]
        assert former == ["kugghjul", "krets", "matkurva", "natverk"], sprak
        assert rot.hitta("ul", id="tjanster-lista")


def test_tjanster_ar_knappar(sida):
    _, rot = sida
    for li in rot.hitta("li", class_="tjanst"):
        assert li.attrs["class"] == "tjanst"
        assert li.hitta("button", type="button")
        p = li.hitta("p")
        assert p and p[0].fulltext().strip()
    canvas = rot.hitta("canvas", id="natverk")
    assert canvas and canvas[0].attrs.get("aria-hidden") == "true"


def test_copyregler(sida):
    sprak, rot = sida
    for n in rot.alla():
        if n.tag in ("em", "strong", "b"):
            assert not any(a.tag in ("h1", "h2", "h3") for a in n.forfader()), n.tag
    text = SIDOR[sprak].read_text(encoding="utf-8")
    assert "→" not in text
    for fras in ("från idé", "from idea", "unity"):
        assert fras not in text.lower(), fras


def test_ingen_klartext_epost():
    for f in SIDOR.values():
        assert "@gmail.com" not in f.read_text(encoding="utf-8")


def test_noscript_epost(sida):
    _, rot = sida
    texter = [n.fulltext() for n in rot.hitta("noscript")]
    assert any("johansson.andreas.88" in t and "gmail" in t for t in texter)
    a = rot.hitta("a", class_="epost")
    assert a and all(x.attrs.get("data-namn") == "johansson.andreas.88" and x.attrs.get("data-doman") == "gmail.com" for x in a)


def test_inga_externa_resurser(sida):
    _, rot = sida
    for n in rot.alla():
        assert not n.attrs.get("src", "").startswith("http"), n.attrs
        if n.tag == "link" and n.attrs.get("href", "").startswith("http"):
            assert n.attrs.get("rel") == "alternate" and n.attrs["href"].startswith("https://vonanka.github.io/")
        if n.tag == "a" and n.attrs.get("href", "").startswith("http"):
            assert n.attrs["href"] == LINKEDIN, n.attrs["href"]
    assert any(a.attrs.get("href") == LINKEDIN for a in rot.hitta("a"))


def _relativa(rot):
    for n in rot.alla():
        for attr in ("src", "href"):
            v = n.attrs.get(attr)
            if v and not re.match(r"^(https?:|mailto:|#)", v) and not (n.tag == "link" and n.attrs.get("rel") == "alternate"):
                yield v


def test_en_resurser_finns():
    for sprak, fil in SIDOR.items():
        rot = las(sprak)
        for v in _relativa(rot):
            mal = (fil.parent / v.split("#")[0]).resolve()
            if v.endswith("/") or mal.is_dir():
                mal = mal / "index.html"
            assert mal.exists(), (sprak, v)


def test_f_skatt_i_sidfoten(sida):
    sprak, rot = sida
    sidfot = rot.hitta("footer")[0].fulltext()
    assert "F-skatt" in sidfot or "F-tax" in sidfot, sidfot
    text = SIDOR[sprak].read_text(encoding="utf-8").lower()
    assert "enskild firma" not in text and "enskilda firma" not in text and "sole proprietorship" not in text


def test_ingen_plattformsdetalj_eller_fran_till(sida):
    sprak, _ = sida
    text = SIDOR[sprak].read_text(encoding="utf-8")
    assert "Embedded Linux på ARM-plattformar" in text or "Embedded Linux on ARM platforms" in text
    assert "från de första" not in text and "from the first" not in text
