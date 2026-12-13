import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AISLES,
	CATEGORY_LABELS,
	type Category,
	type PantryEntry,
	type PantryStatus,
} from "@vesta/shared";
import { useRef, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { client } from "../api";
import { LocationSelect } from "../LocationSelect";
import {
	AisleIcon,
	Alert,
	Button,
	CardLink,
	CardNav,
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

// How a location's (or aisle's) items are ordered. addedAt is an ISO date, so
// comparing it as text sorts by date.
const SORTS = {
	az: { label: "A to Z", compare: (a, b) => a.name.localeCompare(b.name) },
	za: { label: "Z to A", compare: (a, b) => b.name.localeCompare(a.name) },
	newest: {
		label: "Newest first",
		compare: (a, b) => b.addedAt.localeCompare(a.addedAt),
	},
	oldest: {
		label: "Oldest first",
		compare: (a, b) => a.addedAt.localeCompare(b.addedAt),
	},
} satisfies Record<
	string,
	{ label: string; compare: (a: PantryEntry, b: PantryEntry) => number }
>;
type Sort = keyof typeof SORTS;

const GROUPINGS = { location: "Location", aisle: "Aisle", all: "Show all" };
type Grouping = keyof typeof GROUPINGS;

// A choice saved on this device, like the theme, or the default if it's
// missing or no longer an option. hasOwn, not `in`: "toString" is in every object.
function saved<T extends string>(
	key: string,
	options: Record<T, unknown>,
	fallback: T,
): T {
	const value = localStorage.getItem(key);
	return value && Object.hasOwn(options, value) ? (value as T) : fallback;
}

// The pantry starts as one card per location (or aisle). Tapping one opens
// just its items (?in=, so Back returns to the cards). Or "Show all" lists
// everything at once.
export function PantryPage() {
	const {
		data: items,
		isPending,
		isError,
	} = useQuery({ queryKey: ["pantry"], queryFn: fetchPantry });
	// The item whose sheet is open. Found by id on every render, so the sheet
	// shows each change once the pantry reloads, and shuts if it's deleted.
	// It's in the URL (?item=), so a scanned barcode can open its item here.
	const [params, setParams] = useSearchParams();
	const openId = params.get("item");
	const setOpenId = (id: string | null) =>
		setParams(
			(prev) => {
				const next = new URLSearchParams(prev); // keeps ?in=
				if (id) next.set("item", id);
				else next.delete("item");
				return next;
			},
			{ replace: true },
		);
	const open = items?.find((item) => item.id === openId);

	const [grouping, setGrouping] = useState(() =>
		saved<Grouping>("pantryGroup", GROUPINGS, "location"),
	);
	const [sort, setSort] = useState(() =>
		saved<Sort>("pantrySort", SORTS, "az"),
	);
	const byAisle = grouping === "aisle";
	const groupOf = (item: PantryEntry) =>
		byAisle ? item.category : (item.locationId ?? "none");
	const nameOf = (item: PantryEntry) =>
		byAisle
			? CATEGORY_LABELS[item.category]
			: (item.locationName ?? "No location");
	// Aisles in the order you walk the shop, like the list. Locations A to Z,
	// with No location last.
	const rank = (item: PantryEntry) =>
		byAisle ? AISLES.indexOf(item.category) : Number(!item.locationId);
	// Each group is its items; every group has at least one.
	const groups = [...Map.groupBy(items ?? [], groupOf).values()].sort(
		([a], [b]) => rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b)),
	);
	// Gone (its last item moved, or the grouping changed)? Back to the cards.
	const group =
		grouping !== "all" &&
		groups.find(([first]) => groupOf(first) === params.get("in"));
	const sortField = (
		<Field label="Sort">
			<Select
				value={sort}
				onChange={(e) => {
					const next = e.target.value as Sort; // only an option we drew
					localStorage.setItem("pantrySort", next);
					setSort(next);
				}}
			>
				{Object.entries(SORTS).map(([value, { label }]) => (
					<option key={value} value={value}>
						{label}
					</option>
				))}
			</Select>
		</Field>
	);

	return (
		<Page title="Pantry">
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the pantry.</Alert>}
			{items?.length === 0 && (
				<p>Nothing tracked yet. Tap Add, or scan a new tag.</p>
			)}
			{group ? (
				<>
					<Link className={styles.back} to="/pantry">
						‹ {byAisle ? "All aisles" : "All locations"}
					</Link>
					{sortField}
					<Section title={nameOf(group[0])}>
						<PantryList
							items={group.toSorted(SORTS[sort].compare)}
							onOpen={setOpenId}
						/>
					</Section>
				</>
			) : (
				items &&
				items.length > 0 && (
					<>
						<div className={styles.controls}>
							<Field label="Group by">
								<Select
									value={grouping}
									onChange={(e) => {
										const next = e.target.value as Grouping; // only an option we drew
										localStorage.setItem("pantryGroup", next);
										setGrouping(next);
									}}
								>
									{Object.entries(GROUPINGS).map(([value, label]) => (
										<option key={value} value={value}>
											{label}
										</option>
									))}
								</Select>
							</Field>
							{grouping === "all" && sortField}
						</div>
						{grouping === "all" ? (
							<PantryList
								items={items.toSorted(SORTS[sort].compare)}
								onOpen={setOpenId}
							/>
						) : (
							<CardNav>
								{groups.map((inGroup) => {
									const [first] = inGroup;
									return (
										<CardLink
											key={groupOf(first)}
											to={`?in=${groupOf(first)}`}
											detail={`${inGroup.length} ${inGroup.length === 1 ? "item" : "items"}`}
										>
											{byAisle && <AisleIcon aisle={first.category} />}
											{nameOf(first)}
										</CardLink>
									);
								})}
							</CardNav>
						)}
					</>
				)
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
						{/* Just a dot: its label says Low or Out to screen readers, and on hover. */}
						{item.status !== "in" && (
							<span
								className={styles.left}
								data-status={item.status}
								role="img"
								aria-label={LEFT[item.status]}
								title={LEFT[item.status]}
							/>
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
		// The list too: low or out adds the item, and an aisle moves its entry.
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
				queryClient.invalidateQueries({ queryKey: ["shopping"] }),
			]),
	});
	const itemParam = { param: { itemId: item.id } };
	// Most items don't need their own sticker (their location's tag lists them),
	// so a tag is only made when you ask. Asking again before it's on a sticker
	// gives the same one.
	const addTag = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].tag.$post(itemParam);
			if (!res.ok) throw new Error(`Adding a tag failed: ${res.status}`);
			return (await res.json()).url;
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
	});
	// Where a scanned barcode lands, so it's first. No Undo: it's a tap you
	// meant, not a phone brushing a sticker.
	const shop = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].shop.$post(itemParam);
			if (!res.ok) throw new Error(`Adding to the list failed: ${res.status}`);
			return res.json();
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});

	return (
		<div className={styles.details}>
			<Button
				variant="primary"
				disabled={shop.isPending}
				onClick={() => shop.mutate()}
			>
				Add to shopping list
			</Button>
			{shop.data && (
				<p role="status">
					{shop.data.result === "added"
						? "Added to the shopping list."
						: `${shop.data.entry.qty} on the shopping list.`}
				</p>
			)}
			{shop.isError && <Alert>Couldn't add it to the list. Try again.</Alert>}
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

			{addTag.data && (
				<TagUrl url={addTag.data}>
					Then scan the sticker to finish setting it up.
				</TagUrl>
			)}
			{change.isError && <Alert>Couldn't save that. Try again.</Alert>}
			{addTag.isError && <Alert>Couldn't add a tag. Try again.</Alert>}
			<div className={styles.actions}>
				{!addTag.data && (
					<Button disabled={addTag.isPending} onClick={() => addTag.mutate()}>
						Add tag
					</Button>
				)}
				{/* Deleting frees the item's tags, so the confirm says what happens to them. */}
				<Button
					variant="destructive"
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
		</div>
	);
}
