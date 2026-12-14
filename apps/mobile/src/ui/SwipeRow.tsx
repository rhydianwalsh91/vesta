import * as Haptics from "expo-haptics";
import { type SFSymbol, SymbolView } from "expo-symbols";
import { type ReactNode, useRef, useState } from "react";
import { type ColorValue, StyleSheet, Text, View } from "react-native";
import { GestureDetector, useTapGesture } from "react-native-gesture-handler";
import Swipeable, {
	type SwipeableMethods,
	SwipeDirection,
} from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, {
	type SharedValue,
	useAnimatedReaction,
	useAnimatedStyle,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

export type SwipeAction = {
	icon: SFSymbol;
	label: string;
	color: ColorValue;
	onPress: () => void;
};

// How wide the button a swipe reveals is: where a short swipe stops.
const BUTTON = 88;
// Past this, letting go does the action, as in Mail.
// ponytail: fixed points, not a share of the row's width; fine on phones.
const FULL_SWIPE = 150;

// A row that swipes, like Mail. left: what a swipe right reveals; right: what
// a swipe left reveals. A short swipe opens the row to show the button, which
// you tap. A long one, past FULL_SWIPE (a tick tells you when), does it as you
// let go. Tapping an open row closes it. The row is see-through, so it shows
// the ListCard's glass it sits on.
export function SwipeRow({
	left,
	right,
	children,
}: {
	left?: SwipeAction;
	right?: SwipeAction;
	children: ReactNode;
}) {
	const swipe = useRef<SwipeableMethods>(null);
	// Whether the row is dragged past FULL_SWIPE right now.
	const armed = useRef(false);
	const [open, setOpen] = useState(false);
	const act = (action: SwipeAction) => {
		swipe.current?.close();
		action.onPress();
	};
	const arm = (on: boolean) => {
		armed.current = on;
		if (on) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
	};
	const panel =
		(action: SwipeAction, side: "left" | "right") =>
		(_progress: SharedValue<number>, translation: SharedValue<number>) => (
			<Panel
				action={action}
				side={side}
				translation={translation}
				onArm={arm}
				onPress={() => act(action)}
			/>
		);

	return (
		<Swipeable
			ref={swipe}
			containerStyle={styles.clip}
			renderLeftActions={left && panel(left, "left")}
			renderRightActions={right && panel(right, "right")}
			onSwipeableWillOpen={(direction) => {
				const action = direction === SwipeDirection.RIGHT ? left : right;
				if (armed.current && action) act(action);
			}}
			onSwipeableOpen={() => setOpen(true)}
			onSwipeableClose={() => setOpen(false)}
		>
			{children}
			{open && <Closer onTap={() => swipe.current?.close()} />}
		</Swipeable>
	);
}

// The button a swipe reveals. Its colour covers exactly the gap the swipe has
// opened, never more: the row is see-through, so anything under it would show.
// The box Swipeable measures stays BUTTON wide, so a short swipe still stops
// there; the coloured part inside grows with the drag.
function Panel({
	action,
	side,
	translation,
	onArm,
	onPress,
}: {
	action: SwipeAction;
	side: "left" | "right";
	translation: SharedValue<number>;
	onArm: (on: boolean) => void;
	onPress: () => void;
}) {
	// Runs on the UI thread every frame of the drag; tells JS when the row
	// crosses FULL_SWIPE, either way.
	useAnimatedReaction(
		() => Math.abs(translation.value) > FULL_SWIPE,
		(now, before) => {
			if (before !== null && now !== before) scheduleOnRN(onArm, now);
		},
	);
	// As wide as the gap: right drags open the left button, left drags the right.
	const gap = useAnimatedStyle(() => ({
		width:
			side === "left"
				? Math.max(0, translation.value)
				: Math.max(0, -translation.value),
	}));
	const tap = useTapGesture({ runOnJS: true, onActivate: onPress });
	const edge = side === "left" ? { left: 0 } : { right: 0 };
	return (
		<GestureDetector gesture={tap}>
			<View
				style={styles.button}
				accessible
				accessibilityRole="button"
				accessibilityLabel={action.label}
			>
				<Animated.View
					style={[styles.gap, edge, { backgroundColor: action.color }, gap]}
				>
					{/* Pinned to the outer edge, so it doesn't stretch with the gap. */}
					<View style={[styles.label, edge]}>
						<SymbolView name={action.icon} tintColor="white" size={22} />
						<Text style={styles.labelText}>{action.label}</Text>
					</View>
				</Animated.View>
			</View>
		</GestureDetector>
	);
}

// Covers an open row, so tapping it closes it rather than opening or ticking.
function Closer({ onTap }: { onTap: () => void }) {
	const tap = useTapGesture({ runOnJS: true, onActivate: onTap });
	return (
		<GestureDetector gesture={tap}>
			<View style={styles.closer} />
		</GestureDetector>
	);
}

const styles = StyleSheet.create({
	// Keeps a swipe's colour inside the row.
	clip: { overflow: "hidden" },
	button: { width: BUTTON },
	gap: { position: "absolute", top: 0, bottom: 0, overflow: "hidden" },
	label: {
		position: "absolute",
		top: 0,
		bottom: 0,
		width: BUTTON,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	labelText: { fontSize: 13, fontWeight: "600", color: "white" },
	closer: { position: "absolute", inset: 0 },
});
