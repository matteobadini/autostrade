import { z } from "zod";

// Un solo tool, tutti i parametri opzionali: ometterli vale la tratta
// abituale e «da adesso a fine orizzonte». La semantica vive nella
// description (src/mcp/testo.ts), che è già stata davanti al modello e tiene.
export const SCHEMA_TOOL = {
	da: z.string().optional(),
	a: z.string().optional(),
	da_quando: z.string().optional(),
	a_quando: z.string().optional(),
};

export type { Parametri as ArgomentiTool } from "../core/servizio.js";
