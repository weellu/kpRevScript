# Testit

```
npm install
npm test
```

Oikealle Litmus-sivulle ei paase ilman tarkastajan tunnuksia, joten testit
ajavat koko userscriptin jsdomissa: aito Leaflet, synteettinen Litmus-DOM ja
`LitmusTest.jsonData`, GM_*-rajapinnat ja Overpass tynkina. Sen jalkeen
katsotaan mita skripti oikeasti tuotti -- DOM:ia, Leaflet-tasoja, popupeja ja
lahteneita Overpass-kyselyita. Mitaan verkkopyyntoja ei lahde ulos.

| Tiedosto | Mita varmistaa |
| --- | --- |
| `saturation.test.mjs` | 161 m:n saanto koskee katkojen valia, ei saman katkon omia pisteita (regressio 1.07:sta) |
| `features.test.mjs` | Alapalkin piilotus, oma kyselysade, koordinaattipoiminta (etaisyys + suuntima), listan etaisyydet, ehdotusnastat, Overpass-kyselyn muoto |

Uusi testi: lisaa `test/<nimi>.test.mjs`, `run.mjs` loytaa sen itse.
`harness.mjs` tarjoaa `boot()`, `tick()`, `okXhr`, `at()` ja `reporter()`.

Regressiotestia kirjoittaessa kannattaa ajaa se kerran vanhaa versiota
vastaan (`git checkout <vanha> -- EnhancedLitmusView.user.js`) ja varmistaa,
etta se kaatuu. Muuten testi ei todista mitaan.

`FinaltoKarttapaikka.user.js`:lle ei ole viela testeja.
