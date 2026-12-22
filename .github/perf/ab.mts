// test packages under main's tracer, #1078's and none, on one machine, one after the other.
import { execFileSync, spawnSync } from 'node:child_process'
import { appendFileSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
const [, , origin, order] = process.argv as string[]
const { projectInstall } = await import(`${process.cwd()}/apps/effect-ci/src/standalone-program.ts`)
const at = '/workspace/repository'
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([n]) => !/^(GITHUB|RUNNER|EFFECT_CI|npm_|ACTIONS)/i.test(n))), HOME: '/home/node', CI: 'true', PNPM_CONFIG_STORE_DIR: '/store', PNPM_CONFIG_SIDE_EFFECTS_CACHE: 'false', EFFECT_CI_NO_LOCAL: '1', EFFECT_CI_HOSTED_APPROVALS: '1', EFFECT_CI_HOST_WORKSPACE: '1' } as NodeJS.ProcessEnv
const sh = (command: string, more = {}) => spawnSync('/bin/sh', ['-c', command], { cwd: at, encoding: 'utf8', env: { ...env, ...more }, maxBuffer: 1 << 28 })
execFileSync('git', ['clone', '-q', origin, at])
const install = sh(projectInstall('pnpm install --frozen-lockfile'))
if (install.status) throw Error(install.stdout + install.stderr)
let n = 0
for (const which of ['warm', ...order.split(',')]) {
  sh(`git clean -xfdq -e node_modules; git checkout -q .; find . -type d \\( -name .vite -o -name .vite-temp -o -name .cache \\) -path '*node_modules*' -prune -exec rm -rf {} +; rm -rf /tmp/skill-* /tmp/vitest*`)
  for (const name of readdirSync('/home/node')) if (name !== '.vite-plus') rmSync(`/home/node/${name}`, { recursive: true, force: true })
  const run = 'effect-ci run testPackages --format=text', s = Date.now()
  const done = which === 'none' || which === 'warm' ? sh(run) : sh(`/tracers/${which} --end-leftovers /tmp/t.json /bin/sh -c '${run}'`, { EFFECT_CI_TRACED: '1' })
  const text = done.stdout + done.stderr
  writeFileSync(`/out/ab-${++n}-${which}.log`, text)
  const line = `AB ${which} exit ${done.status} ${((Date.now() - s) / 1000).toFixed(1)}s timeouts ${(text.match(/Test timed out/g) ?? []).length} load ${readFileSync('/proc/loadavg', 'utf8').slice(0, 14)}`
  console.log(line)
}
