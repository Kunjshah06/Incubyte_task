import { Cpu, Drama, Mic2, Music2, Sparkles, Trophy, Wrench, type LucideIcon } from 'lucide-react';

export interface CategoryVisual {
  label: string;
  accentBar: string;
  headerBg: string;
  badgeClass: string;
  Icon: LucideIcon;
}

const categoryMap: Record<string, CategoryVisual> = {
  concert: {
    label: 'Concert',
    accentBar: 'bg-brand-600',
    headerBg: 'bg-brand-50/70',
    badgeClass: 'bg-brand-50 text-brand-700 border-brand-200',
    Icon: Music2,
  },
  conference: {
    label: 'Conference',
    accentBar: 'bg-indigo-600',
    headerBg: 'bg-indigo-50/70',
    badgeClass: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    Icon: Cpu,
  },
  sports: {
    label: 'Sports',
    accentBar: 'bg-emerald-600',
    headerBg: 'bg-emerald-50/70',
    badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    Icon: Trophy,
  },
  theatre: {
    label: 'Theatre',
    accentBar: 'bg-amber-700',
    headerBg: 'bg-amber-50/70',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    Icon: Drama,
  },
  workshop: {
    label: 'Workshop',
    accentBar: 'bg-teal-600',
    headerBg: 'bg-teal-50/70',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    Icon: Wrench,
  },
  comedy: {
    label: 'Comedy',
    accentBar: 'bg-orange-600',
    headerBg: 'bg-orange-50/70',
    badgeClass: 'bg-orange-50 text-orange-800 border-orange-200',
    Icon: Mic2,
  },
};

const defaultVisual: CategoryVisual = {
  label: 'Live Event',
  accentBar: 'bg-stone-700',
  headerBg: 'bg-stone-100/80',
  badgeClass: 'bg-stone-100 text-stone-700 border-stone-200',
  Icon: Sparkles,
};

export function getCategoryVisual(category: string): CategoryVisual {
  const key = category.trim().toLowerCase();
  return categoryMap[key] ?? { ...defaultVisual, label: category };
}
