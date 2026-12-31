import type { PortfolioSkill } from '../store/usePipBoyStore';

/** Existing portfolio self-assessments; not measured scientific levels. */
export const PORTFOLIO_SKILLS: PortfolioSkill[] = [
  // Core / Technical
  { name: 'React', level: 95, category: 'core' },
  { name: 'TypeScript', level: 90, category: 'core' },
  { name: 'Next.js', level: 85, category: 'core' },
  { name: 'JavaScript', level: 95, category: 'core' },
  { name: 'CSS/SASS', level: 85, category: 'core' },
  { name: 'Three.js', level: 40, category: 'core' },

  // Tools
  { name: 'Git', level: 90, category: 'tools' },
  { name: 'Jest/Testing', level: 80, category: 'tools' },
  { name: 'Cypress', level: 75, category: 'tools' },
  { name: 'Redux', level: 85, category: 'tools' },

  // Soft / Professional
  { name: 'Team Leadership', level: 85, category: 'soft' },
  { name: 'Code Review', level: 90, category: 'soft' },
  { name: 'Agile/SCRUM', level: 85, category: 'soft' },
  { name: 'Documentation', level: 80, category: 'soft' },
];
