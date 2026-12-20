
export function asCleanString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value.trim() : fallback;
}