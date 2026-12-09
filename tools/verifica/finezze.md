# Differenze di rifinitura rispetto a Dyalog (da non correggere per ora)

Qui si tiene traccia delle differenze emerse dalla verifica con Dyalog che riguardano solo la
rifinitura della stampa degli errori, e non il funzionamento. Si sistemano in un secondo momento.

## Posizione del segno ∧

- Errori di indicizzazione (`x[9]`, `m[1]`): Dyalog punta alla `[`, non all'inizio dell'array.
- Errori nelle assegnazioni indicizzate (`x[9]←0`): Dyalog punta alla `[`, non alla `←`.
- `1+[2]`: Dyalog punta al `+`.

## Descrizione dell'errore mancante

- Parentesi quadre non chiuse (`x[1`, `x[1]]`): Dyalog dice `Unpaired bracket`.
- `1+[2]`: Dyalog dice `Missing right argument`.
- `⎕RL←1.5` e simili: `Invalid seed value`.
- `?¯1` e `?2.5`: `Roll right argument must consist of non-negative integer(s)`.
- `10?5`: `Deal right argument must be greater than or equal to the left argument`.
- `¯1?5`: `Deal left argument must be non-negative`.
- `5?¯1`: `Deal right argument must be non-negative`.

## Tipo di errore diverso in un caso limite

- `x[1][2]←3`: Dyalog lo accetta come assegnazione selettiva e dà `RANK ERROR`; io `SYNTAX ERROR`.

## Comportamenti diversi (non di stampa)

- `⎕RL` letto: in Dyalog dà il vettore con lo stato interno del generatore (centinaia di numeri), non
  il seme. È un dettaglio del loro generatore: non si imita.
- Numeri complessi: Dyalog dà `0J1` per `¯1*0.5`; io un `DOMAIN ERROR`.

## Stadio 3a (dfn e treni)

- `mk 1` con `mk←{k←⍵ ⋄ {⍵+k}}`: Dyalog mostra la traccia `mk[0] mk←{...}`; io la riga del codice.
- `{⍺+⍵}1`: Dyalog dice solo `VALUE ERROR`, senza `Undefined name`.
- Nome che cambia classe: il `∧` di Dyalog è sul nome (`sq←5`) o sulla `←` (`x←+`); io sempre sulla `←`.

## Comportamenti diversi (non di stampa)

- Una funzione scritta da sola (`f`, `{⍵}`, `+/`, `(1 2 3∘×)`) Dyalog la mostra (` ∇f `, `{⍵}`, `+/`); io do `SYNTAX ERROR`.
- `⍎'y←7'`: Dyalog non stampa nulla (risultato shy); io stampo 7.

## Stadio 3b e 4

- `⍎'1÷0'`: Dyalog mostra `⍎DOMAIN ERROR: ...` seguito dal testo eseguito e dal suo `∧`; io attribuisco l'errore al `⍎`.
- Frame di `⍤` incompatibili: Dyalog dice `It must be that either the left and right frames match or one of them has length 0`.
- `⌸` diadico con lunghezze diverse: il `∧` di Dyalog è sul `⌸`.
- `+⍣¯1` (funzione inversa): Dyalog sa invertire alcune primitive; io do DOMAIN ERROR.
- Errori dentro una funzione tradizionale: Dyalog mostra la forma `f[1]  riga`; io la riga del codice.

## Dal diff dello stadio 4

- Errore dentro una funzione tradizionale: Dyalog mostra `nome[riga] testo` e lascia la funzione *sospesa* (le sue locali restano visibili, `→n` la riprende); io mostro solo la riga e la funzione si chiude.
- `1+nothing`: il `∧` di Dyalog è sul valore mancante, il mio sul `+`.
- `:If 2`, `:While 'a'`: il `∧` di Dyalog è sulla condizione, il mio sulla parola chiave.
- `redef←5` con `redef` funzione: il `∧` di Dyalog è sul nome, il mio sulla `←`.
- `⎕FX` su un nome già usato per un array restituisce un numero, non dà errore (non confrontabile con `∇`).

## Dal diff dello stadio 5

- `{⍺ ⍵}/1 2 3`: Dyalog scrive ` 1  2 3 ` (il primo elemento sembra annidato), io `1  2 3 `. Da capire con le sonde di `stage5` (sezione 11): potrebbe essere un vero scarto di struttura nella riduzione, non di stampa.

## Stadio 6 (da confermare con la lista stage6)

- Stampa di una funzione: per le funzioni con un nome uso ` ∇nome `, per le altre il testo; per i treni `(+/÷≢)` senza spazi. Sono ipotesi tratte da pochi casi.
- `⍣¯1`: l'inversa esiste solo per primitive e argomenti legati; Dyalog ne conosce di più.
- Assegnazione selettiva: una selezione con riempimento (`(8↑x)←0`) dà DOMAIN ERROR; il messaggio di Dyalog può essere diverso.

## Dal diff dello stadio 6

- Stampa di funzioni: Dyalog mostra le funzioni derivate, i treni e le dfn "complesse" con un formato proprio, che non imito: `{⍵×⍵}` come `∇{⍵×⍵}` su più righe con un `∇` sotto, ` +/ ÷≢` per un treno, `+⍣ 2`, ` +/ [ 1`, ` 1 2 3 ∘×`. Restano uguali `{⍵}`, `+`, `+/`, `⍴`, `+.×`, `∘.×` e le funzioni con un nome definite da dfn o `∇` (` ∇sq `). Una funzione derivata assegnata a un nome (`f←+/÷≢`) in Dyalog si mostra come l'espressione, io come ` ∇f `.
- Posizioni del `∧` negli errori `x[9]+←1`, `(2↑nonDefinito)←0`, `{⍵+1}⍣¯1⊢1`: Dyalog punta al dettaglio (l'indice, il nome, l'operando), io all'inizio dell'espressione.
- `{⍺⍺ ⍵}1` (operatore senza operando): Dyalog dice solo `SYNTAX ERROR`, io aggiungo un dettaglio.
