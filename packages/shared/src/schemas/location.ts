import { z } from "zod";

// A place things are kept (Cupboard 1, Bathroom). Its tag lists what's there.
export const LocationSchema = z.object({
	id: z.string(),
	householdId: z.string(),
	name: z.string(),
	schemaVersion: z.literal(1),
});

export const LocationInputSchema = z.object({
	name: z.string().trim().min(1).max(50),
});

export type Location = z.infer<typeof LocationSchema>;
export type LocationInput = z.infer<typeof LocationInputSchema>;
// As Settings shows it: with the tag to write onto its sticker (made with the
// location, so only missing if that failed halfway).
export type LocationEntry = Location & { tagId?: string };
