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
import { card } from "../theme";

export type SwipeAction = {
	icon: SFSymbol;
	label: string;
	color: ColorValue;
	onPress: () => void;
};

// Past this, letting go does the action, as in Mail.
// ponytail: fixed points, not a share of the row's width; fine on phones.
const FULL_SWIPE = 150;

// A row on a card that swipes, like Mail. left: what a swipe right reveals;
// right: what a swipe left reveals. A short swipe opens the row to show the
// button, which you tap. A long one, past FULL_SWIPE (a tick tells you when),
// does it as you let go. Tapping an open row closes it.
// first/last round the card's top and bottom corners.
export function SwipeRow({
	left,
	right,
	first,
	last,
	children,
}: {
	left?: SwipeAction;
	right?: SwipeAction;
	first: boolean;
	last: boolean;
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
			containerStyle={[styles.card, first && styles.first, last && styles.last]}
			// The row covers the actions until it's swiped.
			childrenContainerStyle={{ backgroundColor: card }}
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

// The button a swipe reveals. Its colour runs on under the row, so a long
// swipe shows one colour all the way.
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
	// Both sides' buttons sit behind the row, and each colour runs under it, so
	// only the side being revealed shows.
	const revealed = useAnimatedStyle(() => ({
		opacity: (side === "left" ? translation.value > 0 : translation.value < 0)
			? 1
			: 0,
	}));
	const tap = useTapGesture({ runOnJS: true, onActivate: onPress });
	return (
		<GestureDetector gesture={tap}>
			<Animated.View
				style={[styles.action, { backgroundColor: action.color }, revealed]}
				accessible
				accessibilityRole="button"
				accessibilityLabel={action.label}
			>
				<View
					style={[
						styles.fill,
						side === "left" ? { left: 0 } : { right: 0 },
						{ backgroundColor: action.color },
					]}
				/>
				<SymbolView name={action.icon} tintColor="white" size={22} />
				<Text style={styles.actionText}>{action.label}</Text>
			</Animated.View>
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
	// The card clips the actions to its corners.
	card: { marginHorizontal: 16, overflow: "hidden", backgroundColor: card },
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
	action: {
		width: 88,
		alignItems: "center",
		justifyContent: "center",
		gap: 4,
	},
	fill: { position: "absolute", top: 0, bottom: 0, width: 1000 },
	actionText: { fontSize: 13, fontWeight: "600", color: "white" },
	closer: { position: "absolute", inset: 0 },
});
