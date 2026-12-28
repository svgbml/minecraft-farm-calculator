# Minecraft-farmrekenaar

Berekent wat een farm in Minecraft: Java Edition oplevert en welke materialen je nodig hebt. Of andersom: hoe groot je farm moet zijn voor een aantal per uur of een voorraad.

*English: calculates the output and materials of Minecraft: Java Edition farms, or how big a farm has to be for a goal. Use the English button at the top.*

<!-- screenshots:start -->
<picture><source media="(prefers-color-scheme: dark)" srcset="docs/screenshots/overview-dark.png"><img src="docs/screenshots/overview.png" alt="Een suikerrietfarm in de Minecraft-farmrekenaar: bouwtekening, opbrengst per uur en materialen" width="1200"></picture>
<!-- screenshots:end -->

## Gebruiken

1. Download `Minecraft-Farm-Calculator.html` bij [Releases](../../releases/latest).
2. Dubbelklik op het bestand. Het opent in je browser.
3. Kies een farm en vul in hoeveel je er bouwt, of wat je wilt hebben.

Installeren is niet nodig.

## Wat het kan

- 14 soorten farms: suikerriet, bamboe, cactus, meloen, pompoen, akker (tarwe, wortel, aardappel, biet), netherkruid, kelp, amethist, lava, eieren, ijzer, monsterkooi en elke mobfarm waarvan je de kills per uur weet.
- Negen farms hebben een bouwtekening die je kunt draaien en laag voor laag bekijkt. De materialenlijst is uit die tekening geteld en kan terugrekenen naar grondstoffen.
- Rekent mee: `random_tick_speed`, hoe vaak je oogst, Fortune, Looting, verlies en om en om planten.
- Laat zien hoe snel een dubbele kist vol is en hoeveel trechterlijnen je nodig hebt.

## Hoe het rekent

Buittabellen, recepten en namen komen uit de databestanden van versie **26.4.1**, via [misode/mcmeta](https://github.com/misode/mcmeta). De groeiregels komen van de [Minecraft Wiki](https://minecraft.wiki/w/Tick). Voor suikerriet, bamboe, cactus, meloen, pompoen, akkers, netherkruid en de monsterkooi zijn ze vergeleken met de spelcode van 26.4.1 die zichtbaar is in de [wijzigingen van Paper](https://github.com/PaperMC/Paper/tree/main/paper-server/patches/sources/net/minecraft/world/level). Onder elke farm staan de uitleg en de bronnen.

## Internet en updates

De berekening werkt zonder internet. Het programma kijkt hoogstens één keer per dag bij GitHub of er een nieuwe versie is; uitzetten kan bij *Uitleg*. Met *Bijwerken* vervangt het zichzelf in Chrome en Edge. In andere browsers download je zo het nieuwe bestand.

## Waar je op moet letten

- **De bouwtekeningen zijn niet in het spel zelf gebouwd.** Tests controleren ze op de spelregels, zoals water naast suikerriet, redstone bij elke zuiger en trechters tot aan het vat. Bouw eerst één rij en probeer die uit.
- Alle opbrengsten zijn gemiddelden. In een uur kan het flink hoger of lager uitvallen.
- Bij ijzer en de monsterkooi hangt veel af van je ontwerp. De monsterkooi geeft het maximum.
- Bedrock Edition groeit anders en staat er niet in.
- Getest in Chromium op computer- en telefoonformaat, niet in Firefox of Safari.

## Voor ontwikkelaars

Gemaakt als één HTML-bestand, omdat het dan zonder installatie overal werkt. Er zijn geen dependencies. `plans.js` bevat de bouwtekeningen, blok voor blok; daaruit komen de materialen, de groeisnelheid en het plaatje. `calc.js` rekent, `draw.js` tekent, `app.js` is de interface en `text.js` bevat de teksten. De bestanden die met `kit` beginnen komen uit [tool-starter](https://github.com/svgbml/tool-starter).

```
node --test       # tests, waaronder simulaties van suikerriet, oogsten en de monsterkooi
node build.js     # maakt dist/Minecraft-Farm-Calculator.html
node look.js      # bekijkt elke farm in een browser en maakt schermafbeeldingen (heeft Playwright nodig)
```

Nieuwe spelversie: haal de branches `data` en `assets` van misode/mcmeta op, draai `node tools/make-data.js <data> <assets>` en lees wat er in `data.js` verandert. Controleer ook of de groeiregels nog kloppen.

Nieuwe versie uitbrengen: verhoog `version` in `tool.js`, schrijf een paar regels in `release-notes.md` en start bij *Actions* de workflow *Release*.

## Rechten

Geen officieel Minecraft-product. Niet goedgekeurd door of verbonden met Mojang of Microsoft. De plaatjes zijn zelf getekend. Het lettertype Jersey 10 valt onder de SIL Open Font License, zie `fonts/LICENSE`.
