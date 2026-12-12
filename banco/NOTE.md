# Note sul banco domande

Domande generate leggendo le slide come immagini (render a 110 dpi) più il testo estratto.
I sorgenti modificabili sono in `tools/src/packN.json`. Dopo una modifica rigenera con:

```
python tools/build_banco.py
```

Lo script mescola le posizioni delle risposte (bilanciate su A/B/C/D), valida opzioni, ID e numeri di slide, e scrive `banco/packN.json`.

## Informazioni saltate o ambigue (non usate per le domande)

| Pack | Slide | Problema |
|---|---|---|
| 1 | 142 | "x6" accanto ai dati delle marmellate (40%/30% contro 60%/3%): non è chiaro a cosa si riferisca (dai dati risulterebbe circa x10 negli acquisti). Uso solo le percentuali. |
| 1 | 6-8, 18-21, 42-53, 70-75, 80-87 | Slide solo immagine (illusioni ottiche, loghi, foto): uso il concetto che illustrano, senza domande sui singoli loghi. |
| 2 | 37 vs 42 | Segmento "Fragrance Lovers/Seekers": 8% nella mappa riassuntiva (slide 37), 5% nella slide di dettaglio e nella mappa needstates. Nessuna domanda su questa percentuale. |
| 2 | 10, 12, 20-21 | Video/foto (JDE "Our why", scaffali): nessun contenuto aggiuntivo. |
| 3 | 3-13 | Esempi politici e video ("Describe the brand without mentioning it"): non c'è un concetto d'esame esplicito. |
| 3 | 49 | Il titolo "The REGULAR GUY - Caregiving" ripete il sottotitolo del Nurturer (probabile refuso): nessuna domanda sul sottotitolo del Regular Guy. |
| 3 | 105 | Quiz "Where are those brands from?": uso solo l'abbinamento visibile (Heineken-NL, Nokia-FI, Häagen-Dazs ed Estée Lauder-USA). |
| 4 | 42 vs 41 | Ambi Pur 3volution: il testo dice che le fragranze cambiano "every 30 minutes", l'immagine del prodotto indica 45 min. Nessuna domanda sull'intervallo. |
| 4 | 48-55 | Foto di prodotti nuovi (Maggi, Desperados, Oatly, Takis, Doritos Protein...) senza classificazione esplicita nella matrice: nessuna domanda di classificazione. |
| 4 | 60 | Esercizio Danone Kefir: template vuoto. |
| 5 | 22 | Tabella prezzi per capsula: alcune celle sono vuote (lancio non avvenuto): uso solo i brand premium e mainstream ben leggibili. |
| 5 | 24 | Riga inferiore della MultiBrand Strategy (Heinz, Kellogg's, Danone, PepsiCo, Nestlé): l'allineamento con le colonne non è certo, nessuna domanda su questi esempi. |
| 5 | 47-48, 63-65 | Video: nessun testo. |

## Criterio: niente domande di memoria sugli esempi

Le domande chiedono concetti, definizioni e framework del corso, o di applicarli a una situazione.
Sono state tolte quelle che chiedevano solo di ricordare il dettaglio di un caso:
- manifesti P&G e JDE
- dati di ricerche (NIQ, Kantar, DataReportal)
- posizioni dei brand nelle mappe
- casi Bifidus, Snickers, Sheba, Cola Cao, Innocent, Natural Trainer, Ambi Pur
- prezzi e partizioni di brand specifici

Gli esempi che illustrano un concetto sono stati riscritti come situazioni generiche, senza il nome del caso. Per esempio: "un brand di orologi si presenta come l'orologio dei presidenti: quale archetipo?".

## Criterio: domande da esame di marketing

Tolte le nozioni che non servono all'esame: logica e filosofia (leggi della logica, latino, schema del libero arbitrio), anatomia e numeri del cervello (millisecondi, bit, percentuali), cifre statistiche (quote di PIL, percentuali di adopter), trivia dei template (numero di idee, "cuore" e "scintilla" del manifesto) e dettagli culturali (colori, leggi sull'alcol).
Restano e si aggiungono definizioni dei concetti e dei framework del corso e domande di applicazione a situazioni di marketing (euristiche, segmentazione, archetipi, punti di differenza e parità, concept, prezzo, brief).
