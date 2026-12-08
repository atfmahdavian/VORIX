export function profileInitials(name: string | null | undefined, email?: string | null): string {
  const source = name?.trim() || email?.trim() || "?";
  const parts = source.split(/[\s._@-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0]}${parts[1]![0]}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}
