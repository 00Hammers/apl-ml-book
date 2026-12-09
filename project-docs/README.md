# project-docs: indice della documentazione

Documentazione operativa del progetto **ML with APL** (libro interattivo di machine learning con esercizi in
Dyalog APL, più il motore APL in JavaScript che lo esegue). Ogni informazione ha un solo documento di
riferimento: gli altri rimandano, non ripetono.

## Convenzione sullo stato delle informazioni

Ogni affermazione che non sia un fatto verificabile nel codice porta uno di questi marcatori:

| Marcatore | Significato |
|---|---|
| **[DECISO]** | Deciso dall'utente (esplicitamente, o accettando una proposta). Vincolante. |
| **[PROPOSTA]** | Proposta di Claude o ipotesi di lavoro **non** approvata. Non vincolante. |
| **[DA DEFINIRE]** | Informazione mancante: non inventarla, chiedere. |
| **[VERIFICATO]** | Confermato confrontando con Dyalog reale o eseguendo i test. |
| **[NON VERIFICATO]** | Implementato ma non ancora confermato con Dyalog reale. |

Una **proposta non diventa decisione** finché l'utente non la approva: a quel punto si aggiorna il documento.

## Documenti

| File | Contenuto | Stabilità |
|---|---|---|
| `PROJECT.md` | Scopo, destinatari, filosofia didattica | stabile |
| `CURRICULUM.md` | Programma: scaletta, stato dei capitoli, questioni aperte | cambia quando si decide |
| `ENGINE.md` | Interprete APL: architettura, funzionalità, limiti, test | cambia se cambia il motore |
| `ENGINE_INTEGRATION.md` | Contratto per incorporare il motore in un altro libro | stabile finché non cambia l'API |
| `DEVELOPMENT.md` | Convenzioni di sviluppo, formato dei capitoli, consegna | stabile |
| `TESTING.md` | Protocollo di verifica (motore e capitoli) | stabile |
| `CHAPTER_TEMPLATE.md` | Modello di brief per un capitolo | stabile |
| `HANDOFF.md` | Stato corrente, problemi, prossime attività | **cambia a ogni attività** |
| `PROJECT_INSTRUCTIONS.md` | Testo da incollare in *Project Instructions* di Claude | stabile |

## Dove usarli

- **Project Knowledge (Claude Projects):** `PROJECT.md`, `CURRICULUM.md`, `ENGINE.md`, `DEVELOPMENT.md`,
  `TESTING.md`, `CHAPTER_TEMPLATE.md`, `HANDOFF.md`. (`ENGINE.md` serve a chi scrive capitoli: dice quali
  costrutti APL funzionano e dove il motore differisce da Dyalog.)
- **Solo repository (cartella `project-docs/`):** tutti i documenti. `ENGINE_INTEGRATION.md` serve solo a chi
  riusa il motore in un altro libro, non alle conversazioni sui capitoli.
- **Campo Project Instructions:** il solo testo di `PROJECT_INSTRUCTIONS.md`.
- `HANDOFF.md` in Project Knowledge va **ricaricato** dopo ogni attività significativa (la versione nel
  repository è quella di riferimento).

## Ordine di revisione consigliato

1. `HANDOFF.md` e `PROJECT_INSTRUCTIONS.md` (determinano tutto il comportamento futuro).
2. `CURRICULUM.md` (contiene le decisioni più importanti ancora aperte).
3. `DEVELOPMENT.md`, `TESTING.md`, `CHAPTER_TEMPLATE.md`.
4. `PROJECT.md`, `ENGINE.md`, `ENGINE_INTEGRATION.md`.
