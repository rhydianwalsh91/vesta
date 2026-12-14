import { Color } from "expo-router";
import { Children, Fragment, type ReactNode, useState } from "react";
import {
	type AccessibilityRole,
	type AccessibilityState,
	StyleSheet,
	View,
} from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import { Surface } from "./Surface";

// Rows on rounded cards, in sections, iOS Settings style: what the pantry and
// shopping lists share.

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

// For a SectionList whose sections are each one ListCard: every section's rows
// become its single item, so renderItem gets them all at once.
export const asCards = <S extends { data: unknown[] }>(sections: S[]) =>
	sections.map((section) => ({
		...section,
		data: [section.data] as S["data"][],
	}));

// A section's rows on one piece of glass, like a group in the Settings app,
// with a hairline between each. inset: where the hairlines start, after the
// icon like iOS's own lists (further for rows with more in front of the text).
export function ListCard({
	children,
	inset = 60,
}: {
	children: ReactNode;
	inset?: number;
}) {
	const rows = Children.toArray(children);
	return (
		<Surface style={rowStyles.card}>
			{rows.map((row, i) => (
				<Fragment key={(row as { key?: string }).key ?? i}>
					{i > 0 && (
						<View style={{ paddingLeft: inset }}>
							<View style={rowStyles.line} />
						</View>
					)}
					{row}
				</Fragment>
			))}
		</Surface>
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
	status: {
		flexDirection: "row",
		justifyContent: "space-between",
		paddingHorizontal: 16,
		paddingBottom: 10,
		paddingLeft: 60,
	},
	statusText: { fontSize: 13, color: Color.ios.secondaryLabel },
	error: { fontSize: 13, color: Color.ios.systemRed },
	text: { flex: 1 },
	name: { fontSize: 17, color: Color.ios.label },
	ticked: { color: Color.ios.secondaryLabel },
	where: { fontSize: 13, color: Color.ios.secondaryLabel },
	card: {
		marginHorizontal: 16,
		borderRadius: 16,
		borderCurve: "continuous",
		overflow: "hidden",
	},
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
