import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { colors } from "@gitmanager/design-tokens";

/**
 * Keeps tokens.ts (the source) and tokens.css (what the browser reads) in step.
 * Every colour in tokens.ts must exist in the matching theme block with the
 * same value.
 */
const css = readFileSync(
  path.resolve(__dirname, "../../../../packages/design-tokens/src/tokens.css"),
  "utf8",
);

function themeBlock(selector: string): string {
  const start = css.indexOf(selector);
  expect(start, `${selector} block missing in tokens.css`).toBeGreaterThanOrEqual(0);
  const end = css.indexOf("\n}", start);
  return css.slice(start, end);
}

const light = themeBlock(":root,\n[data-theme=\"light\"] {");
const dark = themeBlock("[data-theme=\"dark\"] {");

const toKebab = (key: string) => key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`);

function declared(block: string, name: string): string | null {
  const match = block.match(new RegExp(`--${name}:\\s*([^;]+);`));
  return match ? match[1].trim().toLowerCase() : null;
}

describe("design tokens", () => {
  it.each([
    ["light", light, colors.light],
    ["dark", dark, colors.dark],
  ] as const)("%s colours match tokens.css", (_name, block, palette) => {
    for (const [key, value] of Object.entries(palette)) {
      const cssName = `color-${toKebab(key)}`;
      expect(declared(block, cssName), cssName).toBe(value.toLowerCase());
    }
  });
});
