import { useState } from "react";
import type { GitIdentity, GithubProfile } from "@gitmanager/shared-types";
import { cn } from "@gitmanager/ui";
import { useGithubProfileQuery } from "@/hooks/queries";
import { profileInitials } from "@/lib/git-profile";
import { profileFromLoginOrEmail } from "@/lib/github-profile";
import { openExternal } from "@/lib/app-update";

export function GitProfileAvatar({
  name,
  email,
  login,
  avatarUrl,
  size = "md",
  className,
}: {
  name?: string | null;
  email?: string | null;
  login?: string | null;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const hint = profileFromLoginOrEmail({ login, email, name });
  const src = avatarUrl || hint?.avatarUrl || null;
  const sizeClass =
    size === "sm" ? "size-6 text-[9px]" : size === "lg" ? "size-12 text-sm" : "size-9 text-[11px]";

  if (src && !failed) {
    return (
      <img
        src={src}
        alt=""
        className={cn("shrink-0 rounded-full object-cover", sizeClass, className)}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white",
        sizeClass,
        className,
      )}
      style={{ background: "var(--gradient-brand)" }}
      aria-hidden
    >
      {profileInitials(name || login, email)}
    </span>
  );
}

/** Avatar that resolves GitHub profile from login/email (cached). */
export function ResolvedGitAvatar({
  name,
  email,
  login,
  size = "md",
  className,
}: {
  name?: string | null;
  email?: string | null;
  login?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const hint = profileFromLoginOrEmail({ login, email, name });
  const query = useGithubProfileQuery({
    login: login || hint?.login,
    email,
    enabled: Boolean(login || email),
  });
  const profile = query.data ?? hint;
  return (
    <GitProfileAvatar
      name={profile?.name || name}
      email={profile?.email || email}
      login={profile?.login || login}
      avatarUrl={profile?.avatarUrl}
      size={size}
      className={className}
    />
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
  const name = identity?.name?.trim() || null;
  const email = identity?.email?.trim() || null;
  const githubQuery = useGithubProfileQuery({ email, enabled: Boolean(email) && !loading });
  const github = githubQuery.data ?? profileFromLoginOrEmail({ email, name });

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
      <GitProfileAvatar
        name={github?.name || name}
        email={email}
        login={github?.login}
        avatarUrl={github?.avatarUrl}
        size={compact ? "sm" : "md"}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[var(--color-text)]">
          {missing ? "Git profile not set" : github?.name || name || "Unnamed"}
        </p>
        <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">
          {email ?? "No email configured"}
        </p>
        {github ? (
          <button
            type="button"
            className="mt-1 truncate text-[10px] text-[var(--color-accent)] hover:underline"
            onClick={() => void openExternal(github.htmlUrl)}
          >
            @{github.login}
          </button>
        ) : !compact ? (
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

export function GithubPersonCard({
  profile,
  fallbackName,
  fallbackEmail,
  compact = false,
  className,
}: {
  profile?: GithubProfile | null;
  fallbackName?: string | null;
  fallbackEmail?: string | null;
  compact?: boolean;
  className?: string;
}) {
  const hint = profileFromLoginOrEmail({
    login: profile?.login,
    email: fallbackEmail || profile?.email,
    name: fallbackName || profile?.name,
  });
  const resolved = profile ?? hint;
  const name = resolved?.name || fallbackName || resolved?.login || "Unknown";

  return (
    <div
      className={cn(
        "flex items-start gap-3 rounded-[var(--radius-md)] border border-[var(--color-border)] bg-[var(--color-bg-elevated)]",
        compact ? "px-2.5 py-2" : "px-3 py-3",
        className,
      )}
    >
      <GitProfileAvatar
        name={name}
        email={fallbackEmail || resolved?.email}
        login={resolved?.login}
        avatarUrl={resolved?.avatarUrl}
        size={compact ? "sm" : "md"}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold text-[var(--color-text)]">{name}</p>
        {resolved?.login ? (
          <button
            type="button"
            className="mt-0.5 truncate text-[11px] text-[var(--color-accent)] hover:underline"
            onClick={() => void openExternal(resolved.htmlUrl)}
          >
            @{resolved.login}
          </button>
        ) : fallbackEmail ? (
          <p className="mt-0.5 truncate text-[11px] text-[var(--color-text-muted)]">{fallbackEmail}</p>
        ) : null}
        {!compact && resolved?.bio ? (
          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--color-text-muted)]">
            {resolved.bio}
          </p>
        ) : null}
      </div>
    </div>
  );
}
