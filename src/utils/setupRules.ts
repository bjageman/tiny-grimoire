import { getDistribution } from '../constants';

interface SetupOptions {
  extraOutsiders?: number;
  maxOutsiders?: number;
}

export function getSetupRules(roleIds: ReadonlySet<string>, playerCount: number, { extraOutsiders = 0, maxOutsiders = Infinity }: SetupOptions = {}) {
  const base = getDistribution(playerCount);
  const has = (id: string) => roleIds.has(id);
  const legion = has('legion');
  let expectedDemon = base.demon;
  let expectedMinion = base.minion;

  if (legion) {
    expectedDemon = Math.ceil(playerCount / 2);
    expectedMinion = 0;
  } else if (has('atheist')) {
    expectedDemon = 0;
    expectedMinion = 0;
  } else {
    if (has('lilmonsta')) {
      expectedDemon -= 1;
      expectedMinion += 1;
    }
    if (has('lordoftyphon')) expectedMinion += 1;
    if (has('summoner')) expectedDemon -= 1;
  }
  if (has('kazali')) expectedMinion = 0;
  expectedDemon = Math.max(0, expectedDemon);

  const hasFlexibleGoodCounts = legion || has('atheist') || has('kazali') || has('xaan') || has('lordoftyphon');
  const possibleOutsiders = new Set<number>();
  if (hasFlexibleGoodCounts) {
    const maximum = legion ? playerCount : Math.max(0, playerCount - expectedDemon - expectedMinion);
    for (let count = 0; count <= maximum; count++) possibleOutsiders.add(count);
  } else {
    const fixedDelta = (has('baron') ? 2 : 0) + (has('fanggu') ? 1 : 0) - (has('vigormortis') ? 1 : 0) + extraOutsiders;
    const godfather = has('godfather') ? [-1, 1] : [0];
    const balloonist = has('balloonist') ? [0, 1] : [0];
    const huntsman = has('huntsman') ? [0, 1] : [0];
    const hermit = has('hermit') ? [-1, 0] : [0];
    for (const gf of godfather) {
      for (const bal of balloonist) {
        for (const hunt of huntsman) {
          for (const herm of hermit) {
            possibleOutsiders.add(Math.min(maxOutsiders, Math.max(0, base.outsider + fixedDelta + gf + bal + hunt + herm)));
          }
        }
      }
    }
  }

  return { expectedDemon, expectedMinion, hasFlexibleGoodCounts, validOutsiders: [...possibleOutsiders].sort((a, b) => a - b) };
}
