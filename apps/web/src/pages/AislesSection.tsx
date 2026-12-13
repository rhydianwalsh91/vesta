import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Aisle, type AislesInput, OTHER_AISLE } from "@vesta/shared";
import { useState } from "react";
import { client } from "../api";
import {
	AISLE_ICONS,
	AisleIcon,
	Alert,
	Button,
	Field,
	Form,
	Input,
	ReorderList,
	Section,
	Sheet,
} from "../ui";
import { fetchAisles } from "../useAisles";
import styles from "./AislesSection.module.css";

// Every change saves the whole list. One at a time (scope), so a quick
// second drag can't land before the first. The list and pantry show aisle
// names and order, so they reload too; a failed save reloads what's saved.
function useSaveAisles() {
	const queryClient = useQueryClient();
	return useMutation({
		scope: { id: "aisles" },
		mutationFn: async (aisles: AislesInput) => {
			const res = await client.api.aisles.$put({ json: aisles });
			if (!res.ok) throw new Error(`Saving aisles failed: ${res.status}`);
		},
		onSettled: () =>
			Promise.all(
				["aisles", "shopping", "pantry"].map((key) =>
					queryClient.invalidateQueries({ queryKey: [key] }),
				),
			),
	});
}

// The aisles, in the order you walk the shop: the shopping list follows it.
// Drag the grip to move one, tap one to rename or delete it.
export function AislesSection() {
	const queryClient = useQueryClient();
	const { data: aisles, isError } = useQuery({
		queryKey: ["aisles"],
		queryFn: fetchAisles,
	});
	const save = useSaveAisles();
	const [openId, setOpenId] = useState<string | null>(null);
	const open = aisles?.find((a) => a.id === openId);
	const byId = new Map(aisles?.map((a) => [a.id, a]));
	const inOrder = (ids: string[]) => ids.flatMap((id) => byId.get(id) ?? []);

	return (
		<Section title="Aisles">
			{isError && <Alert>Couldn't load aisles.</Alert>}
			{aisles && (
				<div className={styles.aisles}>
					<ReorderList
						ids={aisles.map((a) => a.id)}
						// Shown as it moves; saved when it's dropped.
						onReorder={(ids) =>
							queryClient.setQueryData(["aisles"], inOrder(ids))
						}
						onDrop={(ids) => save.mutate(inOrder(ids))}
					>
						{(id) => (
							<button
								type="button"
								className={styles.open}
								onClick={() => setOpenId(id)}
							>
								<AisleIcon icon={byId.get(id)?.icon ?? id} />
								{byId.get(id)?.name}
							</button>
						)}
					</ReorderList>
				</div>
			)}
			<p className={styles.note}>
				In the order you walk round the shop: the shopping list follows it.
			</p>
			{save.isError && <Alert>Couldn't save the aisles. Try again.</Alert>}
			{aisles && <AddAisle aisles={aisles} save={save} />}
			<Sheet
				open={open !== undefined}
				onClose={() => setOpenId(null)}
				title={open?.name ?? ""}
			>
				{open && aisles && (
					<AisleDetails
						key={open.id}
						aisle={open}
						aisles={aisles}
						save={save}
					/>
				)}
			</Sheet>
		</Section>
	);
}

type Save = ReturnType<typeof useSaveAisles>;

// A new aisle goes just before Other (the API always keeps Other), and
// gets its id when it's saved.
function AddAisle({ aisles, save }: { aisles: Aisle[]; save: Save }) {
	const [name, setName] = useState("");
	return (
		<Form
			inline
			onSubmit={(e) => {
				e.preventDefault();
				const next: AislesInput = [...aisles];
				next.splice(
					aisles.findIndex((a) => a.id === OTHER_AISLE),
					0,
					{ name },
				);
				save.mutate(next, { onSuccess: () => setName("") });
			}}
		>
			<Input
				aria-label="New aisle"
				value={name}
				onChange={(e) => setName(e.target.value)}
				placeholder="e.g. Pet food"
				maxLength={40}
				required
			/>
			<Button type="submit" variant="primary" disabled={save.isPending}>
				Add
			</Button>
		</Form>
	);
}

// Rename it, pick its icon, or delete it: what's in it shows under Other
// (which can't go).
function AisleDetails({
	aisle,
	aisles,
	save,
}: {
	aisle: Aisle;
	aisles: Aisle[];
	save: Save;
}) {
	return (
		<>
			{/* Saves when you leave the box (Done on a phone, or Enter). */}
			<Field label="Name">
				<Input
					defaultValue={aisle.name}
					enterKeyHint="done"
					maxLength={40}
					disabled={save.isPending}
					onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
					onBlur={(e) => {
						const name = e.target.value.trim();
						if (name && name !== aisle.name)
							save.mutate(
								aisles.map((a) => (a.id === aisle.id ? { ...a, name } : a)),
							);
					}}
				/>
			</Field>
			<Section title="Icon">
				<div className={styles.icons}>
					{AISLE_ICONS.map((icon) => (
						<button
							key={icon}
							type="button"
							className={styles.icon}
							aria-label={icon}
							aria-pressed={icon === (aisle.icon ?? aisle.id)}
							disabled={save.isPending}
							onClick={() =>
								save.mutate(
									aisles.map((a) => (a.id === aisle.id ? { ...a, icon } : a)),
								)
							}
						>
							<AisleIcon icon={icon} size={40} />
						</button>
					))}
				</div>
			</Section>
			{save.isError && <Alert>Couldn't save that. Try again.</Alert>}
			{aisle.id !== OTHER_AISLE && (
				<Button
					variant="destructive"
					disabled={save.isPending}
					onClick={() => {
						if (
							window.confirm(
								`Delete ${aisle.name}? Anything in it moves to Other.`,
							)
						)
							save.mutate(aisles.filter((a) => a.id !== aisle.id));
					}}
				>
					Delete
				</Button>
			)}
		</>
	);
}
