/** Split a unified diff `raw` into per-hunk patches suitable for `git apply --cached`. */
export function extractHunkPatches(raw: string): { header: string; patch: string }[] {
  const lines = raw.replace(/\r\n/g, "\n").split("\n");
  const preamble: string[] = [];
  const hunks: { header: string; body: string[] }[] = [];
  let current: { header: string; body: string[] } | null = null;

  for (const line of lines) {
    if (line.startsWith("@@")) {
      if (current) hunks.push(current);
      current = { header: line, body: [line] };
      continue;
    }
    if (current) {
      current.body.push(line);
    } else if (line.length > 0) {
      preamble.push(line);
    }
  }
  if (current) hunks.push(current);

  const headerBlock = preamble.length
    ? preamble.join("\n")
    : "diff --git a/file b/file\n--- a/file\n+++ b/file";

  return hunks.map((hunk) => ({
    header: hunk.header,
    patch: `${headerBlock}\n${hunk.body.join("\n")}\n`,
  }));
}
