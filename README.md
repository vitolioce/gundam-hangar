# HANGAR

Builder fan-made, non ufficiale, per **Gundam Assemble**, il gioco di miniature Bandai. **Non è un builder per Gundam Card Game TCG**: non usa carte, statistiche o regole di composizione del TCG.

Astro + React + TypeScript strict + Tailwind CSS. Sito statico con logica nel browser: nessun backend, database remoto, account o autenticazione. Font e icone sono inclusi nelle dipendenze e serviti localmente, senza CDN.

## Avvio

Richiede **Node.js 22.12 o successivo** e npm. La prima installazione richiede Internet; l'utilizzo successivo è locale.

```sh
npm install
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

## Funzionalità

- Dashboard con accesso rapido e conteggi reali, senza numeri dimostrativi.
- Cataloghi separati **Unit Cards** e **Tactics Cards**, ricerca per nome/codice/testo/tratti, filtri su serie/fazione/set e dettagli con fonte.
- **Squad Builder** e **Tactics Deck Builder**, nome, note, selezione, quantità e rimozione.
- Salvataggio automatico delle build in localStorage, archivio con ricerca, filtro, duplicazione ed eliminazione con conferma.
- Import/export JSON di una build o dell'intero archivio. Un import crea copie con nuovi ID e non sovrascrive build esistenti.
- Carte sconosciute preservate come riferimenti non risolti; nessuna perdita silenziosa di selezioni.
- Errori di storage, import non valido e dati locali corrotti segnalati nell'interfaccia. Un archivio corrotto non viene sovrascritto automaticamente; è disponibile l'esportazione dei dati originali e il reset esplicito.
- Layout responsive, navigazione con hash e cronologia del browser, tastiera, dialog nativi, link salta-contenuto e rispetto di `prefers-reduced-motion`.

## Dati e regole: stato iniziale

**Entrambi i cataloghi sono intenzionalmente vuoti.** I builder possono creare, annotare, salvare e scambiare build vuote o importate. La selezione di carte diventa disponibile dopo aver popolato i JSON con trascrizioni verificate.

La [comunicazione ufficiale Bandai](https://www.bandai.com/News/post/latest-news/bntca-corporate-news/gundam-assemble-series-to-launch-in-october-2026), consultata il **21 ottobre 2026**, conferma che Assemble è un gioco di miniature e che esistono Unit Cards e Tactics Cards. Non fornisce una trascrizione completa delle singole carte. Le pagine ufficiali di carte e playguide hanno restituito un errore di accesso durante la verifica, quindi non sono state usate per dedurre dati.

Nessuna carta, statistica, abilità, codice ufficiale, dimensione di squadra/deck o limite di copie è stato inventato. Le informazioni assenti sono `null` o strutture vuote, mai numeri convenzionali. L'illustrazione dell'hangar è un disegno astratto originale, non una carta o unità del gioco. Le fixture sintetiche in `tests/` sono esclusivamente dati di test e non entrano nell'app.

`src/data/rules.json` registra le fonti consultate e `composition: null`. `src/domain/rules.ts` controlla riferimenti e compatibilità dei tipi, ma **non certifica la legalità di gioco**. Mostra sempre un avviso di legalità non verificata. Prima di introdurre vincoli ufficiali, documenta fonte, versione, contesto/scenario e data; mantieni le funzioni pure separate da React.

## Popolare i cataloghi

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
| `name`                             | Nome trascritto dalla fonte ufficiale                                                              |
| `code`, `series`, `faction`, `set` | Stringhe verificate oppure `null`                                                                  |
| `traits`                           | Array di stringhe verificate, oppure `[]`                                                          |
| `text`                             | Testo ufficiale verificato oppure `null`; la UI non interpreta HTML                                |
| `source`                           | Oggetto con `title`, URL `https` in `url`, data ISO `YYYY-MM-DD` in `checkedAt`                    |
| `stats`                            | Solo unità: oggetto con etichette ufficiali e valori stringa/numero/null; `{}` se non disponibili  |
| `timing`                           | Solo tattiche: stringa verificata oppure `null`                                                    |

Non ci sono campi di statistiche presunti. Non includere `stats` nelle tattiche o `timing` nelle unità. Gli schemi rifiutano proprietà inattese, ID duplicati, tipo errato, fonti mancanti e identificatore del TCG. L'URL documenta la provenienza: lo schema ne verifica il formato, non l'autenticità o il contenuto. La verifica editoriale della fonte rimane necessaria.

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

Chiave localStorage: `hangar.archive.v1`. Il formato memorizzato coincide con l'export. Le modifiche vengono applicate allo stato solo se il salvataggio riesce. Se storage non è disponibile, il problema viene mostrato e non viene dichiarato un salvataggio riuscito. Per un archivio corrotto, esporta l'originale prima di reinizializzarlo.

I dati non vengono sincronizzati tra dispositivi o browser. Cancella dati del sito o navigazione privata possono far perdere i salvataggi: conserva gli export. Usa una scheda alla volta per modificare l'archivio; non è previsto un merge concorrente tra schede. La navigazione è locale e non contatta servizi esterni; i link alle fonti aprono il sito ufficiale solo su richiesta.

## Marchi

Progetto fan-made, non affiliato, approvato o sponsorizzato da Bandai. Gundam, Gundam Assemble e i relativi marchi appartengono ai rispettivi titolari. Nessuna immagine ufficiale di carta è distribuita nel progetto.
