export type FamilyManualStatus = "active" | "inactive";
export type FamilyEffectiveStatus = "active" | "inactive";
export type FamilyListView = "all" | "active" | "inactive";

export function familyEffectiveStatus(manual: FamilyManualStatus, enrolledActiveCount: number): FamilyEffectiveStatus {
  if (manual === "inactive") return "inactive";
  return enrolledActiveCount > 0 ? "active" : "inactive";
}

export function familyMatchesView(effective: FamilyEffectiveStatus, view: FamilyListView) {
  if (view === "all") return true;
  return effective === view;
}

export function familySearchHay(parts: Array<string | null | undefined>) {
  return parts
    .filter((part): part is string => Boolean(part && part.trim()))
    .join(" ")
    .toLowerCase();
}
