import { LOCALE_KEYS } from "@/types/locale";

export function validateLocaleJSON(
  data: unknown
): { valid: true } | { valid: false; error: string } {
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { valid: false, error: "Locale file must be a JSON object" };
  }

  const obj = data as Record<string, unknown>;
  const missingKeys = LOCALE_KEYS.filter((key) => !(key in obj));

  if (missingKeys.length > 0) {
    return {
      valid: false,
      error: `Missing required keys: ${missingKeys.join(", ")}`,
    };
  }

  const nonStringKeys = LOCALE_KEYS.filter(
    (key) => typeof obj[key] !== "string"
  );

  if (nonStringKeys.length > 0) {
    return {
      valid: false,
      error: `Values must be strings for keys: ${nonStringKeys.join(", ")}`,
    };
  }

  return { valid: true };
}
