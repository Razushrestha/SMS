import { api } from "@/lib/api";

export async function setupNames(type: string, fallback: string[] = []) {
  try {
    const items = await api<{ name: string }[]>(`/office/admin-setup?type=${encodeURIComponent(type)}`);
    const names = items.map((item) => item.name).filter(Boolean);
    return [...new Set([...fallback, ...names])];
  } catch {
    return fallback;
  }
}
