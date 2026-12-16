/**
 * Deterministic sample GitHub dataset used when profile/data/github.json is absent.
 */
import { seededNoise } from './theme.mjs';

function formatIsoDate(date) {
  return date.toISOString().slice(0, 10);
}

export function createSampleGitHubData(username) {
  const endDate = new Date('2026-12-16T00:00:00Z');
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - 52 * 7 - endDate.getUTCDay());

  const weeks = [];
  let totalContributions = 0;
  let cursor = new Date(startDate);

  // Place a crisp 21-day longest streak in autumn and an active 7-day current streak.
  const longestStartIdx = 36 * 7 + 1;
  const longestEndIdx = longestStartIdx + 20;
  const totalDays = Math.round((endDate - startDate) / 86400000) + 1;
  const currentStartIdx = totalDays - 7;

  let dayCounter = 0;
  for (let w = 0; w < 53; w++) {
    const contributionDays = [];
    for (let d = 0; d < 7; d++) {
      if (cursor > endDate) break;

      let count = 0;
      if (dayCounter >= longestStartIdx && dayCounter <= longestEndIdx) {
        count = 4 + Math.floor(seededNoise(dayCounter + 101) * 7);
      } else if (dayCounter >= currentStartIdx) {
        count = 3 + Math.floor(seededNoise(dayCounter + 202) * 6);
      } else {
        const r = seededNoise(dayCounter * 17 + 7);
        const weekendDip = d === 0 || d === 6 ? 0.22 : 0;
        if (r > 0.36 + weekendDip) {
          count = Math.floor(Math.pow((r - 0.36) / 0.64, 1.5) * 11) + 1;
        }
      }

      let contributionLevel = 'NONE';
      if (count >= 9) contributionLevel = 'FOURTH_QUARTILE';
      else if (count >= 6) contributionLevel = 'THIRD_QUARTILE';
      else if (count >= 3) contributionLevel = 'SECOND_QUARTILE';
      else if (count >= 1) contributionLevel = 'FIRST_QUARTILE';

      totalContributions += count;
      contributionDays.push({
        date: formatIsoDate(cursor),
        contributionCount: count,
        contributionLevel
      });

      cursor.setUTCDate(cursor.getUTCDate() + 1);
      dayCounter++;
    }
    if (contributionDays.length > 0) {
      weeks.push({ contributionDays });
    }
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 842,
      prs: 64,
      issues: 37,
      stars: 128,
      repos: 24,
      followers: 49
    },
    languages: [
      { name: 'TypeScript', percent: 42 },
      { name: 'JavaScript', percent: 26 },
      { name: 'Python', percent: 15 },
      { name: 'CSS', percent: 10 },
      { name: 'Shell', percent: 7 }
    ],
    calendar: {
      totalContributions,
      weeks
    }
  };
}
