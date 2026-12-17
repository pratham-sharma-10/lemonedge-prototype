"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Armchair,
  ChartColumn,
  ClipboardList,
  Download,
  FileSpreadsheet,
  FileText,
  House,
  Inbox,
  ListChecks,
  MapPin,
  Megaphone,
  Menu,
  Plus,
  RotateCcw,
  Route,
  Users,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogClose, DialogContent } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Select } from "@/components/ui/input";
import { AIBadge } from "@/components/ai-status";
import { StepDot } from "@/components/step-badge";
import { ToastProvider, useToast } from "@/components/toast";
import { resetDemo, switchWorkspace, useAppState } from "@/lib/store";
import { STEPS, pendingApprovals, stepStatus } from "@/lib/selectors";
import { contentPackMarkdown, guestListCsv } from "@/lib/export";
import { cn, downloadFile, slugify } from "@/lib/utils";
import type { AppState, Workspace } from "@/lib/types";

const STEP_ICONS = { plan: ClipboardList, venue: MapPin, guests: Users, seating: Armchair, ops: ListChecks, after: Megaphone } as const;

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function Wordmark({ hasLogo, logoSrc }: { hasLogo: boolean; logoSrc: string }) {
  if (hasLogo) {
    return (
      <Link href="/" className="flex min-w-0 items-center gap-3 rounded-md" aria-label="Close Table, prepared for LemonEdge, overview">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={logoSrc} alt="LemonEdge" className="h-[18px] w-auto shrink-0 sm:h-[22px]" />
        <span aria-hidden className="h-7 w-px shrink-0 bg-line" />
        <span className="flex min-w-0 flex-col leading-none">
          <span className="truncate text-[15px] font-bold tracking-tight text-ink sm:text-[17px]">Close Table</span>
          <span className="mt-1 hidden truncate text-[11px] font-medium text-ink-muted sm:block">Dinner planner concept</span>
        </span>
      </Link>
    );
  }
  return (
    <Link href="/" className="flex min-w-0 items-center gap-2.5 rounded-md" aria-label="Close Table, overview">
      <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-full bg-brand">
        <span className="size-3.5 rounded-full border-[2.5px] border-ink" />
      </span>
      <span className="flex min-w-0 flex-col leading-none">
        <span className="text-[17px] font-bold tracking-tight text-ink">Close Table</span>
        <span className="mt-1 flex items-center gap-1 truncate text-[11px] font-medium text-ink-muted">
          Prepared for
          {hasLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src="/brand/lemonedge-logo.png" alt="LemonEdge" className="h-3 w-auto" />
          ) : (
            <span className="font-semibold text-ink-soft">LemonEdge</span>
          )}
        </span>
      </span>
    </Link>
  );
}

function ApprovalsLink({ ws, compact }: { ws: Workspace | null; compact?: boolean }) {
  const count = ws ? pendingApprovals(ws).length : 0;
  return (
    <Link
      href="/approvals"
      className={cn(
        "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold transition-colors",
        count ? "bg-brand-soft text-ink hover:bg-brand-light" : "bg-surface text-ink-soft hover:bg-line/70",
      )}
      aria-label={`${count} draft${count === 1 ? "" : "s"} waiting for approval`}
    >
      <Inbox className="size-3.5" aria-hidden />
      <span className="tabular">{count}</span>
      {compact ? null : <span>draft{count === 1 ? "" : "s"} waiting for approval</span>}
    </Link>
  );
}

function ExportMenu({ ws }: { ws: Workspace | null }) {
  const toast = useToast();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm" disabled={!ws}>
          <Download aria-hidden /> Export
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuLabel>Export this dinner</DropdownMenuLabel>
        <DropdownMenuItem
          onSelect={() => {
            if (!ws) return;
            const r = downloadFile(`${slugify(ws.dinner.name)}-guest-list.csv`, guestListCsv(ws), "text/csv;charset=utf-8");
            toast(r === "copied" ? "Guest list copied as CSV. Downloads are off in this preview." : "Guest list downloaded as CSV");
          }}
        >
          <FileSpreadsheet aria-hidden /> Guest list (CSV)
        </DropdownMenuItem>
        <DropdownMenuItem
          onSelect={() => {
            if (!ws) return;
            const r = downloadFile(`${slugify(ws.dinner.name)}-content-pack.md`, contentPackMarkdown(ws), "text/markdown;charset=utf-8");
            toast(r === "copied" ? "Content pack copied as Markdown. Downloads are off in this preview." : "Content pack downloaded as Markdown");
          }}
        >
          <FileText aria-hidden /> Content pack (Markdown)
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ResetButton({ onDone, full }: { onDone?: () => void; full?: boolean }) {
  const [open, setOpen] = React.useState(false);
  const toast = useToast();
  const router = useRouter();
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)} className={full ? "w-full justify-start" : undefined}>
        <RotateCcw aria-hidden /> Reset demo data
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title="Reset demo data?" description="This restores the sample dinner exactly as it was and removes any dinners you created in this browser.">
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogClose asChild>
              <Button variant="outline">Cancel</Button>
            </DialogClose>
            <Button
              variant="dark"
              onClick={() => {
                resetDemo();
                setOpen(false);
                onDone?.();
                toast("Demo data restored");
                router.push("/");
              }}
            >
              Reset to sample
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

function DinnerSwitcher({ state, className }: { state: AppState | null; className?: string }) {
  const router = useRouter();
  if (!state) return <div className={cn("h-10 w-56 rounded-lg bg-surface", className)} />;
  return (
    <div className={cn("flex items-center gap-2", className)}>
      <label htmlFor="dinner-switcher" className="sr-only">
        Current dinner
      </label>
      <Select
        id="dinner-switcher"
        value={state.activeId}
        onChange={(e) => {
          if (e.target.value === "__new") {
            router.push("/new");
            return;
          }
          switchWorkspace(e.target.value);
        }}
        className="h-9 max-w-64 truncate text-[13px] font-semibold"
      >
        {state.order.map((id) => (
          <option key={id} value={id}>
            {state.workspaces[id]?.dinner.name || "Untitled dinner"}
          </option>
        ))}
        <option value="__new">+ New dinner</option>
      </Select>
    </div>
  );
}

function NavLinks({ ws, pathname, onNavigate }: { ws: Workspace | null; pathname: string; onNavigate?: () => void }) {
  const item = (href: string, label: string, icon: React.ReactNode, extra?: React.ReactNode) => (
    <Link
      key={href}
      href={href}
      onClick={onNavigate}
      aria-current={isActive(pathname, href) ? "page" : undefined}
      className={cn(
        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-ink-soft transition-colors hover:bg-surface hover:text-ink",
        isActive(pathname, href) && "bg-surface font-semibold text-ink",
      )}
    >
      {icon}
      <span className="flex-1">{label}</span>
      {extra}
    </Link>
  );
  return (
    <nav aria-label="Main" className="flex flex-col gap-0.5">
      {item("/", "Overview", <House className="size-4 text-ink-muted" aria-hidden />)}
      <p className="mb-1 mt-4 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Run the dinner</p>
      {STEPS.map((s, i) =>
        item(
          s.href,
          s.label,
          <span className="tabular w-4 text-center text-xs font-semibold text-ink-muted">{i + 1}</span>,
          ws ? <StepDot status={stepStatus(ws, s.id)} /> : null,
        ),
      )}
      <p className="mb-1 mt-4 px-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Measure</p>
      {item("/results", "Results", <ChartColumn className="size-4 text-ink-muted" aria-hidden />)}
      {item("/approvals", "Approvals", <Inbox className="size-4 text-ink-muted" aria-hidden />, ws ? <span className="tabular text-xs font-semibold text-ink-muted">{pendingApprovals(ws).length}</span> : null)}
      {item("/roadmap", "Roadmap (v2)", <Route className="size-4 text-ink-muted" aria-hidden />)}
    </nav>
  );
}

function MobileTabBar({ pathname, ws }: { pathname: string; ws: Workspace | null }) {
  const items = [{ href: "/", label: "Home", Icon: House, status: null as null | ReturnType<typeof stepStatus> }].concat(
    STEPS.map((s) => ({ href: s.href, label: s.short, Icon: STEP_ICONS[s.id], status: ws ? stepStatus(ws, s.id) : null })),
  );
  return (
    <nav aria-label="Steps" className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <ul className="grid grid-cols-7">
        {items.map(({ href, label, Icon, status }) => {
          const active = isActive(pathname, href);
          return (
            <li key={href}>
              <Link href={href} aria-current={active ? "page" : undefined} className={cn("relative flex flex-col items-center gap-0.5 px-0.5 pb-1.5 pt-2 text-[10px] font-semibold", active ? "text-ink" : "text-ink-muted")}>
                <span className={cn("grid h-7 w-10 place-items-center rounded-full", active && "bg-brand")}>
                  <Icon className="size-[18px]" aria-hidden />
                </span>
                {label}
                {status === "Approved" ? <span className="absolute right-[18%] top-1.5 size-1.5 rounded-full bg-brand ring-2 ring-white" aria-hidden /> : null}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

function Footer() {
  return (
    <footer className="border-t border-line bg-surface/60 px-4 py-5 text-center text-xs leading-relaxed text-ink-muted lg:px-8 lg:text-left">
      A personal concept by Pratham Sharma. Not an official LemonEdge product. All guests, firms and venues are sample data.
    </footer>
  );
}

function PageSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading your dinner" className="animate-pulse space-y-4">
      <div className="h-4 w-24 rounded bg-surface" />
      <div className="h-8 w-2/3 rounded bg-surface" />
      <div className="h-4 w-1/2 rounded bg-surface" />
      <div className="grid gap-4 pt-4 md:grid-cols-3">
        <div className="h-28 rounded-[10px] bg-surface" />
        <div className="h-28 rounded-[10px] bg-surface" />
        <div className="h-28 rounded-[10px] bg-surface" />
      </div>
      <div className="h-64 rounded-[10px] bg-surface" />
    </div>
  );
}

function ShellInner({ hasLogo, logoSrc, children }: { hasLogo: boolean; logoSrc: string; children: React.ReactNode }) {
  const state = useAppState();
  const ws = state ? state.workspaces[state.activeId] ?? null : null;
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = React.useState(false);
  const router = useRouter();

  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main" className="sr-only z-[70] rounded-full bg-brand px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Skip to content
      </a>
      <header className="no-print sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
        <div className="flex h-16 items-center gap-3 px-4 lg:px-6">
          <Wordmark hasLogo={hasLogo} logoSrc={logoSrc} />
          <div className="ml-auto flex items-center gap-2">
            <DinnerSwitcher state={state} className="hidden md:flex" />
            <AIBadge className="hidden sm:inline-flex" />
            <div className="hidden lg:block">
              <ApprovalsLink ws={ws} />
            </div>
            <div className="lg:hidden">
              <ApprovalsLink ws={ws} compact />
            </div>
            <div className="hidden items-center gap-1 lg:flex">
              <ExportMenu ws={ws} />
              <ResetButton />
            </div>
            <Button variant="outline" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMenuOpen(true)}>
              <Menu aria-hidden />
            </Button>
          </div>
        </div>
      </header>

      <div className="flex flex-1">
        <aside className="no-print sticky top-16 hidden h-[calc(100dvh-4rem)] w-60 shrink-0 flex-col justify-between overflow-y-auto border-r border-line px-3 py-5 lg:flex">
          <NavLinks ws={ws} pathname={pathname} />
          <div className="mt-6 rounded-[10px] bg-surface p-3 text-xs leading-relaxed text-ink-soft">
            <p className="font-semibold text-ink">AI drafts. A human approves.</p>
            <p className="mt-1">Nothing is marked ready to send until Pratham approves it. Nothing is ever sent from this app.</p>
          </div>
        </aside>
        <div className="flex min-w-0 flex-1 flex-col">
          <main id="main" className="mx-auto w-full max-w-6xl flex-1 px-4 pb-28 pt-6 lg:px-8 lg:pb-12 lg:pt-8">
            {state ? children : <PageSkeleton />}
          </main>
          <div className="no-print pb-[68px] lg:pb-0">
            <Footer />
          </div>
        </div>
      </div>

      <MobileTabBar pathname={pathname} ws={ws} />

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent title="Menu" description="Navigate, switch dinner, export or reset.">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <AIBadge />
              <ApprovalsLink ws={ws} />
            </div>
            <DinnerSwitcher state={state} />
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setMenuOpen(false);
                router.push("/new");
              }}
            >
              <Plus aria-hidden /> New dinner
            </Button>
            <NavLinks ws={ws} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
            <div className="flex flex-wrap gap-2 border-t border-line pt-4">
              <ExportMenu ws={ws} />
              <ResetButton onDone={() => setMenuOpen(false)} />
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function AppShell({ hasLogo, logoSrc = "/brand/lemonedge-logo.png", children }: { hasLogo: boolean; logoSrc?: string; children: React.ReactNode }) {
  return (
    <ToastProvider>
      <ShellInner hasLogo={hasLogo} logoSrc={logoSrc}>{children}</ShellInner>
    </ToastProvider>
  );
}
