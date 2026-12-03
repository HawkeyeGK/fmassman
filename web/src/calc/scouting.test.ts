import { describe, expect, it } from 'vitest';
import { personalityRank, personalityTier, playingTimeRank, playingTimeTier } from './scouting';

// Ported from ScoutingConstantsTests (FM26), plus the colour tiers from RosterItemViewModel.

describe('scouting', () => {
  it('GetPersonalityRank_ReturnsCorrectRank_ForKnownType', () => {
    expect(personalityRank('Model Citizen')).toBe(1);
    expect(personalityRank('Temperamental')).toBe(66);
  });

  it('GetPersonalityRank_ReturnsDefault_ForUnknownOrEmpty', () => {
    expect(personalityRank('Unknown Type')).toBe(50);
    expect(personalityRank('')).toBe(50);
    expect(personalityRank(undefined)).toBe(50);
  });

  it('GetPlayingTimeRank_ReturnsCorrectRank', () => {
    expect(playingTimeRank('Star Player')).toBe(1);
    expect(playingTimeRank('Surplus to Requirements')).toBe(8);
  });

  it('GetPlayingTimeRank_ReturnsDefault_ForUnknown', () => {
    expect(playingTimeRank('Water Boy')).toBe(99);
    expect(playingTimeRank(undefined)).toBe(99);
  });

  it('GetPersonalityRank_IsCaseInsensitive', () => {
    expect(personalityRank('model citizen')).toBe(1);
    expect(personalityRank('MODEL CITIZEN')).toBe(1);
  });

  it('GetPlayingTimeRank_IsCaseInsensitive', () => {
    expect(playingTimeRank('star player')).toBe(1);
    expect(playingTimeRank('STAR PLAYER')).toBe(1);
  });

  it('personalityTier_FollowsTheRanks', () => {
    expect(personalityTier('Professional')).toBe('elite');
    expect(personalityTier('Resilient')).toBe('strong');
    expect(personalityTier('Balanced')).toBeNull();
    expect(personalityTier('Sporting')).toBe('warn');
    expect(personalityTier('Slack')).toBe('warn');
    // An unknown personality ranks 50, which FM26 coloured as a warning.
    expect(personalityTier('Unknown Type')).toBe('warn');
    expect(personalityTier(undefined)).toBeNull();
  });

  it('playingTimeTier_MarksTheTopRolesAndLoans', () => {
    expect(playingTimeTier('Star Player')).toBe('gold');
    expect(playingTimeTier('important player')).toBe('elite');
    expect(playingTimeTier('Regular Starter')).toBe('strong');
    expect(playingTimeTier('Out On Loan')).toBe('warn');
    expect(playingTimeTier('Squad Player')).toBeNull();
    expect(playingTimeTier(undefined)).toBeNull();
  });
});
