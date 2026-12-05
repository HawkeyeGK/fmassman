import { TAG_COLORS, type Tag, type TagWithId } from './types';

// The tag rules that need no Firestore (docs/BUSINESS-RULES.md section 5). Names are unique in a
// save, ignoring case and spaces, and an archived tag cannot be a default, because filters start
// on the default tags but never offer archived ones (owner decisions, 2026-12-02).

/** The trimmed name with runs of spaces joined, or null when nothing is left. */
export function normalizeTagName(raw: string): string | null {
  const name = raw.trim().replace(/\s+/g, ' ');
  return name === '' ? null : name;
}

function nameKey(name: string): string {
  return (normalizeTagName(name) ?? '').toLowerCase();
}

/** Display order: by order, then name for tags that share an order. */
export function sortTags<T extends Tag>(tags: readonly T[]): T[] {
  return [...tags].sort((a, b) => a.order - b.order || a.name.localeCompare(b.name));
}

function checkedName(tags: readonly TagWithId[], raw: string, exceptId?: string): string {
  const name = normalizeTagName(raw);
  if (name === null) throw new Error('A tag needs a name.');
  const clash = tags.find((t) => t.id !== exceptId && nameKey(t.name) === nameKey(name));
  if (clash) throw new Error(`There is already a tag called ${clash.name}.`);
  return name;
}

function findTag(tags: readonly TagWithId[], id: string): TagWithId {
  const tag = tags.find((t) => t.id === id);
  if (!tag) throw new Error('That tag does not exist.');
  return tag;
}

/** A new tag after the last one, neither default nor archived. */
export function newTag(tags: readonly TagWithId[], rawName: string): Tag {
  const name = checkedName(tags, rawName);
  const order = tags.length === 0 ? 0 : Math.max(...tags.map((t) => t.order)) + 1;
  return { name, isDefault: false, isArchived: false, order };
}

export function renameTag(tags: readonly TagWithId[], id: string, rawName: string): TagWithId {
  const tag = findTag(tags, id);
  return { ...tag, name: checkedName(tags, rawName, id) };
}

/** Archiving turns Default off; restoring leaves it off. */
export function setArchived(tag: TagWithId, archived: boolean): TagWithId {
  return archived ? { ...tag, isArchived: true, isDefault: false } : { ...tag, isArchived: false };
}

export function setDefault(tag: TagWithId, isDefault: boolean): TagWithId {
  if (isDefault && tag.isArchived) throw new Error('An archived tag cannot be a default.');
  return { ...tag, isDefault };
}

/**
 * Moves a tag one place up or down. The tags are numbered by their new position and only the
 * ones whose order changes are returned, so tags that shared an order get distinct ones.
 */
export function moveTag(tags: readonly TagWithId[], id: string, direction: 'up' | 'down'): { id: string; order: number }[] {
  findTag(tags, id);
  const sorted = sortTags(tags);
  const from = sorted.findIndex((t) => t.id === id);
  const to = direction === 'up' ? from - 1 : from + 1;
  if (to < 0 || to >= sorted.length) return [];
  [sorted[from], sorted[to]] = [sorted[to]!, sorted[from]!];
  return sorted.flatMap((t, order) => (t.order === order ? [] : [{ id: t.id, order }]));
}

/** What is wrong with a tag before it is written; empty when it is valid. */
export function tagProblems(tag: Record<Exclude<keyof Tag, 'color'>, unknown> & { color?: unknown }): string[] {
  const problems: string[] = [];
  if (typeof tag.name !== 'string') problems.push('name must be text');
  else if (normalizeTagName(tag.name) === null) problems.push('name must not be blank');
  if (typeof tag.isDefault !== 'boolean') problems.push('isDefault must be true or false');
  if (typeof tag.isArchived !== 'boolean') problems.push('isArchived must be true or false');
  if (typeof tag.order !== 'number' || !Number.isInteger(tag.order) || tag.order < 0) {
    problems.push('order must be a whole number from 0');
  }
  if (tag.isDefault === true && tag.isArchived === true) problems.push('an archived tag cannot be a default');
  if (tag.color !== undefined && !(TAG_COLORS as readonly unknown[]).includes(tag.color)) {
    problems.push('color must be one of the palette colours');
  }
  return problems;
}
