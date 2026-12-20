/**
 * Centralized runtime configuration for Phase 1 / Phase 2 transition.
 * Never store private LLM or database API keys in frontend environment variables.
 */
export const SERVICE_CONFIG = {
  useMockServices: import.meta.env.VITE_USE_MOCK_SERVICES !== 'false',
  apiBaseUrl: import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000/api/v1',
  storageKey: 'nexusai.phase1.state.v1',
  simulatedChatDelayMs: { min: 650, max: 1200 },
  simulatedResearchDelayMs: 950,
} as const;
