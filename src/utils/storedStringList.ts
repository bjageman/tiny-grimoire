export function readStoredStringList(key: string): string[] {
  const saved = localStorage.getItem(key);
  if (!saved) return [];
  try {
    const parsed: unknown = JSON.parse(saved);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string' && value.trim().length > 0);
  } catch (error) {
    console.error(error);
    return [];
  }
}

export function saveStoredStringList(key: string, values: string[]): void {
  localStorage.setItem(key, JSON.stringify(values));
}
