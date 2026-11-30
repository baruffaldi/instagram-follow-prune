# Instagram Follow Prune

[🇬🇧 English](README.md) · 🇮🇹 Italiano

Uno script da incollare nella console del browser che ti aiuta a fare ordine tra i profili che segui su Instagram:

1. **annulla in un click tutte le richieste di follow inviate e mai accettate**;
2. **ti mostra, con foto, nome e username, le persone che segui ma che non ti seguono**, così puoi scegliere a chi togliere il follow cliccando sulle card;
3. **mette da parte i profili che Instagram non riesce più a trovare** (cancellati, rinominati o che ti hanno bloccato) in una sezione apposita, e ti permette di cercarli di nuovo in seguito.

Funziona partendo dall'esportazione dati ufficiale di Instagram (file `.zip` in formato JSON): non serve inserire password, non serve installare nulla e non c'è nessun server.

> ⚠️ **Avvertenze**
>
> - Progetto indipendente, **non affiliato né approvato da Instagram / Meta**.
> - Automatizzare azioni sul tuo account può essere in contrasto con i Termini di Utilizzo di Instagram e può portare a limitazioni temporanee o, nei casi peggiori, a blocchi dell'account. **Lo usi a tuo rischio e pericolo.**
> - Lo script usa endpoint interni non documentati di Instagram, che possono cambiare in qualsiasi momento (vedi [Manutenzione](#manutenzione)).

---

## Indice

- [Funzionalità](#funzionalità)
- [Requisiti](#requisiti)
- [1. Richiedere l'esportazione dei dati](#1-richiedere-lesportazione-dei-dati)
- [2. Usare lo script](#2-usare-lo-script)
- [Come lavora (e perché è lento di proposito)](#come-lavora-e-perché-è-lento-di-proposito)
- [Privacy e sicurezza](#privacy-e-sicurezza)
- [Limiti noti](#limiti-noti)
- [Risoluzione dei problemi](#risoluzione-dei-problemi)
- [Manutenzione](#manutenzione)
- [Contribuire](#contribuire)
- [Licenza](#licenza)

---

## Funzionalità

- 📁 **Legge direttamente lo `.zip` dell'esportazione di Instagram** (trascinandolo o scegliendolo): estrae seguiti, follower, richieste pendenti e amici stretti, e calcola da solo chi non ti ricambia. Nessun dato da copiare a mano.
- 🧹 **Annulla tutte le richieste di follow pendenti** con un solo pulsante.
- 🖼️ **Card con foto, nome e @username** (cliccabile per aprire il profilo) per ogni persona che segui e che non ti segue, con la data da cui la segui.
- ✅ **Selezione rapida**: clicca sulle card da togliere, oppure "Seleziona tutta la pagina" e deseleziona solo quelle da tenere. Ricerca, ordinamento (dai più vecchi, dai più recenti, A → Z) e filtro per nascondere gli amici stretti.
- 🔎 **Sezione "Utenti non trovati"**: i profili che Instagram non riesce a trovare (nessun ID, o nessun dato di nome/foto) vengono spostati dalle altre liste in una scheda a parte, senza causare errori e senza che venga inviata alcuna azione nei loro confronti. Un pulsante li cerca di nuovo e, se sono tornati disponibili, rimette ciascuno nella lista da cui proveniva.
- 🛡️ **Rimozione prudente**: una persona alla volta, con controllo dello stato prima di agire, pause casuali e stop automatico in caso di errori.
- 💾 **Riprendi da dove avevi lasciato**: selezioni, rimozioni già fatte, elenco degli utenti non trovati e ultimo export caricato restano salvati nel browser.

## Requisiti

- Un **browser desktop recente** (Chrome, Edge o Firefox aggiornati). Serve il supporto a `DecompressionStream` per leggere lo zip.
- Essere **loggati su instagram.com** nel browser in cui incolli lo script.
- L'**esportazione dei dati di Instagram in formato JSON** (vedi sotto).

## 1. Richiedere l'esportazione dei dati

1. Da Instagram vai su **Centro gestione account → Le tue informazioni e autorizzazioni → Esporta le tue informazioni** (i nomi dei menu possono cambiare nel tempo).
2. Crea una nuova esportazione per il tuo profilo.
3. Tra le informazioni da includere seleziona almeno **Follower e seguiti** (basta questo: l'esportazione risulterà più leggera e veloce da generare).
4. Come formato scegli **JSON** (non HTML).
5. Quando Instagram ti avvisa che è pronta, scarica lo `.zip`.

Lo script cerca questi file dentro lo zip (nella cartella `connections/followers_and_following/`):

| File | Contenuto |
|---|---|
| `following.json` | persone che segui |
| `followers_1.json` (e successivi) | persone che ti seguono |
| `pending_follow_requests.json` | richieste inviate e non ancora accettate |
| `close_friends.json` | amici stretti (opzionale, serve solo a segnalarli) |

## 2. Usare lo script

1. Apri **https://www.instagram.com** dal computer, già loggato.
2. Apri la console degli strumenti per sviluppatori (`F12`, scheda **Console**).
3. Apri `ig-follow-prune.js`(ig-follow-prune.js), copia **tutto** il contenuto e incollalo nella console. Se il browser lo richiede, scrivi prima `allow pasting` e premi invio. Poi premi invio.
4. Compare in basso a destra una pillola grigia. **Clicca su un profilo qualsiasi** (anche il tuo): lo script ha bisogno di vedere una richiesta reale del sito per copiarne i parametri di sessione. Appena pronto, il pannello si apre da solo.
5. **Carica lo `.zip`** dell'esportazione: trascinalo nell'area tratteggiata o cliccala per sceglierlo. Vedrai il riepilogo (seguiti, follower, pendenti, non ti seguono, amici stretti) e premi **Continua**.

Il pannello ha tre schede, ciascuna con il numero di profili che contiene:

| Scheda | Etichetta a schermo | Contenuto |
|---|---|---|
| 1 | **1 · Richieste pendenti** | richieste di follow inviate e mai accettate |
| 2 | **2 · Non ti seguono** | persone che segui e che non ti seguono |
| 3 | **3 · Utenti non trovati** | profili che Instagram non ha trovato, messi da parte |

### Scheda 1 — Richieste pendenti

Premi **"Annulla tutte le N richieste pendenti"**, conferma e lascia la scheda aperta. Il tempo stimato è indicato nella conferma (decine di minuti per qualche centinaio di richieste).

### Scheda 2 — Non ti seguono

1. Le card si caricano a pagine da 40; nomi e foto compaiono in circa 10 secondi.
2. Clicca sulle card di chi vuoi togliere: diventano rosse con l'etichetta **DA TOGLIERE**. Per fare prima puoi usare "Seleziona tutta la pagina" e poi cliccare solo sulle persone da **tenere**.
3. Quando hai finito premi **"Smetti di seguire i N selezionati"** e conferma.

Il pulsante **"▾ Riduci"** nasconde il pannello così puoi navigare su Instagram mentre il lavoro prosegue; il pulsante **"⏹ Stop"** interrompe la rimozione dopo l'azione in corso.

> 💡 **Consiglio:** procedi a blocchi (ad esempio 100-150 persone al giorno) e fermati al primo avviso di Instagram, invece di svuotare tutto in una volta. Per la prima prova usa una sola persona.

### Scheda 3 — Utenti non trovati

Quando Instagram non riesce a trovare un profilo, questo viene spostato qui automaticamente, fuori dalla scheda 1 o dalla scheda 2. Succede sia durante il caricamento delle anteprime sia durante una rimozione, e in entrambi i casi **nei confronti di quel profilo non viene inviata alcuna azione**.

Ogni riga mostra @username (link al profilo), il nome se noto, la provenienza (**"richiesta pendente"** oppure **"non ti segue"**) e, per questi ultimi, da quando lo segui.

Il pulsante **"🔄 Cerca di nuovo tutti"** ripete la ricerca di ogni profilo, uno alla volta e con le solite pause (circa 3 minuti per 30 profili). Quelli tornati disponibili vengono rimessi nella lista da cui provenivano, con la loro foto; gli altri restano qui. Puoi rilanciarlo quando vuoi, e **"⏹ Stop"** lo interrompe.

## Come lavora (e perché è lento di proposito)

Lo script non conosce la tua password. Per agire sul tuo account **riutilizza i parametri delle richieste che il tuo stesso browser sta già facendo** (per questo serve il click su un profilo all'avvio) e le invia con le stesse intestazioni del sito.

Per ogni persona da rimuovere esegue, nell'ordine:

1. **cerca l'ID** di quella persona (come quando apri il suo profilo);
2. **legge lo stato attuale** (se già non la segui più, o la richiesta non è più pendente, salta senza fare nulla; se lo stato non è leggibile, non tocca niente);
3. **esegue l'azione** e controlla dalla risposta di Instagram che sia andata a buon fine;
4. passa alla persona successiva.

Se al punto 1 o 2 Instagram non trova la persona (nessun ID, o nessun dato di nome/foto), **non le viene fatto nulla**: viene spostata nella scheda 3 e lo script prosegue con la successiva.

Pause e protezioni:

| Cosa | Comportamento |
|---|---|
| Azioni di rimozione | 9-15 secondi tra una e l'altra |
| Pausa lunga | ogni 6-12 rimozioni, 30-90 secondi casuali (interrompibile con Stop) |
| Anteprime (foto/nomi) | cadenza più rapida, circa 5 richieste/secondo per ~10 secondi a pagina; modificabile con la costante `FAST` in cima al codice |
| Errori | stop automatico dopo 2 rimozioni fallite di fila, o dopo 3 errori nelle anteprime |
| Profili non trovati | non contano come errori; durante una rimozione lo script si ferma dopo 3 di fila (potrebbe essere un problema di Instagram e non profili davvero spariti); nelle anteprime, se 6 o più profili di uno stesso gruppo risultano tutti "non trovati" insieme, non vengono spostati e lo script si ferma con un messaggio |
| Limite di richieste (HTTP 429) | tutte le richieste restano ferme 90 secondi |
| Raffiche | ogni richiesta passa da un unico punto che impone la pausa minima, anche in caso di errore |

## Privacy e sicurezza

- Lo `.zip` viene **letto solo nel tuo browser**: non viene caricato da nessuna parte. Lo script legge soltanto l'indice dello zip e i pochi file JSON che gli servono.
- Le uniche richieste di rete sono quelle verso `instagram.com`, le stesse che farebbe il sito.
- Vengono salvati nel `localStorage` di instagram.com solo: l'elenco elaborato (username, nomi, date), le selezioni, le rimozioni già fatte e l'elenco degli utenti non trovati. Per cancellarli: `localStorage.removeItem('igc_data_v1'); localStorage.removeItem('igc_v2');` dalla console.
- **Non incollare nella console script di cui non puoi leggere il codice.** Questo è un unico file leggibile: controllalo prima di usarlo.
- Se condividi un file HAR/registrazione di rete per segnalare un problema, **eliminalo o esportalo in forma sanitizzata**: contiene token di sessione.

## Limiti noti

- Funziona solo da **desktop**, su instagram.com, e solo se il browser supporta la decompressione degli zip.
- Va tenuta **aperta la scheda** finché la rimozione è in corso.
- Un profilo può essere segnalato **"non trovato" per errore** se Instagram dà una risposta anomala o momentanea. Per questo esiste "Cerca di nuovo tutti" nella scheda 3.
- A rimozione finita la pagina si aggiorna e il log dell'ultima tornata non resta visibile.
- Il progetto è stato verificato su dati e risposte reali di un'esportazione e con un browser/Instagram simulati; i comportamenti dal vivo possono variare nel tempo.

## Risoluzione dei problemi

| Problema | Cosa fare |
|---|---|
| La pillola resta grigia | Clicca su un profilo o naviga un po' su Instagram; lo script deve intercettare una richiesta del sito. Se hai ricaricato la pagina dopo aver incollato lo script, incollalo di nuovo. |
| "Nello zip non trovo following.json…" | L'esportazione non è in formato **JSON** o non include "Follower e seguiti". Richiedila di nuovo. |
| "Questo browser non sa decomprimere gli zip" | Aggiorna Chrome/Edge/Firefox. |
| Errori `HTTP 4xx` / "2 errori di fila: mi fermo" | Instagram ha limitato l'azione o gli identificativi interni sono cambiati. Aspetta qualche ora; se persiste vedi [Manutenzione](#manutenzione). |
| "3 profili non trovati di fila…" / "troppi profili non trovati in un colpo" | Probabilmente Instagram ha cambiato qualcosa, più che profili davvero spariti in massa. Quelli già spostati sono nella scheda 3: aspetta un po' e premi "Cerca di nuovo tutti". Se restano tutti "non trovati", vedi [Manutenzione](#manutenzione). |
| "Instagram chiede di rallentare" | Pausa automatica di 90 secondi: lascia fare. Valuta di alzare i valori di `FAST` se riguarda le anteprime. |
| Le foto non si caricano | Il caricamento si sospende dopo 3 errori; ricarica la pagina del pannello (cambia scheda e torna) dopo qualche minuto. |

## Manutenzione

Lo script si appoggia a tre chiamate interne di Instagram. Le prime due sono in chiaro nel codice:

| Scopo | Richiesta | Identificativo nel codice |
|---|---|---|
| Da username a ID utente | `POST /ajax/bulk-route-definitions/` | route `/<username>/` |
| Foto, nome e stato del follow | GraphQL `PolarisUserHoverCardContentV2Query` | `doc_id` `28949219061332276` |
| Togliere il follow / annullare una richiesta | GraphQL `usePolarisUnfollowMutation` | `doc_id` `27789106940691111` |

I `doc_id` cambiano quando Instagram aggiorna il sito. Se le chiamate iniziano a fallire (404, errori GraphQL), per aggiornarli:

1. Apri gli strumenti per sviluppatori → scheda **Rete**, con **Conserva log** attivo e filtro **Fetch/XHR**.
2. Esegui a mano l'azione (togli il follow a una persona; passa il mouse su un profilo per la scheda anteprima).
3. Cerca le richieste a `/api/graphql` e leggi `fb_api_req_friendly_name` e `doc_id` nel corpo.
4. Sostituisci i valori nel codice e verifica che le risposte contengano ancora i campi letti dai parser (`parseRoute`, `parseHover`, `parseUnfollow`).

## Contribuire

Issue e pull request sono benvenute, in particolare per:

- aggiornare gli identificativi quando cambiano;
- supportare esportazioni in altre lingue o formati;
- migliorare l'interfaccia.

Se segnali un problema, **non allegare file HAR o dati personali non anonimizzati**.

## Licenza

Distribuito con licenza [MIT](https://opensource.org/licenses/MIT) (aggiungi un file `LICENSE` al repository). Il software è fornito "così com'è", senza alcuna garanzia.
