import { Stack } from "expo-router";

// This tab's own stack, so screens opened from it slide in under its tab.
export default function HomeLayout() {
	return (
		<Stack screenOptions={{ headerLargeTitleEnabled: true }}>
			<Stack.Screen name="index" options={{ title: "Home" }} />
		</Stack>
	);
}
