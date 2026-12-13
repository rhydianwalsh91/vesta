import { Color } from "expo-router";
import { ScrollView, Text } from "react-native";

// Placeholder until the real screen is built.
export default function ShoppingScreen() {
	return (
		// "automatic" keeps content clear of the header, and lets the large title shrink as you scroll.
		<ScrollView contentInsetAdjustmentBehavior="automatic">
			<Text style={{ color: Color.ios.label }}>Shopping goes here.</Text>
		</ScrollView>
	);
}
