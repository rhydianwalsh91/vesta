import { ScrollView, Text } from "react-native";

// Placeholder until the real screen is built.
export default function PantryScreen() {
	return (
		// "automatic" keeps content clear of the header, and lets the large title shrink as you scroll.
		<ScrollView contentInsetAdjustmentBehavior="automatic">
			<Text>Pantry goes here.</Text>
		</ScrollView>
	);
}
