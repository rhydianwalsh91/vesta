import { Color } from "expo-router";
import { SymbolView } from "expo-symbols";
import {
	type KeyboardTypeOptions,
	Pressable,
	StyleSheet,
	TextInput,
} from "react-native";
import { accent } from "../theme";
import { Surface } from "./Surface";

// A text box on glass. With onAdd it gets a round send button, like Messages:
// return adds too, and the keyboard stays up for the next one.
export function TextField({
	value,
	onChangeText,
	placeholder,
	onAdd,
	autoFocus,
	keyboardType,
}: {
	value: string;
	onChangeText: (text: string) => void;
	placeholder: string;
	onAdd?: () => void;
	autoFocus?: boolean;
	keyboardType?: KeyboardTypeOptions;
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
				autoFocus={autoFocus}
				keyboardType={keyboardType}
				maxLength={100}
				returnKeyType="done"
				submitBehavior={onAdd ? "submit" : "blurAndSubmit"}
				onSubmitEditing={() => !empty && onAdd?.()}
			/>
			{onAdd && (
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
			)}
		</Surface>
	);
}

const styles = StyleSheet.create({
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
});
