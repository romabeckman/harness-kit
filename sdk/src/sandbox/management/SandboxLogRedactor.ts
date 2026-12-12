export interface SanitizedSandboxLogs {
  readonly lines: readonly string[]
  readonly omitted: number
}

const MAX_LOG_LINE = 4_096
const MAX_TOTAL_CHARS = 24_000

export class SandboxLogRedactor {
  static redact(raw: string, maxLines = 100): SanitizedSandboxLogs {
    const limit = Math.max(1, Math.min(200, Math.floor(maxLines)))
    const input = raw.split(/\r?\n/).filter(Boolean)
    const tail = input.slice(-limit)
    let omitted = input.length - tail.length
    let total = 0
    const lines: string[] = []
    for (const original of tail) {
      if (original.length > MAX_LOG_LINE || total + original.length > MAX_TOTAL_CHARS) {
        omitted += 1
        continue
      }
      let line = original
        .replace(/\b(Bearer\s+)[A-Za-z0-9._~+/=-]+/gi, '$1[REDACTED]')
        .replace(/\b((?:api[_-]?key|access[_-]?token|refresh[_-]?token|password|passwd|secret|credential|auth[_-]?token)\s*[:=]\s*)[^\s,;]+/gi, '$1[REDACTED]')
        .replace(/\b(?:sk-ant-[A-Za-z0-9_-]{8,}|sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9_]{8,}|github_pat_[A-Za-z0-9_]{8,})\b/g, '[REDACTED]')
      if (/-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:password|secret|token|credential)\s*[:=]\s*\[?\S{24,}/i.test(line)) {
        omitted += 1
        continue
      }
      if (line.length > MAX_LOG_LINE) line = line.slice(0, MAX_LOG_LINE)
      total += line.length
      lines.push(line)
    }
    return { lines, omitted }
  }
}
