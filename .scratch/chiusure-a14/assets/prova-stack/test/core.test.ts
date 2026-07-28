import { describe, expect, it } from "vitest";
import { type Evento, filtra } from "../src/core/rilevanza.js";

const e = (c_str: string, a: number, b: number): Evento => ({
	c_ele: "x",
	c_str,
	c_dir: "1",
	n_km_ini: a,
	n_km_fin: b,
	t_des_it: "…",
});

describe("core è puro e testabile fuori da workerd", () => {
	it("tiene ciò che tocca il segmento e scarta il resto", () => {
		const dentro = filtra(
			[e("A14", 4.8, 9), e("A1", 200, 205)],
			[{ ramo: "A14", km_da: 0, km_a: 25 }],
		);
		expect(dentro.map((x) => x.c_str)).toEqual(["A14"]);
	});

	it("sovra-riporta al bordo invece di sotto-riportare", () => {
		expect(
			filtra([e("A14", 25, 30)], [{ ramo: "A14", km_da: 0, km_a: 25 }]),
		).toHaveLength(1);
	});
});
