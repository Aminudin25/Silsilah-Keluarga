import Link from "next/link";
import { displayName, lifeSpan } from "@/lib/family";
import type { Person } from "@/lib/types";

export function PersonLink({
  person,
  note,
}: {
  person: Person;
  note?: string;
}) {
  const span = lifeSpan(person);
  return (
    <Link
      href={`/orang/${person.id}`}
      className="flex items-center justify-between gap-3 rounded-lg border border-black/10 px-3 py-2.5 hover:bg-black/5 dark:border-white/15 dark:hover:bg-white/10"
    >
      <span className="min-w-0">
        <span className="block truncate font-medium">{displayName(person)}</span>
        {(span || note) && (
          <span className="block text-xs opacity-60">
            {[note, span].filter(Boolean).join(" · ")}
          </span>
        )}
      </span>
      {!person.verified && (
        <span
          title="Data ini belum dipastikan benar"
          className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-xs text-amber-800 dark:bg-amber-900/40 dark:text-amber-200"
        >
          belum dicek
        </span>
      )}
    </Link>
  );
}
