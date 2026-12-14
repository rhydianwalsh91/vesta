import { Color } from "expo-router";
import { type SFSymbol, SymbolView } from "expo-symbols";
import { type ReactNode, useState } from "react";
import {
	type AccessibilityRole,
	type AccessibilityState,
	type ColorValue,
	StyleSheet,
	Text,
	View,
} from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { card } from "./theme";

// What the pantry and shopping lists share: rows on rounded cards, in
// sections, iOS Settings style.

// A row you tap. It's a tap gesture, not a Pressable: a tap fails as soon as
// the finger moves, so a swipe on the row can never also count as a tap.
export function TapRow({
	onTap,
	role,
	state,
	children,
}: {
	onTap: () => void;
	role?: AccessibilityRole;
	state?: AccessibilityState;
	children: ReactNode;
}) {
	const [pressed, setPressed] = useState(false);
	const tap = useTapGesture({
		maxDistance: 10,
		runOnJS: true,
		onBegin: () => setPressed(true),
		onFinalize: () => setPressed(false),
		onActivate: onTap,
	});
	return (
		<GestureDetector gesture={tap}>
			<View
				style={rowStyles.row}
				accessible
				accessibilityRole={role ?? "button"}
				accessibilityState={state}
				// VoiceOver's double tap.
				accessibilityActions={[{ name: "activate" }]}
				onAccessibilityAction={onTap}
			>
				{pressed && <View style={rowStyles.rowPressed} />}
				{children}
			</View>
		</GestureDetector>
	);
}

// What a swipe reveals behind a row.
export function Action({
	icon,
	label,
	color,
}: {
	icon: SFSymbol;
	label: string;
	color: ColorValue;
}) {
	return (
		<View style={[rowStyles.action, { backgroundColor: color }]}>
			<SymbolView name={icon} tintColor="white" size={22} />
			<Text style={rowStyles.actionText}>{label}</Text>
		</View>
	);
}

// A hairline between rows, starting after the icon like iOS's own lists.
// inset: where the line starts, for rows with more in front of the text.
export function Separator({ inset = 60 }: { inset?: number }) {
	return (
		<View style={[rowStyles.separator, { paddingLeft: inset }]}>
			<View style={rowStyles.line} />
		</View>
	);
}

export const rowStyles = StyleSheet.create({
	list: { paddingBottom: 32 },
	header: {
		marginHorizontal: 32,
		marginTop: 24,
		marginBottom: 8,
		fontSize: 13,
		textTransform: "uppercase",
		color: Color.ios.secondaryLabel,
	},
	row: {
		flexDirection: "row",
		alignItems: "center",
		gap: 12,
		minHeight: 52,
		paddingHorizontal: 16,
		paddingVertical: 10,
	},
	rowPressed: {
		position: "absolute",
		inset: 0,
		backgroundColor: Color.ios.systemFill,
	},
	// The card a row sits on; it clips the swipe actions to the card's corners.
	swipe: { marginHorizontal: 16, overflow: "hidden", backgroundColor: card },
	action: {
		width: 96,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	actionText: { fontSize: 13, fontWeight: "600", color: "white" },
	status: {
		flexDirection: "row",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingBottom: 10,
		paddingLeft: 60,
	},
	statusText: { fontSize: 13, color: Color.ios.secondaryLabel },
	error: { fontSize: 13, color: Color.ios.systemRed },
	first: {
		borderTopLeftRadius: 16,
		borderTopRightRadius: 16,
		borderCurve: "continuous",
	},
	last: {
		borderBottomLeftRadius: 16,
		borderBottomRightRadius: 16,
		borderCurve: "continuous",
	},
	text: { flex: 1 },
	name: { fontSize: 17, color: Color.ios.label },
	ticked: { color: Color.ios.secondaryLabel },
	where: { fontSize: 13, color: Color.ios.secondaryLabel },
	separator: { marginHorizontal: 16, paddingLeft: 60, backgroundColor: card },
	line: {
		height: StyleSheet.hairlineWidth,
		backgroundColor: Color.ios.separator,
	},
	empty: {
		marginTop: 48,
		textAlign: "center",
		color: Color.ios.secondaryLabel,
	},
});
