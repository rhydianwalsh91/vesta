import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { PantryItemInput } from "@vesta/shared";
import { useRef, useState } from "react";
import styles from "./AddForm.module.css";
import { client } from "./api";
import { Alert, Button, Field, Form, Input } from "./ui";

export type AddTarget = "shopping" | "pantry";

// What the Add sheet shows: pick the list, then type. The sheet stays open
// after each add, so you can put in a batch in one go.
export function AddForm({
	target,
	onTarget,
}: {
	target: AddTarget;
	onTarget: (target: AddTarget) => void;
}) {
	return (
		<>
			<div className={styles.toggle}>
				<Button
					variant={target === "shopping" ? "primary" : "default"}
					aria-pressed={target === "shopping"}
					onClick={() => onTarget("shopping")}
				>
					Shopping list
				</Button>
				<Button
					variant={target === "pantry" ? "primary" : "default"}
					aria-pressed={target === "pantry"}
					onClick={() => onTarget("pantry")}
				>
					Pantry
				</Button>
			</div>
			{target === "shopping" ? <ShoppingForm /> : <PantryForm />}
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
// is often one cupboard. Each item gets an earmarked tag to write later.
function PantryForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const [location, setLocation] = useState("");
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
			{isSuccess && <p role="status">Added {variables.name} to the pantry.</p>}
			{isError && <Alert>Couldn't add that. Try again.</Alert>}
		</>
	);
}
