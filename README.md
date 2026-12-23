# Mezi řádky

Aplikace, ve které napíšeš hrubý obsah kapitoly a AI ho rozepíše tvým hlasem. Hlídá postavy, realističnost, návaznost a to, jestli čtenář všemu rozumí. Osnovu si zapisuje sama.

Celá aplikace je v souboru `index.html`; `sw.js`, `manifest.webmanifest` a ikony slouží jen k instalaci na plochu a psaní bez internetu. Text knihy v tomhle repozitáři není, zůstává v tvém prohlížeči.

## Zapnutí na GitHubu

1. Repozitář musí být veřejný (na bezplatném účtu GitHub Pages jinak nejde). Je v něm jen kód aplikace.
2. Settings → Pages → Source: Deploy from a branch → `main`, složka `/ (root)` → Save.
3. Do pár minut poběží na `https://TVOJE-JMENO.github.io/NAZEV-REPOZITARE/`.

## Úpravy

- `src/prompts.js` – co přesně se posílá AI, pravidla řemesla, techniky autorů
- `src/core.js` – ukládání, záloha, volání AI, export
- `src/rozsireni.js` – svět, linky, křivky, studio, rada, Co kdyby, nápadník, vydání
- `src/ochrana.js` – ukládání, verze, snímky, koš, spojení dvou zařízení, stav uložení
- `server/` – nepovinný server, který drží klíč ke Claude mimo prohlížeč
- `src/ucet.js` – podoba pro Claude: AI přes účet bez klíče a kniha uložená v účtu (`sestav.py` ji skládá do `ucet/`)
- `src/pamet.js` – paměť knihy: scény, psychologie postav, dopady změn, vyhledávání
- `src/uklid.js` – co zmizí spolu se smazaným textem nebo kapitolou
- `testy/` – zkoušky, že se text neztratí a paměť knihy sedí
- `src/app.js`, `src/app.css` – obrazovky a vzhled

Po úpravě spusť `python3 sestav.py`, složí to nový `index.html`.

Písma Literata a Schibsted Grotesk jsou pod licencí SIL OFL (`src/fonts/`).
