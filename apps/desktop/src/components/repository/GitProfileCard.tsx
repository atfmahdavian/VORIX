import type { GitIdentity } from "@gitmanager/shared-types";
import { cn } from "@gitmanager/ui";
import { profileInitials } from "@/lib/git-profile";

export function GitProfileAvatar({
  name,
  email,
  size = "md",
}: {
  name?: string | null;
  email?: string | null;
  size?: "sm" | "md" | "lg";
}) {
  const sizeClass =
    size === "sm" ? "size-6 text-[9px]" : size === "lg" ? "size-12 text-sm" : "size-9 text-[11px]";
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        sizeClass,
      )}
      style={{ background: "var(--gradient-brand)" }}
      aria-hidden
    >
      {profileInitials(name, email)}
    </span>
  );
}

export function GitProfileCard({
  identity,
  loading,
  compact = false,
  className,
}: {
  identity: GitIdentity | null | undefined;
  loading?: boolean;
  compact?: boolean;
  className?: string;
}) {
  if (loading) {
    return (
      <div
        className={cn(
          "rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-subtle)] px-3 py-2.5 text-xs text-[var(--color-text-subtle)]",
          className,
        )}
      >
        Loading profile…
      </div>
    );
  }

  const name = identity?.name?.trim() || null;
  const email = identity?.email?.trim() || null;
  const scope = identity?.scope ?? "unset";
  const missing = !name && !email;

  return (
    <div
      className={cn(
        "flex items-center gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]",
        compact ? "px-2.5 py-2" : "px-3 py-3",
        className,
      )}
    >
      <GitProfileAvatar name={name} email={email} size={compact ? "sm" : "md"} />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[var(--color-text)]">
          {missing ? "Git profile not set" : name ?? "Unnamed"}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">
          {email ?? "No email configured"}
        </p>
        {!compact ? (
          <p className="mt-1 text-[10px] uppercase tracking-[0.06em] text-[var(--color-text-subtle)]">
            {scope === "unset" ? "Scope unset" : `${scope} config`}
          </p>
        ) : (
          <p className="mt-0.5 text-[10px] text-[var(--color-text-subtle)]">{scope}</p>
        )}
      </div>
    </div>
  );
}
