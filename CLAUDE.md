# Webbsida – Andreas Johansson

Statisk presentationssida, publiceras med GitHub Pages på https://vonanka.github.io. Inga beroenden, inget byggsteg.

## Filer

| Fil | Innehåll |
|---|---|
| `index.html` | Svenska (standard) |
| `en/index.html` | Engelska, samma struktur, sökvägar med `../` |
| `style.css` | All stil, självhostade typsnitt från `fonts/` |
| `natverk.js` | Partikelnätverket som visar tjänsterna, samt e-postlänken. Språkoberoende, läser texten ur sidan |
| `fonts/` | IBM Plex Sans och Mono (woff2, OFL-licens) |
| `bilder/` | Bilder, läggs till efter hand |
| `tests/` | pytest och headless Edge |
| `_skisser/` | Tidiga förslag på stil och interaktiva inslag. Publiceras inte (Jekyll hoppar över `_`-mappar) |

Ändra text direkt i HTML-filerna, och ändra alltid båda språken.

## Kommandon

- Tester: `python -m pytest tests -q`
- Skärmbild: `"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe" --headless=new --window-size=1280,1600 --screenshot=ut.png file:///<sökväg>/index.html`

## Design- och textregler

- Inga beroenden eller byggsteg. Inga externa resurser laddas av sidan (inga Google Fonts, CDN eller analysverktyg). De enda externa länkarna är LinkedIn och mailto.
- Svenska är standard på `/`, engelska på `/en/`. Inget automatiskt språkval. Flaggorna är `<a>`-länkar med inbäddad SVG, inte emoji.
- Inga etiketter ovanför rubriker, inga `<em>`, `<strong>` eller `<b>` i rubriker, inga slagord eller formuleringar av typen "inte X, utan Y", ingen "från idé till …", inga lådor i lådor, ingen dekorativ numrering, inga pilar (→) och inga toningar. Texten skrivs i jag-form med konkreta fakta.
- Färger: papper `#f6f4ee`, bläck `#1d2733`, accent `#d9622b`. Bakgrunden har ett svagt rutnät med 24 px rutor och linjefärgen `#1d273310`.
- E-postadressen får inte stå i klartext i HTML. Den sätts ihop i JS från `data-namn` och `data-doman`.
- Tillgänglighet: tjänstelistan och alla beskrivningar syns utan JS. Vid `prefers-reduced-motion: reduce` visas en stillastående form. Tjänsterna går att välja med tangentbordet.
- Varje effekt ska ha en anledning. Riktiga foton är bättre än dekor.
