import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";
import { S3Client, GetObjectCommand } from "@aws-sdk/client-s3";
import { unstable_cache } from "next/cache";
import fs from "fs/promises";
import path from "path";

const s3 = new S3Client({
  region: process.env.AWS_REGION ?? "ap-southeast-1",
});

async function fetchFromS3(locale: string): Promise<Record<string, string>> {
  const bucket = process.env.S3_BUCKET_NAME;
  if (!bucket) throw new Error("S3_BUCKET_NAME not configured");

  const command = new GetObjectCommand({
    Bucket: bucket,
    Key: `locales/${locale}.json`,
  });
  const response = await s3.send(command);
  const body = await response.Body?.transformToString();
  if (!body) throw new Error(`Empty response for locale ${locale}`);
  return JSON.parse(body);
}

async function loadFallback(locale: string): Promise<Record<string, string>> {
  const filePath = path.join(process.cwd(), "messages", `${locale}.json`);
  const content = await fs.readFile(filePath, "utf-8");
  return JSON.parse(content);
}

function getCachedMessages(locale: string) {
  return unstable_cache(
    async () => {
      try {
        return await fetchFromS3(locale);
      } catch {
        console.warn(`S3 fetch failed for locale "${locale}", using fallback`);
        return await loadFallback(locale);
      }
    },
    [`locale-messages-${locale}`],
    { tags: [`locale-messages-${locale}`], revalidate: 60 }
  )();
}

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;

  if (!locale || !routing.locales.includes(locale as "en" | "th")) {
    locale = routing.defaultLocale;
  }

  const messages = await getCachedMessages(locale);

  return { locale, messages };
});
