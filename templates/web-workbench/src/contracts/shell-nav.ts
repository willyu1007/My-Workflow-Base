/** ShellNav config driving sidebar + breadcrumb (`[scenario] > active [> detail]`). */
import type { ReactNode } from "react";
import type { CardTone } from "./card-model.js";

export interface ScenarioRef {
  readonly key: string;
  readonly name: string;
  readonly mark: string;
}

export interface ScenarioConfig {
  readonly current: string;
  readonly registered: readonly ScenarioRef[];
  readonly onSwitch: (key: string) => void;
  readonly onRegister?: () => void;
  readonly menuLabel?: string;
  readonly highlight?: boolean;
}

export interface IdentityRef {
  readonly key: string;
  readonly label: string;
  readonly surface?: string;
}

export interface IdentityFooterAction {
  readonly label: string;
  readonly href?: string;
  readonly onClick?: () => void;
}

export interface IdentityConfig {
  readonly current: IdentityRef;
  readonly others?: readonly IdentityRef[];
  readonly onSwitch?: (key: string) => void;
  readonly othersLabel?: string;
  readonly footerAction?: IdentityFooterAction;
  readonly highlight?: boolean;
}

export interface Crumb {
  readonly label: string;
  readonly href?: string;
}

export interface NavItemDef {
  readonly href: string;
  readonly label: string;
  readonly icon?: ReactNode;
  readonly soon?: boolean;
  readonly match?: readonly string[];
  readonly badgeKey?: string;
  /** Pinning key; defaults to `href`. */
  readonly pinKey?: string;
  /** Optional status dot; `busy` animates ellipsis. */
  readonly status?: { readonly tone: CardTone; readonly label: string; readonly busy?: boolean };
}

export interface NavGroupAddDef {
  readonly label: string;
  readonly href?: string;
  readonly onClick?: () => void;
}

export interface NavGroupDef {
  readonly label?: string;
  readonly shortLabel?: string;
  readonly icon?: ReactNode;
  readonly showIcons?: boolean;
  readonly items: readonly NavItemDef[];
  readonly add?: NavGroupAddDef;
}

export interface CreateItemDef {
  readonly href: string;
  readonly label: string;
  readonly soon?: boolean;
  readonly icon?: ReactNode;
  readonly kind?: "create" | "navigate";
}

export interface SectionDef {
  readonly prefix: string;
  readonly label: string;
  readonly href: string;
}

export interface ShellBrandDef {
  readonly name: string;
  readonly mark?: ReactNode;
}

export interface ShellNavPinning {
  /** `localStorage` key for pinned item keys. */
  readonly storageKey: string;
  readonly label?: string;
}

export interface ShellNav {
  readonly brand?: ShellBrandDef;
  readonly scenario: ScenarioConfig;
  readonly identity?: IdentityConfig;
  readonly groups: readonly NavGroupDef[];
  readonly pinning?: ShellNavPinning;
  readonly create?: readonly CreateItemDef[];
  readonly createLabel?: string;
  readonly sections: readonly SectionDef[];
  readonly home?: { readonly label: string; readonly href: string };
}

/** Default status presets locked to tone palette. */
export const STATUS_PRESETS = {
  running: { tone: "success", label: "运行中" },
  processing: { tone: "info", label: "处理中", busy: true },
  paused: { tone: "warning", label: "暂停" },
  error: { tone: "danger", label: "异常" },
  idle: { tone: "muted", label: "未开始" },
} satisfies Record<string, { tone: CardTone; label: string; busy?: boolean }>;
