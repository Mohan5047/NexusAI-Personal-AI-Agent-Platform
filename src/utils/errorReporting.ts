/**
 * Lightweight frontend error reporting hook.
 * Ready to forward events to Sentry when VITE_SENTRY_DSN is configured in Phase 4+ deployments.
 */
export interface ErrorReportPayload {
  context: string;
  message: string;
  timestamp: string;
}

export function reportFrontendError(context: string, error: unknown): void {
  const message = error instanceof Error ? error.message : String(error);
  const payload: ErrorReportPayload = {
    context,
    message,
    timestamp: new Date().toISOString(),
  };
  if (import.meta.env.DEV) {
    console.error('[NexusAI]', payload);
  }
}
