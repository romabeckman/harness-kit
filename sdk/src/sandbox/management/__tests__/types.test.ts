import { describe, expect, it } from 'vitest'
import { createManagementPlan, validateManagementPlan, validateManagedDockerResource } from '../types'

describe('sandbox management contracts', () => {
  it('accepts an exact plan with a confirmation token bound to the listed resources', () => {
    const plan = createManagementPlan({ action: 'clean', projectId: 'project-1',
      resources: [{ kind: 'container', id: '0123456789abcdef0123456789abcdef', runId: 'run-1' }],
      pendingRunIds: ['run-1'], possibleLoss: ['run-1'], requiresConfirmation: true })
    expect(validateManagementPlan(plan).ok).toBe(true)
  })

  it('rejects destructive plans without exact IDs or a matching confirmation token', () => {
    const plan = createManagementPlan({ action: 'clean', projectId: 'project-1', resources: [{ kind: 'stage', id: 'c'.repeat(64), runId: 'run-1' }], pendingRunIds: ['run-1'], possibleLoss: ['run-1'], requiresConfirmation: true })
    expect(validateManagementPlan({ ...plan, confirmationToken: '' }).ok).toBe(false)
  })

  it('rejects prefix-only and malformed resources as unverified', () => {
    expect(validateManagedDockerResource({ kind: 'container', id: 'container', name: 'harness-project-1-unknown', state: 'running' }).ok).toBe(false)
    expect(validateManagedDockerResource({ kind: 'container', id: '0123456789abcdef', name: 'harness-x', state: 'running', owner: 'other', projectId: 'project-1', runId: 'run-1' }).ok).toBe(false)
  })
})
