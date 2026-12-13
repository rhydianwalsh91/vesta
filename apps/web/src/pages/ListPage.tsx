import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ListEntry } from "@vesta/shared";
import { useState } from "react";
import { useOutletContext } from "react-router";
import type { OpenAdd } from "../AddForm";
import { client } from "../api";
import {
	AisleIcon,
	Alert,
	Button,
	Checkbox,
	InfoIcon,
	List,
	ListRow,
	Page,
	PickerRow,
	Section,
	Sheet,
	SkeletonList,
	Stepper,
} from "../ui";
import { useAisles } from "../useAisles";
import styles from "./ListPage.module.css";
import { fetchPantry } from "./PantryPage";

// The Hono client doesn't throw on 4xx/5xx, so do it here or Query would
// treat an error body as the list.
export async function fetchList() {
	const res = await client.api.shopping.$get();
	if (!res.ok) throw new Error(`GET /api/shopping failed: ${res.status}`);
	return res.json();
}

// What's left to buy, in aisle sections, then everything ticked under Done.
// Ticking slides a row down to Done (and unticking slides it back).
export function ListPage() {
	const {
		data: entries,
		isPending,
		isError,
	} = useQuery({ queryKey: ["shopping"], queryFn: fetchList });
	const [help, setHelp] = useState(false);
	const openAdd = useOutletContext<OpenAdd>();
	const { nameOf } = useAisles();
	// The entry whose menu (More, or a long press) is open. Found by id on
	// every render, so it shows each change and shuts once the entry's gone.
	const [moreId, setMoreId] = useState<string | null>(null);
	const more = entries?.find((entry) => entry.id === moreId);
	const toBuy = entries?.filter((entry) => !entry.checked) ?? [];
	const done = entries?.filter((entry) => entry.checked) ?? [];
	// The API sends the list in aisle order, and a Map keeps that order.
	const aisles = Map.groupBy(toBuy, (entry) => entry.category);

	return (
		<Page
			title="Shopping list"
			action={
				<Button
					variant="plain"
					icon
					aria-label="How to use the shopping list"
					onClick={() => setHelp(true)}
				>
					<InfoIcon />
				</Button>
			}
		>
			{isPending && <SkeletonList rows={5} />}
			{isError && <Alert>Couldn't load the list.</Alert>}
			{entries?.length === 0 && (
				<p className={styles.empty}>
					Nothing to buy.
					<span>Tap + to add something.</span>
				</p>
			)}
			{entries && entries.length > 0 && toBuy.length === 0 && (
				<p className={styles.empty}>
					All done 🎉<span>Restock what you bought, or clear the list.</span>
				</p>
			)}
			<div className={styles.sections}>
				{[...aisles].map(([aisle, inAisle]) => (
					<Section key={aisle} title={nameOf(aisle)}>
						<List>
							{inAisle.map((entry) => (
								<EntryRow key={entry.id} entry={entry} onMore={setMoreId} />
							))}
						</List>
					</Section>
				))}
				{done.length > 0 && <Done entries={done} onMore={setMoreId} />}
			</div>

			<Sheet
				open={more !== undefined}
				onClose={() => setMoreId(null)}
				title={more?.name ?? ""}
			>
				{more && (
					<EntryMenu
						key={more.id}
						entry={more}
						onAddToPantry={() => {
							setMoreId(null);
							openAdd("pantry", more.name);
						}}
					/>
				)}
			</Sheet>
			<Sheet open={help} onClose={() => setHelp(false)} title="Using the list">
				<ul className={styles.help}>
					<li>Tick things off as they go in the trolley.</li>
					<li>
						Things kept in the pantry say so under their name. Swipe one right:{" "}
						<strong>Restocked</strong> takes it off and sets it back to plenty
						there.
					</li>
					<li>
						Anything else is a one-off (chicken this week). Swipe it right to{" "}
						<strong>Add to pantry</strong> if you start keeping it in.
					</li>
					<li>
						Swipe it left to <strong>Remove</strong> it, or for{" "}
						<strong>More</strong>: how many, and which aisle. Pressing and
						holding an item does the same.
					</li>
					<li>
						Back home, <strong>Restock</strong> or <strong>Clear</strong> on
						Done does the same for everything ticked at once.
					</li>
					<li>
						Marking something Out in the Pantry puts it here automatically, and
						Low does too if you use it regularly.
					</li>
				</ul>
			</Sheet>
		</Page>
	);
}

// Everything ticked. Restock: you bought them, so what's kept in the pantry
// has plenty again (one-offs just come off). Clear: just off the list. Both
// ask first.
function Done({
	entries,
	onMore,
}: {
	entries: ListEntry[];
	onMore: (id: string) => void;
}) {
	const queryClient = useQueryClient();
	const { mutate, isPending, isError } = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok) throw new Error(`Clearing ticked failed: ${res.status}`);
		},
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["shopping"] }),
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
			]),
	});
	const items =
		entries.length === 1 ? "1 ticked item" : `${entries.length} ticked items`;

	return (
		<Section
			title="Done"
			action={
				<span className={styles.doneActions}>
					<Button
						variant="plain"
						disabled={isPending}
						onClick={() => {
							if (
								window.confirm(
									`Restock ${items}? They come off the list, and anything kept in the pantry goes back to plenty.`,
								)
							)
								mutate(() => client.api.shopping.checked.restock.$post());
						}}
					>
						Restock
					</Button>
					<Button
						variant="plain"
						disabled={isPending}
						onClick={() => {
							if (window.confirm(`Clear ${items} from the list?`))
								mutate(() => client.api.shopping.checked.$delete());
						}}
					>
						Clear
					</Button>
				</span>
			}
		>
			<List>
				{entries.map((entry) => (
					<EntryRow key={entry.id} entry={entry} onMore={onMore} />
				))}
			</List>
			{isError && (
				<Alert>Couldn't do that to the ticked items. Try again.</Alert>
			)}
		</Section>
	);
}

// The pantry item an entry restocks: one with the same ingredient, so
// "paprika" typed on the list counts too. None means it's a one-off (chicken
// this week): restocking it just takes it off the list. oneOff is false while
// the pantry loads, so nothing is hidden by mistake.
function usePantryItem(entry: ListEntry) {
	const { data: items } = useQuery({
		queryKey: ["pantry"],
		queryFn: fetchPantry,
	});
	const item = items?.find((i) => i.ingredientId === entry.ingredientId);
	return { item, oneOff: items !== undefined && !item };
}

// Every change to one entry: tick, quantity, aisle, restock, remove. One
// mutation, handed the request to send, so they share one error message.
function useEntryActions(entry: ListEntry) {
	const queryClient = useQueryClient();
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok)
				throw new Error(`Saving ${entry.name} failed: ${res.status}`);
		},
		// Reload either way: it confirms what's shown, or puts back what failed.
		// The pantry too: Restocked changes how much is left there.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["shopping"] }),
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
			]),
	});
	const entryParam = { param: { entryId: entry.id } };
	return {
		change,
		// A tick or a quantity shows at once (so the row moves straight away),
		// then saves. A reload already on its way would overwrite it, so that's
		// cancelled first.
		patch: (json: { checked?: boolean; qty?: number }) => {
			queryClient.cancelQueries({ queryKey: ["shopping"] });
			queryClient.setQueryData<ListEntry[]>(["shopping"], (entries) =>
				entries?.map((e) => (e.id === entry.id ? { ...e, ...json } : e)),
			);
			change.mutate(() =>
				client.api.shopping.entries[":entryId"].$patch({ ...entryParam, json }),
			);
		},
		remove: () =>
			change.mutate(() =>
				client.api.shopping.entries[":entryId"].$delete(entryParam),
			),
		restock: () =>
			change.mutate(() =>
				client.api.shopping.entries[":entryId"].restock.$post(entryParam),
			),
		// Sets the ingredient's aisle, so the row moves to that aisle.
		setAisle: (category: string) =>
			change.mutate(() =>
				client.api.ingredients[":ingredientId"].$patch({
					param: { ingredientId: entry.ingredientId },
					json: { category },
				}),
			),
	};
}

// One entry: tick it, swipe left for More or Remove, or hold it for More.
// Swipe right: Restocked for a pantry thing (it says so, and where it's kept,
// under its name), or Add to pantry for a one-off. The quantity only shows
// when it's over 1. Home shows these too, without the menu (no onMore).
export function EntryRow({
	entry,
	onMore,
}: {
	entry: ListEntry;
	onMore?: (id: string) => void;
}) {
	const { change, patch, remove, restock } = useEntryActions(entry);
	const { item, oneOff } = usePantryItem(entry);
	const openAdd = useOutletContext<OpenAdd>();
	const { iconOf } = useAisles();
	const amount = entry.unit
		? `${entry.qty} ${entry.unit}`
		: entry.qty > 1 && `×${entry.qty}`;

	return (
		<ListRow
			layoutId={entry.id}
			onLongPress={onMore && (() => onMore(entry.id))}
			leadingActions={
				oneOff ? (
					<Button
						variant="primary"
						onClick={() => openAdd("pantry", entry.name)}
					>
						Add to pantry
					</Button>
				) : (
					<Button
						variant="primary"
						disabled={change.isPending}
						onClick={restock}
					>
						Restocked
					</Button>
				)
			}
			actions={
				<>
					{onMore && (
						<Button variant="neutral" onClick={() => onMore(entry.id)}>
							More
						</Button>
					)}
					<Button
						variant="destructive"
						disabled={change.isPending}
						onClick={remove}
					>
						Remove
					</Button>
				</>
			}
			trailing={amount && <span className={styles.qty}>{amount}</span>}
			details={change.isError && <Alert>Couldn't save that. Try again.</Alert>}
		>
			<Checkbox
				checked={entry.checked}
				onChange={(e) => patch({ checked: e.target.checked })}
			>
				{/* The same icon as its pantry row, so the two lists look alike. */}
				<AisleIcon icon={iconOf(entry.category)} />
				<span className={styles.name}>
					<span className={styles.title}>{entry.name}</span>
					{item && (
						<span className={styles.where}>
							Pantry{item.locationName && ` · ${item.locationName}`}
						</span>
					)}
				</span>
			</Checkbox>
		</ListRow>
	);
}

// The menu for one entry (More, or a long press): how many, which aisle,
// then Restocked for a pantry thing, or Add to pantry for a one-off, and
// Remove. Add to pantry opens Add on its Pantry tab with the name typed in,
// to pick where it's kept. A pantry item by the same name shares the entry's
// ingredient, so the entry becomes a pantry thing as soon as it's added.
function EntryMenu({
	entry,
	onAddToPantry,
}: {
	entry: ListEntry;
	onAddToPantry: () => void;
}) {
	const { change, patch, remove, restock, setAisle } = useEntryActions(entry);
	const { oneOff } = usePantryItem(entry);
	const { aisles, nameOf } = useAisles();

	return (
		<>
			<List>
				<ListRow
					trailing={
						<Stepper
							label={`Quantity of ${entry.name}`}
							value={entry.qty}
							onChange={(qty) => patch({ qty })}
						/>
					}
				>
					Quantity
				</ListRow>
				<PickerRow
					label="Aisle"
					display={nameOf(entry.category)}
					value={entry.category}
					disabled={change.isPending}
					// Read now: the request is sent later, and by then React has put
					// the old aisle back until the list reloads. Only an option we
					// drew can be picked; the API checks it too.
					onChange={(e) => setAisle(e.target.value)}
				>
					{aisles.map((aisle) => (
						<option key={aisle.id} value={aisle.id}>
							{aisle.name}
						</option>
					))}
				</PickerRow>
			</List>
			{change.isError && <Alert>Couldn't save that. Try again.</Alert>}
			{oneOff ? (
				<>
					<Button variant="primary" onClick={onAddToPantry}>
						Add to pantry
					</Button>
					<p className={styles.note}>
						A one-off, not kept in the pantry. Add it if you always keep some
						in.
					</p>
				</>
			) : (
				<Button variant="primary" disabled={change.isPending} onClick={restock}>
					Restocked
				</Button>
			)}
			<Button
				variant="destructive"
				disabled={change.isPending}
				onClick={remove}
			>
				Remove from list
			</Button>
		</>
	);
}
