# L'aritmetica sta in `core/`, la prosa la compone il modello

Il tool non restituisce le occorrenze nude lasciando al modello il compito di ragionarci: `core/`
**calcola** e restituisce un involucro che porta la tratta risolta (membri del gruppo con `(ramo, km)`,
segmenti, orizzonte, copertura) più due campi derivati per membro — `raggiungibile` e
`prima_finestra_bloccante`. Il modello compone il verdetto in prosa; i confronti fra chilometri li ha già
fatti `core/`.

La ragione è una **dimostrazione, non una preferenza**. La promessa che giustifica il gruppo `"Bologna"` —
*«dire quale delle tre uscite è chiusa»* — non è derivabile dalle occorrenze nude, che non portano né i
membri né i loro km. Su dati reali una chiusura `A14 4.8→9.0` taglia fuori Borgo Panigale e solo lui, e il
modello indovina **per fortuna** (il tratto tocca il membro più esterno e il testo della fonte lo nomina):
con `4.8→25.0` la stessa prosa avrebbe portato a «esci a San Lazzaro», sbagliando. Vale inoltre lo stesso
argomento con cui `core/` **scarta** già le entrate e uscite ai caselli altrui: *a un LLM a cui si danno
sette righe con la nota «queste due ignorale», prima o poi non le ignora* — e «questi tre km confrontali
fra loro» è la stessa richiesta. Infine sposta l'aritmetica dove è **testabile**.

## Consequences

- `core/` acquisisce una nozione di «viaggio possibile», tenuta deliberatamente a **due predicati**: dice
  quale membro è tagliato fuori, **non** da dove passare. Il calcolo del percorso alternativo resta fuori
  scope.
- La **citazione verbatim** del testo grezzo della fonte (`t_des_it`) è il rilevatore di allucinazioni del
  progetto, e **vive nella prosa, non nella card**: nei 343×100 px della card inline stanno ~120
  caratteri, e `t_des_it` ha **minimo 122** su 340 eventi su 340 (mediana 200, max 405). La citazione
  nella card non è stretta, è **impossibile**.
- Entrata e uscita si filtrano **anche su `c_dir`**: il 58 % delle entrate e il 74 % delle uscite sono
  direzionali. Ignorarlo produce «la tua uscita è chiusa» in notti in cui sulla tratta non c'è nulla — un
  falso allarme che **rimpiazza la buona notizia**, e per questo non è un sovra-riporto benigno ai sensi
  di [ADR-0001](0001-sovra-riportare-e-accettabile-sotto-riportare-no.md). Il filtro è sicuro: **0
  incoerenze su 279**.
- Il caso «nessuna chiusura» è l'unico in cui **il rilevatore di allucinazioni non funziona**, perché non
  c'è nessun `t_des_it` da citare. Da qui tre elementi obbligatori nella prosa — orizzonte esplicito
  (`orizzonte_fino_a`, misurato ~11,4 giorni), ora della lettura (`letto_alle`), **divieto di avverbi** —
  e l'obbligo di citare `eventi_in_rete`.
- Il senso di marcia **non è un parametro**: si deriva dall'ordine della coppia di caselli, ed è **per
  segmento, non per tratta**.

Derivazione: [Che forma ha la risposta](../../.scratch/chiusure-a14/issues/08-forma-della-risposta.md),
[Come rappresentiamo una chiusura programmata](../../.scratch/chiusure-a14/issues/04-modello-della-chiusura-programmata.md).
