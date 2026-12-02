import { describe, expect, it } from 'vitest';
import { ATTR_KEYS, type Attrs } from './attrs';
import { derived } from './derived';
import { roleFits, rolesFromBaseline, type BaselineRole, type Phase } from './roleFit';
import golden from './__fixtures__/fm26-golden.json';
import baseline from './roles.json';

// The golden fixture was produced by the previous (.NET) version of the app at tag fm26-final,
// with the same roles.json (cutover step 3, branch fm26-golden). Every derived value and role fit
// must match to one decimal. Role fits are matched by roleId, because many roles tie.

interface GoldenFit { roleId: string; roleName: string; category: string; score: number }
interface GoldenPlayer {
  name: string;
  isGoalkeeper: boolean;
  attrs: Record<string, number>;
  expected: {
    speed: number; dna: number; aggressiveDefense: number; cautiousDefense: number;
    directAttack: number; possessionAttack: number; gegenpress: number;
    inPossession: GoldenFit[]; outPossession: GoldenFit[];
  };
}

const roles = rolesFromBaseline(baseline as unknown as BaselineRole[]);
const players = (golden as { players: GoldenPlayer[] }).players;

function toAttrs(raw: Record<string, number>): Attrs {
  const attrs = {} as Attrs;
  for (const key of ATTR_KEYS) {
    const value = raw[key];
    if (value === undefined) throw new Error(`Fixture is missing ${key}`);
    attrs[key] = value;
  }
  return attrs;
}

describe('golden fixture', () => {
  it('goldenFixture_HasSixPlayers', () => {
    expect(players).toHaveLength(6);
  });

  for (const player of players) {
    const attrs = toAttrs(player.attrs);

    it(`derived_MatchesPreviousVersion_For_${player.name}`, () => {
      const d = derived(attrs);
      expect(d.speed.value).toBe(player.expected.speed);
      expect(d.dna.value).toBe(player.expected.dna);
      expect(d.aggressiveDefense.value).toBe(player.expected.aggressiveDefense);
      expect(d.cautiousDefense.value).toBe(player.expected.cautiousDefense);
      expect(d.directAttack.value).toBe(player.expected.directAttack);
      expect(d.possessionAttack.value).toBe(player.expected.possessionAttack);
      expect(d.gegenpress.value).toBe(player.expected.gegenpress);
    });

    for (const [phase, expected] of [
      ['InPossession', player.expected.inPossession],
      ['OutPossession', player.expected.outPossession],
    ] as [Phase, GoldenFit[]][]) {
      it(`roleFits_MatchesPreviousVersion_For_${player.name}_${phase}`, () => {
        const fits = roleFits(attrs, player.isGoalkeeper, roles, phase);
        expect(fits.map((f) => f.roleId).sort()).toEqual(expected.map((f) => f.roleId).sort());
        const byId = new Map(fits.map((f) => [f.roleId, f]));
        for (const want of expected) {
          const got = byId.get(want.roleId);
          expect(got?.score.value, want.roleId).toBe(want.score);
          expect(got?.roleName).toBe(want.roleName);
          expect(got?.category).toBe(want.category);
        }
      });
    }
  }
});
