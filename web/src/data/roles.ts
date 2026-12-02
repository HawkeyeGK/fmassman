import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { firebase } from './firebase';
import { baselineRoles, describeProblems, rolesProblems } from './roleConfig';
import type { StoredRole } from './types';

// The roles, shared by every save, in the one document config/roles (docs/FM27-DESIGN.md
// section 2). Pages get them from the store, which calls loadRoles once per session. Every
// change rewrites the whole document, so the last write wins if two tabs edit roles at once
// (owner decision, 2026-12-02). That includes Reset in a tab that loaded a broken document,
// even if another tab has repaired it since.

/** The stored roles document exists but fails the check, so Reset is offered to repair it. */
export class InvalidStoredRolesError extends Error {
  constructor(problems: readonly string[]) {
    super(`The stored roles are not valid: ${describeProblems(problems)}.`);
    this.name = 'InvalidStoredRolesError';
  }
}

function rolesDoc() {
  return doc(firebase().db, 'config', 'roles');
}

/**
 * The stored roles, with one read. Until the owner first changes a role nothing is stored, and
 * the baseline is returned without writing it (owner decision, 2026-12-02).
 */
export async function loadRoles(): Promise<StoredRole[]> {
  const snap = await getDoc(rolesDoc());
  if (!snap.exists()) return baselineRoles();
  const roles: unknown = snap.get('roles');
  const problems = rolesProblems(roles);
  if (problems.length > 0) throw new InvalidStoredRolesError(problems);
  return roles as StoredRole[];
}

/** The stored roles field as it is, without the check; undefined when nothing is stored. One read. */
export async function loadStoredRolesUnchecked(): Promise<unknown> {
  const snap = await getDoc(rolesDoc());
  return snap.exists() ? (snap.get('roles') as unknown) : undefined;
}

/** Writes every role in one write, replacing what is stored. */
export async function saveRoles(roles: readonly StoredRole[]): Promise<void> {
  const problems = rolesProblems(roles);
  if (problems.length > 0) throw new Error(`Roles were not saved: ${describeProblems(problems)}.`);
  await setDoc(rolesDoc(), { roles, updatedAt: serverTimestamp() });
}
