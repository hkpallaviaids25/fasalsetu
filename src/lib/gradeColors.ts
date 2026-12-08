import { GradeLetter } from '../types';

const GRADE_COLORS: Record<GradeLetter, { background: string; foreground: string }> = {
  A: { background: 'var(--fs-success-soft)', foreground: 'var(--fs-success)' },
  B: { background: 'var(--fs-warning-soft)', foreground: 'var(--fs-warning)' },
  C: { background: 'var(--fs-danger-soft)', foreground: 'var(--fs-danger)' },
};

export function getGradeColors(grade: GradeLetter) {
  return GRADE_COLORS[grade];
}
