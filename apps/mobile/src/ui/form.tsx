import { Host, Picker, Text as SwiftUIText } from "@expo/ui/swift-ui";
import { pickerStyle, tag, tint } from "@expo/ui/swift-ui/modifiers";
import { Color } from "expo-router";
import { Children, Fragment, type ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";
import { accent } from "../theme";
import { Surface } from "./Surface";

// A sheet's settings card, like a group in the Settings app: rows on glass,
// with a hairline between each.
export function FormCard({ children }: { children: ReactNode }) {
	const rows = Children.toArray(children);
	return (
		<Surface style={styles.card}>
			{rows.map((row, i) => (
				<Fragment key={(row as { key?: string }).key ?? i}>
					{i > 0 && <View style={styles.line} />}
					{row}
				</Fragment>
			))}
		</Surface>
	);
}

// One row of a FormCard, for anything that isn't a MenuRow.
export function FormRow({ children }: { children: ReactNode }) {
	return <View style={styles.row}>{children}</View>;
}

// A label, and its value on the right in green: tap it for iOS's menu of
// options. options: [value, what it says].
export function MenuRow<T extends string>({
	label,
	value,
	options,
	onChange,
}: {
	label: string;
	value: T;
	options: [T, string][];
	onChange: (value: T) => void;
}) {
	return (
		<FormRow>
			<Text style={styles.label}>{label}</Text>
			{/* Fixed height, so the menu is centred in the row from the first frame;
			    SwiftUI only decides the width. */}
			<Host
				matchContents={{ horizontal: true }}
				alignment="trailing"
				style={styles.menu}
			>
				<Picker
					selection={value}
					onSelectionChange={onChange}
					modifiers={[pickerStyle("menu"), tint(accent)]}
				>
					{options.map(([option, text]) => (
						<SwiftUIText key={option} modifiers={[tag(option)]}>
							{text}
						</SwiftUIText>
					))}
				</Picker>
			</Host>
		</FormRow>
	);
}

const styles = StyleSheet.create({
	card: { paddingLeft: 16, borderRadius: 16, borderCurve: "continuous" },
	row: {
		flexDirection: "row",
		alignItems: "center",
		minHeight: 48,
		paddingRight: 8,
	},
	label: { flex: 1, fontSize: 17, color: Color.ios.label },
	menu: { height: 44 },
	line: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: Color.ios.separator,
	},
});
