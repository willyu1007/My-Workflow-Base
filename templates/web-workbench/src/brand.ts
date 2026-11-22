/* GENERATED FILE. DO NOT EDIT BY HAND.
 * Source: tokens/base.json  ·  Emitter: tokens/emit.mjs
 *
 * Brand colors for the few contexts that cannot hold a CSS variable — a Next
 * viewport themeColor, a web-app manifest, an email template. Everything that
 * CAN take a var() must: see GOVERNANCE.md.
 */
export const brand = {
  /** --mt-cream */
  canvas: "#FCFCFC",
  /** --mt-paper */
  surface: "#FFFFFF",
  /** --mt-ink */
  ink: "#18181B",
  /** --mt-navy */
  navy: "#2F75C3",
  /** --mt-orange */
  orange: "#D9602B",
} as const;

export type BrandColor = keyof typeof brand;
