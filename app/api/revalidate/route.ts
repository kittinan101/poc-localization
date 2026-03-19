import { revalidateTag } from "next/cache";
import { NextRequest, NextResponse } from "next/server";

const VALID_LOCALES = ["en", "th"];

export async function POST(request: NextRequest) {
  const secret = request.headers.get("x-revalidate-secret");

  if (!process.env.REVALIDATE_SECRET) {
    return NextResponse.json(
      { error: "REVALIDATE_SECRET not configured" },
      { status: 500 }
    );
  }

  if (secret !== process.env.REVALIDATE_SECRET) {
    return NextResponse.json({ error: "Invalid secret" }, { status: 401 });
  }

  const locale = request.nextUrl.searchParams.get("locale");

  if (locale) {
    if (!VALID_LOCALES.includes(locale)) {
      return NextResponse.json(
        { error: `Invalid locale. Must be one of: ${VALID_LOCALES.join(", ")}` },
        { status: 400 }
      );
    }
    revalidateTag(`locale-messages-${locale}`, { expire: 0 });
    return NextResponse.json({ revalidated: [locale], now: Date.now() });
  }

  // No locale specified — revalidate all
  for (const loc of VALID_LOCALES) {
    revalidateTag(`locale-messages-${loc}`, { expire: 0 });
  }

  return NextResponse.json({ revalidated: VALID_LOCALES, now: Date.now() });
}
