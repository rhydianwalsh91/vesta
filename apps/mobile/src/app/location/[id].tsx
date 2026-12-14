import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { tagUrl } from "@vesta/shared";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Color, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import { client } from "../../api";
import { locationsQuery, pantryQuery } from "../../queries";
import { Button, TextField } from "../../ui";

// One location: rename it, copy its tag for a sticker, or delete it.
export default function LocationScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const queryClient = useQueryClient();
	const { data: locations = [] } = useQuery(locationsQuery);
	const location = locations.find((l) => l.id === id);
	const [name, setName] = useState(location?.name ?? "");
	const [copied, setCopied] = useState(false);
	// Renaming or deleting changes what the pantry shows too.
	const change = useMutation({
		mutationFn: async (
			send: () => Promise<{ ok: boolean; status: number }>,
		) => {
			const res = await send();
			if (res.status === 409)
				throw new Error("There's already a location called that.");
			if (!res.ok) throw new Error("Couldn't save that. Try again.");
		},
		onSettled: () =>
			Promise.all([
				queryClient.invalidateQueries(locationsQuery),
				queryClient.invalidateQueries(pantryQuery),
			]),
	});
	if (!location) return null;
	const param = { param: { locationId: location.id } };

	return (
		<View style={styles.sheet}>
			<Text style={styles.name}>{location.name}</Text>
			<TextField
				value={name}
				onChangeText={setName}
				placeholder="Name"
				onDone={() => {
					const next = name.trim();
					if (next && next !== location.name)
						change.mutate(() =>
							client.api.locations[":locationId"].$patch({
								...param,
								json: { name: next },
							}),
						);
				}}
			/>
			{change.error && <Text style={styles.error}>{change.error.message}</Text>}
			{/* ponytail: copied for NFC Tools until Phase 8 writes the sticker itself. */}
			{location.tagId && (
				<>
					<Button
						label={copied ? "Copied" : "Copy its tag link"}
						primary
						onPress={async () => {
							if (!location.tagId) return;
							await Clipboard.setStringAsync(tagUrl(location.tagId));
							Haptics.notificationAsync(
								Haptics.NotificationFeedbackType.Success,
							);
							setCopied(true);
						}}
					/>
					<Text style={styles.note}>
						Write it to a sticker with NFC Tools and stick it on {location.name}
						: scanning it lists what's kept there.
					</Text>
				</>
			)}
			<Button
				label="Delete location"
				destructive
				disabled={change.isPending}
				onPress={() =>
					Alert.alert(
						`Delete ${location.name}?`,
						"Its items will have no location, and its tag will ask what it is next time you scan it.",
						[
							{ text: "Cancel", style: "cancel" },
							{
								text: "Delete",
								style: "destructive",
								onPress: () => {
									change.mutate(() =>
										client.api.locations[":locationId"].$delete(param),
									);
									router.back();
								},
							},
						],
					)
				}
			/>
		</View>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	name: { fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	note: { marginLeft: 4, fontSize: 13, color: Color.ios.secondaryLabel },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
});
