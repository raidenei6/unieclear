export function logServerError(
  context: string,
  error: unknown,
  meta?: Record<string, string | undefined>
) {
  const message = error instanceof Error ? error.message : String(error);
  console.error(`[${context}]`, message, meta ?? {});
}
