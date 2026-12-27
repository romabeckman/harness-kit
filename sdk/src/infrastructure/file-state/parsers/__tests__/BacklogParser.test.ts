import { describe, it, expect } from 'vitest'
import { BacklogParser } from '../BacklogParser'

const HEADER = '| ID | Title | Domain | Layer | Priority | Dependencies | Reworks | Score (TL) | Score (Adv) | Status |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |\n'

describe('BacklogParser', () => {
  it.each(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'])('preserves %s priority for planning', priority => {
    const md = HEADER + `| F001 | Feature | domain | backend | ${priority} | - | 0 | - | - | NOT_STARTED |\n`
    expect(BacklogParser.parse(md)[0].priorityLabel).toBe(priority)
  })
  it('parses backend layer', () => {
    const md = HEADER + '| **F001** | **Auth** | auth | backend | HIGH | None | 0 | - | - | NOT_STARTED |\n'
    const [f] = BacklogParser.parse(md)
    expect(f.layer).toBe('backend')
  })

  it('treats the bootstrap `None` dependency marker as no dependencies', () => {
    const md = HEADER + '| F001 | Core | core | frontend | CRITICAL | None | 0 | - | - | NOT_STARTED |\n'

    const [feature] = BacklogParser.parse(md)

    expect(feature.dependencies).toEqual([])
  })

  it('parses frontend layer', () => {
    const md = HEADER + '| **F002** | **Dashboard** | dashboard | frontend | MEDIUM | None | 0 | - | - | NOT_STARTED |\n'
    const [f] = BacklogParser.parse(md)
    expect(f.layer).toBe('frontend')
  })

  it('parses qa layer', () => {
    const md = HEADER + '| **F003** | **QA Suite** | qa_suite | qa | LOW | None | 0 | - | - | NOT_STARTED |\n'
    const [f] = BacklogParser.parse(md)
    expect(f.layer).toBe('qa')
  })

  it('returns null for unknown or omitted layer values', () => {
    const md = HEADER + '| **F004** | **Widget** | widget | unknown_value | LOW | None | 0 | - | - | NOT_STARTED |\n'
    const [f] = BacklogParser.parse(md)
    expect(f.layer).toBeNull()
  })

  it('parses all other fields correctly with new column', () => {
    const md = HEADER + '| **F001** | **Auth** | `auth` | `backend` | HIGH | F000 | 2 | 0.85 | 0.90 | COMPLETED |\n'
    const [f] = BacklogParser.parse(md)
    expect(f.id).toBe('F001')
    expect(f.title).toBe('Auth')
    expect(f.domain).toBe('auth')
    expect(f.layer).toBe('backend')
    expect(f.dependencies).toEqual(['F000'])
    expect(f.reworks).toBe(2)
    expect(f.scoreTL).toBe(0.85)
    expect(f.scoreAdv).toBe(0.90)
    expect(f.status).toBe('COMPLETED')
  })

  it('skips malformed rows gracefully', () => {
    const md = HEADER + '| incomplete |\n'
    expect(BacklogParser.parse(md)).toHaveLength(0)
  })
})

it('reads Objectives without shifting legacy fields', () => {
  const md = HEADER.replace('Title |', 'Title | Objectives |').replace('| --- |', '| --- | --- |')
    + '| F001 | Export | Preserve filters for @reports | export | backend | HIGH | None | 0 | - | - | COMPLETED |'
  expect(BacklogParser.parse(md)[0]).toMatchObject({
    objectives: 'Preserve filters for @reports', domain: 'export', status: 'COMPLETED',
  })
})
