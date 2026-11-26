import { CATEGORY_TEMPLATES, type BusinessType } from '@framing/scoring';

export const CATEGORY_OPTIONS: { value: BusinessType; label: string }[] = (Object.keys(CATEGORY_TEMPLATES) as BusinessType[])
  .map((value) => ({ value, label: CATEGORY_TEMPLATES[value].label }));

export const categoryLabel = (type: BusinessType) => CATEGORY_TEMPLATES[type].label;
