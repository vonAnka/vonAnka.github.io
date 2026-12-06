import html
import json
import re

from conftest import ROOT, edge_dump

TESTSIDA = ROOT / "tests" / "natverk_test.html"


def resultat(url):
    dom = edge_dump(url, budget=8000)
    m = re.search(r'<pre id="resultat">(.*?)</pre>', dom, re.S)
    assert m and m.group(1).strip(), "testsidan skrev inget resultat:\n" + dom[-2000:]
    return json.loads(html.unescape(m.group(1)))


def test_natverk_enhet():
    res = resultat(TESTSIDA.as_uri())
    fel = [f"{r['namn']}: {r['info']}" for r in res if not r["ok"]]
    assert not fel, fel
    assert len(res) == 12, [r["namn"] for r in res]


def test_reducerad_rorelse():
    res = resultat(TESTSIDA.as_uri() + "?reducerad=1")
    fel = [f"{r['namn']}: {r['info']}" for r in res if not r["ok"]]
    assert not fel, fel
    assert {r["namn"] for r in res} == {"ingen_loop", "valj_utan_rorelse"}


def test_sidan_kor_js():
    for sida in (ROOT / "index.html", ROOT / "en" / "index.html"):
        dom = edge_dump(sida.as_uri())
        assert 'href="mailto:johansson.andreas.88@gmail.com"' in dom, sida
        assert dom.count('class="tjanst aktiv"') == 1, sida
