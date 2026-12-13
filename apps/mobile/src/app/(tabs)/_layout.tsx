import { NativeTabs } from "expo-router/native-tabs";
import { accent } from "../../theme";

// iOS's own tab bar (liquid glass on iOS 26). Each Trigger's name is a file
// or folder next to this one. Icons are SF Symbols (Apple's icon set), picked
// to match the web's: outline normally, filled when the tab is selected.
export default function TabsLayout() {
	return (
		<NativeTabs tintColor={accent}>
			<NativeTabs.Trigger name="(home)">
				<NativeTabs.Trigger.Icon
					sf={{ default: "house", selected: "house.fill" }}
				/>
				<NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>
			</NativeTabs.Trigger>
			<NativeTabs.Trigger name="pantry">
				<NativeTabs.Trigger.Icon
					sf={{ default: "archivebox", selected: "archivebox.fill" }}
				/>
				<NativeTabs.Trigger.Label>Pantry</NativeTabs.Trigger.Label>
			</NativeTabs.Trigger>
			<NativeTabs.Trigger name="shopping">
				<NativeTabs.Trigger.Icon
					sf={{ default: "cart", selected: "cart.fill" }}
				/>
				<NativeTabs.Trigger.Label>Shopping</NativeTabs.Trigger.Label>
			</NativeTabs.Trigger>
		</NativeTabs>
	);
}
