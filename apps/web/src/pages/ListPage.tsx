import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ShoppingEntry } from "@vesta/shared";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { client } from "../api";
import {
	Alert,
	Button,
	Checkbox,
	Form,
	Input,
	List,
	ListRow,
	Page,
} from "../ui";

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

	return (
		<Page title="Shopping list">
			<AddItemForm />
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the list.</Alert>}
			{entries?.length === 0 && <p>Nothing to buy.</p>}
			{entries && entries.length > 0 && (
				<List>
					{entries.map((entry) => (
						<ListEntry key={entry.id} entry={entry} />
					))}
				</List>
			)}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</Page>
	);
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

function ListEntry({ entry }: { entry: ShoppingEntry }) {
	const queryClient = useQueryClient();
	const toggle = useMutation({
		mutationFn: async (checked: boolean) => {
			const res = await client.api.shopping.entries[":entryId"].$patch({
				param: { entryId: entry.id },
				json: { checked },
			});
			if (!res.ok) throw new Error(`PATCH entry failed: ${res.status}`);
		},
		// Returning the refetch keeps isPending true until the new list arrives.
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});

	return (
		<ListRow
			trailing={
				<>
					× {entry.qty}
					{entry.unit && ` ${entry.unit}`}
				</>
			}
		>
			<Checkbox
				checked={entry.checked}
				disabled={toggle.isPending}
				onChange={(e) => toggle.mutate(e.target.checked)}
			>
				{entry.checked ? <s>{entry.name}</s> : entry.name}
			</Checkbox>
		</ListRow>
	);
}
