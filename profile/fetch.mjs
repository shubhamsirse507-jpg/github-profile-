import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const CONFIG_PATH = path.join(__dirname, 'config.json');
const OUTPUT_DIR = path.join(__dirname, 'data');
const OUTPUT_PATH = path.join(OUTPUT_DIR, 'github.json');

const GRAPHQL_QUERY = `
  query ProfileData($login: String!, $after: String) {
    user(login: $login) {
      login
      followers {
        totalCount
      }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        restrictedContributionsCount
        contributionCalendar {
          totalContributions
          weeks {
            contributionDays {
              date
              contributionCount
              contributionLevel
            }
          }
        }
      }
      repositories(
        first: 100
        after: $after
        ownerAffiliations: OWNER
        isFork: false
        privacy: PUBLIC
        orderBy: { field: STARGAZERS, direction: DESC }
      ) {
        totalCount
        pageInfo {
          hasNextPage
          endCursor
        }
        nodes {
          name
          stargazerCount
          languages(first: 10, orderBy: { field: SIZE, direction: DESC }) {
            edges {
              size
              node {
                name
                color
              }
            }
          }
        }
      }
    }
  }
`;

async function graphqlRequest(token, query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'github-profile-cards'
    },
    body: JSON.stringify({ query, variables })
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`GitHub GraphQL HTTP ${response.status}: ${body}`);
  }

  const payload = await response.json();
  if (payload.errors?.length) {
    throw new Error(`GitHub GraphQL error: ${payload.errors.map((e) => e.message).join('; ')}`);
  }

  return payload.data;
}

async function main() {
  const token = process.env.GITHUB_TOKEN?.trim();
  if (!token) {
    console.log('GITHUB_TOKEN is not set. Skipping GitHub data fetch; render will use sample data.');
    return;
  }

  const configRaw = await fs.readFile(CONFIG_PATH, 'utf8');
  const config = JSON.parse(configRaw);
  const username = config.username;

  if (!username) {
    throw new Error('Missing "username" in profile/config.json');
  }

  let after = null;
  let userSnapshot = null;
  const repoNodes = [];

  do {
    const data = await graphqlRequest(token, GRAPHQL_QUERY, { login: username, after });
    const user = data?.user;
    if (!user) {
      throw new Error(`GitHub user "${username}" not found.`);
    }

    if (!userSnapshot) {
      userSnapshot = user;
    }

    repoNodes.push(...(user.repositories?.nodes ?? []));
    const pageInfo = user.repositories?.pageInfo;
    after = pageInfo?.hasNextPage ? pageInfo.endCursor : null;
  } while (after);

  let stars = 0;
  const languageMap = new Map();

  for (const repo of repoNodes) {
    stars += repo.stargazerCount ?? 0;
    for (const edge of repo.languages?.edges ?? []) {
      const langName = edge.node?.name;
      if (!langName) continue;
      const prev = languageMap.get(langName) ?? {
        name: langName,
        color: edge.node?.color || '#888888',
        size: 0
      };
      prev.size += edge.size ?? 0;
      languageMap.set(langName, prev);
    }
  }

  const totalLangBytes = Array.from(languageMap.values()).reduce((sum, item) => sum + item.size, 0);
  const languages = Array.from(languageMap.values())
    .sort((a, b) => b.size - a.size)
    .map((item) => ({
      ...item,
      percent: totalLangBytes > 0 ? Number(((item.size / totalLangBytes) * 100).toFixed(2)) : 0
    }));

  const contrib = userSnapshot.contributionsCollection;
  const calendar = contrib.contributionCalendar;

  const output = {
    fetchedAt: new Date().toISOString(),
    username,
    stats: {
      commits: (contrib.totalCommitContributions ?? 0) + (contrib.restrictedContributionsCount ?? 0),
      prs: contrib.totalPullRequestContributions ?? 0,
      issues: contrib.totalIssueContributions ?? 0,
      stars,
      repos: userSnapshot.repositories?.totalCount ?? repoNodes.length,
      followers: userSnapshot.followers?.totalCount ?? 0
    },
    languages,
    calendar: {
      totalContributions: calendar.totalContributions ?? 0,
      weeks: calendar.weeks ?? []
    }
  };

  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(OUTPUT_PATH, JSON.stringify(output, null, 2) + '\n', 'utf8');
  console.log(`Saved GitHub data for ${username} to ${path.relative(ROOT_DIR, OUTPUT_PATH)}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
