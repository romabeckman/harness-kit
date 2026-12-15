/** A non-negative invocation timeout overrides the runner's own timeout. */
export function resolveTimeout(timeoutMs: number | undefined, fallback: number | undefined): number | undefined {
  return typeof timeoutMs === 'number' && Number.isFinite(timeoutMs) && timeoutMs >= 0 ? timeoutMs : fallback
}
