// Vesta's component library. This file is the table of contents.
//
// Rules:
// - Pages import from "../ui", never from a subfolder, so moving files in here
//   never touches a page. Add every new component to this file, and give it
//   a demo on the /ui page (pages/UiPage.tsx).
// - A folder says what kind of thing a component is. Each component's
//   .module.css sits next to it. Every colour, radius, space and type size is
//   a token in tokens.css: use those, never raw values.
// - A style only one page uses goes next to that page (pages/X.module.css).

// Icons: Lucide (lucide.dev), named for what they mean here. They take the
// text colour and hide from screen readers, so an icon-only button needs an aria-label.
export {
	Archive as PantryIcon,
	BatteryLow as LowIcon,
	ChevronRight as ChevronIcon,
	Ellipsis as MoreIcon,
	Flashlight as TorchIcon,
	House as HomeIcon,
	ImagePlus as PhotoIcon,
	Info as InfoIcon,
	Nfc as TagIcon,
	PackageX as OutIcon,
	Plus as PlusIcon,
	ScanBarcode as ScanIcon,
	Settings as SettingsIcon,
	ShoppingCart as ShoppingIcon,
	ShoppingCartPlus as AddToListIcon,
	SlidersHorizontal as OptionsIcon,
	Undo2 as UndoIcon,
	X as CloseIcon,
} from "lucide-react";
// Buttons
export { Button } from "./buttons/Button";
// Feedback: telling you what happened, or how things stand
export { Alert } from "./feedback/Alert";
export { SkeletonList } from "./feedback/Skeleton";
export { StatusPill } from "./feedback/StatusPill";
// Forms: the form, its fields, and the controls that go in them
export { Checkbox } from "./forms/Checkbox";
export { Chip, ChipRow } from "./forms/Chip";
export { Field } from "./forms/Field";
export { Form } from "./forms/Form";
export { Input, SearchInput } from "./forms/Input";
export { PickerRow } from "./forms/PickerRow";
export { SegmentedControl } from "./forms/SegmentedControl";
export { Stepper } from "./forms/Stepper";
export { AISLE_ICONS, AisleIcon } from "./icons/AisleIcon";
// Layout: page structure
export { Card } from "./layout/Card";
export { Page } from "./layout/Page";
export { Section } from "./layout/Section";
// Lists
export { List } from "./lists/List";
export { ListRow } from "./lists/ListRow";
export { ReorderList } from "./lists/ReorderList";
// Navigation: getting between pages
export { TabBar, TabButton, TabLink } from "./navigation/TabBar";
// Overlays: things that open over the page
export { Sheet } from "./overlays/Sheet";
