import type { ListEntry, PantryEntry } from "@vesta/shared";
import * as Haptics from "expo-haptics";
import { Color, Link, router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { Text, View } from "react-native";
import { accent } from "./theme";
import { AisleIcon, rowStyles, SwipeRow, TapRow } from "./ui";
import { addToPantry, useEntryActions } from "./useEntryActions";

// One shopping list entry: tap to tick, swipe right to restock (or add a
// one-off to the pantry), swipe left to remove, hold for the menu. On the
// Shopping list and Home. kept: the pantry item it restocks, if any.
export function EntryRow({
	entry,
	icon,
	kept,
}: {
	entry: ListEntry;
	icon: string;
	kept?: PantryEntry;
}) {
	const { change, patch, remove, restock } = useEntryActions(entry);
	// The quantity only shows when it's over 1, or has a unit.
	const amount = entry.unit
		? `${entry.qty} ${entry.unit}`
		: entry.qty > 1 && `×${entry.qty}`;

	return (
		<SwipeRow
			// Restocked for things kept in the pantry; a one-off can start being kept.
			left={
				kept
					? {
							icon: "arrow.uturn.backward.circle",
							label: "Restocked",
							color: accent,
							onPress: () => {
								Haptics.notificationAsync(
									Haptics.NotificationFeedbackType.Success,
								);
								restock();
							},
						}
					: {
							icon: "archivebox",
							label: "Add to pantry",
							color: accent,
							onPress: () => addToPantry(entry.name),
						}
			}
			right={{
				icon: "trash.fill",
				label: "Remove",
				color: Color.ios.systemRed,
				onPress: remove,
			}}
		>
			{/* Long press: iOS's menu. Its Link hands its tap to a plain View, which
			    never fires one, so a tap still ticks. */}
			<Link
				href={{ pathname: "/entry/[id]", params: { id: entry.id } }}
				asChild
			>
				<Link.Trigger>
					<View>
						<TapRow
							role="checkbox"
							state={{ checked: entry.checked }}
							onTap={() => {
								Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
								patch({ checked: !entry.checked });
							}}
						>
							<SymbolView
								name={entry.checked ? "checkmark.circle.fill" : "circle"}
								tintColor={entry.checked ? accent : Color.ios.tertiaryLabel}
								size={24}
							/>
							<AisleIcon icon={icon} />
							<View style={rowStyles.text}>
								<Text
									style={[rowStyles.name, entry.checked && rowStyles.ticked]}
									numberOfLines={1}
								>
									{entry.name}
								</Text>
								{kept && (
									<Text style={rowStyles.where} numberOfLines={1}>
										Pantry{kept.locationName && ` · ${kept.locationName}`}
									</Text>
								)}
							</View>
							{amount && <Text style={rowStyles.where}>{amount}</Text>}
						</TapRow>
					</View>
				</Link.Trigger>
				<Link.Menu>
					<Link.MenuAction
						icon="slider.horizontal.3"
						onPress={() =>
							router.push({ pathname: "/entry/[id]", params: { id: entry.id } })
						}
					>
						Edit
					</Link.MenuAction>
					{kept ? (
						<Link.MenuAction
							icon="arrow.uturn.backward.circle"
							onPress={restock}
						>
							Restocked
						</Link.MenuAction>
					) : (
						<Link.MenuAction
							icon="archivebox"
							onPress={() => addToPantry(entry.name)}
						>
							Add to pantry
						</Link.MenuAction>
					)}
					<Link.MenuAction icon="trash" destructive onPress={remove}>
						Remove
					</Link.MenuAction>
				</Link.Menu>
			</Link>
			{change.isError && (
				<Text style={[rowStyles.status, rowStyles.error]}>
					Couldn't save that. Try again.
				</Text>
			)}
		</SwipeRow>
	);
}
