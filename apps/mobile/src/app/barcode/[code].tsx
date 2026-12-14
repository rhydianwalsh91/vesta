import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { BarcodeScan } from "@vesta/shared";
import { Image } from "expo-image";
import { Color, router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import {
	ActivityIndicator,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { client } from "../../api";
import { locationsQuery, pantryQuery } from "../../queries";
import { Button, FormCard, MenuRow, Surface, TextField } from "../../ui";

const openItem = (id: string) =>
	router.replace({ pathname: "/item/[id]", params: { id } });

// One scanned barcode, in a sheet over the scanner. One of your items has it:
// that item's sheet takes this one's place. The first time, "What's this?",
// and the barcode is saved, so it never needs looking up again.
export default function BarcodeScreen() {
	const { code } = useLocalSearchParams<{ code: string }>();
	const { data, isError } = useQuery({
		queryKey: ["barcode", code],
		queryFn: async () => {
			const res = await client.api.barcodes[":barcode"].$get({
				param: { barcode: code },
			});
			if (!res.ok) throw new Error(`Looking up ${code} failed: ${res.status}`);
			return res.json();
		},
	});
	useEffect(() => {
		if (data?.result === "known") openItem(data.item.id);
	}, [data]);

	if (data?.result === "unknown") return <WhatIsIt scan={data} />;
	return (
		<View style={styles.waiting}>
			{isError ? (
				<Text style={styles.error}>Couldn't look that up. Try again.</Text>
			) : (
				<>
					<ActivityIndicator />
					<Text style={styles.note}>Looking up {code}…</Text>
				</>
			)}
		</View>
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
	const { data: items = [] } = useQuery(pantryQuery);
	const { data: locations = [] } = useQuery(locationsQuery);
	// "" means something new.
	const [itemId, setItemId] = useState(scan.suggestedItemId ?? "");
	const [name, setName] = useState(scan.suggestedName);
	const [locationId, setLocationId] = useState("");
	const save = useMutation({
		mutationFn: async () => {
			const res = await client.api.barcodes[":barcode"].$post({
				param: { barcode: scan.barcode },
				json: itemId
					? { itemId }
					: { name: name.trim(), locationId: locationId || undefined },
			});
			if (!res.ok) throw new Error(`Saving the barcode failed: ${res.status}`);
			return res.json();
		},
		onSuccess: async (item) => {
			await queryClient.invalidateQueries(pantryQuery);
			openItem(item.id);
		},
	});

	return (
		<ScrollView
			contentContainerStyle={styles.sheet}
			keyboardShouldPersistTaps="handled"
		>
			<Text style={styles.title}>What's this?</Text>
			{product ? (
				<Surface style={styles.product}>
					{product.imageUrl && (
						<Image
							source={{ uri: product.imageUrl }}
							style={styles.photo}
							contentFit="contain"
						/>
					)}
					<View style={styles.productText}>
						<Text style={styles.productName}>
							{product.name ?? product.genericName}
						</Text>
						{product.brand && <Text style={styles.note}>{product.brand}</Text>}
					</View>
				</Surface>
			) : (
				<Text style={styles.note}>
					No barcode database knows {scan.barcode}. Which of your things is it?
				</Text>
			)}
			<FormCard>
				<MenuRow
					label="It's"
					value={itemId}
					options={[
						["", "Something new"],
						...items.map((i): [string, string] => [i.id, i.name]),
					]}
					onChange={setItemId}
				/>
				{!itemId && (
					<MenuRow
						label="Where it's kept"
						value={locationId}
						options={[
							["", "No location"],
							...locations.map((l): [string, string] => [l.id, l.name]),
						]}
						onChange={setLocationId}
					/>
				)}
			</FormCard>
			{!itemId && (
				<>
					<Text style={styles.note}>Name it what you'd write on a list</Text>
					<TextField
						value={name}
						onChangeText={setName}
						placeholder="e.g. Baked beans"
					/>
				</>
			)}
			<Button
				label="Save"
				primary
				disabled={save.isPending || (!itemId && !name.trim())}
				onPress={() => save.mutate()}
			/>
			{save.isError && (
				<Text style={styles.error}>Couldn't save that. Try again.</Text>
			)}
			{/* Their data's licence (ODbL) asks for credit wherever it's shown. */}
			{product && (
				<Text style={styles.credit}>Product details from Open Food Facts</Text>
			)}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	waiting: { padding: 32, alignItems: "center", gap: 12 },
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	title: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	product: {
		flexDirection: "row",
		alignItems: "center",
		gap: 14,
		padding: 12,
		borderRadius: 16,
		borderCurve: "continuous",
	},
	photo: { width: 64, height: 64, borderRadius: 8 },
	productText: { flex: 1, gap: 2 },
	productName: { fontSize: 17, fontWeight: "600", color: Color.ios.label },
	note: { marginLeft: 4, fontSize: 15, color: Color.ios.secondaryLabel },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	credit: { textAlign: "center", fontSize: 12, color: Color.ios.tertiaryLabel },
});
