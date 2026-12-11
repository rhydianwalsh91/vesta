import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type PantryEntry, type PantryItemInput, tagUrl } from "@vesta/shared";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { client } from "../api";
import {
	Alert,
	Button,
	Field,
	Form,
	Input,
	List,
	ListRow,
	Page,
	Section,
} from "../ui";
import { TagUrl } from "./TagUrl";

async function fetchPantry() {
	const res = await client.api.pantry.$get();
	if (!res.ok) throw new Error(`GET /api/pantry failed: ${res.status}`);
	return res.json();
}

export function PantryPage() {
	const {
		data: items,
		isPending,
		isError,
	} = useQuery({ queryKey: ["pantry"], queryFn: fetchPantry });
	// Typed in, but their tag isn't on a sticker yet.
	const needTags = items?.filter((item) => item.earmarkedTagId) ?? [];
	const tagged = items?.filter((item) => !item.earmarkedTagId) ?? [];

	return (
		<Page title="Pantry">
			<AddItemForm />
			{isPending && <p>Loading…</p>}
			{isError && <Alert>Couldn't load the pantry.</Alert>}
			{items?.length === 0 && (
				<p>Nothing tracked yet. Add something above, or scan a new tag.</p>
			)}
			{needTags.length > 0 && (
				<Section title="Needs a tag">
					<PantryList items={needTags} />
				</Section>
			)}
			{tagged.length > 0 && (
				<Section title="Tagged">
					<PantryList items={tagged} />
				</Section>
			)}
			<Link to="/tags/new">New tag</Link>
			<Link to="/">Home</Link>
		</Page>
	);
}

function PantryList({ items }: { items: PantryEntry[] }) {
	return (
		<List>
			{items.map((item) => (
				<PantryRow key={item.id} item={item} />
			))}
		</List>
	);
}

// Like the shopping list's: clears the name as soon as you submit, so you can
// type the next one. The location stays, since a batch is often one cupboard.
function AddItemForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const [location, setLocation] = useState("");
	const nameInput = useRef<HTMLInputElement>(null);
	const { mutate, isError } = useMutation({
		mutationFn: async (json: PantryItemInput) => {
			const res = await client.api.pantry.$post({ json });
			if (!res.ok) throw new Error(`POST /api/pantry failed: ${res.status}`);
		},
		onError: (_error, failed) => setName(failed.name),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
	});

	return (
		<>
			<Form
				onSubmit={(e) => {
					e.preventDefault();
					// The API rejects an empty location, so leave it out instead.
					mutate({ name, location: location.trim() || undefined });
					setName("");
					nameInput.current?.focus();
				}}
			>
				<Field label="Name">
					<Input
						ref={nameInput}
						value={name}
						onChange={(e) => setName(e.target.value)}
						placeholder="e.g. Olive oil"
						required
					/>
				</Field>
				<Field label="Location (optional)">
					<Input
						value={location}
						onChange={(e) => setLocation(e.target.value)}
						placeholder="e.g. cupboard"
					/>
				</Field>
				<Button type="submit" variant="primary">
					Add
				</Button>
			</Form>
			{isError && <Alert>Couldn't add that. Try again.</Alert>}
		</>
	);
}

// Deleting frees the item's tags, so the confirm says what happens to them.
function PantryRow({ item }: { item: PantryEntry }) {
	const queryClient = useQueryClient();
	const [writing, setWriting] = useState(false);
	const { mutate, isPending, isError } = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].$delete({
				param: { itemId: item.id },
			});
			if (!res.ok)
				throw new Error(`Deleting ${item.name} failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["pantry"] }),
	});
	const tagId = item.earmarkedTagId;

	return (
		<ListRow
			trailing={
				<>
					{item.location}
					{tagId && (
						<Button
							variant="ghost"
							aria-expanded={writing}
							onClick={() => setWriting(!writing)}
						>
							Tag
						</Button>
					)}
					<Button
						variant="ghost"
						icon
						aria-label={`Delete ${item.name}`}
						disabled={isPending}
						onClick={() => {
							if (
								window.confirm(
									`Delete ${item.name}? Its tags will ask what they are next time you scan them.`,
								)
							)
								mutate();
						}}
					>
						✕
					</Button>
				</>
			}
			details={
				(writing || isError) && (
					<>
						{writing && tagId && (
							<TagUrl url={tagUrl(tagId)}>
								Then scan the sticker to finish setting it up.
							</TagUrl>
						)}
						{isError && <Alert>Couldn't delete {item.name}.</Alert>}
					</>
				)
			}
		>
			{item.name}
		</ListRow>
	);
}
