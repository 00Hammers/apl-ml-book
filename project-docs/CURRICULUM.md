# CURRICULUM: programma didattico

**Stato: nessun capitolo è stato ancora scritto.** `chapters/manifest.js` è vuoto (il capitolo tecnico
`99-esempio`, che mostra tutti i tipi di blocco, è commentato e non fa parte del programma). Il programma
definitivo **non è stato stabilito**: esiste una scaletta di partenza approvata e variabile.

## 1. Cosa è stabilito

- **[DECISO]** Il libro ha un indice a capitoli; ogni capitolo è una pagina. All'inizio l'indice contiene solo
  il capitolo 0; gli altri nascono **uno alla volta, su richiesta**, quando il lettore ha assimilato i concetti
  precedenti. La scaletta "può leggermente variare" strada facendo.
- **[DECISO]** Il capitolo 0 è il primer APL, scritto per un programmatore (modello degli array, rango e
  forma, estensione scalare, lettura da destra a sinistra, riduzioni e scansioni, prodotti interno ed esterno,
  dfn, flusso di controllo). *L'elenco dei contenuti era una proposta di Claude accettata nello spirito
  ("veloce, da programmatore"); il dettaglio resta* **[DA DEFINIRE]**.
- **[DECISO]** Statistica trattata con fondamenti meno scontati e più a fondo, ma sempre in funzione degli
  strumenti del ML del percorso.
- **[DECISO]** Nei capitoli di matematica le formule hanno la traduzione APL nascosta e il lettore svolge
  "esercizietti" di traduzione.

## 2. Scaletta di partenza (approvata come base, soggetta a variazioni)

Proposta di Claude accettata dall'utente e con le precisazioni sopra:
1. Pensare per array (primer APL), capitolo 0 dove APL viene appreso applicando i suoi
   strumenti a un'introduzione di algebra lineare e statistica essenziali.
2. Regressione lineare: forma chiusa con `⌹`, poi discesa del gradiente.
3. Regressione logistica e classificazione.
4. Overfitting, regolarizzazione, train/test, cross-validation.
5. k-NN, k-means, naive Bayes.
6. Alberi di decisione.
7. Perceptron e rete neurale con backpropagation.
8. PCA.

| Voce | Stato |
|---|---|
| 1 | **Confermata** (primer APL, capitolo 0) |
| 2–8 | **Pianificate**: fanno parte della scaletta approvata, ma nessuna è stata dettagliata |
| Stima di massima verosimiglianza, bias e varianza | **[PROPOSTA]** di Claude (per dare senso alla loss logistica e al compromesso overfitting/regolarizzazione); l'utente ha approvato la statistica più approfondita in generale, **non** questo capitolo in particolare. **Da collocare.** |

## 3. Articolazione in moduli e capitoli

**[DA DEFINIRE]**: non esiste una suddivisione approvata né un numero di capitoli. Non assumerla.

Raggruppamento di lavoro, **[PROPOSTA] non approvata**, solo per ragionare sulle dipendenze:

| Modulo (ipotesi) | Voci della scaletta | Note |
|---|---|---|
| A. Fondamenti | 1, 2 | APL e strumenti matematici (algebra lineare, derivate e gradiente, probabilità e statistica) |
| B. Regressione | 3 | Parte dalla forma chiusa con `⌹`, poi iterazione con `⍣`: usa il gradiente |
| C. Classificazione | 4 | Probabilmente richiede il concetto di verosimiglianza |
| D. Generalizzazione | 5 | Richiede almeno B (e C per la regolarizzazione logistica) |
| E. Modelli classici | 6, 7 | Indipendenti tra loro; usano concetti da A |
| F. Reti e riduzione | 8, 9 | La backpropagation richiede gradiente e regola della catena; la PCA richiede algebra lineare (autovalori) |

Sul punto dell'autovalore/decomposizione: il motore ha `⌹` (inversa, minimi quadrati) ma **non** ha
funzioni dedicate per autovalori/SVD; come calcolarli in un capitolo sulla PCA è **[DA DEFINIRE]**.

## 4. Scheda per capitolo

Per ogni capitolo, quando sarà deciso, si compila `CHAPTER_TEMPLATE.md` (obiettivi, prerequisiti, concetti,
matematica, implementazioni, esperimenti, esercizi, dipendenze). Oggi nessuna scheda è compilata: tutti i campi
sono **[DA DEFINIRE]**, tranne queste informazioni note:

| Capitolo | Informazioni note |
|---|---|
| 0 Pensare per array | Da programmatore. Contenuti: vedi §1 (dettaglio da definire). Gli esercizi si verificano con il motore già completo. |
| Regressione lineare | Forma chiusa con `y⌹X` (minimi quadrati, già implementato) e poi discesa del gradiente con `⍣`; grafico SVG della retta e della curva di loss già supportati dall'interfaccia. |
| Altri | Solo il titolo della scaletta. |

## 5. Vincoli didattici sulla struttura

- **[DECISO]** Un capitolo alla volta; la dimensione dei capitoli deve restare gestibile (motivi di risorse:
  non si produce un intero corso in una volta).
- **[DECISO]** (dalla richiesta di documentazione) Capitoli relativamente brevi ma concettualmente completi:
  né mastodontici né "pillole" prive di autonomia. Una soglia numerica **[DA DEFINIRE]**.
- **[DECISO]** Dipendenze da rispettare, derivate dalla logica degli argomenti (da confermare quando si scrive
  ogni capitolo): per esempio niente discesa del gradiente prima di derivata e gradiente, niente backpropagation
  prima di gradiente e regola della catena, niente regolarizzazione prima di overfitting, niente
  cross-validation prima di train/test ecc.
- **[DECISO]** Statistica: non anticipare né saltare i fondamenti; il livello è "più a fondo del ripasso".

## 6. Questioni didattiche aperte

1. Collocazione del capitolo su verosimiglianza, bias e varianza (§2).
2. **Dati degli esperimenti:** da dove vengono (generati con `?` e seme `⎕RL`, scritti nel capitolo, altro)?
   Non deciso. Il motore non ha accesso a file.
3. Struttura del singolo capitolo (ordine teoria/implementazione/esperimenti/esercizi): vedi
   `CHAPTER_TEMPLATE.md`, che è una **[PROPOSTA]**.
4. Numero e difficoltà degli esercizi per capitolo; criteri per dire che un capitolo è "didatticamente valido"
   (`TESTING.md` ne propone, da approvare).
5. Come calcolare autovalori/SVD per la PCA (§3).
6. Fino a dove spingere la statistica (livello di dettaglio e argomenti oltre quelli del ML).
