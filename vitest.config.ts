import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		// `include` ristretto, MAI un `exclude`: un exclude sostituirebbe i
		// default e vitest raccoglierebbe qualsiasi `*.test.ts` fuori da test/
		// col config sbagliato, senza che nulla lo segnali.
		include: ["test/**/*.test.ts"],
	},
});
