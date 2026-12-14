import { OTHER_AISLE } from "@vesta/shared";
import { Color, router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import {
	Alert,
	Pressable,
	ScrollView,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { accent } from "../../theme";
import { AISLE_ICONS, AisleIcon, Button, TextField } from "../../ui";
import { useAisles, useSaveAisles } from "../../useAisles";

// One aisle: rename it, pick its icon, or delete it (what's in it shows under
// Other, which can't go). Every change saves the whole list of aisles.
export default function AisleScreen() {
	const { id } = useLocalSearchParams<{ id: string }>();
	const { aisles } = useAisles();
	const save = useSaveAisles();
	const aisle = aisles.find((a) => a.id === id);
	const [name, setName] = useState(aisle?.name ?? "");
	if (!aisle) return null;
	const icon = aisle.icon ?? aisle.id;
	const change = (fields: { name?: string; icon?: string }) =>
		save.mutate(
			aisles.map((a) => (a.id === aisle.id ? { ...a, ...fields } : a)),
		);

	return (
		<ScrollView
			contentContainerStyle={styles.sheet}
			keyboardShouldPersistTaps="handled"
		>
			<View style={styles.title}>
				<AisleIcon icon={icon} size={48} />
				<Text style={styles.name}>{aisle.name}</Text>
			</View>
			<TextField
				value={name}
				onChangeText={setName}
				placeholder="Name"
				onDone={() => {
					const next = name.trim();
					if (next && next !== aisle.name) change({ name: next });
				}}
			/>
			<Text style={styles.header}>Icon</Text>
			<View style={styles.icons}>
				{AISLE_ICONS.map((option) => (
					<Pressable
						key={option}
						accessibilityRole="button"
						accessibilityLabel={option}
						accessibilityState={{ selected: option === icon }}
						disabled={save.isPending}
						onPress={() => change({ icon: option })}
						style={[styles.icon, option === icon && styles.chosen]}
					>
						<AisleIcon icon={option} size={44} />
					</Pressable>
				))}
			</View>
			{save.isError && (
				<Text style={styles.error}>Couldn't save that. Try again.</Text>
			)}
			{aisle.id !== OTHER_AISLE && (
				<Button
					label="Delete aisle"
					destructive
					disabled={save.isPending}
					onPress={() =>
						Alert.alert(
							`Delete ${aisle.name}?`,
							"Anything in it moves to Other.",
							[
								{ text: "Cancel", style: "cancel" },
								{
									text: "Delete",
									style: "destructive",
									onPress: () => {
										save.mutate(aisles.filter((a) => a.id !== aisle.id));
										router.back();
									},
								},
							],
						)
					}
				/>
			)}
		</ScrollView>
	);
}

const styles = StyleSheet.create({
	sheet: { padding: 20, paddingTop: 28, gap: 16 },
	title: { flexDirection: "row", alignItems: "center", gap: 14 },
	name: { flex: 1, fontSize: 28, fontWeight: "bold", color: Color.ios.label },
	header: {
		marginLeft: 4,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	icons: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
	icon: {
		padding: 3,
		borderRadius: 16,
		borderWidth: 2,
		borderColor: "transparent",
	},
	chosen: { borderColor: accent },
	error: { marginLeft: 4, fontSize: 15, color: Color.ios.systemRed },
});
