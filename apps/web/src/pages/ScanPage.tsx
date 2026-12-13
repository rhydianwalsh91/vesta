import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PantryItem, ScanResult } from "@vesta/shared";
import { useEffect, useRef, useState } from "react";
import { useParams } from "react-router";
import { client } from "../api";
import { LocationSelect } from "../LocationSelect";
import {
	Alert,
	Button,
	Field,
	Form,
	Input,
	List,
	ListRow,
	Page,
	PlusIcon,
	Section,
} from "../ui";

export function ScanPage() {
	const { tagId } = useParams();
	const queryClient = useQueryClient();
	const { mutate, data, isPending, isError } = useMutation({
		mutationFn: async (tagId: string) => {
			const res = await client.api.scan[":tagId"].$post({ param: { tagId } });
			if (!res.ok) throw new Error(`POST /api/scan failed: ${res.status}`);
			return res.json();
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});

	// StrictMode runs effects twice in dev. The ref survives that, so it stops
	// a double scan; keyed by tagId so moving to another tag still scans it.
	const scannedTag = useRef<string>(undefined);
	useEffect(() => {
		if (!tagId || scannedTag.current === tagId) return;
		scannedTag.current = tagId;
		mutate(tagId);
	}, [tagId, mutate]);

	return (
		<Page title="Scan">
			{isPending && <p>Scanning…</p>}
			{isError && <Alert>Couldn't scan this tag.</Alert>}
			{data && <ScanMessage result={data} />}
		</Page>
	);
}

function ScanMessage({ result }: { result: ScanResult }) {
	switch (result.result) {
		case "added":
			return (
				<>
					<p>Added {result.entry.name}</p>
					<UndoButton scanned={result} />
				</>
			);
		case "incremented":
			return (
				<>
					<p>
						{result.entry.name}: {result.entry.qty} on the list
					</p>
					<UndoButton scanned={result} />
				</>
			);
		case "unregistered":
			return <RegisterForm tagId={result.tagId} />;
		case "location":
			return <LocationView scanned={result} />;
		case "activated":
			return (
				<p>
					Tag set up for {result.item.name}. Scan it again to add it to the
					list.
				</p>
			);
	}
}

// A location's tag: everything kept there. Tap + on whatever's run out.
function LocationView({
	scanned: { tagId, location, items },
}: {
	scanned: Extract<ScanResult, { result: "location" }>;
}) {
	if (items.length === 0)
		return (
			<p>
				Nothing kept in {location.name} yet. Pick it as an item's location in
				the Pantry.
			</p>
		);
	return (
		<Section title={location.name}>
			<List>
				{items.map((item) => (
					<LocationItem key={item.id} tagId={tagId} item={item} />
				))}
			</List>
		</Section>
	);
}

// Adding one is the same as scanning its own tag, so it shows the same
// message and Undo underneath the row.
function LocationItem({ tagId, item }: { tagId: string; item: PantryItem }) {
	const queryClient = useQueryClient();
	const { mutate, data, isPending, isError, submittedAt } = useMutation({
		mutationFn: async () => {
			const res = await client.api.scan[":tagId"].items[":itemId"].$post({
				param: { tagId, itemId: item.id },
			});
			if (!res.ok) throw new Error(`Adding ${item.name} failed: ${res.status}`);
			return res.json();
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});
	return (
		<ListRow
			trailing={
				<Button
					variant="plain"
					icon
					aria-label={`Add ${item.name} to the list`}
					disabled={isPending}
					onClick={() => mutate()}
				>
					<PlusIcon />
				</Button>
			}
			details={
				data ? (
					// A fresh Undo for each tap, even after undoing the last one.
					<ScanMessage key={submittedAt} result={data} />
				) : (
					isError && <Alert>Couldn't add {item.name}. Try again.</Alert>
				)
			}
		>
			{item.name}
		</ListRow>
	);
}

// Registering doesn't add to the list: when writing a batch of tags you
// aren't out of anything yet. The next scan adds it.
function RegisterForm({ tagId }: { tagId: string }) {
	const [name, setName] = useState("");
	const [locationId, setLocationId] = useState("");
	const { mutate, data, isPending, error } = useMutation({
		mutationFn: async () => {
			const res = await client.api.tags[":tagId"].assign.$post({
				param: { tagId },
				// The API rejects an empty locationId, so leave it out instead.
				json: { name, locationId: locationId || undefined },
			});
			if (res.status === 409) {
				throw new Error("This tag is already registered.");
			}
			if (!res.ok) throw new Error("Couldn't save this tag.");
			return res.json();
		},
	});

	if (data)
		return <p>Saved {data.name}. Scan it again to add it to the list.</p>;

	return (
		<Form
			onSubmit={(e) => {
				e.preventDefault();
				mutate();
			}}
		>
			<p>New tag. What's this?</p>
			<Field label="Name">
				<Input
					value={name}
					onChange={(e) => setName(e.target.value)}
					required
				/>
			</Field>
			<List>
				<LocationSelect
					value={locationId}
					onChange={(e) => setLocationId(e.target.value)}
				/>
			</List>
			<Button type="submit" variant="primary" disabled={isPending}>
				Save
			</Button>
			{error && <Alert>{error.message}</Alert>}
		</Form>
	);
}

type ScannedResult = Extract<ScanResult, { result: "added" | "incremented" }>;

// Takes an add back off the list: removes a new entry, or puts the quantity
// back. Shared with the pantry's "Add to list".
export function useUndoAdd() {
	const queryClient = useQueryClient();
	return useMutation({
		// ponytail: undo sets qty absolutely, so a scan by someone else in between
		// is lost, and the "scanned" event stays in the log. Add a server-side
		// undo (with an "unscanned" event) when Phase 5 reads stats from events.
		mutationFn: async (added: ScannedResult) => {
			const param = { entryId: added.entry.id };
			const res =
				added.result === "added"
					? await client.api.shopping.entries[":entryId"].$delete({ param })
					: await client.api.shopping.entries[":entryId"].$patch({
							param,
							json: { qty: added.entry.qty - 1 },
						});
			if (!res.ok) throw new Error(`Undo failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});
}

function UndoButton({ scanned }: { scanned: ScannedResult }) {
	const { mutate, isPending, isSuccess, isError } = useUndoAdd();

	if (isSuccess) return <p>Undone.</p>;
	return (
		<>
			<Button disabled={isPending} onClick={() => mutate(scanned)}>
				Undo
			</Button>
			{isError && <Alert>Couldn't undo.</Alert>}
		</>
	);
}
