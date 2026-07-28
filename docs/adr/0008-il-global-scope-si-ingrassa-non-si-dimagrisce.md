# Il global scope si ingrassa, non si dimagrisce

`src/index.ts` costruisce al **global scope** un `McpServer` e un
`WebStandardStreamableHTTPServerTransport` che poi **butta via**, e li tiene vivi con una guardia
apparentemente difensiva:

```ts
const RISCALDAMENTO = {
	server: creaServer(),
	transport: new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined }),
};

export default {
	async fetch(request: Request): Promise<Response> {
		if (!RISCALDAMENTO) return new Response(null, { status: 500 });
		// …ogni richiesta si crea comunque il *suo* server e il *suo* transport
	},
};
```

Letto come codice è **codice morto più un controllo che non può fallire**. È invece la decisione più
controintuitiva del progetto, e va nella direzione opposta all'istinto: **lo startup CPU non è addebitato
al budget per richiesta**. È limitato a parte (1 s, applicato dal deploy: tre deploy su tre accettati a
**57, 61, 48 ms**), e valutare un modulo lì è quasi gratis. Costruire e scartare quegli oggetti forza la
valutazione dei moduli di SDK, `ext-apps` e `zod` **dentro il budget di startup** invece che dentro i
**10 ms di CPU per richiesta** del piano Free.

Misurato su due account: dimagrire il global scope all'estremo porta lo startup **50 → 2 ms** e la prima
richiesta **12 → 74 ms**; ingrassarlo porta il freddo da **8-15 ms a 6-7 ms**, sotto il tetto.
Separazione netta e riprodotta.

## Consequences

- **La riga `if (!RISCALDAMENTO)` è portante.** Serve a mantenere il riferimento perché né il bundler né
  il linter trattino `RISCALDAMENTO` come inutilizzato. Rimuoverla è il modo più rapido di disfare la
  misura senza che nulla diventi rosso.
- Lo **stateless resta intatto**: gli oggetti del riscaldamento sono usa-e-getta, e ogni richiesta continua
  a costruirsi il suo server e il suo transport. Nessuna sessione, nessun Durable Object — vedi
  [ADR-0002](0002-core-pura-un-solo-deployable.md).
- **Il tetto dei 10 ms non ha mai morso**: 18 ms nel banco temporaneo, 15 ms sull'account reale, Error
  1102 **mai osservato**. Adottiamo comunque il riscaldamento, perché a 1-2 invocazioni a settimana **ogni
  invocazione è fredda**: senza di esso dipenderemmo per sempre da una clemenza non documentata. E il
  caldo è bimodale (2 e 13 ms), quindi caldo/freddo non è governabile da fuori.
- **Lo startup non sorveglia il riscaldamento**: misurato che `base` (46-80 ms) ed `eager` (51-58 ms) si
  sovrappongono, quindi nessun test può distinguerli. La difesa è **questo ADR più il commento sul posto**,
  e il trigger **«un Error 1102 osservato»**. Non esiste un banco locale onesto: in locale lo startup costa
  5 ms invece dei ~15 reali, quindi un verde locale sarebbe *attivamente ingannevole*.
- Costo accettato del restare su [ADR-0009](0009-sdk-mcp-v1-e-non-v2.md): l'SDK v2 esporta
  `preloadSchemas()`, che fa questo per contratto e il cui doc comment descrive parola per parola la stessa
  scoperta. Restiamo pagando **queste cinque righe fragili**, difese dal commento.

Misure: [Deploy di prova e misura dello startup](../../.scratch/chiusure-a14/issues/18-deploy-di-prova.md),
[Verifica sull'account Cloudflare reale](../../.scratch/chiusure-a14/issues/19-verifica-account-reale.md).
