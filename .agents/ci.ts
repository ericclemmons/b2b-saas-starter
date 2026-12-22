import * as CI from '@effect-ci/ci'

const run = (name: string, ...commands: ReadonlyArray<string>) =>
  CI.step(name, function* () {
    // The Node.js version in .node-version.
    const node = yield* CI.Toolchain.node(yield* CI.workspace)
    for (const command of commands) yield* node.exec(command)
  })

export const typecheck = run('typecheck', 'vp run typecheck')
export const lint = run('lint', 'vp run lint')
export const format = run('format', 'vp run format:check')
export const deadCode = run('dead code', 'vp run dead-code')
export const generated = run(
  'generated files',
  'pnpm run check:agent-docs',
  'pnpm run check:migrations'
)

const i18n = 'pnpm -C packages/i18n generate'
export const testWeb = run(
  'test web',
  i18n,
  "vp run --filter web --filter '!b2b-saas-starter' --fail-if-no-match test"
)
export const testCapabilities = run(
  'test capabilities',
  i18n,
  "vp run --filter capabilities --filter '!b2b-saas-starter' --fail-if-no-match test"
)
export const testPackages = run(
  'test packages',
  i18n,
  "vp run --filter '!web' --filter '!capabilities' --filter '!b2b-saas-starter' --concurrency-limit 1 --fail-if-no-match test",
  'pnpm run test:scripts'
)
export const build = run('build', 'vp run build')

const checks = CI.all([
  typecheck,
  lint,
  format,
  deadCode,
  generated,
  testWeb,
  testCapabilities,
  testPackages,
  build
])

export default CI.on(['Push', 'PullRequest', 'MergeQueue'], () => checks)
