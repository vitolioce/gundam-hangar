# Fonti del catalogo Bandai

Il catalogo pubblicato contiene soltanto 15 Unit Cards e 45 Tactics Cards ufficiali Bandai, una scheda per codice. Nessun dato della wiki viene importato nell’app.

- `bandai-units-2026-10-29.json`: dettagli web ufficiali delle 15 unità.
- `bandai-tactics-2026-10-29.json`: dettagli delle 45 tattiche, raccolti da tutte le 3 pagine della lista (20 + 20 + 5).
- `bandai-*-index-2026-10-29.json`: indici dei risultati originali.
- `bandai-identities-2026-10-29.json`: corrispondenza fra codici ufficiali e ID tecnici stabili. I prefissi wiki- eventualmente mantenuti sono soltanto identificatori, non indicano la fonte attuale.
- `bandai-images-2026-10-29.json`: 60 immagini originali, URL fonte, dimensioni, percorso locale e SHA-256. I file sono in `public/images/bandai/` e sono inclusi nel sito.
- `bandai-rules-2026-10-29.json`: pagina ufficiale Rules/FAQ; nessuna regola di composizione è dedotta.
- `BANDAI-IMPORT-REPORT.md`: stato attuale, deduplicazione, limiti e salvataggi.

Le catture dei dettagli conservano URL, testo visibile e HTML del solo elemento main, dopo il caricamento completo. Rigenerazione offline: `npm run import:bandai`, quindi `npm run validate:data`, `npm test` e `npm run build`. Il vecchio comando import:wiki è un alias di compatibilità che richiama soltanto Bandai.

I dati presenti solo nelle immagini sono consultabili negli originali inclusi, ma non sono tutti trascritti nei campi ricercabili. L’importatore non li completa dalla wiki. Tutte le immagini sono servite localmente e distinguibili dalle immagini personali caricate dall’editor.

© BANDAI SPIRITS / SUNRISE / MBS e rispettivi titolari. I contenuti ufficiali non ricevono la licenza della precedente raccolta wiki. HANGAR resta un progetto fan-made non affiliato.

## Archivio storico della wiki — escluso dal sito

Le catture `wiki-units-2026-10-24.json`, `wiki-tactics-2026-10-24.json` e il vecchio `IMPORT-REPORT.md` restano soltanto documentazione storica della raccolta precedente. Non sono lette dal processo di importazione attuale, incluse nei cataloghi distribuiti o mostrate nell’app. I test del vecchio parser verificano esclusivamente la lettura dell’archivio storico.

Attribuzione dei soli materiali wiki archiviati: Gundam Assemble Wiki contributors; testi raccolti il 24 ottobre 2026 da https://gundamassemble.wiki.gg/wiki/Category:Units e https://gundamassemble.wiki.gg/wiki/Category:Tactics. Licenza CC BY-SA 4.0, https://creativecommons.org/licenses/by-sa/4.0/. Gli URL originali e le cronologie sono conservati nelle catture. Questa attribuzione non assegna licenze ai marchi o alle immagini Bandai.
