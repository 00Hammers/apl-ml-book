# CHAPTER_TEMPLATE: brief di un capitolo

Modello da compilare **prima** di scrivere un capitolo (la compila Claude con l'utente; l'utente approva).
Va bene per capitoli teorici e per capitoli di implementazione: le sezioni non pertinenti si lasciano
con "non pertinente". Ogni campo non noto resta **[DA DEFINIRE]**: non si inventa. Le informazioni già decise
stanno in `CURRICULUM.md`: il brief le richiama, non le ridefinisce.

---

```markdown
# Brief: <titolo del capitolo>

**Cartella/id:** chapters/NN-nome   **Stato:** bozza | approvato | scritto | verificato
**Posizione nel curriculum:** modulo <...>, voce <...> (da CURRICULUM.md)

## 1. Obiettivi didattici
Che cosa il lettore sa fare alla fine (verbi osservabili, 3–6 punti).
- ...

## 2. Prerequisiti
Capitoli e concetti già visti (con riferimento). Competenze matematiche e APL date per acquisite.
- ...

## 3. Concetti da trattare
- ...

## 4. Concetti da NON anticipare
(Argomenti che appartengono a capitoli successivi, con il capitolo di destinazione.)
- ...

## 5. Sviluppo teorico e matematico
- Idea e motivazione (perché serve, che problema risolve).
- Formule principali (LaTeX) e quali hanno la **traduzione APL nascosta**.
- Dimostrazioni o derivazioni da includere / da omettere.
- Livello: coerente con il profilo del lettore (PROJECT.md).

## 6. Implementazioni APL
- Funzioni da costruire "da zero" (nome, firma, idea), nell'ordine in cui compaiono.
- Primitive/operatori/costrutti APL necessari **e disponibili nel motore** (verificati in ENGINE.md §5 e §8).
- Eventuali necessità non coperte dal motore → segnalare, non risolvere (DEVELOPMENT.md §6).

## 7. Esperimenti
- Che cosa si osserva, con quali dati (origine dei dati: generati con `?`/`⎕RL` con seme, scritti nel capitolo...).
- Grafici (`plot`: line/scatter) e che cosa devono mostrare.

## 8. Esercizi
Per ciascuno: id, consegna (risultato, non metodo), competenza verificata, difficoltà, hint a gradini (3),
soluzione e spiegazione, test (`call`, `expect`, `tol`), errori tipici da intercettare.
| id | competenza | difficoltà | test principali |
|---|---|---|---|

## 9. Interfaccia e fruibilità
- Blocchi usati (heading, text, math+apl, example, exercise, plot, note); lunghezza indicativa.
- Esempi eseguibili ben spezzati; nessun blocco di codice da copiare a mano se può essere `example`.
- Requisiti particolari (editor multi-riga per funzioni `∇`, grafici interattivi...).

## 10. Dipendenze
- Capitoli da cui dipende / che dipendono da questo.
- Dipendenze dal motore (funzionalità richieste).

## 11. Test e criteri di accettazione
- Test automatici da produrre (TESTING.md §1, §4).
- Verifiche matematiche indipendenti previste (TESTING.md §3).
- Controlli di coerenza didattica (TESTING.md §5) e prova manuale richiesta all'utente (§6).
- Criteri di accettazione: ...

## 12. Questioni aperte
- ...
```

---

## Esecuzione
Lo schema a 4 fasi da seguire per la produzione di ogni capitolo è il seguente:

| Fase | Attività | Risultato |
| --- | --- | --- |
| Analisi | Legge brief, curriculum e documentazione; individua prerequisiti e criticità | Analisi del capitolo |
| Pianificazione | Definisce struttura, contenuti, esercizi, implementazioni ed esperimenti | Piano del capitolo da approvare |
| Implementazione | Produce contenuti e file secondo il piano approvato | Capitolo completo |
| Verifica| Esegue test, controlla matematica, coerenza e fruibilità | Resoconto di verifica e aggiornamento documentazione |

## Note d'uso

- **Capitolo teorico:** sezioni 5 e 8 pesano di più; la 6 può ridursi a esempi e traduzioni formula→APL.
- **Capitolo di implementazione:** pesano 6, 7 e 8; la 5 si limita a ciò che serve all'algoritmo.
- **Dimensione:** un capitolo deve essere breve ma autonomo (CURRICULUM.md §5); se il brief cresce troppo,
  proporre di dividerlo, con l'approvazione dell'utente.
- Il brief approvato si conserva in `project-docs/chapters/NN-nome.md`: permette di conservare le decisioni e di ricostruire perché un capitolo è stato realizzato in un certo modo.
- Il brief è il risultato della fase di pianificazione e va approvato prima dell'implementazione.
