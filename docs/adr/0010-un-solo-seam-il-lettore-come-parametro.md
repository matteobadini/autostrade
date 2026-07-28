# Un solo seam: il lettore del feed è un parametro obbligatorio

`core/` riceve il **lettore del feed come parametro obbligatorio** — non un default, non un flag
d'ambiente, non un `if (test)`. È l'**unico** seam iniettato del progetto, e la sua obbligatorietà è la
decisione: un default renderebbe possibile chiamare la funzione senza pensarci, e il primo agente che
«semplifica» la firma riporterebbe la CI a dipendere da un terzo.

Nasce dall'urto fra [ADR-0003](0003-il-feed-si-legge-a-ogni-domanda.md), che legge ASPI a ogni domanda, e
un cancello automatico che chiamando `tools/call` dipenderebbe dall'**uptime di terzi**: in agosto le
sentinelle di [ADR-0005](0005-lettura-non-credibile-errore-mcp-senza-payload.md) farebbero fallire la CI
**correttamente**, e un agente non distinguerebbe «ho rotto il codice» da «ASPI è in manutenzione» — la
confusione esatta che l'ADR-0005 ha reso impossibile all'utente. Quel seam rende deterministico tutto il
resto in un colpo: le tre soglie si testano *solo* fabbricando un `last-modified` vecchio.

## Consequences

- **Due cancelli, due proprietari.** `pnpm check` verde è il fatto dell'agente e finisce lì. I giri
  osservati sono un artefatto separato — il **collaudo** — che l'agente **lascia in posizione senza
  eseguire**, con gli esiti che **nascono scritti `NON ESEGUITO`**: un collaudo mai eseguito deve essere
  distinguibile da uno passato.
- **Il cancello è locale.** Nessun test che dipenda da ambienti Cloudflare temporanei. Tre ragioni, e la
  terza decide: il banco è un esperimento travestito (deploy, proof-of-work, un `tail` che perde eventi);
  il tetto dei 10 ms **non ha mai morso**; e **non esiste un banco locale onesto**, perché in locale lo
  startup costa 5 ms invece dei ~15 reali ⇒ un verde locale sarebbe *attivamente ingannevole*.
- **Test in tre gruppi.** (1) L'aritmetica su `core/`: filtro `c_dir`, senso **per segmento**, `notte_del`,
  i tre predicati uno per uno, `d_agg` assente ⇒ *non disponibile*, e il caso `A14 4.8→9.0` **più la
  variante `4.8→25.0`** — il test più importante della suite, perché è l'unico che sorveglia *perché*
  l'aritmetica non è del modello ([ADR-0004](0004-aritmetica-in-core-prosa-al-modello.md)). (2) Attraverso
  il tool, solo le **tre forme protocollari**: errore MCP senza payload, adiacenza ignota, 404 su
  `/.well-known`. (3) Le congetture di ADR-0005 **congelate in un punto solo**, soglie iniettate nei test
  e valori asseriti in un unico test etichettato «congettura», così ritararle è una riga in diff.
- Residuo accettato e scritto: il margine sotto i 10 ms con `core/` vera **non lo rimisuriamo**.
- Caduta e non torna: una convenzione nuova sui nomi dei test. **Nessuna convenzione nuova prima di aver
  verificato che quella che abbiamo ha un problema.**

Derivazione: [Cosa un agente AFK deve dimostrare](../../.scratch/chiusure-a14/issues/20-verifica-della-spec.md),
registro del collaudo in [`assets/collaudo.md`](../../.scratch/chiusure-a14/assets/collaudo.md).
