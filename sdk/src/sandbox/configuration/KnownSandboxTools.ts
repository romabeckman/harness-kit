/** Project dependencies remain local; only these known CLI tools are image components. */
export const KNOWN_SANDBOX_TOOLS: ReadonlySet<string> = new Set(['vite', 'vitest', 'typescript', 'eslint', 'prettier', 'jest', 'tsx'])
