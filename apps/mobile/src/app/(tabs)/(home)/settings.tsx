import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Color, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { client } from "../../../api";
import { locationsQuery } from "../../../queries";
import { ListCard, rowStyles, TapRow, TextField } from "../../../ui";
import { useAisles } from "../../../useAisles";

// Where Vesta is set up, for the whole household. Light and dark follow the
// phone, so there's nothing to set for those.
export default function SettingsScreen() {
	const queryClient = useQueryClient();
	const { data: locations = [] } = useQuery(locationsQuery);
	const { aisles } = useAisles();
	const [name, setName] = useState("");
	const add = useMutation({
		mutationFn: async (name: string) => {
			const res = await client.api.locations.$post({ json: { name } });
			// A taken name comes back as 409 from the API's unique index.
			if (res.status === 409)
				throw new Error("There's already a location called that.");
			if (!res.ok) throw new Error("Couldn't add that. Try again.");
		},
		onSuccess: () => {
			setName("");
			return queryClient.invalidateQueries(locationsQuery);
		},
	});

	return (
		<ScrollView
			contentInsetAdjustmentBehavior="automatic"
			contentContainerStyle={rowStyles.list}
			keyboardShouldPersistTaps="handled"
		>
			<Text style={rowStyles.header}>Locations</Text>
			{locations.length > 0 && (
				<ListCard inset={16}>
					{locations.map((location) => (
						<TapRow
							key={location.id}
							onTap={() =>
								router.push({
									pathname: "/location/[id]",
									params: { id: location.id },
								})
							}
						>
							<Text style={[rowStyles.name, rowStyles.text]}>
								{location.name}
							</Text>
							<Chevron />
						</TapRow>
					))}
				</ListCard>
			)}
			<View style={styles.add}>
				<TextField
					value={name}
					onChangeText={setName}
					placeholder="New location, e.g. Cupboard 1"
					onAdd={() => add.mutate(name.trim())}
				/>
			</View>
			{add.error && <Text style={styles.error}>{add.error.message}</Text>}
			<Text style={styles.note}>
				Each location has a tag: stick it on the cupboard, and scanning it lists
				what's inside.
			</Text>

			<Text style={rowStyles.header}>Shopping</Text>
			<ListCard inset={16}>
				<TapRow onTap={() => router.push("/aisles")}>
					<Text style={[rowStyles.name, rowStyles.text]}>Aisles</Text>
					<Text style={rowStyles.where}>{aisles.length}</Text>
					<Chevron />
				</TapRow>
			</ListCard>
			<Text style={styles.note}>
				In the order you walk round the shop: the shopping list follows it.
			</Text>
		</ScrollView>
	);
}

function Chevron() {
	return (
		<SymbolView
			name="chevron.right"
			tintColor={Color.ios.tertiaryLabel}
			size={14}
			weight="semibold"
		/>
	);
}

const styles = StyleSheet.create({
	add: { marginHorizontal: 16, marginTop: 12 },
	note: {
		marginHorizontal: 32,
		marginTop: 8,
		fontSize: 13,
		color: Color.ios.secondaryLabel,
	},
	error: {
		marginHorizontal: 32,
		marginTop: 8,
		fontSize: 15,
		color: Color.ios.systemRed,
	},
});
