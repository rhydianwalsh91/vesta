import { z } from "zod";

export const TagIdSchema = z.string().regex(/^[a-z0-9]{6}$/);

export const TagSchema = z.object({
	id: TagIdSchema,
	householdId: z.string(),
	pantryItemId: z.string().nullable(),
	// A location's tag instead: pantryItemId is null and its scan lists what's kept there.
	locationId: z.string().optional(),
	// Linked to an item added by hand, but not on a sticker yet. Its first scan
	// sets it up (and removes this field), so older tags without it are set up.
	earmarked: z.boolean().optional(),
	createdAt: z.string(),
	schemaVersion: z.literal(1),
});

// This URL goes on physical stickers: never change the domain or path.
export const tagUrl = (id: string) => `https://vesta.rwalsh.uk/t/${id}`;

export type Tag = z.infer<typeof TagSchema>;
