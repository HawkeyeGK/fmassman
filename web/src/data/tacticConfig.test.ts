import { describe, expect, it } from 'vitest';
import {
  addTactic,
  deleteTactic,
  duplicateTactic,
  normalizeTacticName,
  preferredRoleIds,
  renameTactic,
  setTacticRole,
  tacticsProblems,
} from './tacticConfig';
import type { Tactic } from './types';

function tactic(id: string, name: string, inRoles: string[] = [], outRoles: string[] = []): Tactic {
  return { id, name, inRoles, outRoles };
}

const press = tactic('a', 'Gegenpress 4-2-3-1', ['in1', 'in2'], ['out1']);
const counter = tactic('b', 'Counter 4-3-3', ['in3'], ['out2']);

describe('addTactic', () => {
  it('addTactic_AddsATrimmedNameWithNoRoles', () => {
    const list = addTactic([], '  Gegenpress   4-2-3-1 ', 'a');
    expect(list).toEqual([{ id: 'a', name: 'Gegenpress 4-2-3-1', inRoles: [], outRoles: [] }]);
  });

  it('addTactic_AddsAfterTheOthers', () => {
    expect(addTactic([press], 'Counter', 'b').map((t) => t.id)).toEqual(['a', 'b']);
  });

  it('addTactic_Throws_WhenNameEmpty', () => {
    expect(() => addTactic([], '   ')).toThrow('A tactic needs a name.');
  });

  it('addTactic_Throws_WhenNameUsedIgnoringCaseAndSpaces', () => {
    expect(() => addTactic([press], ' gegenpress  4-2-3-1')).toThrow('There is already a tactic called Gegenpress 4-2-3-1.');
  });
});

describe('renameTactic', () => {
  it('renameTactic_ChangesOnlyThatName', () => {
    const list = renameTactic([press, counter], 'b', 'Low block');
    expect(list.map((t) => t.name)).toEqual(['Gegenpress 4-2-3-1', 'Low block']);
  });

  it('renameTactic_AllowsChangingCapitalsOfItsOwnName', () => {
    expect(renameTactic([press], 'a', 'GEGENPRESS 4-2-3-1')[0]!.name).toBe('GEGENPRESS 4-2-3-1');
  });

  it('renameTactic_Throws_WhenNameTakenOrTacticMissing', () => {
    expect(() => renameTactic([press, counter], 'b', 'gegenpress 4-2-3-1')).toThrow('already a tactic');
    expect(() => renameTactic([press], 'zzz', 'X')).toThrow('That tactic does not exist.');
  });
});

describe('duplicateTactic', () => {
  it('duplicateTactic_CopiesRolesAsATacticNamedCopy', () => {
    const list = duplicateTactic([press], 'a', 'c');
    expect(list[1]).toEqual({ id: 'c', name: 'Gegenpress 4-2-3-1 copy', inRoles: ['in1', 'in2'], outRoles: ['out1'] });
    expect(list[0]).toEqual(press);
  });

  it('duplicateTactic_CopiesTheRoleListsSoLaterEditsDoNotLeak', () => {
    const list = setTacticRole(duplicateTactic([press], 'a', 'c'), 'c', 'InPossession', 'in9', true);
    expect(list[0]!.inRoles).toEqual(['in1', 'in2']);
    expect(list[1]!.inRoles).toEqual(['in1', 'in2', 'in9']);
  });

  it('duplicateTactic_NumbersTheCopy_WhenCopyNameTaken', () => {
    const once = duplicateTactic([press], 'a', 'c');
    const twice = duplicateTactic(once, 'a', 'd');
    expect(twice.map((t) => t.name)).toEqual(['Gegenpress 4-2-3-1', 'Gegenpress 4-2-3-1 copy', 'Gegenpress 4-2-3-1 copy 2']);
  });
});

describe('deleteTactic', () => {
  it('deleteTactic_RemovesTheTactic_IncludingTheLastOne', () => {
    expect(deleteTactic([press, counter], 'a')).toEqual([counter]);
    expect(deleteTactic([press], 'a')).toEqual([]);
  });

  it('deleteTactic_Throws_WhenTacticMissing', () => {
    expect(() => deleteTactic([press], 'zzz')).toThrow('That tactic does not exist.');
  });
});

describe('setTacticRole', () => {
  it('setTacticRole_AddsToTheRightPhase', () => {
    const list = setTacticRole([press], 'a', 'OutPossession', 'out9', true);
    expect(list[0]!.outRoles).toEqual(['out1', 'out9']);
    expect(list[0]!.inRoles).toEqual(['in1', 'in2']);
  });

  it('setTacticRole_DoesNotListARoleTwice', () => {
    expect(setTacticRole([press], 'a', 'InPossession', 'in1', true)[0]!.inRoles).toEqual(['in2', 'in1']);
  });

  it('setTacticRole_RemovesTheRole', () => {
    expect(setTacticRole([press], 'a', 'InPossession', 'in1', false)[0]!.inRoles).toEqual(['in2']);
  });
});

describe('preferredRoleIds', () => {
  it('preferredRoleIds_ReturnsTheChosenTacticsRolesOfBothPhases', () => {
    expect([...preferredRoleIds([counter, press], 'a')].sort()).toEqual(['in1', 'in2', 'out1']);
  });

  it('preferredRoleIds_IsEmpty_ForNoTacticOrADeletedTactic', () => {
    expect(preferredRoleIds([press], null).size).toBe(0);
    expect(preferredRoleIds([press], 'deleted').size).toBe(0);
    expect(preferredRoleIds([], 'a').size).toBe(0);
  });
});

describe('tacticsProblems', () => {
  it('tacticsProblems_IsEmpty_ForNoTacticsAndForValidTactics', () => {
    expect(tacticsProblems([])).toEqual([]);
    expect(tacticsProblems([press, counter])).toEqual([]);
  });

  it('tacticsProblems_Reports_WhenNotAList', () => {
    expect(tacticsProblems('x')).toEqual(['tactics must be a list']);
  });

  it('tacticsProblems_Reports_WhenIdOrNameRepeated', () => {
    expect(tacticsProblems([press, { ...counter, id: 'a' }])).toEqual(['Counter 4-3-3 (a): id is used more than once']);
    expect(tacticsProblems([press, { ...counter, name: ' GEGENPRESS 4-2-3-1' }])).toEqual([
      ' GEGENPRESS 4-2-3-1 (b): name is used more than once',
    ]);
  });

  it('tacticsProblems_Reports_WhenRoleListsInvalid', () => {
    expect(tacticsProblems([{ ...press, inRoles: 'x', outRoles: ['a', 'a'] }])).toEqual([
      'Gegenpress 4-2-3-1 (a): inRoles must be a list of role ids',
      'Gegenpress 4-2-3-1 (a): outRoles lists a role more than once',
    ]);
  });
});

describe('normalizeTacticName', () => {
  it('normalizeTacticName_TrimsAndJoinsSpaces_OrReturnsNull', () => {
    expect(normalizeTacticName('  a   b ')).toBe('a b');
    expect(normalizeTacticName('  ')).toBeNull();
  });
});
