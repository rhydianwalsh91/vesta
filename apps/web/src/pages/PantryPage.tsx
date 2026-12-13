import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PantryEntry, PantryStatus } from "@vesta/shared";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router";
import { client } from "../api";
import { LocationSelect } from "../LocationSelect";
import {
	AddToListIcon,
	AisleIcon,
	Alert,
	Button,
	ChevronIcon,
	Chip,
	ChipRow,
	List,
	ListRow,
	OptionsIcon,
	Page,
	PhotoIcon,
	PickerRow,
	SearchInput,
	Section,
	SegmentedControl,
	Sheet,
	SkeletonList,
	StatusPill,
	TagIcon,
	UndoIcon,
} from "../ui";
import { useAisles } from "../useAisles";
import styles from "./PantryPage.module.css";
import { useUndoAdd } from "./ScanPage";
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

// How often it's used: regular things go on the list when they're low,
// occasional ones only when they're out.
const USE = [
	["regular", "Regularly"],
	["occasional", "Now and then"],
] as const;

// How a section's items are ordered. addedAt is an ISO date, so comparing it
// as text sorts by date.
const SORTS = {
	az: { label: "A–Z", compare: (a, b) => a.name.localeCompare(b.name) },
	za: { label: "Z–A", compare: (a, b) => b.name.localeCompare(a.name) },
	newest: {
		label: "Newest",
		compare: (a, b) => b.addedAt.localeCompare(a.addedAt),
	},
	oldest: {
		label: "Oldest",
		compare: (a, b) => a.addedAt.localeCompare(b.addedAt),
	},
} satisfies Record<
	string,
	{ label: string; compare: (a: PantryEntry, b: PantryEntry) => number }
>;
type Sort = keyof typeof SORTS;

const GROUPINGS = { location: "Location", aisle: "Aisle" };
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

// Every item, in sections by location (or aisle). A search box and chips
// narrow it down: Low, Out, or one location. The chip is in the URL (?in=),
// as is the open item (?item=), so a scanned barcode can open its item here.
export function PantryPage() {
	const {
		data: items,
		isPending,
		isError,
	} = useQuery({ queryKey: ["pantry"], queryFn: fetchPantry });
	const [params, setParams] = useSearchParams();
	// Change one search param, keeping the other.
	const setParam = (key: string, value: string | null) =>
		setParams(
			(prev) => {
				const next = new URLSearchParams(prev);
				if (value) next.set(key, value);
				else next.delete(key);
				return next;
			},
			{ replace: true },
		);
	// The item whose sheet is open. Found by id on every render, so the sheet
	// shows each change once the pantry reloads, and shuts if it's deleted.
	const open = items?.find((item) => item.id === params.get("item"));

	const [query, setQuery] = useState("");
	const [optionsOpen, setOptionsOpen] = useState(false);
	const [grouping, setGrouping] = useState(() =>
		saved<Grouping>("pantryGroup", GROUPINGS, "location"),
	);
	const [sort, setSort] = useState(() =>
		saved<Sort>("pantrySort", SORTS, "az"),
	);

	// The places things are kept, for the chips: A to Z, No location last.
	const places = [
		...new Map(
			(items ?? []).map((item) => [
				item.locationId ?? "none",
				item.locationName ?? "No location",
			]),
		),
	].sort(
		([a, aName], [b, bName]) =>
			Number(a === "none") - Number(b === "none") || aName.localeCompare(bName),
	);
	// The chip that's on. An old or unknown ?in= is just All.
	const inParam = params.get("in") ?? "";
	const filter =
		inParam === "low" ||
		inParam === "out" ||
		places.some(([id]) => id === inParam)
			? inParam
			: "all";
	const words = query.trim().toLocaleLowerCase();
	const shown = (items ?? []).filter(
		(item) =>
			item.name.toLocaleLowerCase().includes(words) &&
			(filter === "all" ||
				item.status === filter ||
				(item.locationId ?? "none") === filter),
	);

	const { aisles, nameOf: aisleName } = useAisles();
	const byAisle = grouping === "aisle";
	const groupOf = (item: PantryEntry) =>
		byAisle ? item.category : (item.locationId ?? "none");
	const nameOf = (item: PantryEntry) =>
		byAisle ? aisleName(item.category) : (item.locationName ?? "No location");
	// Aisles in the order you walk the shop, like the list. Locations A to Z,
	// with No location last.
	const rank = (item: PantryEntry) =>
		byAisle
			? aisles.findIndex((a) => a.id === item.category)
			: Number(!item.locationId);
	// Each group is its items, already sorted; every group has at least one.
	const groups = [
		...Map.groupBy(shown.toSorted(SORTS[sort].compare), groupOf).values(),
	].sort(([a], [b]) => rank(a) - rank(b) || nameOf(a).localeCompare(nameOf(b)));

	return (
		<Page
			title="Pantry"
			action={
				<Button
					variant="plain"
					icon
					aria-label="Group and sort"
					onClick={() => setOptionsOpen(true)}
				>
					<OptionsIcon />
				</Button>
			}
		>
			<div className={styles.find}>
				<SearchInput
					aria-label="Search the pantry"
					placeholder="Search"
					value={query}
					onChange={(e) => setQuery(e.target.value)}
				/>
				<ChipRow label="Show">
					<Chip
						selected={filter === "all"}
						onClick={() => setParam("in", null)}
					>
						All
					</Chip>
					{(["low", "out"] as const).map((status) => (
						<Chip
							key={status}
							selected={filter === status}
							onClick={() => setParam("in", status)}
						>
							{LEFT[status]}
						</Chip>
					))}
					{places.map(([id, name]) => (
						<Chip
							key={id}
							selected={filter === id}
							onClick={() => setParam("in", id)}
						>
							{name}
						</Chip>
					))}
				</ChipRow>
			</div>

			{isPending && <SkeletonList rows={5} />}
			{isError && <Alert>Couldn't load the pantry.</Alert>}
			{items?.length === 0 && (
				<p className={styles.empty}>
					Nothing in the pantry yet. Tap + to add something.
				</p>
			)}
			{items && items.length > 0 && shown.length === 0 && (
				<p className={styles.empty}>Nothing matches.</p>
			)}
			<div className={styles.groups}>
				{groups.map((group) => {
					const [first] = group;
					return (
						first && (
							<Section key={groupOf(first)} title={nameOf(first)}>
								<List>
									{group.map((item) => (
										<PantryRow
											key={item.id}
											item={item}
											showLocation={byAisle}
											onOpen={(id) => setParam("item", id)}
										/>
									))}
								</List>
							</Section>
						)
					);
				})}
			</div>

			<Sheet
				open={optionsOpen}
				onClose={() => setOptionsOpen(false)}
				title="Group and sort"
			>
				<Section title="Group by">
					<SegmentedControl
						label="Group by"
						value={grouping}
						options={Object.entries(GROUPINGS) as [Grouping, string][]}
						onChange={(next) => {
							localStorage.setItem("pantryGroup", next);
							setGrouping(next);
						}}
					/>
				</Section>
				<Section title="Sort">
					<SegmentedControl
						label="Sort"
						value={sort}
						options={
							Object.entries(SORTS).map(([value, { label }]) => [
								value,
								label,
							]) as [Sort, string][]
						}
						onChange={(next) => {
							localStorage.setItem("pantrySort", next);
							setSort(next);
						}}
					/>
				</Section>
			</Sheet>
			<Sheet
				open={open !== undefined}
				onClose={() => setParam("item", null)}
				title={open?.name ?? ""}
			>
				{open && <ItemDetails key={open.id} item={open} />}
			</Sheet>
		</Page>
	);
}

// What a row's swipe actions and the item's sheet can both do. Adding to the
// list is where a scanned barcode lands. No Undo: it's a tap you meant.
function useItemActions(item: PantryEntry) {
	const queryClient = useQueryClient();
	const itemParam = { param: { itemId: item.id } };
	const shop = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].shop.$post(itemParam);
			if (!res.ok) throw new Error(`Adding to the list failed: ${res.status}`);
			return res.json();
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});
	const del = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].$delete(itemParam);
			if (!res.ok)
				throw new Error(`Deleting ${item.name} failed: ${res.status}`);
		},
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
				queryClient.invalidateQueries({ queryKey: ["shopping"] }),
			]),
	});
	// Adding again bumps the quantity, so straight after adding, the button
	// becomes Undo instead. Once undone, it goes back to adding.
	const undo = useUndoAdd();
	const undoShop = () =>
		shop.data && undo.mutate(shop.data, { onSuccess: () => shop.reset() });
	// Deleting frees the item's tags, so the confirm says what happens to them.
	const remove = () => {
		if (
			window.confirm(
				`Delete ${item.name}? Its tags will ask what they are next time you scan them.`,
			)
		)
			del.mutate();
	};
	return { shop, undo, undoShop, del, remove };
}

// One item: tap to open it, swipe right to add it to the list, swipe left to
// delete it. "Added" shows under the row for a moment.
function PantryRow({
	item,
	showLocation,
	onOpen,
}: {
	item: PantryEntry;
	showLocation: boolean;
	onOpen: (id: string) => void;
}) {
	const { shop, undo, undoShop, del, remove } = useItemActions(item);
	const { iconOf } = useAisles();
	useEffect(() => {
		if (!shop.isSuccess) return;
		const timer = setTimeout(shop.reset, 4000);
		return () => clearTimeout(timer);
	}, [shop.isSuccess, shop.reset]);

	return (
		<ListRow
			leadingActions={
				<Button
					variant="primary"
					disabled={shop.isPending}
					onClick={() => shop.mutate()}
				>
					Add to list
				</Button>
			}
			actions={
				<Button variant="destructive" disabled={del.isPending} onClick={remove}>
					Delete
				</Button>
			}
			details={
				shop.data ? (
					<p role="status" className={styles.added}>
						{shop.data.result === "added"
							? "Added to the shopping list"
							: `${shop.data.entry.qty} on the shopping list`}
						<Button
							variant="plain"
							disabled={undo.isPending}
							onClick={undoShop}
						>
							Undo
						</Button>
					</p>
				) : (
					(shop.isError || del.isError || undo.isError) && (
						<Alert>Couldn't do that. Try again.</Alert>
					)
				)
			}
		>
			<button
				type="button"
				className={styles.open}
				onClick={() => onOpen(item.id)}
			>
				<AisleIcon icon={iconOf(item.category)} />
				<span className={styles.name}>
					{item.name}
					{showLocation && item.locationName && (
						<span className={styles.where}>{item.locationName}</span>
					)}
				</span>
				{item.status !== "in" && <StatusPill status={item.status} />}
				<ChevronIcon className={styles.chevron} size={18} aria-hidden />
			</button>
		</ListRow>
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

// Everything about one item, in the sheet that opens when you tap its row:
// quick actions first (add to the list, photo, tag), then how much is left,
// where it's kept and its aisle, then Delete at the bottom.
function ItemDetails({ item }: { item: PantryEntry }) {
	const queryClient = useQueryClient();
	const photoInput = useRef<HTMLInputElement>(null);
	// One mutation for every change (photo, amount, place, aisle), like a
	// shopping list row: each call hands it the request to send. Settled, not
	// success: a failed change reloads too, undoing what the sheet showed.
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok) throw new Error(`Saving ${item.name} failed: ${res.status}`);
		},
		// The list too: low or out adds the item, and an aisle moves its entry.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
				queryClient.invalidateQueries({ queryKey: ["shopping"] }),
			]),
	});
	const itemParam = { param: { itemId: item.id } };
	// Shows at once (moving a control's thumb), then saves; the pantry reloads
	// once it's saved.
	const patch = (json: {
		status?: PantryStatus;
		regular?: boolean;
		locationId?: string;
	}) => {
		if (json.locationId === undefined)
			queryClient.setQueryData<PantryEntry[]>(["pantry"], (items) =>
				items?.map((i) => (i.id === item.id ? { ...i, ...json } : i)),
			);
		change.mutate(() =>
			client.api.pantry[":itemId"].$patch({ ...itemParam, json }),
		);
	};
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
	const { shop, undo, undoShop, del, remove } = useItemActions(item);
	const { aisles, nameOf } = useAisles();
	const regular = item.regular !== false;

	return (
		<div className={styles.details}>
			{/* Adding to the list comes first: it's where a scanned barcode lands. */}
			<div className={styles.tiles}>
				{shop.data ? (
					<button
						type="button"
						className={styles.tile}
						aria-label="Undo adding to the list"
						disabled={undo.isPending}
						onClick={undoShop}
					>
						<UndoIcon aria-hidden />
						Undo
					</button>
				) : (
					<button
						type="button"
						className={styles.tile}
						data-primary
						disabled={shop.isPending}
						onClick={() => shop.mutate()}
					>
						<AddToListIcon aria-hidden />
						Add to list
					</button>
				)}
				<button
					type="button"
					className={styles.tile}
					aria-label={item.photoAt ? "Change photo" : "Add a photo"}
					disabled={change.isPending}
					onClick={() => photoInput.current?.click()}
				>
					<PhotoIcon aria-hidden />
					Photo
				</button>
				<button
					type="button"
					className={styles.tile}
					aria-label="Add a tag"
					disabled={addTag.isPending}
					onClick={() => addTag.mutate()}
				>
					<TagIcon aria-hidden />
					Tag
				</button>
			</div>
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
			{shop.data && (
				<p role="status" className={styles.added}>
					{shop.data.result === "added"
						? "Added to the shopping list"
						: `${shop.data.entry.qty} on the shopping list`}
				</p>
			)}
			{shop.isError && <Alert>Couldn't add it to the list. Try again.</Alert>}
			{undo.isError && <Alert>Couldn't undo that. Try again.</Alert>}
			{addTag.data && (
				<TagUrl url={addTag.data}>
					Then scan the sticker to finish setting it up.
				</TagUrl>
			)}
			{addTag.isError && <Alert>Couldn't add a tag. Try again.</Alert>}

			<Section title="How much is left">
				<SegmentedControl
					label="How much is left"
					value={item.status}
					options={Object.entries(LEFT) as [PantryStatus, string][]}
					onChange={(status) => patch({ status })}
				/>
			</Section>

			<Section title="How often you use it">
				<SegmentedControl
					label="How often you use it"
					value={regular ? "regular" : "occasional"}
					options={USE}
					onChange={(use) => patch({ regular: use === "regular" })}
				/>
				<p className={styles.footnote}>
					{regular
						? "Goes on the shopping list when it's low."
						: "Goes on the shopping list only when it's out."}
				</p>
			</Section>

			<Section>
				<List>
					{/* Locations are set up in Settings. "No location" sends "", which clears it. */}
					<LocationSelect
						value={item.locationId ?? ""}
						disabled={change.isPending}
						// Read now, not inside the request: by the time it's sent,
						// React has put the old value back until the pantry reloads.
						onChange={(e) => patch({ locationId: e.target.value })}
					/>
					{/* The ingredient's aisle: it moves on the shopping list too. */}
					<PickerRow
						label="Aisle"
						display={nameOf(item.category)}
						value={item.category}
						disabled={change.isPending}
						onChange={(e) => {
							// Only an option we drew can be picked; the API checks it too.
							const category = e.target.value;
							change.mutate(() =>
								client.api.ingredients[":ingredientId"].$patch({
									param: { ingredientId: item.ingredientId },
									json: { category },
								}),
							);
						}}
					>
						{aisles.map((aisle) => (
							<option key={aisle.id} value={aisle.id}>
								{aisle.name}
							</option>
						))}
					</PickerRow>
				</List>
				<p className={styles.footnote}>
					Added{" "}
					{new Date(item.addedAt).toLocaleDateString(undefined, {
						dateStyle: "long",
					})}
				</p>
			</Section>

			{item.photoAt && (
				<img
					className={styles.photo}
					src={`/api/pantry/${item.id}/photo?v=${item.photoAt}`}
					alt={item.name}
				/>
			)}
			{change.isError && <Alert>Couldn't save that. Try again.</Alert>}
			{del.isError && <Alert>Couldn't delete it. Try again.</Alert>}
			<Button
				variant="destructive"
				disabled={change.isPending || del.isPending}
				onClick={remove}
			>
				Delete item
			</Button>
		</div>
	);
}
