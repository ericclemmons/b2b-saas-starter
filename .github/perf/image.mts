// The project's dependency image, by the host's own key and Dockerfile. Prints the key; writes the build and the check's install as scripts.
import { execFileSync } from 'node:child_process'
import { writeFileSync } from 'node:fs'
const [, , effectCi, project] = process.argv as [string, string, string, string]
const { dependencyKey, dependencyDockerfile } = await import(`${effectCi}/apps/effect-ci/src/dependency-image.ts`)
const { writtenBuildCommand } = await import(`${effectCi}/apps/effect-ci/src/host-images.ts`)
const { projectInstall } = await import(`${effectCi}/apps/effect-ci/src/standalone-program.ts`)
const git = (...args: string[]) => execFileSync('git', ['-C', project, ...args], { maxBuffer: 1 << 28 })
const types: Record<string, string> = { '040000': 'tree', '100644': 'blob', '100755': 'exec', '120000': 'symlink', '160000': 'commit' }
const source = {
  readCommit: async (revision: string) => ({ treeHash: git('rev-parse', `${revision}^{tree}`).toString().trim() }),
  readTree: async (hash: string) => git('ls-tree', '-z', hash).toString().split('\0').filter(Boolean).map((line) => {
    const [meta, name] = line.split('\t') as [string, string]
    const [mode, , at] = meta.split(' ') as [string, string, string]
    return { name, type: types[mode], hash: at }
  }),
  readBlob: async (hash: string) => { const b = git('cat-file', 'blob', hash); return { arrayBuffer: async () => new Uint8Array(b).buffer } },
}
const found = await dependencyKey(source, 'HEAD', '0.1.232')
console.log({ ...found, inputs: found.inputs?.length })
if (found.reason) process.exit(1)
writeFileSync('build.sh', writtenBuildCommand('deps', dependencyDockerfile(found), found.inputs))
writeFileSync('key', found.key)
writeFileSync('install.sh', projectInstall('pnpm install --frozen-lockfile'))
