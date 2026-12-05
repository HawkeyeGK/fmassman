import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  query,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { firebase } from './firebase';
import { sortTags, tagProblems } from './tagConfig';
import type { Tag, TagWithId } from './types';

// A save's tags (docs/FM27-DESIGN.md section 2). Pages get them from the store, which loads them
// with the save's players.

/** A tag cannot be deleted while any player has it (BUSINESS-RULES section 5). */
export class TagInUseError extends Error {
  constructor(readonly count: number) {
    super(`${count} ${count === 1 ? 'player has' : 'players have'} this tag, so it cannot be deleted. Archive it instead.`);
    this.name = 'TagInUseError';
  }
}

function tagsOf(saveId: string) {
  return collection(firebase().db, 'saves', saveId, 'tags');
}

/** Only the stored fields, so an id or anything else on the object is never written. */
function stored(tag: Tag): Tag {
  const fields: Tag = { name: tag.name, isDefault: tag.isDefault, isArchived: tag.isArchived, order: tag.order };
  // Firestore refuses undefined, so a tag without a colour has no color field.
  if (tag.color !== undefined) fields.color = tag.color;
  const problems = tagProblems(fields);
  if (problems.length > 0) throw new Error(`The tag was not saved: ${problems.join('; ')}.`);
  return fields;
}

/** The save's tags in display order. One read per tag. */
export async function loadTags(saveId: string): Promise<TagWithId[]> {
  const snap = await getDocs(tagsOf(saveId));
  return sortTags(snap.docs.map((d) => ({ ...(d.data() as Tag), id: d.id })));
}

export async function createTag(saveId: string, tag: Tag): Promise<TagWithId> {
  const fields = stored(tag);
  const ref = await addDoc(tagsOf(saveId), fields);
  return { ...fields, id: ref.id };
}

/**
 * Checks the whole tag, then writes only the named fields, so a change made from an older copy
 * of the tag cannot put back fields it did not change. Fails if the tag has been deleted.
 */
export async function updateTag(saveId: string, tag: TagWithId, fields: readonly (keyof Tag)[]): Promise<void> {
  const checked = stored(tag);
  await updateDoc(doc(tagsOf(saveId), tag.id), Object.fromEntries(fields.map((f) => [f, checked[f]])));
}

/** Writes new orders in one batch, so a move is never half done. */
export async function reorderTags(saveId: string, changes: readonly { id: string; order: number }[]): Promise<void> {
  const batch = writeBatch(firebase().db);
  for (const { id, order } of changes) {
    if (!Number.isInteger(order) || order < 0) throw new Error('The tags were not reordered: order must be a whole number from 0.');
    batch.update(doc(tagsOf(saveId), id), { order });
  }
  await batch.commit();
}

/** How many of the save's players have the tag, counted on the server. One read. */
export async function countPlayersWithTag(saveId: string, tagId: string): Promise<number> {
  const players = collection(firebase().db, 'saves', saveId, 'players');
  const snap = await getCountFromServer(query(players, where('tagIds', 'array-contains', tagId)));
  return snap.data().count;
}

/** Deletes the tag, after checking on the server that no player has it. */
export async function deleteTag(saveId: string, tagId: string): Promise<void> {
  const count = await countPlayersWithTag(saveId, tagId);
  if (count > 0) throw new TagInUseError(count);
  await deleteDoc(doc(tagsOf(saveId), tagId));
}
