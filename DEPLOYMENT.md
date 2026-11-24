# HANGAR — Vercel e aggiornamenti locali

Il sito è pubblico. In produzione e nell’anteprima della build non ci sono login o accessi all’amministrazione: l’editor è escluso dalla build e #admin torna alla panoramica. Squadre e deck restano nel browser di ogni visitatore. Il catalogo pubblico usa i file del progetto; le vecchie personalizzazioni del catalogo nel browser non prevalgono sulla versione pubblicata.

## Primo deploy

1. Carica il progetto in un repository Git e importalo su Vercel, con questa cartella come Root Directory. Includi src/, public/, scripts/, tests/, data-sources/ e le configurazioni. Le catture servono ai controlli della build ma non sono pubblicate nel sito.
2. vercel.json configura **Astro**, **npm ci**, **npm run build** e output **dist**. package.json seleziona **Node.js 22**, da 22.12. Non servono adapter server, database, credenziali o variabili d’ambiente.
3. Lascia il sito pubblico. Se Vercel mostra una schermata di accesso, in **Settings → Deployment Protection** disabilita **Vercel Authentication** e l’eventuale protezione con password negli ambienti da rendere pubblici. Sono impostazioni del progetto Vercel, esterne al codice dell’app.
4. Avvia il deploy. La build valida cataloghi, colori e immagini, controlla TypeScript, genera il sito e verifica l’assenza dell’editor dai file pubblici.

Non caricare node_modules/, .git/, .astro/, artifacts/, backups/ o file .env. Vercel rigenera dist/ dai sorgenti. I collegamenti Vercel locali e i backup sono ignorati da Git.

## Cyberpunk e interfaccia classica

`/` e le route principali servono il Cyberpunk; `/old` e `/old/...` conservano la precedente interfaccia. Il cambio di interfaccia è disponibile soltanto nei footer. Entrambe usano le stesse chiavi localStorage e gli stessi cataloghi: pubblicale sullo stesso dominio e protocollo per condividere squadre, mazzi, partite e lingua.

`/next` e `/next/...` reindirizzano alle route principali; `/old-style` e i suoi percorsi reindirizzano a `/old`. Vercel applica redirect permanenti HTTP; le pagine statiche di compatibilità usano `location.replace` conservando query e frammenti (inclusi gli ID dei build). Senza JavaScript, il fallback conserva il percorso di destinazione. `/old` non viene reindirizzato. Le pagine classiche hanno `noindex, follow` e canonical verso le corrispondenti route principali; non esiste attualmente un sitemap nel progetto.

La migrazione non richiede nuove chiavi o conversioni dei dati. Per un eventuale rollback della sola presentazione, `WorkspacePage` accetta `modern={false}` indipendentemente dal prefisso: rivedere contestualmente link dei footer, redirect, canonical e controlli di release. Non ripristinare o svuotare localStorage. Queste modifiche preparano la release, senza eseguire alcun deploy automatico.

## Aggiornamenti dal pannello locale

```sh
npm ci
npm run dev
```

Apri http://127.0.0.1:4321/#admin. Aggiorna e salva schede e colori. Il pannello salva inizialmente nel browser: un deploy non può leggere direttamente quei dati.

1. Premi **Export site update**, disponibile dopo aver salvato le modifiche. Il file contiene tutte le carte visibili e i colori; le carte nascoste sono escluse. Non include squadre o deck personali.
2. Applica l’esportazione al progetto:

```sh
npm run catalog:apply -- "C:/percorso/hangar-site-update.json"
```

Il comando valida l’intero aggiornamento prima di scrivere, mantiene gli ID e verifica le immagini locali. Aggiorna src/data/units.json, src/data/tactics.json e src/data/faction-colors.json. I file precedenti sono salvati in una cartella datata dentro backups/catalog/; un errore di scrittura ripristina il contenuto precedente.

3. Controlla la release:

```sh
npm run release:check
npm run preview -- --port 4322
```

Apri http://127.0.0.1:4322/: è la versione pubblica senza amministrazione. Controlla catalogo, immagini e builder.

4. Carica nel repository i file aggiornati e le eventuali nuove immagini in public/. Il push sul branch di produzione collegato a Vercel genera il nuovo deploy. In alternativa usa il normale flusso Vercel CLI sul progetto locale.
5. Dopo aver conservato un backup del pannello, puoi usare **Reset to default catalog** in locale per eliminare i vecchi override del browser. I dati applicati ai file sono la nuova base; le build personali restano salvate.

Puoi anche modificare direttamente JSON e immagini del progetto, poi eseguire npm run release:check e pubblicare. I test del parser usano catture di riferimento separate e non devono essere modificati per ogni correzione editoriale o nuovo numero di carte.

## Rigenerazione Bandai

npm run import:bandai ricostruisce i cataloghi dalle catture Bandai conservate. È un’operazione editoriale esplicita: **non viene eseguita dalla build Vercel**. Sovrascrive i cataloghi con i dati delle catture, quindi non eseguirla automaticamente dopo catalog:apply.

Per nuove immagini ufficiali, salva gli originali in public/images/bandai/ e aggiorna i riferimenti delle schede; se usi l’importatore aggiorna anche i manifest delle fonti. Le immagini personali incorporate nelle esportazioni restano incluse nei dati pubblicati.

## Salvataggi e aggiornamenti

L’informativa pubblica è su `/privacy/` e viene generata come HTML statico. Per modificare titolare, contatto o data di revisione usa `src/data/privacy.json`; il testo è in `src/components/Privacy.tsx`. Prima di un deploy verifica che descriva i servizi effettivamente attivi su Vercel, inclusi eventuali analytics, esportazioni di log e trasferimenti. Le finestre di consultazione dei runtime log non rappresentano automaticamente la conservazione di tutti i dati dell’hosting.

Mantieni gli ID delle carte esistenti: le build li usano come riferimenti. Le carte rimosse restano nelle build come non disponibili. Cambiare dominio crea uno spazio di salvataggio distinto: esporta le build dal vecchio indirizzo e importale nel nuovo.

JavaScript e CSS hanno nomi versionati. La configurazione Vercel richiede la rivalidazione della pagina iniziale e delle immagini Bandai, così anche i file con lo stesso nome possono aggiornarsi dopo un deploy. Una scheda già aperta va ricaricata per vedere la nuova versione.

Riferimenti: [Astro su Vercel](https://docs.astro.build/en/guides/deploy/vercel/), [Node.js su Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions), [Deployment Protection](https://vercel.com/docs/deployment-protection).
