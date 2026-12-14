import { Host, Picker, Text as SwiftUIText } from "@expo/ui/swift-ui";
import { pickerStyle, tag } from "@expo/ui/swift-ui/modifiers";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Color, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { client } from "../api";
import { locationsQuery, pantryQuery, shoppingQuery } from "../queries";
import { accent } from "../theme";
import { Button, Chip, FormCard, MenuRow, Surface } from "../ui";

const TARGETS = { shopping: "Shopping", pantry: "Pantry", tag: "New tag" };
type Target = keyof typeof TARGETS;

// The Add sheet: pick what to add, then type. It stays open after each add,
// so you can put in a batch in one go. Opened by the + on Pantry and Shopping
// (?target=pantry|shopping), and by Add to pantry on a one-off (&name=…).
export default function AddScreen() {
	const params = useLocalSearchParams<{ target?: string; name?: string }>();
	const [target, setTarget] = useState<Target>(
		params.target === "pantry" || params.target === "tag"
			? params.target
			: "shopping",
	);

	return (
		<View style={styles.sheet}>
			<Host matchContents={{ vertical: true }}>
				<Picker
					selection={target}
					onSelectionChange={setTarget}
					modifiers={[pickerStyle("segmented")]}
				>
					{(Object.keys(TARGETS) as Target[]).map((value) => (
						<SwiftUIText key={value} modifiers={[tag(value)]}>
							{TARGETS[value]}
						</SwiftUIText>
					))}
				</Picker>
			</Host>
			{target === "shopping" && <ShoppingForm />}
			{target === "pantry" && <PantryForm startName={params.name} />}
			{target === "tag" && <NewTag />}
		</View>
	);
}

// A text field with its round send button inside, like Messages. Return adds
// too, and the keyboard stays up for the next one.
function AddField({
	value,
	onChangeText,
	onAdd,
	placeholder,
}: {
	value: string;
	onChangeText: (text: string) => void;
	onAdd: () => void;
	placeholder: string;
}) {
	const empty = !value.trim();
	return (
		<Surface style={styles.field}>
			<TextInput
				style={styles.input}
				value={value}
				onChangeText={onChangeText}
				placeholder={placeholder}
				placeholderTextColor={Color.ios.placeholderText}
				autoFocus
				maxLength={100}
				returnKeyType="done"
				submitBehavior="submit"
				onSubmitEditing={() => !empty && onAdd()}
			/>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel="Add"
				disabled={empty}
				hitSlop={8}
				onPress={onAdd}
			>
				<SymbolView
					name="arrow.up.circle.fill"
					tintColor={empty ? Color.ios.tertiaryLabel : accent}
					size={30}
				/>
			</Pressable>
		</Surface>
	);
}

// The field clears as soon as you add, so you can type the next item while
// this one saves; if it fails, the text comes back. Under it: things from the
// pantry that aren't on the list, one tap to add, low and out ones first.
// Anything typed that isn't in the pantry is a one-off, and the hint says so.
function ShoppingForm() {
	const queryClient = useQueryClient();
	const [name, setName] = useState("");
	const { data: items } = useQuery(pantryQuery);
	const { data: entries } = useQuery(shoppingQuery);
	const { mutate, isError, isSuccess, variables } = useMutation({
		mutationFn: async (name: string) => {
			const res = await client.api.shopping.entries.$post({ json: { name } });
			if (!res.ok) throw new Error(`Adding to the list failed: ${res.status}`);
		},
		onError: (_error, failedName) => setName(failedName),
		onSuccess: () => queryClient.invalidateQueries(shoppingQuery),
	});
	const add = (what: string) => {
		Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		mutate(what.trim());
		setName("");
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
		.sort(
			(a, b) =>
				Number(a.status === "in") - Number(b.status === "in") ||
				a.name.localeCompare(b.name),
		)
		.slice(0, 3);

	return (
		<>
			<AddField
				value={name}
				onChangeText={setName}
				onAdd={() => add(name)}
				placeholder="Add an item"
			/>
			<Text style={styles.hint}>
				{typed
					? match
						? `Adds ${match.name} from the pantry`
						: `Adds “${typed}” as a one-off`
					: suggestions.length > 0
						? "Or tap something from the pantry"
						: "Type what you need"}
			</Text>
			{/* Always there, even empty, so the sheet keeps its height as you type. */}
			<View style={styles.chips}>
				{suggestions.map((item) => (
					<Chip
						key={item.id}
						icon="plus"
						label={item.name}
						onPress={() => add(item.name)}
					/>
				))}
			</View>
			{isSuccess && (
				<Text style={styles.status}>Added {variables} to the list</Text>
			)}
			{isError && (
				<Text style={styles.error}>Couldn't add that. Try again.</Text>
			)}
		</>
	);
}

// Like the shopping one, but the location stays after each add, since a batch
// is often one cupboard. startName: already typed in (a one-off from the list,
// to keep in from now on).
function PantryForm({ startName = "" }: { startName?: string }) {
	const queryClient = useQueryClient();
	const [name, setName] = useState(startName);
	const [locationId, setLocationId] = useState("");
	const { data: locations = [] } = useQuery(locationsQuery);
	const { mutate, isError, isSuccess, variables } = useMutation({
		mutationFn: async (json: { name: string; locationId?: string }) => {
			const res = await client.api.pantry.$post({ json });
			if (!res.ok)
				throw new Error(`Adding to the pantry failed: ${res.status}`);
		},
		onError: (_error, failed) => setName(failed.name),
		// The list too: a one-off on it becomes a pantry thing.
		onSuccess: () =>
			Promise.all([
				queryClient.invalidateQueries(pantryQuery),
				queryClient.invalidateQueries(shoppingQuery),
			]),
	});
	const add = () => {
		Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		// The API rejects an empty locationId, so leave it out instead.
		mutate({ name: name.trim(), locationId: locationId || undefined });
		setName("");
	};

	return (
		<>
			<AddField
				value={name}
				onChangeText={setName}
				onAdd={add}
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
			{isSuccess && (
				<Text style={styles.status}>Added {variables.name} to the pantry</Text>
			)}
			{isError && (
				<Text style={styles.error}>Couldn't add that. Try again.</Text>
			)}
		</>
	);
}

// A blank tag for a sticker you write now and name later: its first scan asks
// what it's on. (For something already in the pantry, use Tag on its sheet.)
// ponytail: copied for NFC Tools until Phase 8 writes the sticker itself.
function NewTag() {
	const {
		mutate,
		data: url,
		isPending,
		isError,
	} = useMutation({
		mutationFn: async () => {
			const res = await client.api.tags.$post();
			if (!res.ok) throw new Error(`Creating a tag failed: ${res.status}`);
			return (await res.json()).url;
		},
		onSuccess: async (url) => {
			await Clipboard.setStringAsync(url);
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
		},
	});

	return (
		<>
			{url && (
				<Surface style={styles.tagCard}>
					<Text selectable style={styles.tagUrl}>
						{url}
					</Text>
					<Text style={styles.hint}>
						Copied. In NFC Tools: Write, Add a record, URL, paste it, then Write
						and hold the sticker to your phone. Tap the sticker afterwards to
						say what it's on.
					</Text>
				</Surface>
			)}
			<Button
				label={url ? "Another tag" : "Create tag"}
				primary={!url}
				disabled={isPending}
				onPress={() => mutate()}
			/>
			{isError && <Text style={styles.error}>Couldn't create a tag.</Text>}
		</>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	field: {
		flexDirection: "row",
		alignItems: "center",
		gap: 8,
		paddingLeft: 16,
		paddingRight: 8,
		minHeight: 50,
		borderRadius: 25,
	},
	input: { flex: 1, fontSize: 17, color: Color.ios.label },
	hint: { marginLeft: 4, fontSize: 13, color: Color.ios.secondaryLabel },
	chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, minHeight: 34 },
	status: { marginLeft: 4, fontSize: 15, color: accent },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	tagCard: {
		gap: 8,
		padding: 16,
		borderRadius: 16,
		borderCurve: "continuous",
	},
	tagUrl: { fontSize: 15, fontWeight: "600", color: Color.ios.label },
});
