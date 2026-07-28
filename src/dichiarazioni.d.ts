// I JSON (tabella dei caselli, fixture dei campioni) entrano come `unknown` e
// vengono ristretti al punto d'uso: senza `resolveJsonModule`, tsc non paga il
// parsing di file da centinaia di KB dentro `pnpm check`.
declare module "*.json" {
	const valore: unknown;
	export default valore;
}
