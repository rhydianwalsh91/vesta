import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { PantryItem, ScanResult } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import {
	ActivityIndicator,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { client } from "../../api";
import { locationsQuery, pantryQuery, shoppingQuery } from "../../queries";
import { accent } from "../../theme";
import {
	Button,
	FormCard,
	ListCard,
	MenuRow,
	rowStyles,
	TextField,
} from "../../ui";
import { type Added, useUndoAdd } from "../../useUndoAdd";

// What scanning an NFC sticker opens: the tag's URL, vesta.rwalsh.uk/t/<id>.
// The scan happens as soon as it opens. ponytail: tags open Safari until the
// app's Universal Links (Phase 8); until then, test with exp://…/--/t/<id>.
export default function TagScreen() {
	const { tagId } = useLocalSearchParams<{ tagId: string }>();
	const queryClient = useQueryClient();
	const { mutate, data, isError } = useMutation({
		mutationFn: async (tagId: string) => {
			const res = await client.api.scan[":tagId"].$post({ param: { tagId } });
			if (!res.ok) throw new Error(`Scanning failed: ${res.status}`);
			return res.json();
		},
		onSuccess: (result) => {
			if (result.result === "added" || result.result === "incremented")
				Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			return queryClient.invalidateQueries(shoppingQuery);
		},
	});
	// Once per tag: a scan adds to the list, so it mustn't run twice.
	const scanned = useRef<string>(undefined);
	useEffect(() => {
		if (!tagId || scanned.current === tagId) return;
		scanned.current = tagId;
		mutate(tagId);
	}, [tagId, mutate]);

	return (
		<ScrollView
			contentContainerStyle={styles.sheet}
			keyboardShouldPersistTaps="handled"
		>
			{isError ? (
				<Text style={styles.error}>Couldn't scan this tag.</Text>
			) : data ? (
				<Result result={data} />
			) : (
				<ActivityIndicator />
			)}
		</ScrollView>
	);
}

function Result({ result }: { result: ScanResult }) {
	switch (result.result) {
		case "added":
		case "incremented":
			return <AddedMessage added={result} />;
		case "unregistered":
			return <RegisterForm tagId={result.tagId} />;
		case "location":
			return <LocationView scanned={result} />;
		case "activated":
			return (
				<>
					<Text style={styles.title}>{result.item.name}</Text>
					<Text style={styles.note}>
						Tag set up. Scan it again to add it to the list.
					</Text>
				</>
			);
	}
}

// "Added Paprika" (or "Paprika: 2 on the list"), with Undo.
function AddedMessage({ added }: { added: Added }) {
	const undo = useUndoAdd();
	return (
		<>
			<View style={styles.added}>
				<SymbolView name="checkmark.circle.fill" tintColor={accent} size={40} />
				<Text style={styles.title}>
					{added.result === "added"
						? `Added ${added.entry.name}`
						: `${added.entry.name}: ${added.entry.qty} on the list`}
				</Text>
			</View>
			{undo.isSuccess ? (
				<Text style={styles.note}>Undone.</Text>
			) : (
				<Button
					label="Undo"
					disabled={undo.isPending}
					onPress={() => undo.mutate(added)}
				/>
			)}
			{undo.isError && <Text style={styles.error}>Couldn't undo.</Text>}
		</>
	);
}

// A location's tag: everything kept there. Tap + on whatever's run out.
function LocationView({
	scanned: { tagId, location, items },
}: {
	scanned: Extract<ScanResult, { result: "location" }>;
}) {
	return (
		<>
			<Text style={styles.title}>{location.name}</Text>
			{items.length === 0 ? (
				<Text style={styles.note}>
					Nothing kept here yet. Pick it as an item's location in the Pantry.
				</Text>
			) : (
				<View style={styles.list}>
					<ListCard inset={16}>
						{items.map((item) => (
							<LocationItem key={item.id} tagId={tagId} item={item} />
						))}
					</ListCard>
				</View>
			)}
		</>
	);
}

// Adding one is the same as scanning its own tag, so it says the same, with
// Undo, under the row.
function LocationItem({ tagId, item }: { tagId: string; item: PantryItem }) {
	const queryClient = useQueryClient();
	const undo = useUndoAdd();
	const add = useMutation({
		mutationFn: async () => {
			const res = await client.api.scan[":tagId"].items[":itemId"].$post({
				param: { tagId, itemId: item.id },
			});
			if (!res.ok) throw new Error(`Adding ${item.name} failed: ${res.status}`);
			return res.json();
		},
		onSuccess: () => {
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			undo.reset();
			return queryClient.invalidateQueries(shoppingQuery);
		},
	});
	const added =
		add.data?.result === "added" || add.data?.result === "incremented"
			? add.data
			: undefined;

	return (
		<View>
			<View style={rowStyles.row}>
				<Text style={[rowStyles.name, rowStyles.text]}>{item.name}</Text>
				<Pressable
					accessibilityRole="button"
					accessibilityLabel={`Add ${item.name} to the list`}
					disabled={add.isPending}
					hitSlop={8}
					onPress={() => add.mutate()}
				>
					<SymbolView name="plus.circle.fill" tintColor={accent} size={28} />
				</Pressable>
			</View>
			{added && !undo.isSuccess && (
				<View style={[rowStyles.status, styles.inset]}>
					<Text style={rowStyles.statusText}>
						{added.result === "added"
							? "Added to the list"
							: `${added.entry.qty} on the list`}
					</Text>
					<Pressable
						disabled={undo.isPending}
						onPress={() => undo.mutate(added)}
					>
						<Text style={styles.undo}>Undo</Text>
					</Pressable>
				</View>
			)}
			{(add.isError || undo.isError) && (
				<Text style={[rowStyles.status, rowStyles.error, styles.inset]}>
					Couldn't do that. Try again.
				</Text>
			)}
		</View>
	);
}

// A blank tag. Registering doesn't add to the list: when writing a batch of
// tags you aren't out of anything yet. The next scan adds it.
function RegisterForm({ tagId }: { tagId: string }) {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const [locationId, setLocationId] = useState("");
	const { data: locations = [] } = useQuery(locationsQuery);
	const { mutate, data, isPending, error } = useMutation({
		mutationFn: async () => {
			const res = await client.api.tags[":tagId"].assign.$post({
				param: { tagId },
				// The API rejects an empty locationId, so leave it out instead.
				json: { name: name.trim(), locationId: locationId || undefined },
			});
			if (res.status === 409) throw new Error("This tag is already set up.");
			if (!res.ok) throw new Error("Couldn't save this tag.");
			return res.json();
		},
		onSuccess: () => queryClient.invalidateQueries(pantryQuery),
	});

	if (data)
		return (
			<>
				<Text style={styles.title}>{data.name}</Text>
				<Text style={styles.note}>
					Saved. Scan it again to add it to the list.
				</Text>
			</>
		);
	return (
		<>
			<Text style={styles.title}>New tag. What's this?</Text>
			<TextField
				autoFocus
				value={name}
				onChangeText={setName}
				placeholder="e.g. Olive oil"
			/>
			<FormCard>
				<MenuRow
					label="Where it's kept"
					value={locationId}
					options={[
						["", "No location"],
						...locations.map((l): [string, string] => [l.id, l.name]),
					]}
					onChange={setLocationId}
				/>
			</FormCard>
			<Button
				label="Save"
				primary
				disabled={isPending || !name.trim()}
				onPress={() => mutate()}
			/>
			{error && <Text style={styles.error}>{error.message}</Text>}
		</>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	title: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	added: { alignItems: "center", gap: 12, paddingVertical: 12 },
	note: { marginLeft: 4, fontSize: 15, color: Color.ios.secondaryLabel },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	// ListCard has its own side margins; the sheet already has padding.
	list: { marginHorizontal: -16 },
	inset: { paddingLeft: 16 },
	undo: { fontSize: 13, fontWeight: "600", color: accent },
});
