import Link from "next/link";
import { lifeSpan } from "@/lib/family";
import type { Person } from "@/lib/types";
import { Icon } from "./icons";
import { Avatar, UnverifiedBadge } from "./ui";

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
      className="group flex items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 transition hover:border-primary/40 hover:bg-surface-2"
    >
      <Avatar person={person} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">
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
      {!person.verified && <UnverifiedBadge />}
      <Icon
        name="chevronRight"
        className="size-4 text-muted transition group-hover:translate-x-0.5 group-hover:text-ink"
      />
    </Link>
  );
}
