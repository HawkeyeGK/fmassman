import { readFileSync } from 'node:fs';
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, setDoc, type Firestore } from 'firebase/firestore';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';

const OWNER_EMAIL = 'jasonrnash@gmail.com';

let env: RulesTestEnvironment;

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-fmassman',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
  });
});

beforeEach(async () => {
  await env.clearFirestore();
});

afterAll(async () => {
  await env.cleanup();
});

function owner(): Firestore {
  return env.authenticatedContext('owner-uid', { email: OWNER_EMAIL, email_verified: true }).firestore() as unknown as Firestore;
}
function ownerUnverified(): Firestore {
  return env.authenticatedContext('owner-uid', { email: OWNER_EMAIL, email_verified: false }).firestore() as unknown as Firestore;
}
function otherUser(): Firestore {
  return env.authenticatedContext('other-uid', { email: 'someone.else@example.com', email_verified: true }).firestore() as unknown as Firestore;
}
function anonymous(): Firestore {
  return env.unauthenticatedContext().firestore() as unknown as Firestore;
}

const player = { status: 'roster', name: 'Test Player' };

async function seed(path: string, data: Record<string, unknown>): Promise<void> {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore() as unknown as Firestore, path), data);
  });
}

// Every path the app uses, with a valid document for it.
const paths: [string, Record<string, unknown>][] = [
  ['saves/s1', { name: 'Save 1' }],
  ['saves/s1/players/p1', player],
  ['saves/s1/attributeHistory/p1', { byDate: {} }],
  ['saves/s1/tags/t1', { name: 'First Team' }],
  ['saves/s1/imports/i1', { fileName: 'squad.csv' }],
  ['saves/s1/boards/b1', { name: 'Squad depth' }],
  ['config/roles', { roles: [] }],
];

describe('firestore.rules', () => {
  for (const [path, data] of paths) {
    it(`rules_AllowOwnerReadAndWrite_On_${path}`, async () => {
      await assertSucceeds(setDoc(doc(owner(), path), data));
      await assertSucceeds(getDoc(doc(owner(), path)));
      await assertSucceeds(deleteDoc(doc(owner(), path)));
    });

    it(`rules_RefuseOtherUser_On_${path}`, async () => {
      await seed(path, data);
      await assertFails(getDoc(doc(otherUser(), path)));
      await assertFails(setDoc(doc(otherUser(), path), data));
      await assertFails(deleteDoc(doc(otherUser(), path)));
    });

    it(`rules_RefuseAnonymous_On_${path}`, async () => {
      await seed(path, data);
      await assertFails(getDoc(doc(anonymous(), path)));
      await assertFails(setDoc(doc(anonymous(), path), data));
      await assertFails(deleteDoc(doc(anonymous(), path)));
    });

    it(`rules_RefuseOwner_WhenEmailNotVerified_On_${path}`, async () => {
      await seed(path, data);
      await assertFails(getDoc(doc(ownerUnverified(), path)));
      await assertFails(setDoc(doc(ownerUnverified(), path), data));
    });
  }

  it('rules_RefuseOwner_OnUnlistedPaths', async () => {
    await assertFails(setDoc(doc(owner(), 'other/x'), { a: 1 }));
    await assertFails(getDoc(doc(owner(), 'config/other')));
    await assertFails(setDoc(doc(owner(), 'saves/s1/players/p1/extra/x'), { a: 1 }));
    await assertFails(setDoc(doc(owner(), 'saves/s1/tag/t1'), { name: 'Misspelt collection' }));
    await assertFails(getDoc(doc(owner(), 'saves/s1/unknown/x')));
  });

  it('rules_RefusePlayerWrite_WhenStatusInvalid', async () => {
    await assertFails(setDoc(doc(owner(), 'saves/s1/players/p1'), { ...player, status: 'squad' }));
    await assertFails(setDoc(doc(owner(), 'saves/s1/players/p1'), { name: 'No status' }));
  });

  it('rules_AllowPlayerWrite_ForEveryValidStatus', async () => {
    for (const status of ['roster', 'released', 'scouted', 'scoutedCuts']) {
      await assertSucceeds(setDoc(doc(owner(), 'saves/s1/players/p1'), { ...player, status }));
    }
  });
});
