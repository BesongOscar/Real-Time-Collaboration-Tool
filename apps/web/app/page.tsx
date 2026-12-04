import Link from "next/link";

export default function Home() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-6 bg-zinc-50 px-6 py-24 font-sans dark:bg-black">
      <main className="flex w-full max-w-2xl flex-col items-center gap-4 text-center">
        <h1 className="text-4xl font-semibold tracking-tight text-black dark:text-zinc-50">
          Real-Time Collaboration Tool
        </h1>
        <p className="max-w-md text-lg leading-8 text-zinc-600 dark:text-zinc-400">
          Workspaces, messaging, tasks, and notifications — together in one
          place.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/login"
            className="rounded-lg bg-black px-5 py-3 text-sm font-medium text-white transition hover:bg-zinc-800 dark:bg-white dark:text-black dark:hover:bg-zinc-200"
          >
            Log in
          </Link>
          <Link
            href="/register"
            className="rounded-lg border border-zinc-300 px-5 py-3 text-sm font-medium text-black transition hover:border-black dark:border-zinc-700 dark:text-zinc-50 dark:hover:border-zinc-300"
          >
            Create account
          </Link>
        </div>
      </main>
    </div>
  );
}