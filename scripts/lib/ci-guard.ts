/**
 * Local-only guard. Generation/fetch commands call assertLocalOnly() first and refuse to run
 * when any common CI marker is present. CI must only EXECUTE committed test cases.
 *
 * Escape hatch for debugging the guard itself: ALLOW_GENERATION_IN_CI=i-understand (never set in CI).
 */
const CI_MARKERS = [
  'CI', // GitHub Actions, GitLab, CircleCI, Travis, Buildkite, most others
  'GITHUB_ACTIONS',
  'GITLAB_CI',
  'TF_BUILD', // Azure Pipelines
  'JENKINS_URL',
  'BUILDKITE',
  'CIRCLECI',
  'TEAMCITY_VERSION',
  'BITBUCKET_BUILD_NUMBER',
  'CODEBUILD_BUILD_ID',
];

export function detectCi(): string | undefined {
  return CI_MARKERS.find((k) => {
    const v = process.env[k];
    return v !== undefined && v !== '' && v.toLowerCase() !== 'false' && v !== '0';
  });
}

export function assertLocalOnly(command: string): void {
  const marker = detectCi();
  if (!marker) return;
  if (process.env.ALLOW_GENERATION_IN_CI === 'i-understand') {
    console.warn(`[ci-guard] ${command}: CI detected (${marker}) but ALLOW_GENERATION_IN_CI is set; continuing.`);
    return;
  }
  console.error(
    `[ci-guard] "${command}" is LOCAL-ONLY and refuses to run in CI (detected env var ${marker}).\n` +
      `CI only executes committed test cases: use "npm run test:ci" or "npm run test:scheduled".`,
  );
  process.exit(2);
}
