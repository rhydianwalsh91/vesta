import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AISLES,
	CATEGORY_LABELS,
	type Category,
	type PantryEntry,
	type PantryStatus,
} from "@vesta/shared";
import { useRef, useState } from "react";
import { client } from "../api";
import { LocationSelect } from "../LocationSelect";
import {
	AisleIcon,
	Alert,
	Button,
	Field,
	List,
	ListRow,
	Page,
	Section,
	Select,
	Sheet,
} from "../ui";
import styles from "./PantryPage.module.css";
import { TagUrl } from "./TagUrl";

export async function fetchPantry() {
	const res = await client.api.pantry.$get();
	if (!res.ok) throw new Error(`GET /api/pantry failed: ${res.status}`);
	return res.json();
}

// How much is left. Every item starts on "in", so only low and out show on the row.
const LEFT: Record<PantryStatus, string> = {
	in: "Plenty",
	low: "Low",
	out: "Out",
};

export function PantryPage() {
	const {
		data: items,
		isPending,
		isError,
	} = useQuery({ queryKey: ["pantry"], queryFn: fetchPantry });
	// The item whose sheet is open. Found by id on every render, so the sheet
	// shows each change once the pantry reloads, and shuts if it's deleted.
	const [openId, setOpenId] = useState<string | null>(null);
	const open = items?.find((item) => item.id === openId);
	// Given a tag with "Add tag", but it isn't on a sticker yet.
	const needTags = items?.filter((item) => item.earmarkedTagId) ?? [];
	const rest = items?.filter((item) => !item.earmarkedTagId) ?? [];

	return (
		<Page title="Pantry">
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the pantry.</Alert>}
			{items?.length === 0 && (
				<p>Nothing tracked yet. Tap Add, or scan a new tag.</p>
			)}
			{needTags.length > 0 && (
				<Section title="Needs a tag">
					<PantryList items={needTags} onOpen={setOpenId} />
				</Section>
			)}
			{rest.length > 0 && (
				<Section title="Items">
					<PantryList items={rest} onOpen={setOpenId} />
				</Section>
			)}
			<Sheet
				open={open !== undefined}
				onClose={() => setOpenId(null)}
				title={open?.name ?? ""}
			>
				{open && <ItemDetails key={open.id} item={open} />}
			</Sheet>
		</Page>
	);
}

// Each row is one big button: tap anywhere on it to open the item.
function PantryList({
	items,
	onOpen,
}: {
	items: PantryEntry[];
	onOpen: (id: string) => void;
}) {
	return (
		<List>
			{items.map((item) => (
				<ListRow key={item.id}>
					<button
						type="button"
						className={styles.open}
						onClick={() => onOpen(item.id)}
					>
						<AisleIcon aisle={item.category} />
						<span className={styles.name}>{item.name}</span>
						{item.status !== "in" && (
							<span className={styles.left} data-status={item.status}>
								{LEFT[item.status]}
							</span>
						)}
						{item.locationName && (
							<span className={styles.location}>{item.locationName}</span>
						)}
					</button>
				</ListRow>
			))}
		</List>
	);
}

// Phone photos are several MB. Shrink to 1024px on the long side, as a JPEG
// (~150 KB), before it leaves the phone. createImageBitmap turns it the right
// way up.
async function shrink(file: File): Promise<Blob> {
	const bitmap = await createImageBitmap(file);
	const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
	const canvas = new OffscreenCanvas(
		Math.round(bitmap.width * scale),
		Math.round(bitmap.height * scale),
	);
	canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
	return canvas.convertToBlob({ type: "image/jpeg", quality: 0.8 });
}

// Everything about one item, in the sheet that opens when you tap its row.
function ItemDetails({ item }: { item: PantryEntry }) {
	const queryClient = useQueryClient();
	const photoInput = useRef<HTMLInputElement>(null);
	// One mutation for every change (photo, amount, aisle, delete), like a
	// shopping list row: each call hands it the request to send.
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok) throw new Error(`Saving ${item.name} failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
	});
	const itemParam = { param: { itemId: item.id } };

	return (
		<div className={styles.details}>
			{item.photoAt && (
				<img
					className={styles.photo}
					src={`/api/pantry/${item.id}/photo?v=${item.photoAt}`}
					alt={item.name}
				/>
			)}
			<Button
				disabled={change.isPending}
				onClick={() => photoInput.current?.click()}
			>
				{item.photoAt ? "Change photo" : "Add a photo"}
			</Button>
			{/* On a phone, this offers the camera or the photo library. */}
			<input
				ref={photoInput}
				type="file"
				accept="image/*"
				hidden
				onChange={(e) => {
					const file = e.target.files?.[0];
					e.target.value = ""; // so picking the same photo again still fires
					if (file)
						change.mutate(async () =>
							client.api.pantry[":itemId"].photo.$put(
								{ ...itemParam, header: { "content-type": "image/jpeg" } },
								{ init: { body: await shrink(file) } },
							),
						);
				}}
			/>

			<dl className={styles.facts}>
				<dt>Added</dt>
				<dd>
					{new Date(item.addedAt).toLocaleDateString(undefined, {
						dateStyle: "long",
					})}
				</dd>
			</dl>

			{/* Locations are set up in Settings. "No location" sends "", which clears it. */}
			<Field label="Where it's kept">
				<LocationSelect
					value={item.locationId ?? ""}
					disabled={change.isPending}
					onChange={(e) => {
						const locationId = e.target.value; // read now, as below
						change.mutate(() =>
							client.api.pantry[":itemId"].$patch({
								...itemParam,
								json: { locationId },
							}),
						);
					}}
				/>
			</Field>

			<Field label="How much is left">
				<Select
					value={item.status}
					disabled={change.isPending}
					onChange={(e) => {
						// Read now, not inside the request: by the time it's sent,
						// React has put the old value back until the pantry reloads.
						// Only an option we drew can be picked; the API checks it too.
						const status = e.target.value as PantryStatus;
						change.mutate(() =>
							client.api.pantry[":itemId"].$patch({
								...itemParam,
								json: { status },
							}),
						);
					}}
				>
					{Object.entries(LEFT).map(([status, label]) => (
						<option key={status} value={status}>
							{label}
						</option>
					))}
				</Select>
			</Field>
			{/* The ingredient's aisle: it moves on the shopping list too. */}
			<Field label="Aisle">
				<Select
					value={item.category}
					disabled={change.isPending}
					onChange={(e) => {
						const category = e.target.value as Category; // read now, as above
						change.mutate(() =>
							client.api.ingredients[":ingredientId"].$patch({
								param: { ingredientId: item.ingredientId },
								json: { category },
							}),
						);
					}}
				>
					{AISLES.map((aisle) => (
						<option key={aisle} value={aisle}>
							{CATEGORY_LABELS[aisle]}
						</option>
					))}
				</Select>
			</Field>

			<AddTag itemId={item.id} />
			{change.isError && <Alert>Couldn't save that. Try again.</Alert>}
			{/* Deleting frees the item's tags, so the confirm says what happens to them. */}
			<Button
				variant="danger"
				disabled={change.isPending}
				onClick={() => {
					if (
						window.confirm(
							`Delete ${item.name}? Its tags will ask what they are next time you scan them.`,
						)
					)
						change.mutate(() =>
							client.api.pantry[":itemId"].$delete(itemParam),
						);
				}}
			>
				Delete
			</Button>
		</div>
	);
}

// Most items don't need their own sticker (their location's tag lists them),
// so a tag is only made when you ask. Asking again before it's on a sticker
// shows the same one.
function AddTag({ itemId }: { itemId: string }) {
	const queryClient = useQueryClient();
	const {
		mutate,
		data: url,
		isPending,
		isError,
	} = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].tag.$post({
				param: { itemId },
			});
			if (!res.ok) throw new Error(`Adding a tag failed: ${res.status}`);
			return (await res.json()).url;
		},
		// It's waiting for a sticker now, so it moves to "Needs a tag".
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
	});

	if (url)
		return (
			<TagUrl url={url}>Then scan the sticker to finish setting it up.</TagUrl>
		);
	return (
		<>
			<Button disabled={isPending} onClick={() => mutate()}>
				Add tag
			</Button>
			{isError && <Alert>Couldn't add a tag. Try again.</Alert>}
		</>
	);
}
