export function stripUtf8Bom(value: string): string {
  return value.replace(/^\uFEFF/, '')
}
