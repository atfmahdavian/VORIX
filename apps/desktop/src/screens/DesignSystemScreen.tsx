import { useState, type ReactNode } from "react";
import { Badge, Button, Icon, IconButton, Input, Kbd, Skeleton, Tabs, cn } from "@gitmanager/ui";
import type { IconSize } from "@gitmanager/ui";
import { ThemeToggle } from "@/components/shell/ThemeToggle";

/**
 * Internal design-system overview. Reached from the command palette
 * ("Open design system") so it renders inside the real shell: sidebar, theme
 * switch and aurora are all live. Not translated: it is a developer surface.
 */

const SWATCHES = [
  { name: "bg", token: "--color-bg" },
  { name: "surface", token: "--color-bg-elevated" },
  { name: "subtle", token: "--color-bg-subtle" },
  { name: "border", token: "--color-border" },
  { name: "text", token: "--color-text" },
  { name: "text-muted", token: "--color-text-muted" },
  { name: "accent", token: "--color-accent" },
  { name: "neon", token: "--color-neon" },
  { name: "success", token: "--color-success" },
  { name: "warning", token: "--color-warning" },
  { name: "danger", token: "--color-danger" },
  { name: "info", token: "--color-info" },
] as const;

const TYPE_SCALE = [
  { name: "display", cls: "text-display font-bold", sample: "Changes ready to ship" },
  { name: "title", cls: "text-title font-semibold", sample: "Repository overview" },
  { name: "title-sm", cls: "text-title-sm font-semibold", sample: "Staged files" },
  { name: "body", cls: "text-body", sample: "Commit message, file list and diff share one rhythm." },
  { name: "body-sm", cls: "text-body-sm text-[var(--color-text-muted)]", sample: "Dense rows use this size." },
  { name: "caption", cls: "text-caption text-[var(--color-text-subtle)]", sample: "3 minutes ago · main" },
  { name: "micro", cls: "text-micro font-semibold uppercase text-[var(--color-text-subtle)]", sample: "Section label" },
] as const;

const SIZES: IconSize[] = ["xs", "sm", "md", "lg", "xl"];

type GlyphName = "folder" | "search" | "branch" | "check" | "close" | "menu" | "arrow";

const GLYPHS: Record<GlyphName, ReactNode> = {
  folder: <path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5" />
    </>
  ),
  branch: (
    <>
      <circle cx="6" cy="5" r="2" />
      <circle cx="6" cy="19" r="2" />
      <circle cx="18" cy="7" r="2" />
      <path d="M6 7v10M18 9c0 4-6 4-12 8" />
    </>
  ),
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  menu: <path d="M4 7h16M4 12h16M4 17h10" />,
  arrow: <path d="M5 12h14M13 6l6 6-6 6" />,
};

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-micro font-semibold uppercase text-[var(--color-text-subtle)]">{title}</h2>
      {children}
    </section>
  );
}

function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <div
      className={cn(
        "gm-glass rounded-[var(--radius-lg)] p-4",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function DesignSystemScreen() {
  const [tab, setTab] = useState("changes");

  return (
    <div className="h-full overflow-y-auto">
      <div className="mx-auto max-w-5xl space-y-8 px-6 py-6">
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <p className="text-caption text-[var(--color-text-subtle)]">Internal · v2 foundations</p>
            <h1 className="text-display font-bold text-[var(--color-text)]">Design system</h1>
            <p className="max-w-xl text-body text-[var(--color-text-muted)]">
              Tokens, type, controls and glass as they render in the current theme. Switch light and
              dark from here to compare.
            </p>
          </div>
          <ThemeToggle />
        </header>

        <Section title="Colour">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
            {SWATCHES.map((s) => (
              <div
                key={s.name}
                className="overflow-hidden rounded-[var(--radius-md)] border border-[var(--color-border)]"
              >
                <div className="h-12" style={{ background: `var(${s.token})` }} />
                <div className="bg-[var(--color-bg-elevated)] px-2.5 py-1.5">
                  <p className="text-caption font-medium text-[var(--color-text)]">{s.name}</p>
                  <p className="font-mono text-micro text-[var(--color-text-subtle)]">{s.token}</p>
                </div>
              </div>
            ))}
          </div>
        </Section>

        <Section title="Type">
          <Panel className="space-y-3">
            {TYPE_SCALE.map((row) => (
              <div key={row.name} className="flex flex-wrap items-baseline gap-x-6 gap-y-1">
                <span className="w-16 shrink-0 font-mono text-micro text-[var(--color-text-subtle)]">
                  {row.name}
                </span>
                <span className={cn("text-[var(--color-text)]", row.cls)}>{row.sample}</span>
              </div>
            ))}
            <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 border-t border-[var(--color-border)] pt-3">
              <span className="w-16 shrink-0 font-mono text-micro text-[var(--color-text-subtle)]">rtl</span>
              <span dir="rtl" className="text-body text-[var(--color-text)]">
                مدیریت مخزن‌های گیت با رابط روان و آرام
              </span>
            </div>
          </Panel>
        </Section>

        <Section title="Buttons">
          <Panel className="flex flex-wrap items-center gap-3">
            <Button>Commit</Button>
            <Button variant="secondary">Stash</Button>
            <Button variant="ghost">Discard</Button>
            <Button variant="danger">Delete branch</Button>
            <Button size="sm">Small</Button>
            <Button size="lg">Large</Button>
            <Button loading>Pushing</Button>
            <Button disabled>Disabled</Button>
          </Panel>
        </Section>

        <Section title="Inputs, tabs and badges">
          <div className="grid gap-3 md:grid-cols-2">
            <Panel className="space-y-4">
              <Input label="Commit summary" placeholder="Describe the change" hint="Up to 72 characters." />
              <Input label="Branch name" defaultValue="feat/ui" error="A branch with this name exists." />
            </Panel>
            <Panel className="space-y-4">
              <Tabs
                items={[
                  { id: "changes", label: "Changes" },
                  { id: "history", label: "History" },
                  { id: "branches", label: "Branches" },
                ]}
                value={tab}
                onChange={setTab}
              />
              <div className="flex flex-wrap gap-2">
                <Badge>neutral</Badge>
                <Badge tone="accent">accent</Badge>
                <Badge tone="success" dot>clean</Badge>
                <Badge tone="warning" dot>behind 2</Badge>
                <Badge tone="danger" dot>conflict</Badge>
                <Badge tone="info">info</Badge>
              </div>
              <p className="flex flex-wrap items-center gap-1.5 text-body-sm text-[var(--color-text-muted)]">
                Stage <Kbd>⌘</Kbd> <Kbd>↵</Kbd> commit · open palette <Kbd>⌘</Kbd> <Kbd>K</Kbd>
              </p>
            </Panel>
          </div>
        </Section>

        <Section title="Icons">
          <Panel className="flex flex-wrap items-end gap-8">
            <div className="flex flex-wrap items-center gap-4 text-[var(--color-text)]">
              {(Object.keys(GLYPHS) as GlyphName[]).map((name) => (
                <div key={name} className="flex flex-col items-center gap-1.5">
                  <Icon size="md">{GLYPHS[name]}</Icon>
                  <span className="font-mono text-micro text-[var(--color-text-subtle)]">{name}</span>
                </div>
              ))}
            </div>
            <div className="flex items-end gap-4 text-[var(--color-text)]">
              {SIZES.map((size) => (
                <div key={size} className="flex flex-col items-center gap-1.5">
                  <Icon size={size}>{GLYPHS.branch}</Icon>
                  <span className="font-mono text-micro text-[var(--color-text-subtle)]">{size}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 text-[var(--color-text)]">
              <IconButton label="Search"><Icon size="md">{GLYPHS.search}</Icon></IconButton>
              <IconButton label="Filter" active><Icon size="md">{GLYPHS.menu}</Icon></IconButton>
              <IconButton label="Close" size="sm"><Icon size="sm">{GLYPHS.close}</Icon></IconButton>
            </div>
          </Panel>
        </Section>

        <Section title="Glass (used sparingly)">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="gm-glass-chrome rounded-[var(--radius-lg)] border p-4">
              <p className="text-body font-medium text-[var(--color-text)]">Chrome</p>
              <p className="mt-1 text-caption text-[var(--color-text-muted)]">Title and status bars.</p>
            </div>
            <div className="gm-glass-strong rounded-[var(--radius-lg)] p-4">
              <p className="text-body font-medium text-[var(--color-text)]">Overlay</p>
              <p className="mt-1 text-caption text-[var(--color-text-muted)]">Menus, palette, dialogs.</p>
            </div>
            <div className="gm-liquid rounded-[var(--radius-xl)] p-4">
              <p className="text-body font-medium text-[var(--color-text)]">Hero</p>
              <p className="mt-1 text-caption text-[var(--color-text-muted)]">One per screen at most.</p>
            </div>
          </div>
        </Section>

        <Section title="Loading and motion">
          <Panel className="grid gap-3 md:grid-cols-2">
            <div className="space-y-2">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-4 w-1/2" />
              <Skeleton className="h-4 w-5/6" />
            </div>
            <div className="flex items-center gap-3 text-body-sm text-[var(--color-text-muted)]">
              <Icon size="md" className="text-[var(--color-accent)]">{GLYPHS.arrow}</Icon>
              Motion is short (120–260ms) and transform or opacity only. Reduced-motion users get
              the same states without movement.
            </div>
          </Panel>
        </Section>

        <Section title="Radius and elevation">
          <div className="grid gap-3 sm:grid-cols-4">
            {[
              { label: "radius-sm", cls: "rounded-[var(--radius-sm)]" },
              { label: "radius-md", cls: "rounded-[var(--radius-md)]" },
              { label: "radius-lg", cls: "rounded-[var(--radius-lg)]" },
              { label: "radius-xl", cls: "rounded-[var(--radius-xl)]" },
            ].map((r) => (
              <div key={r.label} className="space-y-2">
                <div className={cn("h-16 border border-[var(--color-border-strong)] bg-[var(--color-bg-subtle)]", r.cls)} />
                <p className="font-mono text-micro text-[var(--color-text-subtle)]">{r.label}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-3 pt-2 sm:grid-cols-3">
            {[
              { label: "shadow-sm", cls: "shadow-[var(--shadow-sm)]" },
              { label: "shadow-md", cls: "shadow-[var(--shadow-md)]" },
              { label: "shadow-lg", cls: "shadow-[var(--shadow-lg)]" },
            ].map((s) => (
              <div key={s.label} className="space-y-3">
                <div className={cn("h-16 rounded-[var(--radius-lg)] bg-[var(--color-bg-elevated)]", s.cls)} />
                <p className="font-mono text-micro text-[var(--color-text-subtle)]">{s.label}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>
    </div>
  );
}
