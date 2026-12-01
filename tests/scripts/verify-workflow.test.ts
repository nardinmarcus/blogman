import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { MIGRATION_STEP_NAME } from '../../scripts/verify-migrations-required.mjs'

const repoRoot = process.cwd()
const longMigrationTest = 'tests/migrations/migration-runner.test.ts'

function workflowJob(workflow: string, name: string) {
  const jobsStart = workflow.indexOf('\njobs:\n')
  const marker = `  ${name}:\n`
  const jobStart = workflow.indexOf(marker, jobsStart)

  if (jobsStart === -1 || jobStart === -1) {
    throw new Error(`Workflow job not found: ${name}`)
  }

  const remainingWorkflow = workflow.slice(jobStart + marker.length)
  const nextJob = remainingWorkflow.search(/\n  [a-zA-Z0-9_-]+:\n/)

  return nextJob === -1
    ? workflow.slice(jobStart)
    : workflow.slice(jobStart, jobStart + marker.length + nextJob)
}

describe('Verify workflow test partition', () => {
  it('keeps the quick suite complete except for the long migration runner', () => {
    const script = readFileSync(join(repoRoot, 'scripts', 'verify.sh'), 'utf8')
    const scriptLines = script.split('\n')

    expect(script).toContain(`LONG_MIGRATION_TEST="${longMigrationTest}"`)
    expect(script).toContain('if [[ "${MODE}" == "quick" ]]')
    expect(scriptLines).toContain('  npm run test:run -- --exclude "${LONG_MIGRATION_TEST}"')
    expect(script).toContain('npm run lint')
    expect(script.split('\n')).toContain('npx tsc --noEmit -p .')
    expect(script).toContain('npm run build')
    expect(script.match(/--exclude/g)).toHaveLength(1)
    expect(script.match(/tests\/migrations\/migration-runner\.test\.ts/g)).toHaveLength(1)
  })

  it('keeps quick and long verification as separate hard-fail jobs', () => {
    const workflow = readFileSync(join(repoRoot, '.github', 'workflows', 'verify.yml'), 'utf8')
    const quickJob = workflowJob(workflow, 'verify')
    const longJob = workflowJob(workflow, 'verify-migrations')

    expect(quickJob).toContain('timeout-minutes: 40')
    expect(quickJob.split('\n')).toContain('        run: npm run verify:quick')

    expect(longJob).toContain('timeout-minutes: 45')
    expect(longJob).toContain('fail-fast: false')
    expect(longJob).toContain('shard: [1, 2, 3, 4]')
    expect(longJob).toContain('MIGRATION_SHARD: ${{ matrix.shard }}/4')
    expect(workflow.match(/node-version: 22\n/g)).toHaveLength(2)
    expect(longJob.split('\n')).toContain(
      `        run: npm run test:run -- ${longMigrationTest} --reporter=verbose`,
    )
    expect(longJob).not.toMatch(/^    if:/m)

    for (const job of [quickJob, longJob]) {
      expect(job).not.toContain('continue-on-error')
      expect(job).not.toContain('|| true')
    }
  })

  it('runs only the quick and long verification jobs with read-only GitHub access', () => {
    const workflow = readFileSync(join(repoRoot, '.github', 'workflows', 'verify.yml'), 'utf8')

    expect(workflow).toContain('permissions:\n  contents: read\n  actions: read')
    expect(workflow.match(/^  [a-zA-Z0-9_-]+:\n    runs-on:/gm)).toHaveLength(2)
    expect(workflow).not.toMatch(/secrets\.|contents: write|actions: write/u)
  })

  it('requires migrations for every candidate and reports the actual test outcome', () => {
    const workflow = readFileSync(join(repoRoot, '.github', 'workflows', 'verify.yml'), 'utf8')
    const longJob = workflowJob(workflow, 'verify-migrations')

    expect(longJob).toContain('fetch-depth: 0')
    expect(longJob).toContain('id: migration-changes')
    expect(longJob).toContain('node scripts/verify-migrations-required.mjs')
    expect(longJob).toContain('required=true\\nreason=classifier-failed')
    expect(longJob).toContain('GH_TOKEN: ${{ github.token }}')
    expect(longJob).toContain(`- name: ${MIGRATION_STEP_NAME}`)
    expect(longJob).not.toContain('outputs.required')
    expect(longJob).not.toContain('not-required')
    // The only conditional is the always-run outcome report, never install/test.
    expect(longJob.match(/^        if:.*$/gm)).toEqual(['        if: always()'])
    expect(longJob).toContain('id: migration-tests')
    expect(longJob).toContain('MIGRATION_OUTCOME: ${{ steps.migration-tests.outcome }}')
    expect(longJob).toContain('GITHUB_RUN_ATTEMPT')
    expect(longJob).toContain('GITHUB_STEP_SUMMARY')
    expect(workflow).toContain('cancel-in-progress: true')
  })
})
