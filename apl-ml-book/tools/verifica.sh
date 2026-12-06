#!/bin/bash
# Esegue la lista di verifica con Dyalog e la confronta con l'interprete del libro.
#
#   tools/verifica.sh stage1
#
# Richiede Dyalog installato (comando `dyalog`). Se il comando ha un altro nome o percorso:
#   DYALOG=/percorso/di/dyalog tools/verifica.sh stage1

set -e
name="${1:?Uso: tools/verifica.sh <nome>   (es. stage1)}"
dir="$(cd "$(dirname "$0")" && pwd)/verifica"
dyalog="${DYALOG:-dyalog}"
export LANG="${LANG:-C.UTF-8}"   # serve UTF-8 per i glifi APL

# -b: senza banner, -s: senza Session, -q: non uscire al primo errore (input da pipe).
# 2>&1: i messaggi d'errore di Dyalog escono su stderr.
"$dyalog" -b -s -q < "$dir/$name.dyalog.txt" 2>&1 | tr -d '\r' > "$dir/$name-dyalog.raw.txt"

# Così Dyalog ripete ogni riga di input (rientrata di 6 spazi) prima del suo risultato: la togliamo.
awk -v input="$dir/$name.dyalog.txt" '
  BEGIN { while ((getline line < input) > 0) echoes[++total] = "      " line; next_echo = 1 }
  {
    # toglie la riga se è l eco di una delle prossime righe di input (a volte Dyalog non ripete una riga)
    for (k = next_echo; k <= total && k <= next_echo + 30; k++) {
      if ($0 == echoes[k]) { next_echo = k + 1; next }
    }
    print
  }
' "$dir/$name-dyalog.raw.txt" | sed '${/^ *$/d;}' > "$dir/$name-dyalog.txt"   # Dyalog stampa una riga bianca all'uscita

# Alla fine di ogni riga aggiungo ¶, così si vedono anche gli spazi e le righe vuote
mark() { sed 's/$/¶/' "$1"; }

echo "Risposta di Dyalog salvata in tools/verifica/$name-dyalog.txt"
echo "Differenze (righe con - : atteso dal libro, righe con + : risposta di Dyalog):"
echo
if diff -u <(mark "$dir/$name-atteso.txt") <(mark "$dir/$name-dyalog.txt"); then
  echo "Nessuna differenza."
fi
