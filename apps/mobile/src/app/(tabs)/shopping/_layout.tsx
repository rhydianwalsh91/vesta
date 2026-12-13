import { Stack } from "expo-router";

// This tab's own stack, so screens opened from it slide in under its tab.
export default function ShoppingLayout() {
	return (
		<Stack screenOptions={{ headerLargeTitleEnabled: true }}>
			<Stack.Screen name="index" options={{ title: "Shopping list" }} />
		</Stack>
	);
}
