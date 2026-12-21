import type { BranchId, SubBranchId } from '../types';

export interface BranchColorTheme {
  cardBorder: string;
  cardHoverBorder: string;
  headerBg: string;
  headerBorder: string;
  codeText: string;
  accentText: string;
  dotBg: string;
  activeBtn: string;
  softBtn: string;
  rowHover: string;
}

export const BRANCH_THEME: Record<BranchId, BranchColorTheme> = {
  'wonojoyo-4': {
    cardBorder: 'border-teal-200/90',
    cardHoverBorder: 'hover:border-teal-500',
    headerBg: 'bg-teal-50/75',
    headerBorder: 'border-teal-100',
    codeText: 'text-teal-700',
    accentText: 'text-teal-700',
    dotBg: 'bg-teal-500',
    activeBtn: 'bg-teal-700 text-white shadow-xs',
    softBtn: 'bg-teal-50 text-teal-800',
    rowHover: 'hover:bg-teal-50/40',
  },
  'papar-wates': {
    cardBorder: 'border-blue-200/90',
    cardHoverBorder: 'hover:border-blue-500',
    headerBg: 'bg-blue-50/75',
    headerBorder: 'border-blue-100',
    codeText: 'text-blue-700',
    accentText: 'text-blue-700',
    dotBg: 'bg-blue-500',
    activeBtn: 'bg-blue-700 text-white shadow-xs',
    softBtn: 'bg-blue-50 text-blue-800',
    rowHover: 'hover:bg-blue-50/40',
  },
  'pagu-group': {
    cardBorder: 'border-amber-200/90',
    cardHoverBorder: 'hover:border-amber-500',
    headerBg: 'bg-amber-50/80',
    headerBorder: 'border-amber-100',
    codeText: 'text-amber-700',
    accentText: 'text-amber-800',
    dotBg: 'bg-amber-500',
    activeBtn: 'bg-amber-600 text-white shadow-xs',
    softBtn: 'bg-amber-50 text-amber-900',
    rowHover: 'hover:bg-amber-50/40',
  },
};

export const SUB_BRANCH_THEME: Record<SubBranchId, BranchColorTheme> = {
  papar: {
    cardBorder: 'border-sky-200/90',
    cardHoverBorder: 'hover:border-sky-500',
    headerBg: 'bg-sky-50/80',
    headerBorder: 'border-sky-100',
    codeText: 'text-sky-700',
    accentText: 'text-sky-700',
    dotBg: 'bg-sky-500',
    activeBtn: 'bg-sky-600 text-white shadow-xs',
    softBtn: 'bg-sky-50 text-sky-800',
    rowHover: 'hover:bg-sky-50/40',
  },
  wates: {
    cardBorder: 'border-indigo-200/90',
    cardHoverBorder: 'hover:border-indigo-500',
    headerBg: 'bg-indigo-50/80',
    headerBorder: 'border-indigo-100',
    codeText: 'text-indigo-700',
    accentText: 'text-indigo-700',
    dotBg: 'bg-indigo-500',
    activeBtn: 'bg-indigo-600 text-white shadow-xs',
    softBtn: 'bg-indigo-50 text-indigo-800',
    rowHover: 'hover:bg-indigo-50/40',
  },
  ngasem: {
    cardBorder: 'border-amber-200/90',
    cardHoverBorder: 'hover:border-amber-500',
    headerBg: 'bg-amber-50/80',
    headerBorder: 'border-amber-100',
    codeText: 'text-amber-700',
    accentText: 'text-amber-800',
    dotBg: 'bg-amber-500',
    activeBtn: 'bg-amber-600 text-white shadow-xs',
    softBtn: 'bg-amber-50 text-amber-900',
    rowHover: 'hover:bg-amber-50/40',
  },
  tugurejo: {
    cardBorder: 'border-orange-200/90',
    cardHoverBorder: 'hover:border-orange-500',
    headerBg: 'bg-orange-50/80',
    headerBorder: 'border-orange-100',
    codeText: 'text-orange-700',
    accentText: 'text-orange-800',
    dotBg: 'bg-orange-500',
    activeBtn: 'bg-orange-600 text-white shadow-xs',
    softBtn: 'bg-orange-50 text-orange-900',
    rowHover: 'hover:bg-orange-50/40',
  },
  pagu: {
    cardBorder: 'border-emerald-200/90',
    cardHoverBorder: 'hover:border-emerald-500',
    headerBg: 'bg-emerald-50/80',
    headerBorder: 'border-emerald-100',
    codeText: 'text-emerald-700',
    accentText: 'text-emerald-800',
    dotBg: 'bg-emerald-500',
    activeBtn: 'bg-emerald-600 text-white shadow-xs',
    softBtn: 'bg-emerald-50 text-emerald-900',
    rowHover: 'hover:bg-emerald-50/40',
  },
};
