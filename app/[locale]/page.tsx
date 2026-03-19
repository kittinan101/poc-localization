"use client";

import { useTranslations } from "next-intl";
import { useLocale } from "next-intl";
import Link from "next/link";

export default function HomePage() {
  const t = useTranslations();
  const locale = useLocale();
  const otherLocale = locale === "en" ? "th" : "en";

  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-zinc-50 font-sans dark:bg-black">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-center gap-8 py-32 px-16 bg-white dark:bg-black">
        <h1 className="text-4xl font-bold tracking-tight text-black dark:text-zinc-50">
          {t("title")}
        </h1>
        <p className="max-w-md text-lg text-center leading-8 text-zinc-600 dark:text-zinc-400">
          {t("description")}
        </p>
        <p className="text-xl text-zinc-800 dark:text-zinc-200">
          {t("greeting")}
        </p>
        <div className="flex gap-4">
          <Link
            href={`/${otherLocale}`}
            className="flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-background transition-colors hover:bg-[#383838] dark:hover:bg-[#ccc] font-medium"
          >
            {t("switchLocale")}
          </Link>
          <Link
            href="/admin"
            className="flex h-12 items-center justify-center rounded-full border border-solid border-black/[.08] px-6 transition-colors hover:border-transparent hover:bg-black/[.04] dark:border-white/[.145] dark:hover:bg-[#1a1a1a] font-medium"
          >
            Admin
          </Link>
        </div>
        <p className="text-sm text-zinc-400">
          {t("language")}: {locale.toUpperCase()}
        </p>
      </main>
    </div>
  );
}
