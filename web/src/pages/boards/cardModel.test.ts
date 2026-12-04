import { describe, expect, it } from 'vitest';
import { attrsOf } from '../../calc/testAttrs';
import { baselineRoles, toCalcRoles } from '../../data/roleConfig';
import { testPlayer } from '../../data/testing/fixtures';
import type { Player, PlayerInput, TagWithId } from '../../data/types';
import { cardContent, cardHeight, derivedChips, tagChips } from './cardModel';

function player(overrides: Partial<PlayerInput> = {}): Player {
  return { ...testPlayer('1', overrides), updatedAt: { toMillis: () => 0 } as Player['updatedAt'] };
}

function tag(id: string, name: string, order: number, isArchived = false): TagWithId {
  return { id, name, order, isDefault: false, isArchived };
}

const roles = toCalcRoles(baselineRoles());
const NONE: ReadonlySet<string> = new Set();

describe('cardModel', () => {
  it('cardHeight_FitsTheViewsLines', () => {
    expect(cardHeight('roles')).toBe(cardHeight('registration'));
    expect(cardHeight('contract') - cardHeight('roles')).toBe(18);
  });

  it('derivedChips_NoContract_WhenContractIsNone', () => {
    expect(derivedChips(player({ contractExpires: 'none' }), '2026-08-01')).toEqual([{ text: 'No contract', kind: 'derived' }]);
  });

  it('derivedChips_Expiring_WhenWithinAYearOfTheSavesDate', () => {
    expect(derivedChips(player({ contractExpires: '2027-06-30' }), '2026-08-01')).toEqual([
      { text: 'Expiring', kind: 'derived', title: 'Contract expires within a year' },
    ]);
    expect(derivedChips(player({ contractExpires: '2027-08-02' }), '2026-08-01')).toEqual([]);
  });

  it('derivedChips_UsesThePlayersDate_WhenTheSaveHasNone', () => {
    expect(derivedChips(player({ contractExpires: '2027-06-30', gameDate: '2026-08-01' }), undefined)).toHaveLength(1);
  });

  it('derivedChips_None_WhenNoContractFieldOrAge', () => {
    // Age never gives a chip: the owner chose not to derive U21 (2026-12-04).
    expect(derivedChips(player({ age: 18 }), '2026-08-01')).toEqual([]);
  });

  it('tagChips_InTagOrder_WithoutArchivedOrUnknownTags', () => {
    const tags = [tag('t1', 'First Team', 0), tag('t2', 'Loans', 1, true), tag('t3', 'Sell', 2)];
    expect(tagChips(player({ tagIds: ['t3', 'gone', 't2', 't1'] }), tags)).toEqual([
      { text: 'First Team', kind: 'tag' },
      { text: 'Sell', kind: 'tag' },
    ]);
  });

  it('cardContent_PutsDerivedChipsBeforeTags', () => {
    const content = cardContent(player({ contractExpires: 'none', tagIds: ['t1'] }), 'registration', [tag('t1', 'Sell', 0)], roles, NONE, '2026-08-01');
    expect(content.chips.map((c) => c.text)).toEqual(['No contract', 'Sell']);
  });

  it('cardContent_RolesView_ShowsBestInAndOutWithPlusMinus', () => {
    const content = cardContent(player({ attrs: attrsOf(12, { Pace: { lo: 8, hi: 18 } }) }), 'roles', [], roles, NONE, '2026-08-01');
    expect(content.lines).toHaveLength(2);
    for (const line of content.lines) {
      expect(line.text).toMatch(/^\d+\.\d$/);
      expect(line.pm).toMatch(/^(±\d+)?$/);
      // No preferred roles, so these are the best of every role, shown as fallbacks.
      expect(line.fallback).toBe(true);
    }
  });

  it('cardContent_RolesView_ShowsDashes_WhenRolesNotLoaded', () => {
    const content = cardContent(player(), 'roles', [], null, NONE, '2026-08-01');
    expect(content.lines.map((l) => [l.label, l.text])).toEqual([
      ['Best in', '–'],
      ['Best out', '–'],
    ]);
  });

  it('cardContent_ContractView_ShowsSalaryExpiryAndPlayingTime', () => {
    const content = cardContent(
      player({ salary: { lo: 23_500, hi: 23_500 }, contractExpires: '2027-06-30', playingTime: 'Regular Starter', onLoan: true }),
      'contract',
      [],
      roles,
      NONE,
      '2026-08-01',
    );
    expect(content.lines).toEqual([
      { label: 'Salary', text: '$23.5K' },
      { label: 'Expires', text: '6/30/2027', warn: true },
      { label: 'Playing time', text: 'Regular Starter', badge: 'Loan' },
    ]);
  });

  it('cardContent_ContractView_ShowsNA_ForNoContract_AndDashes_WhenUnknown', () => {
    const content = cardContent(player({ contractExpires: 'none', salary: 'none' }), 'contract', [], roles, NONE, '2026-08-01');
    expect(content.lines.map((l) => l.text)).toEqual(['N/A', 'N/A', '–']);
  });

  it('cardContent_RegistrationView_ShowsAgeAndPositions', () => {
    const content = cardContent(player({ age: 19 }), 'registration', [], roles, NONE, '2026-08-01');
    expect(content.lines).toEqual([
      { label: 'Age', text: '19' },
      { label: 'Positions', text: 'M (R), AM (RL)', title: 'M (R), AM (RL)' },
    ]);
  });
});
