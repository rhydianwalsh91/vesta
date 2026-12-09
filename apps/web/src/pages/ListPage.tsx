import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	AISLES,
	CATEGORY_LABELS,
	type Category,
	type ListEntry,
} from "@vesta/shared";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { client } from "../api";
import {
	Alert,
	Button,
	Checkbox,
	Field,
	Form,
	Input,
	List,
	ListRow,
	Page,
	Section,
	Select,
	Stepper,
} from "../ui";
import styles from "./ListPage.module.css";

// The Hono client doesn't throw on 4xx/5xx, so do it here or Query would
// treat an error body as the list.
async function fetchList() {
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

	return (
		<Page title="Shopping list">
			<AddItemForm />
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the list.</Alert>}
			{entries?.length === 0 && <p>Nothing to buy.</p>}
			{entries && <Aisles entries={entries} />}
			{ticked > 0 && <ClearTicked count={ticked} />}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</Page>
	);
}

// Done shopping: one tap removes everything ticked, after a quick "are you sure".
function ClearTicked({ count }: { count: number }) {
	const queryClient = useQueryClient();
	const { mutate, isPending, isError } = useMutation({
		mutationFn: async () => {
			const res = await client.api.shopping.checked.$delete();
			if (!res.ok) throw new Error(`Clearing ticked failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});
	const items = count === 1 ? "1 ticked item" : `${count} ticked items`;

	return (
		<>
			<Button
				disabled={isPending}
				onClick={() => {
					if (window.confirm(`Clear ${items} from the list?`)) mutate();
				}}
			>
				Clear ticked ({count})
			</Button>
			{isError && <Alert>Couldn't clear the ticked items.</Alert>}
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

// Clears as soon as you submit, so you can type the next item while this one
// saves. If it fails, the text comes back so you can try again.
function AddItemForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const { mutate, isError } = useMutation({
		mutationFn: async (name: string) => {
			const res = await client.api.shopping.entries.$post({ json: { name } });
			if (!res.ok) throw new Error(`POST entry failed: ${res.status}`);
		},
		onError: (_error, failedName) => setName(failedName),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});

	return (
		<>
			<Form
				inline
				onSubmit={(e) => {
					e.preventDefault();
					mutate(name);
					setName("");
					// Tapping Add moves focus to the button; put it back so the
					// phone keyboard stays open for the next item.
					input.current?.focus();
				}}
			>
				<Input
					ref={input}
					aria-label="Item to add"
					placeholder="Add an item"
					value={name}
					onChange={(e) => setName(e.target.value)}
					required
					maxLength={100}
				/>
				<Button type="submit" variant="primary">
					Add
				</Button>
			</Form>
			{isError && <Alert>Couldn't add that. Try again.</Alert>}
		</>
	);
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
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});
	const entryParam = { param: { entryId: entry.id } };
	const patchEntry = (json: { checked?: boolean; qty?: number }) =>
		change.mutate(() =>
			client.api.shopping.entries[":entryId"].$patch({ ...entryParam, json }),
		);

	return (
		<ListRow
			trailing={
				<>
					× {entry.qty}
					{entry.unit && ` ${entry.unit}`}
					<Button
						variant="ghost"
						icon
						aria-label={`Edit ${entry.name}`}
						aria-expanded={editing}
						onClick={() => setEditing(!editing)}
					>
						⋯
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
										variant="danger"
										disabled={change.isPending}
										onClick={() =>
											change.mutate(() =>
												client.api.shopping.entries[":entryId"].$delete(
													entryParam,
												),
											)
										}
									>
										Remove
									</Button>
								</div>
								{/* Sets the ingredient's aisle, so the row moves (and this panel closes). */}
								<Field label="Aisle">
									<Select
										value={entry.category}
										disabled={change.isPending}
										onChange={(e) =>
											change.mutate(() =>
												client.api.ingredients[":ingredientId"].$patch({
													param: { ingredientId: entry.ingredientId },
													json: {
														// Only an option we drew can be picked; the API checks it too.
														category: e.target.value as Category,
													},
												}),
											)
										}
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
				{entry.checked ? <s>{entry.name}</s> : entry.name}
			</Checkbox>
		</ListRow>
	);
}
