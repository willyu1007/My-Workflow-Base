/**
 * ShellNav — the one config a scenario supplies to drive the app shell
 * (Sidebar + topbar Breadcrumb). The shell carries no domain vocabulary; it
 * renders this data. Canonical model carried over from the host template,
 * extended with the scenario switcher identity.
 *
 * Breadcrumb model is fixed: `[scenario ⌄] › <active workflow/section> [› …detail]`.
 * The root is ALWAYS the scenario switcher; internal classifications (e.g. an
 * ERP "财务" module grouping) are NOT breadcrumb levels and have no field here.
 */
import type { ReactNode } from "react";
import type { CardTone } from "./card-model.js";

/** One registered My-Chat scenario for the topbar switcher. `mark` is the
    1-glyph square badge (e.g. "教"). */
export interface ScenarioRef {
  readonly key: string;
  readonly name: string;
  readonly mark: string;
}

/**
 * The account's registered scenarios + switch/register behavior. Host-injected:
 * the kit renders the switcher; routing + toast stay host-side via the callbacks.
 */
export interface ScenarioConfig {
  readonly current: string;
  readonly registered: readonly ScenarioRef[];
  readonly onSwitch: (key: string) => void;
  readonly onRegister?: () => void;
  /** Optional menu heading override (defaults to 「切换工作台」). */
  readonly menuLabel?: string;
  /** One-shot 2s fade-out Cobalt highlight when `registered.length > 1`. */
  readonly highlight?: boolean;
}

/**
 * One role the account holds. `surface` says where that role is served (e.g.
 * 仅移动端班级工作台) — shown so a role this workbench cannot serve reads as a
 * fact about the account rather than a switch target that leads nowhere.
 */
export interface IdentityRef {
  readonly key: string;
  readonly label: string;
  readonly surface?: string;
}

/** Optional footer link or command rendered at the bottom of the identity menu. */
export interface IdentityFooterAction {
  readonly label: string;
  readonly href?: string;
  readonly onClick?: () => void;
}

/**
 * The session's bound role, rendered as the topbar-right chip. A bound role is
 * reading context — it decides what every number on the page means — so it
 * stays visible instead of living behind the account menu.
 *
 * Omit `onSwitch` when no role is reachable from this surface: `others` then
 * render as informational entries. (Per-entry switchability is not modelled
 * until a scenario actually mixes reachable and unreachable roles.)
 */
export interface IdentityConfig {
  readonly current: IdentityRef;
  readonly others?: readonly IdentityRef[];
  readonly onSwitch?: (key: string) => void;
  /** Optional heading for `others` (defaults to 「该账号的其他角色」). */
  readonly othersLabel?: string;
  /** Optional footer action (e.g. pending campus opening entry) in the role menu. */
  readonly footerAction?: IdentityFooterAction;
  /** One-shot 2s fade-out Cobalt highlight when `(others?.length ?? 0) > 0`. */
  readonly highlight?: boolean;
}

/** A breadcrumb segment. */
export interface Crumb {
  readonly label: string;
  readonly href?: string;
}

/** A primary sidebar navigation link. */
export interface NavItemDef {
  readonly href: string;
  readonly label: string;
  readonly icon?: ReactNode;
  /** Render as visible but unavailable, for planned workflow entries. */
  readonly soon?: boolean;
  /** Extra path prefixes that also mark this item active. */
  readonly match?: readonly string[];
  /** Key into the badges map for a count pill. */
  readonly badgeKey?: string;
  /** Stable identifier used by sidebar pinning when `href` varies with query context. Defaults to `href`. */
  readonly pinKey?: string;
  /** Optional workflow status — a small locked-size dot in the lead slot (hover
      shows `label`). `busy` renders the "agent 处理中" animated ellipsis. Omit for none. */
  readonly status?: { readonly tone: CardTone; readonly label: string; readonly busy?: boolean };
}

/**
 * A group-level affordance — by convention the workflow group carries the
 * 「添加工作流」action (register a new workflow + its initialization step).
 * `href` navigates; omit it and supply `onClick` to gate (e.g. a host toast).
 */
export interface NavGroupAddDef {
  readonly label: string;
  readonly href?: string;
  readonly onClick?: () => void;
}

export interface NavGroupDef {
  readonly label?: string;
  /** Short 2-char label for the collapsed 60px icon rail (defaults to first 2 chars of `label`). */
  readonly shortLabel?: string;
  /** Minimal 24x24 icon rendered in the collapsed 60px icon rail. */
  readonly icon?: ReactNode;
  readonly showIcons?: boolean;
  readonly items: readonly NavItemDef[];
  readonly add?: NavGroupAddDef;
}

/** An entry in the sidebar quick-entry menu. */
export interface CreateItemDef {
  readonly href: string;
  readonly label: string;
  readonly soon?: boolean;
  /** Leading glyph naming the subject (作业, 学情, …). Optional. */
  readonly icon?: ReactNode;
  /**
   * What the entry does, shown as a trailing affordance. The menu mixes making
   * something with going somewhere, and a reader should not have to open each
   * one to find out which. Defaults to `create`.
   */
  readonly kind?: "create" | "navigate";
}

/** Route prefix → topbar breadcrumb section (for non-workflow routes). */
export interface SectionDef {
  readonly prefix: string;
  readonly label: string;
  readonly href: string;
}

export interface ShellBrandDef {
  /** Workspace / institution title shown beside the logo when the left tree is expanded. */
  readonly name: string;
  /** Pure visual logo mark (renders inside the 44x44 expand/collapse toggle). */
  readonly mark?: ReactNode;
}

export interface ShellNavPinning {
  /** `localStorage` key storing the ordered list of pinned item keys (scope per user/workspace as needed). */
  readonly storageKey: string;
  /** Heading for the text-only pinned section in the expanded sidebar. Defaults to 「常用」. */
  readonly label?: string;
}

export interface ShellNav {
  /** Optional brand mark + name for the unified collapsible 60px/208px left navigation. */
  readonly brand?: ShellBrandDef;
  /** Topbar root — the always-present scenario switcher. */
  readonly scenario: ScenarioConfig;
  /** Topbar right — the session's bound role. Omit for single-role surfaces. */
  readonly identity?: IdentityConfig;
  readonly groups: readonly NavGroupDef[];
  /** Optional hover-to-pin shortcuts rendered as a text-only section at the top of expanded nav groups. */
  readonly pinning?: ShellNavPinning;
  readonly create?: readonly CreateItemDef[];
  /**
   * Label for the create/quick-entry item. Defaults to 「新增」; a scenario whose
   * menu also navigates should say so, since the shell holds no vocabulary of
   * its own.
   */
  readonly createLabel?: string;
  readonly sections: readonly SectionDef[];
  readonly home?: { readonly label: string; readonly href: string };
}

/**
 * Fixed default workflow-status set. Colors are locked to the tone palette;
 * labels are free — a scenario uses these or adds its own `{ tone, label }`.
 * `busy: true` renders the "agent 处理中" animated ellipsis instead of a solid dot.
 */
export const STATUS_PRESETS = {
  running: { tone: "success", label: "运行中" },
  processing: { tone: "info", label: "处理中", busy: true },
  paused: { tone: "warning", label: "暂停" },
  error: { tone: "danger", label: "异常" },
  idle: { tone: "muted", label: "未开始" },
} satisfies Record<string, { tone: CardTone; label: string; busy?: boolean }>;
