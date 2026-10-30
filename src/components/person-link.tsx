import Link from "next/link";
import { lifeSpan } from "@/lib/family";
import type { Person } from "@/lib/types";
import { Icon } from "./icons";
import { Avatar, UnverifiedBadge } from "./ui";

export function PersonLink({
  person,
  note,
  gen,
  large = false,
}: {
  person: Person;
  note?: string;
  /** tampilkan label generasi (dipakai di daftar orang) */
  gen?: number;
  large?: boolean;
}) {
  const span = lifeSpan(person);
  return (
    <Link
      href={`/orang/${person.id}`}
      className={`group flex items-center gap-3 border border-line bg-surface transition hover:border-primary/40 hover:bg-surface-2 ${
        large ? "rounded-2xl p-4" : "rounded-xl px-3 py-2.5"
      }`}
    >
      <Avatar person={person} size={large ? "md" : "sm"} tone={gen === 1 ? "saffron" : "green"} />
      <span className="min-w-0 flex-1">
        <span className={`block truncate ${large ? "font-bold" : "font-semibold"}`}>
          {person.full_name}
          {person.nickname && (
            <span className="font-normal text-muted"> · {person.nickname}</span>
          )}
        </span>
        {(span || note) && (
          <span className="block truncate text-xs text-muted">
            {[note, span].filter(Boolean).join(" · ")}
          </span>
        )}
      </span>
      <span className="flex flex-col items-end gap-1">
        {gen ? (
          <span className="rounded-full bg-gold-soft px-2.5 py-0.5 text-xs font-bold whitespace-nowrap text-gold">
            Gen {gen}
          </span>
        ) : null}
        {!person.verified && <UnverifiedBadge />}
      </span>
      <Icon
        name="chevronRight"
        className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink"
      />
    </Link>
  );
}
