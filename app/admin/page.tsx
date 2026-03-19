"use client";

import { useState, useRef } from "react";
import { uploadLocale } from "./actions";

export default function AdminPage() {
  const [locale, setLocale] = useState("en");
  const [status, setStatus] = useState<{
    type: "idle" | "loading" | "success" | "error";
    message?: string;
  }>({ type: "idle" });
  const formRef = useRef<HTMLFormElement>(null);

  async function handleSubmit(formData: FormData) {
    setStatus({ type: "loading" });

    const result = await uploadLocale(formData);

    if (result.success) {
      setStatus({ type: "success", message: "Locale uploaded successfully!" });
      formRef.current?.reset();
    } else {
      setStatus({ type: "error", message: result.error ?? "Unknown error" });
    }
  }

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-black flex items-center justify-center p-8">
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-lg p-8">
        <h1 className="text-2xl font-bold text-zinc-900 dark:text-zinc-50 mb-6">
          Locale Upload Portal
        </h1>

        <form ref={formRef} action={handleSubmit} className="space-y-6">
          <div>
            <label
              htmlFor="locale"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
            >
              Locale
            </label>
            <select
              id="locale"
              name="locale"
              value={locale}
              onChange={(e) => setLocale(e.target.value)}
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2.5 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="en">English (en)</option>
              <option value="th">Thai (th)</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="file"
              className="block text-sm font-medium text-zinc-700 dark:text-zinc-300 mb-2"
            >
              JSON File
            </label>
            <input
              id="file"
              name="file"
              type="file"
              accept=".json,application/json"
              required
              className="w-full rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 px-4 py-2.5 text-zinc-900 dark:text-zinc-100 file:mr-4 file:rounded-full file:border-0 file:bg-blue-50 file:px-4 file:py-2 file:text-sm file:font-medium file:text-blue-700 hover:file:bg-blue-100 dark:file:bg-blue-900 dark:file:text-blue-300"
            />
          </div>

          <button
            type="submit"
            disabled={status.type === "loading"}
            className="w-full rounded-full bg-zinc-900 dark:bg-zinc-100 px-6 py-3 text-sm font-medium text-white dark:text-zinc-900 transition-colors hover:bg-zinc-700 dark:hover:bg-zinc-300 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {status.type === "loading" ? "Uploading..." : "Upload Locale"}
          </button>
        </form>

        {status.type === "success" && (
          <div className="mt-4 rounded-lg bg-green-50 dark:bg-green-900/20 p-4 text-sm text-green-700 dark:text-green-400">
            {status.message}
          </div>
        )}

        {status.type === "error" && (
          <div className="mt-4 rounded-lg bg-red-50 dark:bg-red-900/20 p-4 text-sm text-red-700 dark:text-red-400">
            {status.message}
          </div>
        )}

        <div className="mt-6 text-xs text-zinc-400">
          Upload a JSON file containing locale keys. Required keys: title,
          description, greeting, language, switchLocale.
        </div>
      </div>
    </div>
  );
}
