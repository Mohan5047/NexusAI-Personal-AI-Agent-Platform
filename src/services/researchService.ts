import type { ResearchReport } from '../types';
import { generateId } from '../utils/id';
import { SERVICE_CONFIG } from './config';

/**
 * Abstracted research report service.
 * Phase 1 generates structured simulated reports locally without network access.
 * Phase 2 will delegate to a backend Research Agent graph with real web/doc retrieval.
 */
export const researchService = {
  async runResearch(topic: string): Promise<ResearchReport> {
    await new Promise((resolve) =>
      setTimeout(resolve, SERVICE_CONFIG.simulatedResearchDelayMs)
    );

    const normalized = topic.trim();
    const slug = normalized
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40);

    return {
      id: generateId('res'),
      topic: normalized,
      summary: `Simulated executive brief for "${normalized}". Current engineering practice emphasizes starting with a clear evaluation rubric, validating small prototypes early, and documenting architectural tradeoffs before scaling automation. Live web retrieval and citation verification will be enabled in Phase 2.`,
      keyFindings: [
        `Structured workflows around "${normalized}" reduce ambiguity and improve repeatability across teams.`,
        'Clear boundaries between data gathering, decision logic, and execution make debugging significantly easier.',
        'Incremental validation with realistic edge cases catches integration friction before production deployment.',
        'Lightweight observability and user-readable activity logs are essential for trust in AI-assisted systems.',
      ],
      recommendations: [
        `Define 3 measurable success criteria for your "${normalized}" initiative.`,
        'Document core assumptions and decisions inside the NexusAI Memory workspace.',
        'Break the next milestone into 2–3 focused tasks inside My Tasks with clear due dates.',
      ],
      sources: [
        {
          id: generateId('src'),
          title: `Practical Architecture Guide: ${normalized} (Mock Source)`,
          domain: 'docs.example.dev',
          url: `https://docs.example.dev/guides/${slug || 'topic'}`,
          snippet:
            'Simulated reference outlining foundational concepts, common design tradeoffs, and implementation checklists.',
          publishedDate: '2026-11-12',
        },
        {
          id: generateId('src'),
          title: `Applied Case Study on ${normalized} (Mock Source)`,
          domain: 'engineering.example.com',
          url: `https://engineering.example.com/cases/${slug || 'topic'}`,
          snippet:
            'Simulated summary highlighting measurable lessons learned during rollout and maintenance phases.',
          publishedDate: '2026-10-24',
        },
        {
          id: generateId('src'),
          title: `Evaluation Rubric & Best Practices (Mock Source)`,
          domain: 'research.example.org',
          url: `https://research.example.org/evals/${slug || 'topic'}`,
          snippet:
            'Simulated benchmark framework for comparing quality, latency, reliability, and operational complexity.',
          publishedDate: '2026-09-30',
        },
      ],
      createdAt: new Date().toISOString(),
      saved: false,
      isSimulated: true,
    };
  },
};
