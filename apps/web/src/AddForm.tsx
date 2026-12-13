import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PantryItemInput } from "@vesta/shared";
import { type ComponentProps, useRef, useState } from "react";
import { Link } from "react-router";
import styles from "./AddForm.module.css";
import { client } from "./api";
import { LocationSelect } from "./LocationSelect";
import { fetchList } from "./pages/ListPage";
import { fetchPantry } from "./pages/PantryPage";
import { TagUrl } from "./pages/TagUrl";
import {
	Alert,
	Button,
	Chip,
	ChipRow,
	Form,
	Input,
	List,
	PlusIcon,
	ScanIcon,
	SegmentedControl,
} from "./ui";

export type AddTarget = "shopping" | "pantry" | "tag";
// Opens the Add sheet on a tab, optionally with a name already typed in.
// Layout hands it to pages as their outlet context.
export type OpenAdd = (target: AddTarget, name?: string) => void;

const TARGETS: [AddTarget, string][] = [
	["shopping", "Shopping"],
	["pantry", "Pantry"],
	["tag", "New tag"],
];

// What the Add sheet shows: pick what to add, then type. The sheet stays open
// after each add, so you can put in a batch in one go.
export function AddForm({
	target,
	name,
	onTarget,
	onClose,
}: {
	target: AddTarget;
	name?: string;
	onTarget: (target: AddTarget) => void;
	onClose: () => void;
}) {
	return (
		<>
			<SegmentedControl
				label="Add to"
				value={target}
				options={TARGETS}
				onChange={onTarget}
			/>
			{target === "shopping" && <ShoppingForm />}
			{target === "pantry" && <PantryForm startName={name} />}
			{target === "tag" && <NewTag />}
			{/* Scanning lives here now, not in the tab bar. */}
			<Link className={styles.scan} to="/scan" onClick={onClose}>
				<ScanIcon aria-hidden />
				Scan a barcode
			</Link>
		</>
	);
}

// A text field with its round + inside, like Messages' send button. Return
// adds too. The + stays grey until there's something to add.
function AddField({
	label,
	...props
}: ComponentProps<"input"> & { label: string }) {
	return (
		<span className={styles.field}>
			<Input
				aria-label={label}
				// Not a name or address: stops iOS offering to AutoFill a contact.
				autoComplete="off"
				required
				{...props}
			/>
			<Button
				type="submit"
				variant="primary"
				icon
				aria-label="Add"
				disabled={!String(props.value ?? "").trim()}
			>
				<PlusIcon />
			</Button>
		</span>
	);
}

// Clears as soon as you submit, so you can type the next item while this one
// saves. If it fails, the text comes back so you can try again. Under the
// field: things from the pantry that aren't on the list, one tap to add,
// narrowed down as you type. Low and out ones come first. Anything typed that
// isn't in the pantry is a one-off (chicken this week): it just comes off the
// list when you're done, and the hint says so before you add it.
function ShoppingForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const input = useRef<HTMLInputElement>(null);
	const { data: items } = useQuery({
		queryKey: ["pantry"],
		queryFn: fetchPantry,
	});
	const { data: entries } = useQuery({
		queryKey: ["shopping"],
		queryFn: fetchList,
	});
	const { mutate, isError, isSuccess, variables } = useMutation({
		mutationFn: async (name: string) => {
			const res = await client.api.shopping.entries.$post({ json: { name } });
			if (!res.ok) throw new Error(`POST entry failed: ${res.status}`);
		},
		onError: (_error, failedName) => setName(failedName),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});
	const add = (what: string) => {
		mutate(what);
		setName("");
		// Tapping + or a chip moves focus off the field; put it back so the
		// phone keyboard stays open for the next item.
		input.current?.focus();
	};

	const onList = new Set(
		entries?.filter((e) => !e.checked).map((e) => e.ingredientId),
	);
	const typed = name.trim();
	const words = typed.toLocaleLowerCase();
	const match = items?.find((item) => item.name.toLocaleLowerCase() === words);
	const suggestions = (items ?? [])
		.filter(
			(item) =>
				!onList.has(item.ingredientId) &&
				item.name.toLocaleLowerCase().includes(words),
		)
		.toSorted(
			(a, b) =>
				Number(a.status === "in") - Number(b.status === "in") ||
				a.name.localeCompare(b.name),
		)
		.slice(0, 3);

	return (
		<>
			<Form
				onSubmit={(e) => {
					e.preventDefault();
					add(name);
				}}
			>
				<AddField
					ref={input}
					label="Item to add"
					placeholder="Add an item"
					value={name}
					onChange={(e) => setName(e.target.value)}
					maxLength={100}
				/>
			</Form>
			{/* The hint and the chips are always there (the chips may be none),
			    so the sheet keeps its height while you type. */}
			<p className={styles.hint}>
				{typed
					? match
						? `Adds ${match.name} from the pantry`
						: `Adds “${typed}” as a one-off`
					: suggestions.length > 0
						? "Or tap something from the pantry"
						: "Type what you need"}
			</p>
			<ChipRow label="From the pantry" fit>
				{suggestions.map((item) => (
					<Chip
						key={item.id}
						// Keep the keyboard up: the field keeps focus.
						onMouseDown={(e) => e.preventDefault()}
						onClick={() => add(item.name)}
					>
						<PlusIcon aria-hidden />
						{item.name}
					</Chip>
				))}
			</ChipRow>
			{isSuccess && (
				<p role="status" className={styles.status}>
					Added {variables} to the list
				</p>
			)}
			{isError && <Alert>Couldn't add that. Try again.</Alert>}
		</>
	);
}

// Like the shopping one, but the location stays after each add, since a batch
// is often one cupboard. No tag: add one from the item's sheet if it needs it.
// startName: already typed in (a one-off from the list, to keep from now on).
function PantryForm({ startName = "" }: { startName?: string }) {
	const queryClient = useQueryClient();
	const [name, setName] = useState(startName);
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
				<AddField
					ref={nameInput}
					label="Name"
					placeholder="e.g. Olive oil"
					value={name}
					onChange={(e) => setName(e.target.value)}
				/>
				<List>
					<LocationSelect
						value={locationId}
						onChange={(e) => setLocationId(e.target.value)}
					/>
				</List>
			</Form>
			{isSuccess && (
				<p role="status" className={styles.status}>
					Added {variables.name} to the pantry
				</p>
			)}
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
