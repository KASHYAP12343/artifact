/**
 * Avatar Color Utilities for UPI IDs Section
 *
 * Implements deterministic color assignment based on stable person IDs,
 * avoiding similar adjacent colors and ensuring WCAG-compliant contrast.
 */

export interface AvatarColorDef {
  id: string;
  name: string;
  bg: string;
  text: string;
}

export const AVATAR_PALETTE: readonly AvatarColorDef[] = [
  { id: 'purple',  name: 'Purple',  bg: '#E9D5FF', text: '#6B21A8' },
  { id: 'orange',  name: 'Orange',  bg: '#FFEDD5', text: '#9A3412' },
  { id: 'blue',    name: 'Blue',    bg: '#DBEAFE', text: '#1E40AF' },
  { id: 'rose',    name: 'Rose',    bg: '#FFE4E6', text: '#9F1239' },
  { id: 'teal',    name: 'Teal',    bg: '#CCFBF1', text: '#115E59' },
  { id: 'yellow',  name: 'Yellow',  bg: '#FEF9C3', text: '#854D0E' },
  { id: 'magenta', name: 'Magenta', bg: '#FCE7F3', text: '#9D174D' },
  { id: 'slate',   name: 'Slate',   bg: '#E2E8F0', text: '#334155' },
] as const;

export const AVATAR_COLOR_MAP: Record<string, AvatarColorDef> = Object.fromEntries(
  AVATAR_PALETTE.map((c) => [c.id, c])
);

// Map old/legacy database colors into the new 8-color palette
export const LEGACY_COLOR_MAP: Record<string, string> = {
  gold: 'orange',
  chart2: 'teal',
  chart3: 'blue',
  chart4: 'yellow',
  chart5: 'rose',
  chart6: 'slate',
  goldDark: 'orange',
  indigo: 'blue',
  emerald: 'teal',
  pink: 'magenta',
  purple: 'purple',
};

// Neighbor pairs that must not be adjacent due to low perceptual hue contrast
const INCOMPATIBLE_PAIRS = new Set([
  'orange:yellow', 'yellow:orange',
  'blue:purple',   'purple:blue',
  'rose:magenta',  'magenta:rose',
  'purple:magenta','magenta:purple',
  'rose:orange',   'orange:rose'
]);

/**
 * Checks if two color IDs are either identical or perceptually too close.
 */
export function areColorsConflicting(c1?: string | null, c2?: string | null): boolean {
  if (!c1 || !c2) return false;
  if (c1 === c2) return true;
  return INCOMPATIBLE_PAIRS.has(`${c1}:${c2}`);
}

/**
 * Stable 32-bit FNV-1a / DJB2-style string hash for deterministic mapping.
 */
export function hashString(str: string): number {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) + str.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

/**
 * Given a desired color and neighboring colors, selects the best contrasting color from the palette.
 */
export function getContrastingColor(
  desiredId: string,
  prevColorId?: string | null,
  nextColorId?: string | null
): AvatarColorDef {
  const desiredIdx = AVATAR_PALETTE.findIndex((c) => c.id === desiredId);
  const startIdx = desiredIdx >= 0 ? desiredIdx : 0;
  const desired = AVATAR_PALETTE[startIdx]!;

  // If desired has no conflict with both neighbors, keep it
  if (!areColorsConflicting(desired.id, prevColorId) && !areColorsConflicting(desired.id, nextColorId)) {
    return desired;
  }

  // Candidate offsets ordered to maximize hue distance (+1, +3, +5, +2, +4, +6, +7)
  const offsets = [1, 3, 5, 2, 4, 6, 7];

  // Try to find a candidate that avoids conflicts with BOTH neighbors
  for (const offset of offsets) {
    const candidate = AVATAR_PALETTE[(startIdx + offset) % AVATAR_PALETTE.length]!;
    if (
      !areColorsConflicting(candidate.id, prevColorId) &&
      (!nextColorId || !areColorsConflicting(candidate.id, nextColorId))
    ) {
      return candidate;
    }
  }

  // Fallback: prioritize avoiding immediate previous neighbor
  for (const offset of offsets) {
    const candidate = AVATAR_PALETTE[(startIdx + offset) % AVATAR_PALETTE.length]!;
    if (!areColorsConflicting(candidate.id, prevColorId)) {
      return candidate;
    }
  }

  return desired;
}

/**
 * Computes deterministic, high-contrast avatar colors for a list of people.
 * Stable across reloads and resilient to additions/deletions.
 */
export function resolvePersonAvatarColors(
  people: { id: string; name: string; color?: string }[]
): Map<string, AvatarColorDef> {
  const colorMap = new Map<string, AvatarColorDef>();
  let prevColorId: string | null = null;

  for (let i = 0; i < people.length; i++) {
    const person = people[i]!;

    let desiredColorId: string;
    const mappedLegacy = person.color ? LEGACY_COLOR_MAP[person.color] : undefined;
    if (person.color && AVATAR_COLOR_MAP[person.color]) {
      desiredColorId = person.color;
    } else if (mappedLegacy && AVATAR_COLOR_MAP[mappedLegacy]) {
      desiredColorId = mappedLegacy;
    } else {
      const idx = hashString(person.id || person.name) % AVATAR_PALETTE.length;
      desiredColorId = AVATAR_PALETTE[idx]!.id;
    }

    let nextColorId: string | null = null;
    if (i + 1 < people.length) {
      const nextPerson = people[i + 1]!;
      const nextLegacy = nextPerson.color ? LEGACY_COLOR_MAP[nextPerson.color] : undefined;
      if (nextPerson.color && AVATAR_COLOR_MAP[nextPerson.color]) {
        nextColorId = nextPerson.color;
      } else if (nextLegacy && AVATAR_COLOR_MAP[nextLegacy]) {
        nextColorId = nextLegacy;
      } else {
        const nextIdx = hashString(nextPerson.id || nextPerson.name) % AVATAR_PALETTE.length;
        nextColorId = AVATAR_PALETTE[nextIdx]!.id;
      }
    }

    const assigned = getContrastingColor(desiredColorId, prevColorId, nextColorId);
    colorMap.set(person.id, assigned);
    prevColorId = assigned.id;
  }

  return colorMap;
}

/**
 * Suggests the best contrasting color when adding a new person to the list.
 */
export function suggestNewPersonColor(
  existingPeople: { id: string; name: string; color?: string }[]
): string {
  if (existingPeople.length === 0) {
    return AVATAR_PALETTE[0]!.id;
  }

  const currentFirst = existingPeople[0]!;
  const rawColor = currentFirst.color || '';
  const currentFirstColor = AVATAR_COLOR_MAP[rawColor]
    ? rawColor
    : (LEGACY_COLOR_MAP[rawColor] ||
       AVATAR_PALETTE[hashString(currentFirst.id || currentFirst.name) % AVATAR_PALETTE.length]!.id);

  const usageCount: Record<string, number> = {};
  for (const c of AVATAR_PALETTE) usageCount[c.id] = 0;
  for (const p of existingPeople) {
    const pColor = p.color || '';
    const cId = AVATAR_COLOR_MAP[pColor] ? pColor : LEGACY_COLOR_MAP[pColor];
    if (cId && usageCount[cId] !== undefined) {
      usageCount[cId]++;
    }
  }

  const candidates = AVATAR_PALETTE
    .filter((c) => !areColorsConflicting(c.id, currentFirstColor))
    .sort((a, b) => (usageCount[a.id] ?? 0) - (usageCount[b.id] ?? 0));

  return candidates[0]?.id || AVATAR_PALETTE[1]!.id;
}
