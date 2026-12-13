import { Cpu, Drama, Mic2, Music2, Sparkles, Trophy, Wrench, type LucideIcon } from 'lucide-react';

export interface CategoryVisual {
  label: string;
  stageLabel: string;
  gradientBar: string;
  glowTint: string;
  badgeClass: string;
  Icon: LucideIcon;
}

const categoryMap: Record<string, CategoryVisual> = {
  concert: {
    label: 'Concert',
    stageLabel: 'LIVE CONCERT STAGE',
    gradientBar: 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500',
    glowTint: 'group-hover:shadow-purple-500/15',
    badgeClass:
      'bg-purple-50 text-purple-700 border-purple-200/80 dark:bg-purple-500/15 dark:text-purple-300 dark:border-purple-400/30',
    Icon: Music2,
  },
  conference: {
    label: 'Conference',
    stageLabel: 'KEYNOTE STAGE & PODIUM',
    gradientBar: 'bg-gradient-to-r from-blue-600 via-indigo-500 to-cyan-500',
    glowTint: 'group-hover:shadow-indigo-500/15',
    badgeClass:
      'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30',
    Icon: Cpu,
  },
  sports: {
    label: 'Sports',
    stageLabel: 'ARENA COURT / PITCH FRONT',
    gradientBar: 'bg-gradient-to-r from-emerald-500 via-teal-500 to-cyan-500',
    glowTint: 'group-hover:shadow-emerald-500/15',
    badgeClass:
      'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-400/30',
    Icon: Trophy,
  },
  theatre: {
    label: 'Theatre',
    stageLabel: 'PROSCENIUM STAGE',
    gradientBar: 'bg-gradient-to-r from-rose-500 via-fuchsia-500 to-amber-500',
    glowTint: 'group-hover:shadow-rose-500/15',
    badgeClass:
      'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-500/15 dark:text-rose-300 dark:border-rose-400/30',
    Icon: Drama,
  },
  workshop: {
    label: 'Workshop',
    stageLabel: 'INSTRUCTOR FRONT',
    gradientBar: 'bg-gradient-to-r from-cyan-500 via-sky-500 to-indigo-500',
    glowTint: 'group-hover:shadow-sky-500/15',
    badgeClass:
      'bg-sky-50 text-sky-700 border-sky-200/80 dark:bg-sky-500/15 dark:text-sky-300 dark:border-sky-400/30',
    Icon: Wrench,
  },
  comedy: {
    label: 'Comedy',
    stageLabel: 'COMEDY CLUB STAGE',
    gradientBar: 'bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500',
    glowTint: 'group-hover:shadow-orange-500/15',
    badgeClass:
      'bg-amber-50 text-amber-800 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-400/30',
    Icon: Mic2,
  },
};

const defaultVisual: CategoryVisual = {
  label: 'Live Event',
  stageLabel: 'MAIN STAGE / SCREEN',
  gradientBar: 'bg-gradient-to-r from-indigo-600 via-violet-600 to-fuchsia-600',
  glowTint: 'group-hover:shadow-indigo-500/15',
  badgeClass:
    'bg-indigo-50 text-indigo-700 border-indigo-200/80 dark:bg-indigo-500/15 dark:text-indigo-300 dark:border-indigo-400/30',
  Icon: Sparkles,
};

export function getCategoryVisual(category: string): CategoryVisual {
  const key = category.trim().toLowerCase();
  return categoryMap[key] ?? { ...defaultVisual, label: category };
}
