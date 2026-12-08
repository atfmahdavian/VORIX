/** Hides user:pass@ and token-style credentials in remote URLs for display. */
export function maskRemoteUrl(url: string): string {
  try {
    if (url.includes("@") && /^[a-z][a-z0-9+.-]*:\/\//i.test(url)) {
      return url.replace(/^([a-z][a-z0-9+.-]*:\/\/)([^/@]+@)/i, "$1***@");
    }
    if (url.startsWith("git@")) {
      return url;
    }
    return url.replace(/:\/\/([^/@]+)@/, "://***@");
  } catch {
    return url;
  }
}
