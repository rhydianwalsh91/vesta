import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PantryItemInput } from "@vesta/shared";
import { useRef, useState } from "react";
import { Link } from "react-router";
import styles from "./AddForm.module.css";
import { client } from "./api";
import { LocationSelect } from "./LocationSelect";
import { TagUrl } from "./pages/TagUrl";
import { Alert, Button, Field, Form, Input, List, ScanIcon } from "./ui";

export type AddTarget = "shopping" | "pantry" | "tag";

const TARGETS: [AddTarget, string][] = [
	["shopping", "Shopping"],
	["pantry", "Pantry"],
	["tag", "New tag"],
];

// What the Add sheet shows: pick what to add, then type. The sheet stays open
// after each add, so you can put in a batch in one go.
export function AddForm({
	target,
	onTarget,
	onClose,
}: {
	target: AddTarget;
	onTarget: (target: AddTarget) => void;
	onClose: () => void;
}) {
	return (
		<>
			<div className={styles.toggle}>
				{TARGETS.map(([value, label]) => (
					<Button
						key={value}
						variant={target === value ? "primary" : "secondary"}
						aria-pressed={target === value}
						onClick={() => onTarget(value)}
					>
						{label}
					</Button>
				))}
			</div>
			{target === "shopping" && <ShoppingForm />}
			{target === "pantry" && <PantryForm />}
			{target === "tag" && <NewTag />}
			{/* Scanning lives here now, not in the tab bar. */}
			<Link className={styles.scan} to="/scan" onClick={onClose}>
				<ScanIcon aria-hidden />
				Scan a barcode
			</Link>
		</>
	);
}

// Clears as soon as you submit, so you can type the next item while this one
// saves. If it fails, the text comes back so you can try again.
function ShoppingForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const { mutate, isError, isSuccess, variables } = useMutation({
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
					// Not a name or address: stops iOS offering to AutoFill a contact.
					autoComplete="off"
					value={name}
					onChange={(e) => setName(e.target.value)}
					required
					maxLength={100}
				/>
				<Button type="submit" variant="primary">
					Add
				</Button>
			</Form>
			{isSuccess && <p role="status">Added {variables} to the list.</p>}
			{isError && <Alert>Couldn't add that. Try again.</Alert>}
		</>
	);
}

// Like the shopping one, but the location stays after each add, since a batch
// is often one cupboard. No tag: add one from the item's sheet if it needs it.
function PantryForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const [locationId, setLocationId] = useState("");
	const nameInput = useRef<HTMLInputElement>(null);
	const { mutate, isError, isSuccess, variables } = useMutation({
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
					// The API rejects an empty locationId, so leave it out instead.
					mutate({ name, locationId: locationId || undefined });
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
						autoComplete="off"
						required
					/>
				</Field>
				<List>
					<LocationSelect
						value={locationId}
						onChange={(e) => setLocationId(e.target.value)}
					/>
				</List>
				<Button type="submit" variant="primary">
					Add
				</Button>
			</Form>
			{isSuccess && <p role="status">Added {variables.name} to the pantry.</p>}
			{isError && <Alert>Couldn't add that. Try again.</Alert>}
		</>
	);
}

// A blank tag for a sticker you write now and name later: its first scan asks
// what it's on. (For an item already in the pantry, use "Add tag" on its sheet.)
function NewTag() {
	const {
		mutate,
		data: url,
		isPending,
		isError,
	} = useMutation({
		mutationFn: async () => {
			const res = await client.api.tags.$post();
			if (!res.ok) throw new Error(`POST /api/tags failed: ${res.status}`);
			return (await res.json()).url;
		},
	});

	return (
		<>
			{/* key: a new tag starts with a fresh Copy button. */}
			{url && (
				<TagUrl key={url} url={url}>
					Tap the sticker afterwards to say what it's on.
				</TagUrl>
			)}
			<Button
				variant={url ? "secondary" : "primary"}
				disabled={isPending}
				onClick={() => mutate()}
			>
				{url ? "Another tag" : "Create tag"}
			</Button>
			{isError && <Alert>Couldn't create a tag.</Alert>}
		</>
	);
}
