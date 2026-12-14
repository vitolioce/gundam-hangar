# HANGAR

**Privacy:** informativa in inglese disponibile su `/privacy/`, leggibile anche senza JavaScript e collegata nel footer e nella guida. Titolare e contatto sono in `src/data/privacy.json` (Houston, `info@vitolioce.it`). Dopo modifiche a hosting, strumenti di tracciamento o dati salvati, aggiornare l’informativa e la data di revisione. I tempi dei log Vercel sono descritti per criteri, non come una durata fissa non verificata sul piano attivo.

**Distribuzione Vercel:** configurazione pronta in `vercel.json`; procedura completa in [DEPLOYMENT.md](DEPLOYMENT.md). Il sito pubblico usa i file del progetto; l’amministrazione è disponibile soltanto con `npm run dev`, esclusa dalla build di produzione. Per i futuri aggiornamenti: **Export site update → `npm run catalog:apply -- "file.json"` → `npm run release:check` → pubblicazione**. Il deploy non legge le modifiche conservate soltanto nel browser locale.

Builder fan-made, non ufficiale, per **Gundam Assemble**, il gioco di miniature Bandai. **Non è un builder per Gundam Card Game TCG**: non usa carte, statistiche o regole di composizione del TCG.

Astro + React + TypeScript strict + Tailwind CSS. Sito statico con logica nel browser: nessun backend, database remoto, account o autenticazione. Font e icone sono inclusi nelle dipendenze e serviti localmente, senza CDN.

## Avvio

Richiede **Node.js 22, versione 22.12 o successiva nella stessa serie**, e npm. La prima installazione richiede Internet; l'utilizzo successivo è locale.

```sh
npm ci
npm run dev
```

Apri l'indirizzo mostrato nel terminale, normalmente **http://127.0.0.1:4321**. Il server ascolta solo sull'interfaccia locale. Mantieni lo stesso indirizzo e la stessa porta per ritrovare localStorage.

```sh
npm run check          # TypeScript e componenti Astro
npm test               # Test di logica, import/export, cataloghi e storage
npm run validate:data  # Controlla gli schemi e i tipi dei cataloghi
npm run build          # Controllo tipi e build statica in dist/
npm run preview        # Serve localmente la build statica
```

Il lockfile registra le versioni installate. Dopo il primo setup, usa `npm ci` per installazioni riproducibili.

## Changelog e analytics

Per aggiornare il changelog in home, aggiungi una voce all’inizio di [src/data/changelog.json](src/data/changelog.json) con data ISO, titolo e lista delle novità. La voce più recente è aperta in home.

Dopo il deploy, in **Vercel → Analytics → Pages** puoi confrontare le visite a percorsi come `/unit-cards`, `/tactics-cards` e `/my-archive`. I vecchi link con hash continuano ad aprire la sezione corrispondente.

## Funzionalità

- **Attack Lab** è l’unico strumento statistico nell’interfaccia. Scegli carta e arma per vedere la distribuzione del danno; confronto e impostazioni del bersaglio si trovano nelle opzioni avanzate. I vecchi link agli strumenti di analisi ora aprono Attack Lab.

- Home operativa con ripresa dell’ultima build, miniature delle unità, build recenti e accesso alla partita salvata. Conteggi ricavati dai dati reali.
- Cataloghi separati **Unit Cards** e **Tactics Cards** in sola consultazione; aggiunta delle carte nel builder. Ricerca per nome/codice/testo/tratti, filtri su serie/fazione + Signature Tag/set e dettagli con fonte. Nelle tattiche, il filtro fazione include le Signature associate alle unità di quella fazione, senza modificare i dati Bandai o l’ammissibilità del mazzo. I badge nei cataloghi, nei dettagli e nel builder mostrano esclusivamente fazioni/Signature della carta: la fazione dell’unità associata è usata solo per la ricerca. Le tattiche senza fazione e Signature Tag sono “Generic”, selezionabili dal filtro, e non mostrano il badge “Incomplete / Conflicting Data”; le note della fonte restano nei dettagli.
- Le **Unit Cards** mostrano tutti i tag originali, senza duplicati: fazioni, Signature e altri tratti (piloti, “Mass Produced”). Tutti i badge sono selezionabili nel filtro combinato delle unità; i nomi dei piloti non vengono aggiunti ai badge delle tattiche.
- **Squad & Tactics Builder** unico: scelta del formato da 3 o 5 unità nella scheda Units, passaggio libero a Tactics dopo la prima unità e filtri conservati separatamente durante la sessione. Bozze del mazzo salvabili anche oltre il numero richiesto di tattiche, con contatore per rifinire la selezione. Nome, note, selezione, quantità e rimozione.
- Cataloghi con viste Cards/Compact, anteprima degli effetti disponibili, indicatori di selezione e immagine originale ingrandibile. Su telefono la vista compatta è predefinita; fonti e metadati dei dettagli sono richiudibili.
- Builder con riepilogo impostazioni richiudibile, selezione sticky su desktop e pulsante persistente che apre il pannello di selezione mobile. Stati di composizione coerenti in builder, home e archivio: Draft, Composition ready e Needs correction; le note sui dati restano separate dalle correzioni necessarie.
- Archivio organizzato per squadra e mazzi collegati, con anteprime e recupero esplicito dei mazzi senza squadra. Nel Battle Companion, riepilogo sticky di VP/fase/round/turno, azione successiva in evidenza, Undo vicino allo stato corrente e comandi di gestione in Match options.
- Da **My archive**, **Open squad / Open deck** apre un riepilogo con le sole unità e tattiche salvate, immagini, quantità, statistiche, effetti e note. Aprendo una squadra viene mostrato il suo mazzo aggiornato più di recente; un selettore permette di consultare gli altri mazzi collegati. **Edit squad / Edit deck** apre il builder sia dall’archivio, accanto a Open, sia dal riepilogo. L’URL `#summary/<id>` conserva la build consultata anche dopo un aggiornamento della pagina; i mazzi senza squadra e le carte mancanti restano consultabili.
- Salvataggio automatico delle build in localStorage, archivio con ricerca, filtro, duplicazione ed eliminazione con conferma.
- Import/export JSON di una build o dell'intero archivio. Un import crea copie con nuovi ID e non sovrascrive build esistenti.
- Carte sconosciute preservate come riferimenti non risolti; nessuna perdita silenziosa di selezioni.
- Errori di storage, import non valido e dati locali corrotti segnalati nell'interfaccia. Un archivio corrotto non viene sovrascritto automaticamente; è disponibile l'esportazione dei dati originali e il reset esplicito.
- Sidebar richiudibile su desktop e menu sovrapposto su tablet/telefono (fino a 950 px), con chiusura su navigazione, Escape, focus contenuto nel menu e ripristino del focus. Header fisso durante lo scorrimento sui dispositivi compatti.
- Su mobile, filtri e selezione del builder sono richiudibili, i conteggi restano visibili e le schede Units/Tactics seguono lo scorrimento. Controlli touch da almeno 44 px e campi da 16 px per evitare lo zoom automatico sugli input del telefono. Percorsi dedicati e cronologia del browser, tastiera, dialog nativi, link salta-contenuto e rispetto di `prefers-reduced-motion`.

## Dati e regole: catalogo Bandai

Il catalogo distribuito contiene **15 Unit Cards e 45 Tactics Cards esclusivamente Bandai**, per ST01, PA01, EX01 ed EX02, consultate il **29 ottobre 2026**. Ogni codice ufficiale compare una sola volta. Le 52 voci esclusivamente wiki e le varianti Demo sono state rimosse dal catalogo. I dati delle schede ufficiali provengono integralmente da Bandai; 41 ID tecnici storici restano invariati per conservare i riferimenti delle build, anche quando iniziano con `wiki-`.

**Tutte le 60 carte hanno la propria immagine ufficiale**, salvata in `public/images/bandai/`: WebP originali, unità orizzontali e tattiche verticali, senza ritagli o rotazioni. I dettagli permettono di scaricare l’originale e aprire la fonte. Non viene contattato Bandai durante la navigazione nell’app. URL, dimensioni e SHA-256 sono documentati in `data-sources/bandai-images-2026-10-29.json`.

Sono trascritti codice carta, modello, HP/VP/TL delle unità, Signature Tag, Trait, set, armi, abilità, Effect Type ed effetti/critici disponibili nel testo web ufficiale. Le serie e i piloti non vengono dedotti. I valori disponibili soltanto nelle immagini non sono tutti trascritti nei campi ricercabili: sono consultabili negli originali inclusi, con avvisi espliciti. Effect Type non viene confuso con un timing. Nessun dato wiki completa silenziosamente le schede Bandai.

Le build conservano selezioni e quantità delle carte rimosse, segnalate come non disponibili. Le vecchie copie wiki salvate nel browser non reintroducono schede rimosse e non sostituiscono la base Bandai; i dati originali del backup restano recuperabili. Le modifiche esplicite alle carte ufficiali e le carte personali restano utilizzabili. Un vecchio override ufficiale privo del campo immagini eredita l’immagine della base aggiornata.

```sh
npm run import:bandai  # Rigenera offline solo Bandai e verifica tutte le immagini
npm run validate:data
npm test
```

Il vecchio comando `npm run import:wiki` delega all’importatore Bandai e non legge più la wiki. Le catture wiki restano come archivio storico in `data-sources/`, escluse dal catalogo e dalla build del sito. La loro licenza CC BY-SA 4.0 riguarda esclusivamente quei materiali storici; i contenuti ufficiali Bandai e le immagini appartengono ai rispettivi titolari. Fonti e limiti attuali: `data-sources/BANDAI-IMPORT-REPORT.md`.

`src/data/rules.json` registra l’edizione e l’hash del Core Rulebook v1.0 (14 settembre 2026). Il builder separa dimensione della squadra (3 o 5 unità) e fasi di gioco. Il mazzo richiede 9, 12, 15 o 18 tattiche diverse per 2, 3, 4 o 5 fasi: `9 + Math.max(0, phases - 2) * 3`. Applica i controlli su copie unità (ripetibili solo se Mass Produced), Signature con titolo esatto e tattiche di tratto sbloccate dalla squadra. Le scelte sono salvate nei campi opzionali `squadSize` e `phases`; gli archivi v1 precedenti restano leggibili, con recupero della dimensione dalle impostazioni già presenti o dalla selezione. Builder e Battle Companion usano lo stesso calcolo; il campo `phases` ha precedenza sulle vecchie impostazioni `scenario.phases`, ancora lette per compatibilità. Non esiste un budget VP universale. Restrizioni specifiche dello scenario, Carrier e bersagli degli effetti vanno verificati dal giocatore. Analisi e riferimenti: `data-sources/CORE-RULEBOOK-REPORT.md`.

Nel builder unico scegli la squadra e il formato “3 units” o “5 units” nella scheda “Units”, poi aggiungi almeno un’unità disponibile. Imposta separatamente “Game phases” in Units o Tactics: il numero di fasi determina la dimensione del mazzo, mentre le unità scelte determinano quali carte sono ammesse. Cambiare le fasi rivalida tutti i mazzi collegati senza eliminare selezioni. Puoi subito passare a “Tactics”: apre il mazzo selezionato o ne crea uno collegato alla squadra. Puoi alternare le schede senza completare tutte le unità; ricerca, filtri e visibilità delle tattiche non disponibili restano conservati nella sessione. Il mazzo mostra automaticamente tattiche generiche, Signature e tattiche di tratto ammesse. Puoi raccogliere più carte della dimensione richiesta e salvare la bozza: il contatore indica quante aggiungerne o rimuoverne, mentre la validazione continua a richiedere la dimensione esatta prima del gioco. Restano attivi i controlli su copie e ammissibilità. Dal selettore puoi scegliere mazzi alternativi della stessa squadra. Ogni mazzo conserva un `squadId` e può essere ricollegato dal menu “Linked squad”. I cambi alla squadra rivalidano le tattiche senza cancellare selezioni incompatibili. Esportazione e duplicazione includono le build collegate; l’import rimappa i collegamenti verso i nuovi ID. I vecchi archivi v1 e i link `#squad` / `#deck` restano utilizzabili. Eliminare una squadra preserva i suoi mazzi, segnalando il collegamento mancante.

I badge fazione nell’elenco unità sono filtri attivabili/disattivabili con mouse e tastiera. Il modale di ogni unità mostra le tattiche Signature esclusive e, separatamente, quelle condivise tramite un tratto. Le carte correlate si aprono nello stesso modale, con ritorno all’unità.

## Popolare i cataloghi

### API pubblica del catalogo

- `GET /api/unit-cards`: tutte le **30 Unit Cards** del catalogo distribuito.
- `GET /api/tactics-cards`: tutte le **81 Tactics Cards** del catalogo distribuito.

Gli URL HTTPS sono `https://<dominio-del-progetto>/api/unit-cards` e `https://<dominio-del-progetto>/api/tactics-cards`. Il dominio effettivo dipende dal progetto Vercel. Gli endpoint sono pubblici, read-only e non richiedono autenticazione, cookie o JavaScript; rispondono con `200`, `Content-Type: application/json; charset=utf-8` e CORS `Access-Control-Allow-Origin: *` per GET esterni.

La risposta mantiene l'involucro `{ schemaVersion, game, cards }` e **tutti i campi originali**, inclusi `null`, metadati, immagini, fonti e `dataWarnings`. Nelle unità, `stats` contiene HP/VP/Timeline e `sections` armi e abilità; nelle tattiche `metadata.Type`, `timing`, `traits`, `text` e `sections` conservano tipo, requisiti, condizioni ed effetti disponibili. I testi inglesi non vengono modificati. Ogni carta aggiunge `translations.it`: `text` è `{ source, translation }` oppure `null`; `sections` contiene le traduzioni disponibili con `category`, `name`, `source`, `translation`. Sono incluse solo traduzioni corrispondenti al testo inglese attuale.

Ogni carta include anche `printed`, con tutti i dati verificati delle immagini presenti in `src/data/intelligence/printed.json`: costi Timeline/energia, range, forza, timing e badge. Queste annotazioni integrano i campi originali senza sovrascriverli; `absent`, `not-applicable` e `ambiguous` mantengono il significato della fonte. `components` espone gli eventuali token/RWS associati, con testo originale e traduzione disponibile. I campi mancanti nelle fonti restano mancanti: l'API non inventa valori. Le lacune già note sono descritte in `dataWarnings` e gli originali restano accessibili tramite `images`.

I JSON sono generati da Astro durante `npm run build`, direttamente da `src/data/units.json`, `src/data/tactics.json` e dalle traduzioni esistenti, senza copie manuali o accesso a dati degli utenti. Vercel serve i file statici e applica gli header definiti in `vercel.json`, conservando le protezioni generali. Nessun blocco anti-bot applicativo è aggiunto. I filtri opzionali `?set=EX01` e `?exclude=PA01,DX01` **non sono implementati**: le query restituiscono comunque il catalogo completo; il client può filtrare per il prefisso di `code` o per `set`.

```sh
curl -i https://<dominio-del-progetto>/api/unit-cards
curl -i -H "Origin: https://example.com" https://<dominio-del-progetto>/api/tactics-cards
```

Con `npm run dev` gli stessi percorsi sono disponibili su `http://127.0.0.1:4321`. `astro preview` serve il contenuto statico ma non applica gli header Vercel ai file senza estensione: per verificare MIME e CORS usare il server di sviluppo o un ambiente Vercel. Dopo modifiche ai cataloghi, eseguire nuovamente la build; i conteggi sopra indicati si riferiscono al catalogo attuale.

Modifica `src/data/units.json` e `src/data/tactics.json`. Entrambi hanno questa struttura iniziale:

```json
{
  "schemaVersion": 1,
  "game": "gundam-assemble",
  "cards": []
}
```

Lo schema eseguibile è `src/domain/schemas.ts`. Ogni carta deve avere:

| Campo                              | Contenuto                                                                                          |
| ---------------------------------- | -------------------------------------------------------------------------------------------------- |
| `id`                               | Identificatore locale stabile e univoco tra i due cataloghi; non presentarlo come codice ufficiale |
| `kind`                             | `unit` nel catalogo unità, `tactics` nel catalogo tattiche                                         |
| `name`                             | Nome trascritto dalla fonte indicata, senza inventare varianti                                     |
| `code`, `series`, `faction`, `set` | Stringhe verificate oppure `null`                                                                  |
| `traits`                           | Array di stringhe verificate, oppure `[]`                                                          |
| `text`                             | Testo della fonte oppure `null`; provenienza esplicita, la UI non interpreta HTML                  |
| `source`                           | Oggetto con `title`, URL `https` in `url`, data ISO `YYYY-MM-DD` in `checkedAt`                    |
| `stats`                            | Solo unità: etichette e valori trascritti dalla fonte; stringa/numero/null                         |
| `timing`                           | Solo tattiche: stringa verificata oppure `null`                                                    |

Non ci sono campi di statistiche presunti. Non includere `stats` nelle tattiche o `timing` nelle unità. Gli schemi rifiutano proprietà inattese, ID duplicati, tipo errato, fonti mancanti e identificatore del TCG. L'URL documenta la provenienza: lo schema ne verifica il formato, non l'autenticità o il contenuto. La verifica editoriale della fonte rimane necessaria.

Campi opzionali aggiuntivi: `metadata` (valori testuali della fonte), `sections` (nome, categoria `attack`/`ability`, testo), `isDemo` (classificazione della wiki) e `dataWarnings` (lacune o conflitti). `source` può registrare `kind`, `verifiedAgainstOfficial`, `attribution`, `historyUrl` e `license`. Per le schede wiki `kind` è `community-wiki` e `verifiedAgainstOfficial` è `false`. Gli schemi precedenti senza questi campi restano supportati.

Dopo le modifiche esegui `npm run validate:data`, `npm test` e `npm run build`. Riavvia il server se necessario. Le build referenziano gli ID: non cambiarli dopo la pubblicazione dei dati.

## Formato import/export v1

```json
{
  "schemaVersion": 1,
  "game": "gundam-assemble",
  "builds": [
    {
      "id": "identificatore-locale",
      "kind": "squad",
      "name": "La mia squadra",
      "notes": "",
      "entries": [],
      "createdAt": "2026-10-21T12:00:00.000Z",
      "updatedAt": "2026-10-21T12:00:00.000Z"
    }
  ]
}
```

`kind` è `squad` o `deck`. Ogni elemento di `entries` contiene `{ "cardId": "id-locale-della-carta", "quantity": 1 }`. Questo è solo il formato dei riferimenti, non l'esempio di una carta reale. Gli ID carta sono univoci nella build: usa `quantity` per ripetizioni. Le date sono ISO UTC. Versioni sconosciute, quantità non intere o non positive e strutture inattese vengono rifiutate prima del salvataggio.

Limiti **tecnici del formato**, non regole di Assemble: import e archivio massimo 2 MB (inclusa la formattazione JSON), massimo 500 build, 1.000 riferimenti distinti per build, quantità massima 9.999 per riferimento, nome di 100 caratteri e note di 10.000 caratteri. La capienza effettiva di localStorage dipende dal browser e può essere inferiore. Il limite è applicato anche al salvataggio, così gli export restano reimportabili.

## Struttura

```text
src/
  components/  Dashboard, cataloghi, dettagli, builder, archivio, guida e UI
  data/        units.json, tactics.json, rules.json
  domain/      Schemi, filtri, operazioni sulle build, regole pure
  hooks/       Adattamento della persistenza a React
  lib/         Porte storage e download locali
  pages/       Pagina Astro statica con island React
  styles/      Tailwind e tema dell'hangar
scripts/       Validazione dei dati
tests/         Test Vitest delle funzioni e della persistenza
```

## Persistenza e limiti

Chiavi localStorage: `hangar.archive.v1` per le build e `hangar.catalog.v1` per le modifiche del catalogo. Il formato memorizzato coincide con il rispettivo backup. Le modifiche vengono applicate allo stato solo se il salvataggio riesce. Se storage non è disponibile, il problema viene mostrato e non viene dichiarato un salvataggio riuscito. Per dati corrotti, esporta l'originale prima di reinizializzare.

I dati non vengono sincronizzati tra dispositivi o browser. Cancella dati del sito o navigazione privata possono far perdere i salvataggi: conserva gli export. Usa una scheda alla volta per modificare l'archivio; non è previsto un merge concorrente tra schede. La navigazione è locale e non contatta servizi esterni; i link alle fonti aprono wiki, siti ufficiali o licenza solo su richiesta.

## Marchi

Progetto fan-made, non affiliato, approvato o sponsorizzato da Bandai. Gundam, Gundam Assemble, le illustrazioni e i relativi marchi appartengono ai rispettivi titolari. La licenza dei dati testuali della wiki non si estende alle immagini personali che aggiungi.

## Amministrazione locale

Avvia `npm run dev`, poi apri [Amministrazione](http://127.0.0.1:4321/#admin) dalla barra laterale. Il pannello non è disponibile nella build pubblica o con `npm run preview`. È un editor locale dei cataloghi, senza backend, account, password o database remoto.

1. Cerca e seleziona una scheda, oppure crea una nuova unità o tattica. Le nuove schede iniziano vuote: nessuna statistica o regola precompilata.
2. Modifica nome, codice, serie, fazione, set, descrizione, timing delle tattiche, tag, versione Demo, statistiche, metadati, sezioni di armi/abilità, avvisi e provenienza. Per le statistiche scegli Testo per conservare zeri iniziali o SP, Numero per valori numerici, Non disponibile per `null`.
3. Indica fonte HTTPS e data di consultazione. La verifica ufficiale è una dichiarazione esplicita dell’editor, mai dedotta automaticamente.
4. Premi **Save card**. Le modifiche si applicano subito a cataloghi e builder e restano dopo il riavvio nello stesso browser/origine. ID e tipo delle carte esistenti non cambiano, così le build mantengono i loro riferimenti.
5. Usa **Export backup** per conservare modifiche, carte personali, immagini personali e carte nascoste. **Import JSON** riconosce questo backup e ne propone il ripristino prima di scrivere. **Export catalog** produce invece tutte le carte visibili nel formato standard `schemaVersion/game/cards`; l’importazione di un catalogo aggiunge/aggiorna per ID senza rimuovere schede omesse o build. File massimo 20 MB, con validazione atomica e rifiuto di ID duplicati, gioco diverso o cambio del tipo di una carta esistente.

**Hide card** la esclude dai cataloghi senza cancellarne la scheda. Le build esistenti conservano il riferimento, segnalato come non disponibile; **Show card** la ripristina. **Reset card** elimina la modifica di una carta iniziale. Il ripristino globale torna ai JSON di base e rimuove le carte personali; le build rimangono salvate. Esporta prima un backup. Le modifiche non salvate richiedono una scelta prima di cambiare scheda o sezione.

**Immagini personali:** il pannello accetta PNG/JPEG/WebP fino a 1,5 MB, letti interamente in locale e incorporati nei JSON come data URL. Le immagini ufficiali sono file locali del progetto; le immagini personali sono incorporate nei backup. La quota del browser può limitare il numero di immagini: in caso di errore lo stato precedente resta salvato e il modulo conserva la bozza. Le immagini e i riferimenti della raccolta Discord precedente sono stati rimossi, comprese copie pubbliche, provini e script di raccolta.

Il pannello salva nel browser e **non riscrive i file del progetto**. Per pubblicare usa **Export site update**, poi `npm run catalog:apply -- "percorso/file.json"` e `npm run release:check`. L’aggiornamento include il catalogo visibile completo e i colori delle fazioni; il comando conserva un backup dei file precedenti. Carica quindi i sorgenti aggiornati su Vercel. Il comando di build non rigenera le catture Bandai e non sovrascrive le correzioni locali. Procedura dettagliata in [DEPLOYMENT.md](DEPLOYMENT.md).

Logica dell’editor: `src/domain/catalog-editor.ts`; persistenza: `src/lib/catalog-storage.ts`; GUI: `src/components/Admin.tsx`, `CardEditor.tsx` e `AdminFields.tsx`. Le regole di gioco rimangono separate in `src/domain/rules.ts`.

### Badge e colori delle fazioni

Le fazioni separate da virgola, punto e virgola o a capo vengono mostrate in badge distinti: per esempio `Earth Federation, Londo Bell` produce due badge. Il testo originale della carta rimane invariato. Spazi e maiuscole non creano associazioni colore duplicate. I filtri del catalogo operano sulle singole fazioni, anche quando una carta ne ha più di una.

In **Amministrazione → Faction colors** trovi una riga per ogni fazione, incluse quelle delle carte nascoste. Scegli il colore con il selettore o inserisci un codice `#RRGGBB`, poi premi **Save colors**. Le scelte aggiornano tutti i badge nei cataloghi, nei dettagli e nei builder. Il testo del badge diventa automaticamente chiaro o scuro per mantenere il contrasto. Puoi annullare le modifiche, ripristinare un singolo colore oppure tutti i colori predefiniti; anche il ripristino dei colori va salvato.

I colori sono preferenze dell’interfaccia, non colori o regole ufficiali delle fazioni. I valori iniziali sono in `src/data/faction-colors.json`; per nomi nuovi viene generato un colore stabile che puoi modificare dal pannello. La logica di suddivisione, colore e contrasto è in `src/domain/factions.ts`.

Le personalizzazioni sono salvate nel campo `factionColors` di `hangar.catalog.v1` e incluse in **Export backup**. I backup precedenti senza questo campo continuano a funzionare e usano i colori predefiniti. L’importazione di un catalogo, il salvataggio o il ripristino di una singola carta conservano i colori; il ripristino globale del catalogo elimina anche i colori personalizzati. «Export catalog» e le esportazioni separate delle carte contengono i dati delle carte, mentre i colori dell’interfaccia si trasferiscono con il backup.

### Filtri delle carte

Le Unit Cards mostrano HP, VP e Timeline in tre riquadri. Ogni valore è un pulsante che applica il filtro corrispondente; premendolo di nuovo lo disattiva. Gli stessi tre filtri sono disponibili nella barra sopra il catalogo e si combinano con ricerca, serie, fazione e set, anche nel builder. «Non disp.» seleziona dati assenti, distinti da zero. Nel confronto numerico `07` e `7` coincidono, mentre sulla carta viene mantenuta la scrittura originale.

**DEMO** compare nel filtro **Set**, per unità e tattiche. L’opzione usa il flag `isDemo` già presente o un set chiamato Demo inserito dall’editor, senza modificare i JSON o assegnare nuovi set ufficiali. Il filtro separato «Tutte le versioni» è stato rimosso. I badge colorati sotto l’immagine usano un carattere più compatto di due punti.

## Battle Companion

La sezione `#match` avvia una partita dalla squadra salvata (anche tramite “Start battle” nel builder), con mazzo collegato e squadra avversaria opzionali. Salva uno snapshot indipendente dai successivi aggiornamenti dei cataloghi e delle build. I valori mancanti di HP/VP/TL impediscono l’avvio, senza diventare zero. I duplicati Mass Produced diventano token distinti numerati.

Il regolamento v1.0 delle pp. 9–14, 28–29, 33–37 e 43–45 guida fasi da dieci round, costi TL e passaggi di fase, pile di segnalini, alternanza dei giocatori, azioni primarie, riserva/sconfitte, HP/energia/upgrade/stati, punti e spareggio dell’ultima attivazione. Costi di attacco letti dalle immagini, effetti, distanze, Carrier e punteggi specifici dello scenario restano manuali. Senza roster avversario l’ordine completo delle attivazioni non è verificabile e viene segnalato.

`src/domain/match.ts` contiene schema e transizioni; `src/lib/match-storage.ts` e `src/hooks/useMatch.ts` proteggono i dati corrotti e persistono lo stato solo dopo il salvataggio riuscito. La chiave `hangar.match-history.v1` contiene fino a 50 partite (10 MB totali), la selezione corrente e, per ciascuna partita, gli ultimi 80 eventi e fino a 20 stati Undo. Il vecchio salvataggio `hangar.match.v1` resta leggibile e viene migrato alla prima modifica riuscita. “Export match” e “Import match” usano un formato dedicato da massimo 2 MB, separato dall’archivio build. Nuove partite, reset e import mantengono le precedenti nello storico. Ogni partita ha un Undo indipendente; lo storico permette ripresa, esportazione e cancellazione individuale con conferma. Limiti tecnici: 50 token per giocatore, 100 fasi; non sono limiti ufficiali del gioco.

I controlli espliciti del Companion sono “Save match” (riscrittura e conferma solo dopo il salvataggio riuscito), “Reset match” (nuova partita dallo stesso snapshot di squadre/mazzo/scenario, tutti i contatori e la Timeline reinizializzati, precedente partita conservata nello storico) e “Close match” (conferma, risultato salvato in sola lettura, `closedAt`, nessuna assegnazione automatica aggiuntiva di VP/TL, cronologia Undo eliminata). La chiusura può avvenire prima della fine delle fasi. Un reset di una partita chiusa crea un nuovo ID; la partita chiusa precedente resta non modificabile nello storico. I vecchi file v1 senza `closedAt` restano leggibili. Un risultato chiuso importato rimane chiuso e viene salvato come voce indipendente, preservando la partita precedente. Nel builder, “Save squad” e “Save deck” aggiungono un salvataggio esplicito con feedback, oltre al salvataggio automatico.
## Interfaccia EN / IT

L’applicazione mantiene le route statiche esistenti. `src/i18n/en.ts` e `it.ts` sono i dizionari centrali tipizzati; `index.ts` offre traduzione, interpolazione, fallback inglese e store condiviso. `react.ts` usa `useSyncExternalStore`: cambiare lingua aggiorna i componenti senza rimontarli. Astro usa la stessa funzione `translate` e lo stesso bootstrap della preferenza.

Il primo accesso è sempre in inglese, senza rilevamento del browser. EN / IT è nell’header di entrambe le interfacce, anche su mobile. La chiave indipendente `hangar.locale.v1` conserva la scelta in localStorage; archivi, partite, ID e formati JSON non contengono la lingua. `LocaleBootstrap.astro` applica subito `html.lang` e limita il flash della lingua iniziale. Se JavaScript non parte, il contenuto inglese rimane disponibile; se lo storage è bloccato, la scelta funziona nella pagina attuale.

Sono localizzati navigazione, catalogo, Builder, archivio, riepiloghi, export testo/PNG/stampa, Battle Companion, quattro strumenti di analisi, guida, privacy, novità e pannello locale di amministrazione. Nomi di carte, armi, abilità e trait restano in inglese. I testi degli effetti sono disponibili anche in italiano tramite un livello di presentazione separato, mentre i dati ufficiali rimangono originali. Le traduzioni riservate allo sviluppo sono in `src/i18n/development/` e vengono escluse dal bundle pubblico insieme all’editor. Il glossario si trova in `src/i18n/glossary.ts`.

Il rapporto dei punti deboli conserva messaggi strutturati con chiavi e parametri accanto ai campi inglesi compatibili: un risultato già aperto può cambiare lingua senza ricalcolo. Le sinergie usano le annotazioni applicative localizzate, mantenendo invariati i riferimenti alle sezioni ufficiali. I log storici delle partite e le notifiche canoniche sono adattati solo nella presentazione tramite template completi, senza riscrivere i dati salvati. Nomi e note personali e messaggi importati non riconosciuti rimangono come inseriti.

`npm run check:i18n` verifica chiavi mancanti/sconosciute, traduzioni vuote e parità dei parametri. `npm run check:i18n -- --unused` elenca anche possibili chiavi inutilizzate individuabili nelle sorgenti. Il controllo è incluso nella build; durante lo sviluppo una traduzione italiana mancante segnala un avviso e usa l’inglese. `tests/i18n.test.tsx` copre preferenze, storage bloccato, fallback, contratti dei dizionari, archivi indipendenti dalla lingua, export, effetti originali, messaggi storici e invarianza dei risultati numerici.

### Testi delle carte

`src/i18n/cards/it.json` contiene le traduzioni italiane di tutti i 190 testi distinti trascritti sulle 111 carte del catalogo e dei quattro componenti collegati. Ogni voce conserva una copia del testo inglese di riferimento. `src/i18n/card-text.ts` sceglie il testo da mostrare senza modificare catalogo, Printed Data, identificativi, esportazioni o logica delle analisi. Le immagini rimangono originali. I termini di gioco usati come nomi propri, nomi delle armi, abilità, trait e tipi di Upgrade restano riconoscibili in inglese.

Le traduzioni sono indicate come non ufficiali. Nei dettagli carta, “Leggi l’originale inglese” permette di confrontare i testi. Carte personalizzate, modificate, demo, testi mancanti o non corrispondenti alla revisione tradotta mantengono il testo originale. Catalogo, Builder e riepiloghi condividono lo stesso adattatore; la ricerca include i testi italiani quando è selezionato IT. I testi sono tradotti localmente, senza richieste a servizi di traduzione.

`npm run check:i18n`, incluso nella build, controlla anche copertura, corrispondenza dei testi inglesi, traduzioni vuote, valori numerici, token regolamentari e nomi ufficiali. `tests/card-translations.test.tsx` verifica fallback, testo originale accessibile, ricerca, rendering e invarianza di salvataggi, controlli di composizione e probabilità. Le traduzioni riguardano i testi già trascritti: le parti presenti soltanto nelle immagini restano consultabili nelle immagini originali.
