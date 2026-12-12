import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BarcodeScan } from "@vesta/shared";
import { lazy, Suspense, useState } from "react";
import { Navigate, useNavigate } from "react-router";
import { client } from "../api";
import { LocationSelect } from "../LocationSelect";
import { Alert, Button, Field, Form, Input, Page, Select } from "../ui";
import styles from "./BarcodePage.module.css";
import { fetchPantry } from "./PantryPage";

// Loaded on its own so the ~1 MB decoder downloads only when you scan.
const BarcodeScanner = lazy(() => import("../BarcodeScanner"));

// Scan a product's barcode. One of your items has it: straight to that item.
// The first time, say which item it is (or make one), and the barcode is
// saved, so it never needs looking up again.
export function BarcodePage() {
	const [barcode, setBarcode] = useState<string>();
	const { data, isPending, isError } = useQuery({
		queryKey: ["barcode", barcode],
		queryFn: async () => {
			const res = await client.api.barcodes[":barcode"].$get({
				param: { barcode: barcode ?? "" },
			});
			if (!res.ok)
				throw new Error(`Looking up ${barcode} failed: ${res.status}`);
			return res.json();
		},
		enabled: barcode !== undefined,
	});

	if (!barcode)
		return (
			<Page title="Scan">
				<Suspense fallback={<p>Starting the camera…</p>}>
					<BarcodeScanner onDetect={setBarcode} />
				</Suspense>
				<TypeIt onBarcode={setBarcode} />
			</Page>
		);

	if (data?.result === "known")
		return <Navigate to={`/pantry?item=${data.item.id}`} replace />;

	return (
		<Page title="Scan">
			{isPending && <p>Looking up {barcode}…</p>}
			{isError && <Alert>Couldn't look that up. Try again.</Alert>}
			{data?.result === "unknown" && <WhatIsIt scan={data} />}
			<Button onClick={() => setBarcode(undefined)}>Scan another</Button>
		</Page>
	);
}

// For when the camera can't read it (or can't start): the digits under the bars.
function TypeIt({ onBarcode }: { onBarcode: (barcode: string) => void }) {
	const [digits, setDigits] = useState("");
	return (
		<Form
			inline
			onSubmit={(e) => {
				e.preventDefault();
				onBarcode(digits);
			}}
		>
			<Input
				aria-label="Barcode number"
				placeholder="Or type the number"
				inputMode="numeric"
				pattern="\d{8,14}"
				title="The 8 to 14 digits under the barcode"
				value={digits}
				onChange={(e) => setDigits(e.target.value.trim())}
				required
			/>
			<Button type="submit" variant="primary">
				Look up
			</Button>
		</Form>
	);
}

// First scan of this barcode: what Open Food Facts says, then which of your
// items it is. A new item takes a generic name: "Baked beans", not the brand's.
function WhatIsIt({
	scan,
}: {
	scan: Extract<BarcodeScan, { result: "unknown" }>;
}) {
	const { product } = scan;
	const queryClient = useQueryClient();
	const navigate = useNavigate();
	const { data: items } = useQuery({
		queryKey: ["pantry"],
		queryFn: fetchPantry,
	});
	// "" means a new item.
	const [itemId, setItemId] = useState(scan.suggestedItemId ?? "");
	const [name, setName] = useState(scan.suggestedName);
	const [locationId, setLocationId] = useState("");
	const save = useMutation({
		mutationFn: async () => {
			const res = await client.api.barcodes[":barcode"].$post({
				param: { barcode: scan.barcode },
				json: itemId
					? { itemId }
					: { name, locationId: locationId || undefined },
			});
			if (!res.ok) throw new Error(`Saving the barcode failed: ${res.status}`);
			return res.json();
		},
		onSuccess: async (item) => {
			await queryClient.invalidateQueries({ queryKey: ["pantry"] });
			navigate(`/pantry?item=${item.id}`, { replace: true });
		},
	});

	return (
		<>
			{product ? (
				<div className={styles.product}>
					{product.imageUrl && <img src={product.imageUrl} alt="" />}
					<p>
						<strong>{product.name ?? product.genericName}</strong>
						{product.brand && <span>{product.brand}</span>}
					</p>
				</div>
			) : (
				<p>No barcode database knows {scan.barcode}. What is it?</p>
			)}
			<Form
				onSubmit={(e) => {
					e.preventDefault();
					save.mutate();
				}}
			>
				<Field label="Which of your items is it?">
					<Select value={itemId} onChange={(e) => setItemId(e.target.value)}>
						<option value="">Something new</option>
						{items?.map((item) => (
							<option key={item.id} value={item.id}>
								{item.name}
							</option>
						))}
					</Select>
				</Field>
				{!itemId && (
					<>
						<Field label="Name it what you'd write on a list">
							<Input
								value={name}
								onChange={(e) => setName(e.target.value)}
								placeholder="e.g. Baked beans"
								required
							/>
						</Field>
						<Field label="Where it's kept">
							<LocationSelect
								value={locationId}
								onChange={(e) => setLocationId(e.target.value)}
							/>
						</Field>
					</>
				)}
				<Button type="submit" variant="primary" disabled={save.isPending}>
					Save
				</Button>
				{save.isError && <Alert>Couldn't save that. Try again.</Alert>}
			</Form>
			{/* Their data's licence (ODbL) asks for credit wherever it's shown. */}
			{product && (
				<p className={styles.credit}>
					Product details from{" "}
					<a href="https://world.openfoodfacts.org">Open Food Facts</a>
				</p>
			)}
		</>
	);
}
