import { randomBytes } from 'crypto';

// Unambiguous characters only (no 0/O, 1/I), so codes are easy to read in reports.
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/** Random integer between min and max, inclusive. */
export function randomInt(min: number, max: number): number {
  return min + (randomBytes(4).readUInt32BE(0) % (max - min + 1));
}

/** Random element from a non-empty list. */
export function randomItem<T>(items: readonly T[]): T {
  return items[randomInt(0, items.length - 1)];
}

/** Random code such as "QX7R2M". */
export function randomCode(length = 6): string {
  return Array.from(randomBytes(length), (b) => CODE_CHARS[b % CODE_CHARS.length]).join('');
}

/** Random tag such as "tag-K9D2Q7". */
export function randomTag(prefix = 'tag'): string {
  return `${prefix}-${randomCode()}`;
}

/** Random tags, unique within the list. */
export function randomTags(count: number, prefix = 'tag'): string[] {
  const tags = new Set<string>();
  while (tags.size < count) tags.add(randomTag(prefix));
  return [...tags];
}
