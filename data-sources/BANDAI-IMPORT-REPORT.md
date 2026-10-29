# Importazione Bandai — 29 ottobre 2026

Fonte: sito ufficiale BANDAI Hobby, lingua English (USA). 15 unità e 45 tattiche nelle liste complete ST01, PA01, EX01 ed EX02 (tattiche: 3 pagine, 20 + 20 + 5).

60 schede esclusivamente Bandai, una per codice ufficiale. Rimosse le 52 voci esclusivamente wiki e le varianti Demo. 41 ID storici riutilizzati soltanto come identificatori tecnici per conservare le build. Nessun dato wiki è usato nella rigenerazione.

## Provenienza e corrispondenze

Il manifest bandai-identities-2026-10-29.json registra gli ID già associati alle carte ufficiali. Crimson Execution è presente una sola volta, codice ST01-T10. I riferimenti alle carte rimosse restano nelle build come non disponibili, senza cancellare selezioni o quantità. Le vecchie copie wiki salvate nel browser non ricompaiono nel catalogo e non sostituiscono i dati Bandai; il backup originale resta recuperabile.

Le schede ufficiali sono ricostruite dai dettagli Bandai: non ereditano descrizioni, serie, armi o costi della wiki. Il nome visualizzato dell’unità aggiunge il Signature Tag tra parentesi; Official Name conserva il nome esatto. Faction è la classificazione editoriale dei soli Trait ufficiali appartenenti alle fazioni già presenti nell’app. Pilot e serie non sono dedotti. I refusi e le maiuscole della fonte restano invariati.

## Limiti della trascrizione

Sono acquisiti codici carta, modello, HP/VP/TL delle unità, Signature Tag, Trait, Block Icon, set, armi, abilità, Effect Type ed effetti/critici delle tattiche. Le etichette alternative delle icone di abilità sono conservate come testo. Effect Type non è trasformato in timing.

I valori esposti soltanto nelle immagini non sono tutti trascritti nei campi ricercabili, ma sono consultabili nelle immagini ufficiali incluse. Gli avvisi segnalano questa differenza. 60 WebP originali sono distribuiti in public/images/bandai/: unità orizzontali e tattiche verticali. Il manifest bandai-images-2026-10-29.json conserva URL fonte, dimensioni e SHA-256. Tutti i file vengono verificati prima dell’importazione. L’app non carica immagini da remoto.

La pagina Rules/FAQ è accessibile e registrata tra le fonti. Questo aggiornamento riguarda i cataloghi: i documenti di regolamento non sono stati trascritti e la legalità delle build resta non verificata.

## Riproduzione

`npm run import:bandai` ricostruisce offline solo il catalogo ufficiale dalle catture Bandai, dai manifest e dalle immagini locali. Il vecchio comando import:wiki delega a Bandai e non reimporta la wiki. Le catture wiki restano esclusivamente un archivio storico, fuori dal catalogo e dalla build del sito. Le personalizzazioni esplicite delle schede ufficiali e le carte personali continuano a funzionare.

I contenuti ufficiali restano dei rispettivi titolari e non ricevono la licenza CC BY-SA della vecchia raccolta wiki. Fonte, data e attribuzione sono presenti su ciascuna scheda e immagine. HANGAR resta un progetto fan-made non affiliato.
