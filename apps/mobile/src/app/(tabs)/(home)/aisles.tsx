import {
	Button,
	Host,
	HStack,
	Image,
	List,
	Text as SwiftUIText,
} from "@expo/ui/swift-ui";
import {
	background,
	deleteDisabled,
	environment,
	foregroundStyle,
	frame,
	listRowBackground,
	scrollContentBackground,
	shapes,
} from "@expo/ui/swift-ui/modifiers";
import { useQueryClient } from "@tanstack/react-query";
import { type Aisle, OTHER_AISLE } from "@vesta/shared";
import { Color, router, Stack } from "expo-router";
import { useState } from "react";
import { Alert } from "react-native";
import { aislesQuery } from "../../../queries";
import { card } from "../../../theme";
import { aisleSymbol } from "../../../ui";
import { useAisles, useSaveAisles } from "../../../useAisles";

// SwiftUI's onMove: the rows at from go to before the row at to (counted
// before they're taken out).
function moved<T>(list: T[], from: number[], to: number) {
	const moving = list.filter((_, i) => from.includes(i));
	const rest = list.filter((_, i) => !from.includes(i));
	rest.splice(to - from.filter((i) => i < to).length, 0, ...moving);
	return rest;
}

// The aisles in the order you walk the shop, as iOS's own list: Edit shows
// drag handles to reorder, swipe one to delete it, tap one to rename it or pick
// its icon. Other can't be deleted: things in a deleted aisle go there.
export default function AislesScreen() {
	const queryClient = useQueryClient();
	const { aisles } = useAisles();
	const save = useSaveAisles();
	const [editing, setEditing] = useState(false);
	// Shows at once, then saves.
	const update = (next: Aisle[]) => {
		queryClient.setQueryData(aislesQuery.queryKey, next);
		save.mutate(next);
	};
	const remove = (index: number) => {
		const aisle = aisles[index];
		if (!aisle || aisle.id === OTHER_AISLE) return;
		Alert.alert(`Delete ${aisle.name}?`, "Anything in it moves to Other.", [
			{ text: "Cancel", style: "cancel" },
			{
				text: "Delete",
				style: "destructive",
				onPress: () => update(aisles.filter((a) => a.id !== aisle.id)),
			},
		]);
	};
	// A new aisle goes just before Other, and gets its id when it's saved.
	const add = () =>
		Alert.prompt("New aisle", "It goes just above Other.", (text) => {
			const name = text.trim();
			if (!name) return;
			const next: { id?: string; name: string; icon?: string }[] = [...aisles];
			next.splice(
				aisles.findIndex((a) => a.id === OTHER_AISLE),
				0,
				{ name },
			);
			save.mutate(next);
		});

	return (
		<>
			<Stack.Toolbar placement="right">
				<Stack.Toolbar.Button icon="plus" onPress={add} />
				<Stack.Toolbar.Button onPress={() => setEditing(!editing)}>
					{editing ? "Done" : "Edit"}
				</Stack.Toolbar.Button>
			</Stack.Toolbar>
			<Host style={{ flex: 1 }}>
				<List
					modifiers={[
						environment("editMode", editing ? "active" : "inactive"),
						scrollContentBackground("hidden"),
					]}
				>
					<List.ForEach
						data={aisles}
						keyExtractor={(aisle) => aisle.id}
						onMove={(from, to) => update(moved(aisles, from, to))}
						onDelete={(indices) =>
							indices[0] !== undefined && remove(indices[0])
						}
					>
						{({ item: aisle }) => {
							const [symbol, hue] = aisleSymbol(aisle.icon ?? aisle.id);
							return (
								<Button
									onPress={() =>
										router.push({
											pathname: "/aisle/[id]",
											params: { id: aisle.id },
										})
									}
									modifiers={[
										listRowBackground(card),
										...(aisle.id === OTHER_AISLE ? [deleteDisabled()] : []),
									]}
								>
									<HStack spacing={14}>
										{/* The same tinted tile as AisleIcon, so every name lines up. */}
										<Image
											systemName={symbol}
											color={hue}
											size={18}
											modifiers={[
												frame({ width: 32, height: 32 }),
												background(
													`${hue}29`,
													shapes.roundedRectangle({ cornerRadius: 9 }),
												),
											]}
										/>
										<SwiftUIText modifiers={[foregroundStyle(Color.ios.label)]}>
											{aisle.name}
										</SwiftUIText>
									</HStack>
								</Button>
							);
						}}
					</List.ForEach>
				</List>
			</Host>
		</>
	);
}
