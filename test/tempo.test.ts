import { describe, expect, it } from "vitest";
import { isoRoma, notteDel } from "../src/core/tempo.js";

describe("gli istanti escono in ISO-8601 con offset esplicito su Europe/Rome", () => {
	it("formatta l'estate con +02:00", () => {
		expect(isoRoma(Date.UTC(2026, 6, 28, 19, 0, 0))).toBe(
			"2026-07-28T21:00:00+02:00",
		);
	});

	it("formatta l'inverno con +01:00: l'offset non è fisso", () => {
		expect(isoRoma(Date.UTC(2026, 0, 15, 20, 0, 0))).toBe(
			"2026-01-15T21:00:00+01:00",
		);
	});

	it("mai epoch, mai Z", () => {
		expect(isoRoma(Date.UTC(2026, 6, 28, 19, 0, 0))).not.toContain("Z");
	});
});

describe("la notte è la data in cui la finestra inizia", () => {
	it("mar 21:00 → mer 05:00 è notte_del del martedì", () => {
		// 2026-07-28 è un martedì: la finestra inizia alle 21:00 di quella sera.
		expect(notteDel(Date.UTC(2026, 6, 28, 19, 0, 0))).toBe("2026-07-28");
	});

	it("una finestra che inizia dopo mezzanotte appartiene al giorno nuovo", () => {
		// 00:30 del 29 luglio, ora di Roma = 22:30 UTC del 28.
		expect(notteDel(Date.UTC(2026, 6, 28, 22, 30, 0))).toBe("2026-07-29");
	});
});
