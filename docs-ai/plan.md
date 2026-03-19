# Next.js Localization Implementation Guide

### Dynamic TH/EN Locale with S3 + CMS Backend (No Redeploy)

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Architecture Overview](#2-architecture-overview)
3. [Tech Stack](#3-tech-stack)
4. [Project Structure](#4-project-structure)
5. [Phase 1 — File Upload Solution](#5-phase-1--file-upload-solution)
   - [5.1 AWS S3 Setup](#51-aws-s3-setup)
   - [5.2 Next.js Setup with next-intl](#52-nextjs-setup-with-next-intl)
   - [5.3 Fetch Locale from S3](#53-fetch-locale-from-s3)
   - [5.4 Upload API Route](#54-upload-api-route)
   - [5.5 Revalidation Webhook](#55-revalidation-webhook)
   - [5.6 Upload Portal UI](#56-upload-portal-ui)
6. [Phase 2 — CMS Backend Solution](#6-phase-2--cms-backend-solution)
   - [6.1 CMS Database Schema](#61-cms-database-schema)
   - [6.2 CMS REST API](#62-cms-rest-api)
   - [6.3 S3 Upload Pipeline](#63-s3-upload-pipeline)
   - [6.4 CMS Frontend UI](#64-cms-frontend-ui)
7. [User Action Flow](#7-user-action-flow)
8. [Environment Variables](#8-environment-variables)
9. [Action Plan & Milestones](#9-action-plan--milestones)
10. [Testing Checklist](#10-testing-checklist)

---

## 1. Project Overview

This guide implements a **zero-redeploy content localization system** for a Next.js App Router project supporting Thai (TH) and English (EN) languages.

### Goals

| Goal                                         | Phase   |
| -------------------------------------------- | ------- |
| Update UI text without code deployment       | Phase 1 |
| Upload `th.json` / `en.json` via portal      | Phase 1 |
| CMS UI for non-technical editors             | Phase 2 |
| Auto-generate and push JSON to S3            | Phase 2 |
| Next.js detects update and re-fetches locale | Both    |

---

## 2. Architecture Overview

### Phase 1 — File Upload Flow

```
Content Editor
     │
     ▼
┌─────────────────┐
│  Upload Portal  │  (Next.js Admin Page)
│  (th/en .json)  │
└────────┬────────┘
         │ POST /api/upload-locale
         ▼
┌─────────────────┐
│  Upload API     │  Validates JSON structure
│  Route Handler  │  Uploads to S3
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   AWS S3 Bucket │  locales/th.json
│                 │  locales/en.json
└────────┬────────┘
         │ S3 Event / After Upload
         ▼
┌─────────────────┐
│  Revalidation   │  POST /api/revalidate
│  Webhook        │  revalidateTag('locale')
└────────┬────────┘
         │
         ▼
┌─────────────────┐
│   Next.js App   │  Re-fetches locale JSON
│   (Customer)    │  from S3 on next request
└─────────────────┘
```

### Phase 2 — CMS Backend Flow

```
Content Editor
     │
     ▼
┌─────────────────┐
│   CMS UI        │  Edit text fields inline
│   (React Admin) │
└────────┬────────┘
         │ PUT /cms/api/translations
         ▼
┌─────────────────┐
│  CMS Backend    │  Node.js / NestJS
│  REST API       │  Saves to PostgreSQL
└────────┬────────┘
         │ Generate JSON → Upload
         ▼
┌─────────────────┐
│   AWS S3 Bucket │  locales/th.json
│                 │  locales/en.json
└────────┬────────┘
         │ Webhook trigger
         ▼
┌─────────────────┐
│   Next.js App   │  revalidateTag('locale')
│   (Customer)    │  Serves updated text
└─────────────────┘
```

---

## 3. Tech Stack

| Layer                  | Technology               |
| ---------------------- | ------------------------ |
| Frontend Framework     | Next.js 14+ (App Router) |
| i18n Library           | next-intl                |
| File Storage           | AWS S3                   |
| CMS Backend (Phase 2)  | Node.js / NestJS         |
| CMS Database (Phase 2) | PostgreSQL               |
| CMS UI (Phase 2)       | React Admin or custom UI |
| Language               | TypeScript               |
| Cache Invalidation     | Next.js `revalidateTag`  |

---

## 4. Project Structure

```
nextjs-localization-demo/
├── app/
│   ├── [locale]/
│   │   ├── layout.tsx          # Locale provider
│   │   └── page.tsx            # Main page
│   ├── api/
│   │   ├── upload-locale/
│   │   │   └── route.ts        # Phase 1: JSON upload handler
│   │   └── revalidate/
│   │       └── route.ts        # Webhook to bust locale cache
│   └── admin/
│       └── page.tsx            # Phase 1: Upload portal UI
├── i18n/
│   ├── request.ts              # next-intl config (fetches from S3)
│   └── routing.ts              # Locale routing config
├── middleware.ts               # Locale detection middleware
├── lib/
│   ├── s3.ts                   # AWS S3 client helper
│   └── validateLocale.ts       # JSON structure validator
├── types/
│   └── locale.ts               # TypeScript types for locale keys
├── .env.local
└── next.config.ts
```

---

## 5. Phase 1 — File Upload Solution

### 5.1 AWS S3 Setup

#### Create S3 Bucket

1. Log in to AWS Console → S3 → **Create bucket**
2. Bucket name: `my-app-locales` (must be globally unique)
3. Region: choose closest to your server (e.g., `ap-southeast-1`)
4. Uncheck **Block all public access** (for public JSON reads)
5. Enable **Versioning** (for rollback support)

#### Bucket Policy (Public Read for locale files)

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Sid": "PublicReadLocales",
      "Effect": "Allow",
      "Principal": "*",
      "Action": "s3:GetObject",
      "Resource": "arn:aws:s3:::my-app-locales/locales/*"
    }
  ]
}
```

#### CORS Configuration

```json
[
  {
    "AllowedHeaders": ["*"],
    "AllowedMethods": ["GET", "PUT", "POST"],
    "AllowedOrigins": ["https://your-nextjs-domain.com"],
    "ExposeHeaders": []
  }
]
```

#### IAM User for Upload API

Create an IAM user with this policy for the upload API:

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": ["s3:PutObject", "s3:GetObject"],
      "Resource": "arn:aws:s3:::my-app-locales/locales/*"
    }
  ]
}
```

---

### 5.2 Next.js Setup with next-intl

#### Install Dependencies

```bash
npm install next-intl @aws-sdk/client-s3 @aws-sdk/s3-request-presigner
```

#### `next.config.ts`

```typescript
import { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  // allow fetching from S3
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.s3.amazonaws.com" }],
  },
};

export default withNextIntl(nextConfig);
```

#### `i18n/routing.ts`

```typescript
import { defineRouting } from "next-intl/routing";

export const routing = defineRouting({
  locales: ["en", "th"],
  defaultLocale: "en",
});
```

#### `middleware.ts`

```typescript
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  matcher: ["/((?!api|_next|.*\\..*).*)"],
};
```

---

### 5.3 Fetch Locale from S3

#### `i18n/request.ts` — Core of dynamic locale fetching

```typescript
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";

const S3_BASE_URL = process.env.S3_LOCALE_BASE_URL!;
// e.g. https://my-app-locales.s3.ap-southeast-1.amazonaws.com/locales

export default getRequestConfig(async ({ requestLocale }) => {
  let locale = await requestLocale;

  // Fallback to default locale if not valid
  if (!locale || !routing.locales.includes(locale as any)) {
    locale = routing.defaultLocale;
  }

  // Fetch locale JSON from S3 at request time (with ISR caching)
  const messages = await fetchLocaleFromS3(locale);

  return { locale, messages };
});

async function fetchLocaleFromS3(locale: string) {
  const url = `${S3_BASE_URL}/${locale}.json`;

  const res = await fetch(url, {
    next: {
      tags: [`locale`, `locale-${locale}`], // Cache tags for revalidation
      revalidate: 3600, // Fallback: revalidate every 1 hour
    },
  });

  if (!res.ok) {
    throw new Error(`Failed to fetch locale: ${locale}`);
  }

  return res.json();
}
```

#### `app/[locale]/layout.tsx`

```typescript
import { NextIntlClientProvider } from 'next-intl'
import { getMessages } from 'next-intl/server'
import { routing } from '@/i18n/routing'
import { notFound } from 'next/navigation'

export default async function LocaleLayout({
  children,
  params
}: {
  children: React.ReactNode
  params: Promise<{ locale: string }>
}) {
  const { locale } = await params

  if (!routing.locales.includes(locale as any)) {
    notFound()
  }

  const messages = await getMessages()

  return (
    <html lang={locale}>
      <body>
        <NextIntlClientProvider messages={messages}>
          {children}
        </NextIntlClientProvider>
      </body>
    </html>
  )
}
```

#### Using Translations in Components

```typescript
// app/[locale]/page.tsx
import { useTranslations } from 'next-intl'

export default function HomePage() {
  const t = useTranslations('HomePage')

  return (
    <main>
      <h1>{t('title')}</h1>
      <p>{t('description')}</p>
    </main>
  )
}
```

#### Sample `en.json` / `th.json`

```json
{
  "HomePage": {
    "title": "Welcome to Our Website",
    "description": "This is a multilingual Next.js application"
  },
  "Navigation": {
    "home": "Home",
    "about": "About",
    "contact": "Contact"
  },
  "Common": {
    "submit": "Submit",
    "cancel": "Cancel",
    "loading": "Loading..."
  }
}
```

---

### 5.4 Upload API Route

#### `lib/s3.ts` — S3 Client Helper

```typescript
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

export const s3Client = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export async function uploadLocaleToS3(locale: string, content: object) {
  const command = new PutObjectCommand({
    Bucket: process.env.S3_BUCKET_NAME!,
    Key: `locales/${locale}.json`,
    Body: JSON.stringify(content, null, 2),
    ContentType: "application/json",
    CacheControl: "no-cache", // Prevent CDN from serving stale locale
  });

  return s3Client.send(command);
}
```

#### `lib/validateLocale.ts` — JSON Structure Validator

```typescript
const REQUIRED_KEYS = ["HomePage", "Navigation", "Common"];

export function validateLocaleStructure(
  json: Record<string, unknown>,
): boolean {
  return REQUIRED_KEYS.every((key) => key in json);
}
```

#### `app/api/upload-locale/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { uploadLocaleToS3 } from "@/lib/s3";
import { validateLocaleStructure } from "@/lib/validateLocale";

const SUPPORTED_LOCALES = ["en", "th"];
const REVALIDATE_SECRET = process.env.REVALIDATE_SECRET!;

export async function POST(request: NextRequest) {
  try {
    // Auth check (use your preferred auth strategy)
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.UPLOAD_API_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("file") as File;
    const locale = formData.get("locale") as string;

    // Validate locale
    if (!SUPPORTED_LOCALES.includes(locale)) {
      return NextResponse.json({ error: "Invalid locale" }, { status: 400 });
    }

    // Parse JSON
    const text = await file.text();
    let json: Record<string, unknown>;
    try {
      json = JSON.parse(text);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON format" },
        { status: 400 },
      );
    }

    // Validate structure
    if (!validateLocaleStructure(json)) {
      return NextResponse.json(
        { error: "Missing required locale keys" },
        { status: 400 },
      );
    }

    // Upload to S3
    await uploadLocaleToS3(locale, json);

    // Trigger revalidation
    await fetch(`${process.env.NEXT_PUBLIC_BASE_URL}/api/revalidate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: REVALIDATE_SECRET, locale }),
    });

    return NextResponse.json({
      success: true,
      message: `Locale '${locale}' updated successfully`,
    });
  } catch (error) {
    console.error("Upload error:", error);
    return NextResponse.json({ error: "Upload failed" }, { status: 500 });
  }
}
```

---

### 5.5 Revalidation Webhook

#### `app/api/revalidate/route.ts`

```typescript
import { NextRequest, NextResponse } from "next/server";
import { revalidateTag } from "next/cache";

export async function POST(request: NextRequest) {
  const { secret, locale } = await request.json();

  // Validate secret
  if (secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
  }

  // Invalidate cache tags
  revalidateTag("locale");
  if (locale) {
    revalidateTag(`locale-${locale}`); // Invalidate specific locale
  }

  return NextResponse.json({
    revalidated: true,
    message: `Cache cleared for locale: ${locale ?? "all"}`,
  });
}
```

> **How it works:** When `revalidateTag('locale')` is called, Next.js marks the cached fetch result as stale. On the next user request, the app re-fetches the locale JSON from S3 — **no redeployment required.**

---

### 5.6 Upload Portal UI

#### `app/admin/page.tsx`

```typescript
'use client'

import { useState } from 'react'

export default function UploadPortal() {
  const [locale, setLocale] = useState<'en' | 'th'>('en')
  const [file, setFile] = useState<File | null>(null)
  const [status, setStatus] = useState<string>('')
  const [loading, setLoading] = useState(false)

  const handleUpload = async () => {
    if (!file) return

    setLoading(true)
    setStatus('')

    const formData = new FormData()
    formData.append('file', file)
    formData.append('locale', locale)

    try {
      const res = await fetch('/api/upload-locale', {
        method: 'POST',
        headers: {
          authorization: `Bearer ${process.env.NEXT_PUBLIC_UPLOAD_API_SECRET}`
        },
        body: formData
      })

      const data = await res.json()
      setStatus(res.ok ? `✅ ${data.message}` : `❌ ${data.error}`)
    } catch {
      setStatus('❌ Upload failed. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{ maxWidth: 500, margin: '60px auto', fontFamily: 'sans-serif' }}>
      <h1>Locale File Upload</h1>
      <p>Upload <code>th.json</code> or <code>en.json</code> to update website text instantly.</p>

      <div style={{ marginBottom: 16 }}>
        <label>Select Language: </label>
        <select value={locale} onChange={e => setLocale(e.target.value as 'en' | 'th')}>
          <option value="en">English (en.json)</option>
          <option value="th">Thai (th.json)</option>
        </select>
      </div>

      <div style={{ marginBottom: 16 }}>
        <input
          type="file"
          accept=".json"
          onChange={e => setFile(e.target.files?.[0] ?? null)}
        />
      </div>

      <button onClick={handleUpload} disabled={!file || loading}>
        {loading ? 'Uploading...' : 'Upload & Publish'}
      </button>

      {status && <p style={{ marginTop: 16 }}>{status}</p>}
    </div>
  )
}
```

---

## 6. Phase 2 — CMS Backend Solution

### 6.1 CMS Database Schema

```sql
-- translations table
CREATE TABLE translations (
  id          SERIAL PRIMARY KEY,
  locale      VARCHAR(5) NOT NULL,         -- 'en' | 'th'
  namespace   VARCHAR(100) NOT NULL,       -- 'HomePage' | 'Navigation' | etc.
  key         VARCHAR(255) NOT NULL,       -- 'title' | 'description' | etc.
  value       TEXT NOT NULL,              -- actual text content
  updated_at  TIMESTAMP DEFAULT NOW(),
  updated_by  VARCHAR(100),

  UNIQUE (locale, namespace, key)
);

-- translation_snapshots table (for rollback)
CREATE TABLE translation_snapshots (
  id          SERIAL PRIMARY KEY,
  locale      VARCHAR(5) NOT NULL,
  snapshot    JSONB NOT NULL,             -- full JSON snapshot
  created_at  TIMESTAMP DEFAULT NOW(),
  created_by  VARCHAR(100)
);
```

---

### 6.2 CMS REST API

#### Install CMS Backend Dependencies

```bash
npm install express @aws-sdk/client-s3 pg dotenv
npm install -D typescript @types/express @types/pg
```

#### `cms-backend/src/routes/translations.ts`

```typescript
import { Router, Request, Response } from "express";
import { pool } from "../db";
import { generateAndUploadLocale } from "../services/localeService";

const router = Router();

// GET all translations for a locale
router.get("/:locale", async (req: Request, res: Response) => {
  const { locale } = req.params;

  const result = await pool.query(
    "SELECT namespace, key, value FROM translations WHERE locale = $1 ORDER BY namespace, key",
    [locale],
  );

  // Group into nested JSON structure
  const grouped = result.rows.reduce(
    (acc, row) => {
      if (!acc[row.namespace]) acc[row.namespace] = {};
      acc[row.namespace][row.key] = row.value;
      return acc;
    },
    {} as Record<string, Record<string, string>>,
  );

  res.json(grouped);
});

// PUT update a single translation key
router.put("/:locale/:namespace/:key", async (req: Request, res: Response) => {
  const { locale, namespace, key } = req.params;
  const { value, updatedBy } = req.body;

  await pool.query(
    `INSERT INTO translations (locale, namespace, key, value, updated_by)
     VALUES ($1, $2, $3, $4, $5)
     ON CONFLICT (locale, namespace, key)
     DO UPDATE SET value = $4, updated_by = $5, updated_at = NOW()`,
    [locale, namespace, key, value, updatedBy],
  );

  // Generate JSON and push to S3, then trigger revalidation
  await generateAndUploadLocale(locale);

  res.json({ success: true, message: "Translation updated and published" });
});

export default router;
```

---

### 6.3 S3 Upload Pipeline

#### `cms-backend/src/services/localeService.ts`

```typescript
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { pool } from "../db";

const s3 = new S3Client({
  region: process.env.AWS_REGION!,
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID!,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY!,
  },
});

export async function generateAndUploadLocale(locale: string) {
  // 1. Fetch all translations for locale from DB
  const result = await pool.query(
    "SELECT namespace, key, value FROM translations WHERE locale = $1",
    [locale],
  );

  // 2. Build nested JSON
  const json = result.rows.reduce(
    (acc, row) => {
      if (!acc[row.namespace]) acc[row.namespace] = {};
      acc[row.namespace][row.key] = row.value;
      return acc;
    },
    {} as Record<string, Record<string, string>>,
  );

  // 3. Upload to S3
  await s3.send(
    new PutObjectCommand({
      Bucket: process.env.S3_BUCKET_NAME!,
      Key: `locales/${locale}.json`,
      Body: JSON.stringify(json, null, 2),
      ContentType: "application/json",
      CacheControl: "no-cache",
    }),
  );

  // 4. Save snapshot for rollback
  await pool.query(
    "INSERT INTO translation_snapshots (locale, snapshot) VALUES ($1, $2)",
    [locale, JSON.stringify(json)],
  );

  // 5. Trigger Next.js revalidation webhook
  await fetch(`${process.env.NEXTJS_BASE_URL}/api/revalidate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      secret: process.env.REVALIDATE_SECRET,
      locale,
    }),
  });
}
```

---

### 6.4 CMS Frontend UI

#### Key CMS UI Pages

```
cms-frontend/
├── pages/
│   ├── translations/
│   │   ├── index.tsx          # List all keys by namespace
│   │   └── [locale].tsx       # Edit mode per locale
│   └── snapshots/
│       └── index.tsx          # View & restore snapshots
```

#### Sample CMS Editor Component

```typescript
'use client'

import { useState } from 'react'

interface TranslationRowProps {
  locale: string
  namespace: string
  translationKey: string
  currentValue: string
}

export function TranslationRow({
  locale, namespace, translationKey, currentValue
}: TranslationRowProps) {
  const [value, setValue] = useState(currentValue)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  const handleSave = async () => {
    setSaving(true)
    await fetch(`/cms/api/translations/${locale}/${namespace}/${translationKey}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ value, updatedBy: 'admin@company.com' })
    })
    setSaving(false)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <tr>
      <td><code>{namespace}.{translationKey}</code></td>
      <td>
        <textarea
          value={value}
          onChange={e => setValue(e.target.value)}
          rows={2}
          style={{ width: '100%' }}
        />
      </td>
      <td>
        <button onClick={handleSave} disabled={saving}>
          {saving ? 'Saving...' : saved ? '✅ Saved' : 'Save & Publish'}
        </button>
      </td>
    </tr>
  )
}
```

---

## 7. User Action Flow

### Phase 1 — File Upload Flow

```
1. Editor downloads current en.json or th.json from S3 (or portal)
2. Editor edits text keys in any text editor
3. Editor opens Upload Portal → selects language → uploads .json file
4. API validates JSON structure (required keys must exist)
5. API uploads validated file to S3: locales/{locale}.json
6. API calls POST /api/revalidate with secret + locale
7. Next.js revalidateTag('locale') marks cache as stale
8. On next user request → Next.js fetches fresh JSON from S3
9. Website reflects updated text ✅ (no redeployment)
```

### Phase 2 — CMS Flow

```
1. Editor logs into CMS dashboard
2. Editor navigates to Translations → selects locale (EN or TH)
3. Editor finds the text key to update (searchable by namespace/key)
4. Editor edits the text inline in the CMS editor
5. Editor clicks "Save & Publish"
6. CMS backend saves change to PostgreSQL
7. CMS backend generates full locale JSON from DB
8. CMS backend uploads JSON to S3: locales/{locale}.json
9. CMS backend calls POST /api/revalidate on Next.js
10. Next.js revalidateTag('locale') clears cache
11. Website reflects updated text within seconds ✅
```

---

## 8. Environment Variables

### Next.js App (`.env.local`)

```env
# AWS
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
S3_BUCKET_NAME=my-app-locales

# Locale S3 public URL
S3_LOCALE_BASE_URL=https://my-app-locales.s3.ap-southeast-1.amazonaws.com/locales

# Revalidation
REVALIDATE_SECRET=your_revalidation_secret_here

# Upload API
UPLOAD_API_SECRET=your_upload_api_secret_here

# App
NEXT_PUBLIC_BASE_URL=https://your-nextjs-domain.com
```

### CMS Backend (`.env`)

```env
# AWS
AWS_REGION=ap-southeast-1
AWS_ACCESS_KEY_ID=your_access_key_id
AWS_SECRET_ACCESS_KEY=your_secret_access_key
S3_BUCKET_NAME=my-app-locales

# Database
DATABASE_URL=postgres://user:password@localhost:5432/cms_db

# Next.js Revalidation
NEXTJS_BASE_URL=https://your-nextjs-domain.com
REVALIDATE_SECRET=your_revalidation_secret_here

# CMS
CMS_PORT=4000
```

---

## 9. Action Plan & Milestones

### Phase 1 — File Upload (3 Weeks)

| Milestone           | Tasks                                                                                | Duration |
| ------------------- | ------------------------------------------------------------------------------------ | -------- |
| **M1: S3 Setup**    | Create bucket, configure IAM policy, CORS, versioning                                | Week 1   |
| **M2: Upload API**  | Build `/api/upload-locale` route, JSON validator, S3 upload, revalidation webhook    | Week 2   |
| **M3: Integration** | next-intl setup, S3 fetch in `i18n/request.ts`, upload portal UI, end-to-end testing | Week 3   |

### Phase 2 — CMS Backend (5 Weeks)

| Milestone                  | Tasks                                                             | Duration |
| -------------------------- | ----------------------------------------------------------------- | -------- |
| **M4: Database & Schema**  | PostgreSQL setup, translations table, snapshot table              | Week 4   |
| **M5: CMS REST API**       | CRUD endpoints, auth middleware, locale generation service        | Week 5   |
| **M6: S3 Upload Pipeline** | Generate JSON from DB, upload to S3, snapshot on save             | Week 6   |
| **M7: CMS Frontend UI**    | Translation list/edit UI, search by namespace/key, publish button | Week 7   |
| **M8: Testing & Polish**   | End-to-end testing, rollback feature, performance testing         | Week 8   |

### Total Timeline

```
Week 1-3:  Phase 1 (File Upload)     ████████████░░░░░░░░░
Week 4-8:  Phase 2 (CMS Backend)     ░░░░░░░░░░░░████████████████
```

---

## 10. Testing Checklist

### Phase 1 Testing

- [ ] Upload a valid `en.json` → website text updates without redeploy
- [ ] Upload a valid `th.json` → Thai text updates correctly
- [ ] Upload malformed JSON → API returns 400 error
- [ ] Upload JSON with missing required keys → API returns validation error
- [ ] Unauthorized upload (wrong secret) → API returns 401
- [ ] Revalidation webhook called after upload → cache clears
- [ ] Verify S3 versioning creates new version on each upload

### Phase 2 Testing

- [ ] CMS editor saves a translation → DB updated
- [ ] Save triggers S3 upload → new JSON generated with correct structure
- [ ] S3 upload triggers revalidation → Next.js clears cache
- [ ] Website reflects CMS change within 5 seconds
- [ ] Snapshot created on each save → rollback is possible
- [ ] Both EN and TH locales update independently

### Performance Testing

- [ ] S3 fetch time under 200ms (with ISR cache hit)
- [ ] Cache miss (first request after revalidation) under 1 second
- [ ] Multiple concurrent users during revalidation → no errors

---

## Quick Start — Demo Project

```bash
# Clone and install
git clone https://github.com/your-org/nextjs-localization-demo
cd nextjs-localization-demo
npm install

# Configure environment
cp .env.example .env.local
# Edit .env.local with your AWS credentials and S3 bucket

# Run development server
npm run dev

# Upload initial locale files to S3
node scripts/seed-locales.js

# Open app
open http://localhost:3000/en
open http://localhost:3000/th

# Test upload portal (Phase 1)
open http://localhost:3000/admin
```

---

_Guide Version: 1.0 | Created: March 2026 | Stack: Next.js 14+ App Router, next-intl, AWS S3_
