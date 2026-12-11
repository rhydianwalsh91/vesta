import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { ScanResult } from "@vesta/shared";
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router";
import { client } from "../api";
import { Alert, Button, Field, Form, Input, Page } from "../ui";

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
			<Link to="/shopping">View list</Link>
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
		case "activated":
			return (
				<p>
					Tag set up for {result.item.name}. Scan it again to add it to the
					list.
				</p>
			);
	}
}

// Registering doesn't add to the list: when writing a batch of tags you
// aren't out of anything yet. The next scan adds it.
function RegisterForm({ tagId }: { tagId: string }) {
	const [name, setName] = useState("");
	const [location, setLocation] = useState("");
	const { mutate, data, isPending, error } = useMutation({
		mutationFn: async () => {
			const res = await client.api.tags[":tagId"].assign.$post({
				param: { tagId },
				// The API rejects an empty location, so leave it out instead.
				json: { name, location: location.trim() || undefined },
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
			<Field label="Location (optional)">
				<Input
					value={location}
					onChange={(e) => setLocation(e.target.value)}
					placeholder="e.g. cupboard"
				/>
			</Field>
			<Button type="submit" variant="primary" disabled={isPending}>
				Save
			</Button>
			{error && <Alert>{error.message}</Alert>}
		</Form>
	);
}

type ScannedResult = Extract<ScanResult, { result: "added" | "incremented" }>;

function UndoButton({ scanned }: { scanned: ScannedResult }) {
	const queryClient = useQueryClient();
	const { mutate, isPending, isSuccess, isError } = useMutation({
		// ponytail: undo sets qty absolutely, so a scan by someone else in between
		// is lost, and the "scanned" event stays in the log. Add a server-side
		// undo (with an "unscanned" event) when Phase 5 reads stats from events.
		mutationFn: async () => {
			const param = { entryId: scanned.entry.id };
			const res =
				scanned.result === "added"
					? await client.api.shopping.entries[":entryId"].$delete({ param })
					: await client.api.shopping.entries[":entryId"].$patch({
							param,
							json: { qty: scanned.entry.qty - 1 },
						});
			if (!res.ok) throw new Error(`Undo failed: ${res.status}`);
		},
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["shopping"] }),
	});

	if (isSuccess) return <p>Undone.</p>;
	return (
		<>
			<Button disabled={isPending} onClick={() => mutate()}>
				Undo
			</Button>
			{isError && <Alert>Couldn't undo.</Alert>}
		</>
	);
}
