import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const s3 = new S3Client({
  region: process.env.AWS_REGION ?? "ap-southeast-1",
});

export async function uploadLocaleToS3(
  locale: string,
  content: string
): Promise<void> {
  const bucket = process.env.S3_BUCKET_NAME;
  if (!bucket) throw new Error("S3_BUCKET_NAME not configured");

  const command = new PutObjectCommand({
    Bucket: bucket,
    Key: `locales/${locale}.json`,
    Body: content,
    ContentType: "application/json",
  });

  await s3.send(command);
}
