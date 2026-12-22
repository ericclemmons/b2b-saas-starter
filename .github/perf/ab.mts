// The first 80 s of test packages (its lint-rule tests) right after a fresh install, per tracer.
import { execFileSync, spawnSync } from 'node:child_process'
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
const [, , origin, order] = process.argv as string[]
const { projectInstall } = await import(`${process.cwd()}/apps/effect-ci/src/standalone-program.ts`)
const at = '/workspace/repository'
const env = { ...Object.fromEntries(Object.entries(process.env).filter(([n]) => !/^(GITHUB|RUNNER|EFFECT_CI|npm_|ACTIONS)/i.test(n))), HOME: '/home/node', CI: 'true', PNPM_CONFIG_STORE_DIR: '/store', PNPM_CONFIG_SIDE_EFFECTS_CACHE: 'false' } as NodeJS.ProcessEnv
const sh = (command: string, more = {}) => spawnSync('/bin/sh', ['-c', command], { cwd: at, encoding: 'utf8', env: { ...env, ...more }, maxBuffer: 1 << 28 })
let n = 0
for (const which of order.split(',')) {
  for (const pid of readdirSync('/proc')) if (/^\d+$/.test(pid) && ![1, process.pid, process.ppid].includes(+pid)) try { process.kill(+pid, 'SIGKILL') } catch {}
  for (const name of readdirSync('/home/node')) if (name !== '.vite-plus') rmSync(`/home/node/${name}`, { recursive: true, force: true })
  rmSync(at, { recursive: true, force: true }); rmSync('/workspace/.effect-ci-install', { recursive: true, force: true }); rmSync('/workspace/.effect-ci-install.json', { force: true })
  execFileSync('git', ['clone', '-q', origin, at])
  let s = Date.now()
  const install = sh(projectInstall('pnpm install --frozen-lockfile')), installed = Date.now() - s
  if (install.status) throw Error(install.stdout + install.stderr)
  s = Date.now()
  const run = 'effect-ci run testPackages --format=text', more = { EFFECT_CI_NO_LOCAL: '1', EFFECT_CI_HOSTED_APPROVALS: '1', EFFECT_CI_HOST_WORKSPACE: '1' }
  const done = which === 'none' ? sh(`timeout -k 2 80 ${run}`, more) : sh(`timeout -k 2 80 /tracers/${which} --end-leftovers /tmp/t.json /bin/sh -c '${run}'`, { ...more, EFFECT_CI_TRACED: '1' })
  const text = (done.stdout + done.stderr).replace(/\x1b\[[0-9;]*m/g, '')
  writeFileSync(`/out/cold-${++n}-${which}.log`, text)
  const files = [...text.matchAll(/src\/rules\/\S+ \(\d+ tests\S*.*?(\d+)ms/g)].map(m => +m[1]!).sort((a, b) => b - a), took = [...text.matchAll(/Duration +([\d.]+)s/g)].map(m => +m[1]!)
  console.log(`COLD ${which} exit ${done.status} ${((Date.now() - s) / 1000).toFixed(1)}s install ${(installed / 1000).toFixed(1)}s timeouts ${(text.match(/Test timed out/g) ?? []).length} suites ${took.slice(0, 4).join('/')} slowest rule files ${files.slice(0, 4).join(' ')} load ${readFileSync('/proc/loadavg', 'utf8').slice(0, 14)}`)
}
