import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AISLES,
	CATEGORY_LABELS,
	type Category,
	type ListEntry,
} from "@vesta/shared";
import { useState } from "react";
import { client } from "../api";
import {
	AisleIcon,
	Alert,
	Button,
	Checkbox,
	Field,
	InfoIcon,
	List,
	ListRow,
	MoreIcon,
	Page,
	Section,
	Select,
	Sheet,
	Stepper,
} from "../ui";
import styles from "./ListPage.module.css";

// The Hono client doesn't throw on 4xx/5xx, so do it here or Query would
// treat an error body as the list.
export async function fetchList() {
	const res = await client.api.shopping.$get();
	if (!res.ok) throw new Error(`GET /api/shopping failed: ${res.status}`);
	return res.json();
}

export function ListPage() {
	const {
		data: entries,
		isPending,
		isError,
	} = useQuery({ queryKey: ["shopping"], queryFn: fetchList });
	const ticked = entries?.filter((entry) => entry.checked).length ?? 0;
	const [help, setHelp] = useState(false);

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
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the list.</Alert>}
			{entries?.length === 0 && <p>Nothing to buy.</p>}
			{entries && <Aisles entries={entries} />}
			{ticked > 0 && <TickedActions count={ticked} />}
			<Sheet open={help} onClose={() => setHelp(false)} title="Using the list">
				<ul className={styles.help}>
					<li>Tick things off as they go in the trolley.</li>
					<li>
						Swipe an item left: <strong>Restocked</strong> takes it off and sets
						it back to plenty in the pantry. <strong>Remove</strong> just takes
						it off.
					</li>
					<li>
						Back home, <strong>Restock</strong> or <strong>Clear</strong> does
						the same for everything ticked at once.
					</li>
					<li>••• changes how many, or which aisle it's in.</li>
					<li>
						Marking something Low or Out in the Pantry puts it here
						automatically.
					</li>
				</ul>
			</Sheet>
		</Page>
	);
}

// Done shopping, for everything ticked at once, after a quick "are you sure".
// Restock: you bought them, so the pantry has plenty again. Clear: just off the list.
function TickedActions({ count }: { count: number }) {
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
	const items = count === 1 ? "1 ticked item" : `${count} ticked items`;

	return (
		<>
			<div className={styles.ticked}>
				<Button
					variant="primary"
					disabled={isPending}
					onClick={() => {
						if (
							window.confirm(
								`Restock ${items}? They come off the list and go back to plenty in the pantry.`,
							)
						)
							mutate(() => client.api.shopping.checked.restock.$post());
					}}
				>
					Restock ({count})
				</Button>
				<Button
					disabled={isPending}
					onClick={() => {
						if (window.confirm(`Clear ${items} from the list?`))
							mutate(() => client.api.shopping.checked.$delete());
					}}
				>
					Clear ({count})
				</Button>
			</div>
			{isError && (
				<Alert>Couldn't do that to the ticked items. Try again.</Alert>
			)}
		</>
	);
}

// The API sends the list already in aisle order, so grouping keeps that order:
// a Map remembers the order its keys were first added.
function Aisles({ entries }: { entries: ListEntry[] }) {
	const aisles = Map.groupBy(entries, (entry) => entry.category);
	return [...aisles].map(([aisle, inAisle]) => (
		<Section key={aisle} title={CATEGORY_LABELS[aisle]}>
			<List>
				{inAisle.map((entry) => (
					<EntryRow key={entry.id} entry={entry} />
				))}
			</List>
		</Section>
	));
}

function EntryRow({ entry }: { entry: ListEntry }) {
	const queryClient = useQueryClient();
	const [editing, setEditing] = useState(false);
	// One mutation for every change to this row (tick, qty, aisle, remove):
	// each call hands it the request to send, and they share one error message.
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok)
				throw new Error(`Saving ${entry.name} failed: ${res.status}`);
		},
		// Returning the refetch keeps isPending true until the new list arrives.
		// The pantry too: Restocked changes how much is left there.
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries({ queryKey: ["shopping"] }),
				queryClient.invalidateQueries({ queryKey: ["pantry"] }),
			]),
	});
	const entryParam = { param: { entryId: entry.id } };
	const remove = () =>
		change.mutate(() =>
			client.api.shopping.entries[":entryId"].$delete(entryParam),
		);
	const patchEntry = (json: { checked?: boolean; qty?: number }) =>
		change.mutate(() =>
			client.api.shopping.entries[":entryId"].$patch({ ...entryParam, json }),
		);

	return (
		<ListRow
			actions={
				<>
					<Button
						variant="primary"
						disabled={change.isPending}
						onClick={() =>
							change.mutate(() =>
								client.api.shopping.entries[":entryId"].restock.$post(
									entryParam,
								),
							)
						}
					>
						Restocked
					</Button>
					<Button
						variant="destructive"
						disabled={change.isPending}
						onClick={remove}
					>
						Remove
					</Button>
				</>
			}
			trailing={
				<>
					× {entry.qty}
					{entry.unit && ` ${entry.unit}`}
					<Button
						variant="plain"
						icon
						aria-label={`Edit ${entry.name}`}
						aria-expanded={editing}
						onClick={() => setEditing(!editing)}
					>
						<MoreIcon />
					</Button>
				</>
			}
			details={
				(editing || change.isError) && (
					<>
						{editing && (
							<div className={styles.editor}>
								<div className={styles.editorRow}>
									<Stepper
										label={`Quantity of ${entry.name}`}
										value={entry.qty}
										disabled={change.isPending}
										onChange={(qty) => patchEntry({ qty })}
									/>
									<Button
										variant="destructive"
										disabled={change.isPending}
										onClick={remove}
									>
										Remove
									</Button>
								</div>
								{/* Sets the ingredient's aisle, so the row moves (and this panel closes). */}
								<Field label="Aisle">
									<Select
										value={entry.category}
										disabled={change.isPending}
										onChange={(e) => {
											// Read now: the request is sent later, and by then React
											// has put the old aisle back in the select until the list reloads.
											// Only an option we drew can be picked; the API checks it too.
											const category = e.target.value as Category;
											change.mutate(() =>
												client.api.ingredients[":ingredientId"].$patch({
													param: { ingredientId: entry.ingredientId },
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
							</div>
						)}
						{change.isError && <Alert>Couldn't save that. Try again.</Alert>}
					</>
				)
			}
		>
			<Checkbox
				checked={entry.checked}
				disabled={change.isPending}
				onChange={(e) => patchEntry({ checked: e.target.checked })}
			>
				{/* The same icon as its pantry row, so the two lists look alike. */}
				<span className={styles.icon}>
					<AisleIcon aisle={entry.category} />
				</span>
				{entry.checked ? <s>{entry.name}</s> : entry.name}
			</Checkbox>
		</ListRow>
	);
}
