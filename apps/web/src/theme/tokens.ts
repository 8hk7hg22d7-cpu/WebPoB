/**
 * POB Redux theme registry.
 * Colour values live in `theme/themes.css` (adapted from pobredux.com / pob-redux, license NOASSERTION: values only).
 * Adding a theme = one CSS block + one entry here; components never change.
 */
export type ThemeId =
  | 'dark'
  | 'light'
  | 'wraeclast'
  | 'abyss'
  | 'breach'
  | 'ritual'
  | 'delirium'
  | 'ezomyr'
  | 'harvest'
  | 'wildwood'
  | 'kingsmarch';

export type ThemeChoice = 'system' | ThemeId;

export interface ThemeDef {
  id: ThemeId;
  labelEn: string;
  labelZh: string;
}

/** Order mirrors the pobredux.com appearance list; `system` is rendered separately. */
export const THEMES: ReadonlyArray<ThemeDef> = [
  { id: 'dark', labelEn: 'Dark', labelZh: '暗' },
  { id: 'light', labelEn: 'Light', labelZh: '光' },
  { id: 'wraeclast', labelEn: 'Wraeclast', labelZh: '恶魔' },
  { id: 'abyss', labelEn: 'Abyss', labelZh: '深渊' },
  { id: 'breach', labelEn: 'Breach', labelZh: '裂隙' },
  { id: 'ritual', labelEn: 'Ritual', labelZh: '仪式' },
  { id: 'delirium', labelEn: 'Delirium', labelZh: '狂乱' },
  { id: 'ezomyr', labelEn: 'Ezomyr', labelZh: '艾佐米尔' },
  { id: 'harvest', labelEn: 'Harvest', labelZh: '收获' },
  { id: 'wildwood', labelEn: 'Wildwood', labelZh: '野林' },
  { id: 'kingsmarch', labelEn: 'Kingsmarch', labelZh: '王者行军' },
];

export const DEFAULT_THEME_CHOICE: ThemeChoice = 'dark';
export const THEME_STORAGE_KEY = 'webpob:theme';

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && THEMES.some((theme) => theme.id === value);
}

export function resolveTheme(choice: ThemeChoice, prefersDark: boolean): ThemeId {
  if (choice === 'system') return prefersDark ? 'dark' : 'light';
  return choice;
}

/** Swatch colours pulled from the theme's own tokens, for the picker preview. */
export const THEME_SWATCH_VARS = ['--bg-0', '--bg-1', '--bg-2', '--accent', '--c-life', '--c-es'] as const;
