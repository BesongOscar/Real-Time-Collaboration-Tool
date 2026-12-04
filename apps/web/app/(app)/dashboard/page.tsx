"use client";

import { useAuthStore } from "@/lib/auth-store";

const cardClassName =
  "rounded-2xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-950";
const labelClassName =
  "text-xs font-medium uppercase tracking-wider text-zinc-500 dark:text-zinc-500";
const valueClassName =
  "mt-1 text-sm font-medium text-zinc-900 dark:text-zinc-100";

export default function DashboardPage() {
  const user = useAuthStore((state) => state.user);

  const initials = (user?.username ?? "?").slice(0, 2).toUpperCase();

  return (
    <div className="mx-auto w-full max-w-5xl px-6 py-10">
      <div className="flex flex-col items-start gap-3">
        <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          Sprint 1 · Auth walking skeleton
        </span>
        <h1 className="text-3xl font-semibold tracking-tight text-zinc-900 dark:text-zinc-50">
          Welcome back, {user?.username ?? "there"}
        </h1>
        <p className="max-w-xl text-sm leading-6 text-zinc-600 dark:text-zinc-400">
          You are signed in. Your session was restored from the refresh cookie,
          so a full page reload keeps you logged in.
        </p>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <section className={cardClassName}>
          <p className={labelClassName}>Account</p>
          <div className="mt-4 flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-full bg-zinc-200 text-sm font-semibold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
              {initials}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                {user?.username ?? "Unknown user"}
              </p>
              <p className="truncate text-sm text-zinc-500 dark:text-zinc-400">
                {user?.email ?? "No email on file"}
              </p>
            </div>
          </div>
          <p className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
            Signed in
          </p>
        </section>

        <section className={cardClassName}>
          <p className={labelClassName}>Session</p>
          <dl className="mt-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                Access token
              </dt>
              <dd className={valueClassName}>In memory · 30 min</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                Refresh token
              </dt>
              <dd className={valueClassName}>httpOnly cookie · 14 days</dd>
            </div>
            <div className="flex items-start justify-between gap-3">
              <dt className="text-sm text-zinc-500 dark:text-zinc-400">
                Refresh endpoint
              </dt>
              <dd className={`${valueClassName} font-mono text-xs`}>
                POST /auth/refresh
              </dd>
            </div>
          </dl>
        </section>

        <section className={`${cardClassName} sm:col-span-2 lg:col-span-1`}>
          <p className={labelClassName}>Session restore</p>
          <p className="mt-4 text-sm leading-6 text-zinc-600 dark:text-zinc-400">
            Reload the page and the app silently calls the refresh endpoint once
            to rebuild your in-memory access token.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-4 rounded-lg border border-zinc-300 px-3.5 py-2 text-sm font-medium text-zinc-900 transition hover:border-black dark:border-zinc-700 dark:text-zinc-50 dark:hover:border-zinc-300"
          >
            Reload to test restore
          </button>
        </section>
      </div>

      <p className="mt-10 text-sm text-zinc-500 dark:text-zinc-500">
        Workspaces, messages, tasks, and notifications arrive in the next
        sprints.
      </p>
    </div>
  );
}
