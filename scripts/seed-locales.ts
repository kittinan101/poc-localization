import { readFileSync } from "fs";
import { join } from "path";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const LOCALES = ["en", "th"] as const;

async function main() {
  const bucket = process.env.S3_BUCKET_NAME;
  if (!bucket) {
    console.error("Error: S3_BUCKET_NAME environment variable is required");
    process.exit(1);
  }

  const s3 = new S3Client({
    region: process.env.AWS_REGION ?? "ap-southeast-1",
  });

  for (const locale of LOCALES) {
    const filePath = join(process.cwd(), "messages", `${locale}.json`);
    const content = readFileSync(filePath, "utf-8");

    // Validate JSON
    JSON.parse(content);

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: `locales/${locale}.json`,
      Body: content,
      ContentType: "application/json",
    });

    await s3.send(command);
    console.log(`Uploaded ${locale}.json to s3://${bucket}/locales/${locale}.json`);
  }

  console.log("Done seeding locales.");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
