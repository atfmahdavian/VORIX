import type { GithubProfile } from "@gitmanager/shared-types";

/** Parse GitHub noreply commit emails into a login. */
export function githubLoginFromEmail(email: string | null | undefined): string | null {
  if (!email) return null;
  const trimmed = email.trim().toLowerCase();
  const match = trimmed.match(/^(?:\d+\+)?([a-z0-9](?:[a-z0-9]|-(?=[a-z0-9])){0,38})@users\.noreply\.github\.com$/i);
  return match?.[1] ?? null;
}

export function githubAvatarUrl(login: string, size = 64): string {
  const clean = login.replace(/^@/, "").trim();
  return `https://github.com/${encodeURIComponent(clean)}.png?size=${size}`;
}

export function githubProfileUrl(login: string): string {
  const clean = login.replace(/^@/, "").trim();
  return `https://github.com/${encodeURIComponent(clean)}`;
}

/** Instant profile from login or noreply email — no network required for avatar URL. */
export function profileFromLoginOrEmail(input: {
  login?: string | null;
  email?: string | null;
  name?: string | null;
}): GithubProfile | null {
  const login =
    input.login?.replace(/^@/, "").trim() ||
    githubLoginFromEmail(input.email) ||
    null;
  if (!login) return null;
  return {
    login,
    name: input.name?.trim() || null,
    bio: null,
    avatarUrl: githubAvatarUrl(login, 96),
    htmlUrl: githubProfileUrl(login),
    email: input.email?.trim() || null,
  };
}
