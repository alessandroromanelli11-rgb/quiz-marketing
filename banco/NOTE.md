# Banco di Marketing · MUDESP

242 domande a risposta singola. I quesiti sono in inglese. Ogni spiegazione è in italiano e rimanda alle slide del pacchetto. I cinque file JSON possono essere usati direttamente dall’app, anche offline dopo il primo caricamento.

## Scelte sulle slide ambigue

| Pack | Slide o tema | Scelta editoriale |
|---|---|---|
| 1 | Appetite, System 2, decoy, esperimento sulle marmellate | Escluse le distinzioni basate sulla grafia Sensitive/Sensible, sull’ordine dei beni, sulla ripetizione di Rational e sul moltiplicatore «x6». La slide del decoy non offre una definizione. Il quesito sul framing usa il nome dell’effetto. |
| 2 | Needstates e ritratto delle tribù | Escluse le quote discordanti di Fragrance Seekers/Lovers. Le sigle non sciolte nel framework compaiono solo come etichette del corso. |
| 3 | Schede archetipi e brand building | Per Ruler e Lover fanno fede le schede di pp. 38 e 52. Il sottotitolo Caregiving ricorre anche per Regular Guy. Nessun quesito attribuisce al Jester caratteristiche di una scheda mancante o deduce un archetipo da uno slogan. |
| 4 | Matrici, pp. 56–59 | Escluse le attribuzioni dubbie di celle nella matrice Consumer e dei prodotti nella regione T1/T2 a p. 59. Le domande su Next Gen, Incremental, T2 e T3 seguono le regioni visibili a pp. 57–58. |
| 5 | Prezzi, architettura di marca e comunicazione | Escluse le inferenze dalla tabella sfocata di p. 21, la regola «brand + product name» per distinguere sub-brand e master brand, e le associazioni controverse del colore arancione a p. 43. L’esempio linguistico di p. 30 riguarda i nomi di marca. |

## Manutenzione locale

I sorgenti sono in `work/questions/src/`. Dalla radice del progetto, eseguire `python work/scripts/build_questions.py` e poi `python work/scripts/export_banco.py`. Il primo comando distribuisce le chiavi fra A/B/C/D. Il secondo convalida i cinque pacchetti e scrive i JSON pubblici eliminando i riferimenti interni alle vecchie domande. Il report di copertura e il registro delle decisioni sono in `work/`.


L’export aggiorna anche `app/local-data.js`, usato quando si apre `app/index.html` dal disco. Dopo una modifica a `app/config.json`, rilanciare l’export per aggiornare anche la copia locale.
