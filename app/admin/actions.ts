"use server";

import { revalidateTag } from "next/cache";
import { uploadLocaleToS3 } from "@/lib/s3";
import { validateLocaleJSON } from "@/lib/validateLocale";

export async function uploadLocale(formData: FormData) {
  const file = formData.get("file") as File | null;
  const locale = formData.get("locale") as string | null;

  if (!file || !locale) {
    return { success: false, error: "File and locale are required" };
  }

  if (!["en", "th"].includes(locale)) {
    return { success: false, error: "Locale must be 'en' or 'th'" };
  }

  const text = await file.text();

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { success: false, error: "File is not valid JSON" };
  }

  const validation = validateLocaleJSON(parsed);
  if (!validation.valid) {
    return { success: false, error: validation.error };
  }

  try {
    await uploadLocaleToS3(locale, text);
  } catch (err) {
    const message = err instanceof Error ? err.message : "Upload failed";
    return { success: false, error: message };
  }

  revalidateTag(`locale-messages-${locale}`, { expire: 0 });

  return { success: true, error: null };
}
