export const LOCALE_KEYS = [
  "title",
  "description",
  "greeting",
  "language",
  "switchLocale",
] as const;

export type LocaleKey = (typeof LOCALE_KEYS)[number];

export type LocaleMessages = Record<LocaleKey, string>;

export type SupportedLocale = "en" | "th";
