import {
	Host,
	HStack,
	Picker,
	Spacer,
	Text as SwiftUIText,
} from "@expo/ui/swift-ui";
import {
	fixedSize,
	layoutPriority,
	lineLimit,
	pickerStyle,
	tag,
	tint,
} from "@expo/ui/swift-ui/modifiers";
import { Color } from "expo-router";
import { Children, Fragment, type ReactNode } from "react";
import { StyleSheet, View } from "react-native";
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
// options. options: [value, what it says]. The whole row is SwiftUI at a fixed
// size: a Host that measures itself can lay out late in a sheet, and the menu
// then sits at the top of the row.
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
		// centre: Host puts smaller content in its top corner otherwise.
		// ignoreSafeArea: SwiftUI's host keeps its content clear of the keyboard and
		// the home bar by itself. Near the bottom of a half-height sheet, or as the
		// keyboard comes up, that squashed this row into its top half. React Native
		// already lays the sheet out around both, so the host needn't.
		<Host style={styles.menuRow} alignment="center" ignoreSafeArea="all">
			<HStack>
				{/* The label keeps its width; the value gets the rest, on one line. */}
				<SwiftUIText modifiers={[fixedSize()]}>{label}</SwiftUIText>
				<Spacer />
				<Picker
					selection={value}
					onSelectionChange={onChange}
					modifiers={[
						pickerStyle("menu"),
						tint(accent),
						lineLimit(1),
						layoutPriority(1),
					]}
				>
					{options.map(([option, text]) => (
						<SwiftUIText key={option} modifiers={[tag(option)]}>
							{text}
						</SwiftUIText>
					))}
				</Picker>
			</HStack>
		</Host>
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
	menuRow: { height: 48, marginRight: 8 },
	line: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: Color.ios.separator,
	},
});
