import { Host, Picker, Text as SwiftUIText } from "@expo/ui/swift-ui";
import { pickerStyle, tag, tint } from "@expo/ui/swift-ui/modifiers";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	PantryEntry,
	PantryStatus,
	UpdatePantryItemInput,
} from "@vesta/shared";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Image } from "expo-image";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { Color, router, useLocalSearchParams } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import {
	ActionSheetIOS,
	ActivityIndicator,
	Alert,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { AisleIcon } from "../../AisleIcon";
import { client } from "../../api";
import { locationsQuery, pantryQuery, shoppingQuery } from "../../queries";
import { accent, card, onAccent } from "../../theme";
import { useAisles } from "../../useAisles";
import { useItemActions } from "../../useItemActions";

const LEFT: Record<PantryStatus, string> = {
	in: "Plenty",
	low: "Low",
	out: "Out",
};
// Regular things go on the list when they're low, occasional ones only when out.
const USE = { regular: "Regularly", occasional: "Now and then" };
type Use = keyof typeof USE;

// Phone photos are several MB. Shrink to 1024px on the long side, as a JPEG
// (~150 KB), before it leaves the phone.
async function shrink({ uri, width, height }: ImagePicker.ImagePickerAsset) {
	const size =
		width >= height
			? { width: Math.min(width, 1024) }
			: { height: Math.min(height, 1024) };
	const image = await ImageManipulator.manipulate(uri)
		.resize(size)
		.renderAsync();
	const { uri: small } = await image.saveAsync({
		format: SaveFormat.JPEG,
		compress: 0.8,
	});
	// fetch can read a file on the phone, which gives the upload its body.
	return (await fetch(small)).blob();
}

// One pantry item, in a sheet over the pantry. It reads the pantry's cache, so
// it opens instantly and shows each change as soon as the pantry reloads.
export default function ItemScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { data: items, isPending } = useQuery(pantryQuery);
	const item = items?.find((i) => i.id === id);

	if (!item) {
		return isPending ? (
			<ActivityIndicator style={styles.gone} />
		) : (
			<Text style={styles.gone}>This isn't in the pantry any more.</Text>
		);
	}
	return <ItemDetails item={item} />;
}

function ItemDetails({ item }: { item: PantryEntry }) {
	const queryClient = useQueryClient();
	const { aisles, iconOf, nameOf } = useAisles();
	const { data: locations = [] } = useQuery(locationsQuery);
	const { shop, undo, del, remove } = useItemActions(item);
	// Every change goes through this; each call hands it the request to send.
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (!res.ok) throw new Error(`Saving ${item.name} failed: ${res.status}`);
		},
		// Settled, not success: a failed save reloads too, undoing what the sheet
		// showed. The list too, as low or out can add the item to it.
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries(pantryQuery),
				queryClient.invalidateQueries(shoppingQuery),
			]),
	});
	// Shows a change at once on the items it touches, then sends it.
	const save = (
		touches: (i: PantryEntry) => boolean,
		shown: Partial<PantryEntry>,
		send: () => Promise<{ ok: boolean; status: number }>,
	) => {
		queryClient.setQueryData(pantryQuery.queryKey, (items) =>
			items?.map((i) => (touches(i) ? { ...i, ...shown } : i)),
		);
		change.mutate(send);
	};
	const patch = (
		json: UpdatePantryItemInput,
		shown: Partial<PantryEntry> = json,
	) =>
		save(
			(i) => i.id === item.id,
			shown,
			() =>
				client.api.pantry[":itemId"].$patch({
					param: { itemId: item.id },
					json,
				}),
		);
	// "" is No location.
	const setLocation = (locationId: string) =>
		patch(
			{ locationId },
			{
				locationId: locationId || undefined,
				locationName: locations.find((l) => l.id === locationId)?.name,
			},
		);
	// The aisle belongs to the ingredient, so every item of it moves (and its
	// shopping list entry).
	const setAisle = (category: string) =>
		save(
			(i) => i.ingredientId === item.ingredientId,
			{ category },
			() =>
				client.api.ingredients[":ingredientId"].$patch({
					param: { ingredientId: item.ingredientId },
					json: { category },
				}),
		);
	const regular = item.regular !== false;
	// Most items don't need their own sticker (their location's tag lists them),
	// so a tag is only made when you ask. Asking again before it's on a sticker
	// gives the same one. ponytail: copied for NFC Tools until Phase 8 writes it.
	const addTag = useMutation({
		mutationFn: async () => {
			const res = await client.api.pantry[":itemId"].tag.$post({
				param: { itemId: item.id },
			});
			if (!res.ok) throw new Error(`Adding a tag failed: ${res.status}`);
			return (await res.json()).url;
		},
		onSuccess: async (url) => {
			await Clipboard.setStringAsync(url);
			Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
			return queryClient.invalidateQueries(pantryQuery);
		},
	});
	const photo = client.api.pantry[":itemId"].photo;

	// iOS's action sheet: camera or library. The new photo shows once it's saved.
	const pickPhoto = () =>
		ActionSheetIOS.showActionSheetWithOptions(
			{
				options: ["Take photo", "Choose from library", "Cancel"],
				cancelButtonIndex: 2,
			},
			async (choice) => {
				if (choice === 2) return;
				const camera = choice === 0;
				if (
					camera &&
					!(await ImagePicker.requestCameraPermissionsAsync()).granted
				) {
					Alert.alert("No camera access", "Allow the camera in Settings.");
					return;
				}
				const pick = camera
					? ImagePicker.launchCameraAsync
					: ImagePicker.launchImageLibraryAsync;
				const result = await pick({ mediaTypes: ["images"] });
				const asset = result.assets?.[0];
				if (result.canceled || !asset) return;
				change.mutate(async () =>
					photo.$put(
						{
							param: { itemId: item.id },
							header: { "content-type": "image/jpeg" },
						},
						{ init: { body: await shrink(asset) } },
					),
				);
			},
		);

	return (
		<ScrollView contentContainerStyle={styles.sheet}>
			<View style={styles.title}>
				<AisleIcon icon={iconOf(item.category)} size={48} />
				<View style={styles.titleText}>
					<Text style={styles.name}>{item.name}</Text>
					<Text style={styles.sub}>
						{item.locationName ?? "No location"} · {nameOf(item.category)}
					</Text>
				</View>
			</View>

			{/* Adding to the list comes first: it's where a scanned barcode lands.
			    Straight after adding, the tile becomes Undo. */}
			<View style={styles.tiles}>
				{shop.data ? (
					<Tile
						icon="arrow.uturn.backward"
						label="Undo"
						disabled={undo.isPending}
						onPress={() => undo.mutate()}
					/>
				) : (
					<Tile
						icon="cart.badge.plus"
						label="Add to list"
						primary
						disabled={shop.isPending}
						onPress={() => {
							Haptics.notificationAsync(
								Haptics.NotificationFeedbackType.Success,
							);
							shop.mutate();
						}}
					/>
				)}
				<Tile
					icon="camera"
					label="Photo"
					disabled={change.isPending}
					onPress={pickPhoto}
				/>
				<Tile
					icon="tag"
					label="Tag"
					disabled={addTag.isPending}
					onPress={() => addTag.mutate()}
				/>
			</View>
			{addTag.data && (
				<View style={styles.tagCard}>
					<Text selectable style={styles.tagUrl}>
						{addTag.data}
					</Text>
					<Text style={styles.footnote}>
						Copied. In NFC Tools: Write, Add a record, URL, paste it, then Write
						and hold the sticker to your phone. Then scan the sticker to finish
						setting it up.
					</Text>
				</View>
			)}
			{shop.data && (
				<Text style={styles.footnote}>
					{shop.data.result === "added"
						? "Added to the shopping list."
						: `${shop.data.entry.qty} on the shopping list.`}
				</Text>
			)}

			<View style={styles.section}>
				<Text style={styles.header}>How much is left</Text>
				<Host matchContents={{ vertical: true }}>
					<Picker
						selection={item.status}
						onSelectionChange={(status) => patch({ status })}
						modifiers={[pickerStyle("segmented")]}
					>
						{(Object.keys(LEFT) as PantryStatus[]).map((value) => (
							<SwiftUIText key={value} modifiers={[tag(value)]}>
								{LEFT[value]}
							</SwiftUIText>
						))}
					</Picker>
				</Host>
			</View>

			<View style={styles.section}>
				<Text style={styles.header}>How often you use it</Text>
				<Host matchContents={{ vertical: true }}>
					<Picker
						selection={regular ? "regular" : "occasional"}
						onSelectionChange={(use: Use) =>
							patch({ regular: use === "regular" })
						}
						modifiers={[pickerStyle("segmented")]}
					>
						{(Object.keys(USE) as Use[]).map((value) => (
							<SwiftUIText key={value} modifiers={[tag(value)]}>
								{USE[value]}
							</SwiftUIText>
						))}
					</Picker>
				</Host>
				<Text style={styles.footnote}>
					{regular
						? "Goes on the shopping list when it's low."
						: "Goes on the shopping list only when it's out."}
				</Text>
			</View>

			<View style={styles.card}>
				<View style={styles.row}>
					<Text style={styles.rowLabel}>Where it's kept</Text>
					<Host matchContents alignment="trailing">
						<Picker
							selection={item.locationId ?? ""}
							onSelectionChange={setLocation}
							modifiers={[pickerStyle("menu"), tint(accent)]}
						>
							<SwiftUIText modifiers={[tag("")]}>No location</SwiftUIText>
							{locations.map((location) => (
								<SwiftUIText key={location.id} modifiers={[tag(location.id)]}>
									{location.name}
								</SwiftUIText>
							))}
						</Picker>
					</Host>
				</View>
				<View style={styles.line} />
				<View style={styles.row}>
					<Text style={styles.rowLabel}>Aisle</Text>
					<Host matchContents alignment="trailing">
						<Picker
							selection={item.category}
							onSelectionChange={setAisle}
							modifiers={[pickerStyle("menu"), tint(accent)]}
						>
							{aisles.map((aisle) => (
								<SwiftUIText key={aisle.id} modifiers={[tag(aisle.id)]}>
									{aisle.name}
								</SwiftUIText>
							))}
						</Picker>
					</Host>
				</View>
			</View>

			{(change.isError ||
				shop.isError ||
				undo.isError ||
				del.isError ||
				addTag.isError) && (
				<Text style={styles.error}>Couldn't do that. Try again.</Text>
			)}
			{item.photoAt && (
				<Image
					// ?v= changes with each new photo, so the old one isn't shown from cache.
					source={{
						uri: `${photo.$url({ param: { itemId: item.id } })}?v=${item.photoAt}`,
					}}
					style={styles.photo}
					contentFit="cover"
					transition={200}
					accessibilityLabel={item.name}
				/>
			)}
			<Text style={styles.footnote}>
				Added{" "}
				{new Date(item.addedAt).toLocaleDateString(undefined, {
					dateStyle: "long",
				})}
			</Text>
			{/* Closes the sheet once you've said yes; the pantry reloads without it. */}
			<Pressable
				onPress={() => remove(() => router.back())}
				style={({ pressed }) => [
					styles.card,
					styles.deleteRow,
					pressed && styles.pressed,
				]}
			>
				<Text style={styles.delete}>Delete item</Text>
			</Pressable>
		</ScrollView>
	);
}

// A big square button for the sheet's main actions.
function Tile({
	icon,
	label,
	primary,
	disabled,
	onPress,
}: {
	icon: SFSymbol;
	label: string;
	primary?: boolean;
	disabled?: boolean;
	onPress: () => void;
}) {
	return (
		<Pressable
			accessibilityRole="button"
			disabled={disabled}
			onPress={onPress}
			style={({ pressed }) => [
				styles.tile,
				primary && styles.tilePrimary,
				(pressed || disabled) && styles.pressed,
			]}
		>
			<SymbolView
				name={icon}
				tintColor={primary ? onAccent : accent}
				size={24}
			/>
			<Text style={[styles.tileText, primary && styles.tileTextPrimary]}>
				{label}
			</Text>
		</Pressable>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 24 },
	title: { flexDirection: "row", alignItems: "center", gap: 14 },
	titleText: { flex: 1 },
	name: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	sub: { fontSize: 15, color: Color.ios.secondaryLabel },
	section: { gap: 8 },
	header: {
		marginLeft: 4,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	card: {
		paddingLeft: 16,
		borderRadius: 16,
		borderCurve: "continuous",
		backgroundColor: card,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 48,
		paddingRight: 8,
	},
	rowLabel: { flex: 1, fontSize: 17, color: Color.ios.label },
	line: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: Color.ios.separator,
	},
	footnote: { marginLeft: 4, fontSize: 13, color: Color.ios.secondaryLabel },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
	tiles: { flexDirection: "row", gap: 12 },
	tile: {
		flex: 1,
		alignItems: "center",
		gap: 6,
		paddingVertical: 14,
		borderRadius: 16,
		borderCurve: "continuous",
		backgroundColor: card,
	},
	tilePrimary: { backgroundColor: accent },
	tileText: { fontSize: 15, fontWeight: "600", color: accent },
	tileTextPrimary: { color: onAccent },
	pressed: { opacity: 0.6 },
	tagCard: {
		gap: 8,
		padding: 16,
		borderRadius: 16,
		borderCurve: "continuous",
		backgroundColor: card,
	},
	tagUrl: { fontSize: 15, fontWeight: "600", color: Color.ios.label },
	photo: {
		width: "100%",
		aspectRatio: 4 / 3,
		borderRadius: 16,
		borderCurve: "continuous",
	},
	deleteRow: { minHeight: 48, justifyContent: "center" },
	delete: { fontSize: 17, color: Color.ios.systemRed },
	gone: { marginTop: 48, textAlign: "center", color: Color.ios.secondaryLabel },
});
