import * as CI from 'effect-ci'

/** A check: its commands, one after another, in the installed checkout. The host runs the Node of `.node-version`. */
function check(name: string, ...commands: ReadonlyArray<string>) {
  return CI.step(name, function* () {
    const workspace = yield* CI.workspace
    for (const command of commands) {
      yield* workspace.exec(command)
    }
  })
}

// The messages are generated, and every check that compiles them needs them first.
const messages = 'pnpm -C packages/i18n generate'

export const typecheck = check('typecheck', 'vp run typecheck')
export const lint = check('lint', messages, 'vp run lint')
export const generated = check(
  'generated files',
  'pnpm run check:agent-docs',
  'pnpm run check:migrations'
)
export const deadCode = check('dead code', 'vp run dead-code')
export const testWeb = check(
  'test web',
  messages,
  "vp run --filter web --filter '!b2b-saas-starter' --fail-if-no-match test"
)
export const testCapabilities = check(
  'test capabilities',
  messages,
  "vp run --filter capabilities --filter '!b2b-saas-starter' --fail-if-no-match test"
)
export const testPackages = check(
  'test packages',
  messages,
  "vp run --filter '!web' --filter '!capabilities' --filter '!b2b-saas-starter' --concurrency-limit 1 --fail-if-no-match test",
  'pnpm run test:scripts'
)
export const build = check('build', 'vp run build')

const checks = CI.all([
  typecheck,
  lint,
  generated,
  deadCode,
  testWeb,
  testCapabilities,
  testPackages,
  build
])

export default CI.on(['Push', 'PullRequest', 'MergeQueue'], () => checks)
