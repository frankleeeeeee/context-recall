/** Shared label helper — avoid pulling state-core into overlay-only paths. */
export function domainLabel(value: unknown): string {
  if (value == null) {
    return 'none';
  }
  if (typeof value === 'string') {
    return value;
  }
  if (typeof value === 'object' && value !== null && 'type' in value) {
    const t = (value as { type?: unknown }).type;
    if (typeof t === 'string' && t.trim()) {
      return t.trim();
    }
  }
  try {
    return JSON.stringify(value);
  } catch {
    return 'unknown';
  }
}
