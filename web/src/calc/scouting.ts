// Personality and playing-time ranks and colour tiers, ported as they are from ScoutingConstants
// and RosterItemViewModel in the previous version (docs/FM27-DESIGN.md section 5). Lower rank is
// better. Unknown values get the previous version's defaults.

const PERSONALITY_RANK: ReadonlyMap<string, number> = new Map(
  Object.entries({
    // Elite
    'Model Citizen': 1, Perfectionist: 2, Resolute: 3, 'Model Professional': 4, Professional: 5,
    // Strong
    'Fairly Professional': 10, Spirited: 11, Resilient: 12,
    // Acceptable
    Driven: 20, 'Very Ambitious': 21, Unsporting: 22, Realist: 23, 'Iron Willed': 24, 'Born Leader': 25,
    Mercenary: 26, Fickle: 27, Ambitious: 28, Leader: 29, 'Charismatic Leader': 30, 'Fairly Loyal': 31,
    'Fairly Sporting': 32, Balanced: 33,
    // Avoid
    Sporting: 40, Spineless: 41, 'Low Self Belief': 42, Honest: 43, 'Light-Hearted': 44, 'Fairly Ambitious': 45,
    'Fairly Determined': 46, Determined: 47, 'Very Loyal': 48, Loyal: 49,
    // Bad
    Devoted: 60, 'Low Determination': 61, 'Easily Discouraged': 62, Temperamental: 66, Unambitious: 67,
    Jovial: 68, Casual: 69, Slack: 70,
  }).map(([k, v]) => [k.toLowerCase(), v]),
);

const PLAYING_TIME_RANK: ReadonlyMap<string, number> = new Map(
  Object.entries({
    'Star Player': 1, 'Important Player': 2, 'Regular Starter': 3, 'Squad Player': 4, 'Impact Sub': 5,
    'Fringe Player': 6, Youngster: 7, 'Surplus to Requirements': 8, 'On Loan': 99,
  }).map(([k, v]) => [k.toLowerCase(), v]),
);

export function personalityRank(personality: string | undefined): number {
  if (!personality?.trim()) return 50;
  return PERSONALITY_RANK.get(personality.trim().toLowerCase()) ?? 50;
}

export function playingTimeRank(playingTime: string | undefined): number {
  if (!playingTime?.trim()) return 99;
  return PLAYING_TIME_RANK.get(playingTime.trim().toLowerCase()) ?? 99;
}

export type Tier = 'gold' | 'elite' | 'strong' | 'warn';

/** The colour tier for a personality: elite under rank 10, strong under 20, a warning from 40. */
export function personalityTier(personality: string | undefined): Tier | null {
  if (!personality?.trim()) return null;
  const rank = personalityRank(personality);
  if (rank < 10) return 'elite';
  if (rank < 20) return 'strong';
  if (rank >= 40) return 'warn';
  return null;
}

/** The colour tier for playing time: Star gold, Important elite, Regular strong, any loan a warning. */
export function playingTimeTier(playingTime: string | undefined): Tier | null {
  const pt = playingTime?.trim().toLowerCase();
  if (!pt) return null;
  if (pt === 'star player') return 'gold';
  if (pt === 'important player') return 'elite';
  if (pt === 'regular starter') return 'strong';
  if (pt.includes('loan')) return 'warn';
  return null;
}
