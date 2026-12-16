import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

const types = 'feat|fix|docs|test|refactor|perf|style|build|ci|chore|revert'
const header = new RegExp('^(' + types + ')(\\([a-z0-9][a-z0-9._/-]*\\))?!?: \\S.*$')
const work = /^(feature|fix|docs|chore|refactor|test|ci|build|perf|style)\/[a-z0-9]+(-[a-z0-9]+)*$/
const hotfix = /^hotfix\/[a-z0-9]+(-[a-z0-9]+)*$/
const release = /^release\/v?\d+\.\d+\.\d+$/

function validate(text) {
  if (!header.test(text)) {
    throw new Error('Use Conventional Commits. Exemplo válido — feat(turmas): filtra turmas por turno')
  }
}

function validatePullRequest(pr) {
  const base = pr.base.ref
  const source = pr.head.ref
  const valid =
    (base === 'dev' && (work.test(source) || hotfix.test(source) || source === 'main')) ||
    (base === 'main' && (source === 'dev' || release.test(source) || hotfix.test(source)))
  if (!valid) throw new Error('Origem e destino incompatíveis. Consulte o fluxo em CONTRIBUTING.md.')
  validate(pr.title)
}

function validateHistory(head, base) {
  const isSha = (value) => /^[0-9a-f]{40,64}$/.test(value)
  if (!isSha(head) || (base && !isSha(base))) throw new Error('Identificador de commit inválido.')
  const revision = !base || /^0+$/.test(base) ? head : base + '..' + head
  const messages = execFileSync('git', ['log', '--no-merges', '--format=%H %s', revision, '--'], {
    encoding: 'utf8',
  })
  for (const row of messages.split('\n').filter(Boolean)) {
    const boundary = row.indexOf(' ')
    try {
      validate(row.slice(boundary + 1))
    } catch (error) {
      throw new Error(row.slice(0, 10) + ' — ' + error.message)
    }
  }
}

const [option, argument] = process.argv.slice(2)
try {
  if (option === '--file') {
    const first = readFileSync(argument, 'utf8').split(/\r?\n/, 1)[0]
    validate(first)
  } else if (option === '--ci') {
    const event = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'))
    if (event.pull_request) {
      const pr = event.pull_request
      validatePullRequest(pr)
      validateHistory(pr.head.sha, pr.base.sha)
    } else {
      validateHistory(process.env.GITHUB_SHA, event.before)
    }
  } else if (option === '--history') {
    validateHistory(execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim())
  } else {
    throw new Error('Informe --file, --ci ou --history.')
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
