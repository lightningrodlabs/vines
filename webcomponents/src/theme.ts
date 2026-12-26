import {css, CSSResult} from "lit";

/**
 * The Vines "soft paper" theme.
 *
 * This file is the ONLY place a color is written down. Every component reads
 * colors, radii, shadows and fonts through the `--vines-*` custom properties
 * declared in `vinesTokens`; third-party widgets (UI5, Shoelace, Vaadin) are
 * bent to the same values through `frameworkTokenMap`.
 *
 * Values come from the Moss renderer so Vines looks native inside Moss.
 * See docs/superpowers/specs/2026-10-29-soft-paper-ui-design.md.
 */

/**
 * The Vines colors as raw hex values. These are the defaults only: code that
 * needs a concrete color at run time (cytoscape, css-doodle) calls
 * `livePalette()`, which follows the host's theme.
 */
export const palette = {
  pageBgTop: "#e0eed5",
  pageBgBottom: "#f5f5f3",
  surface: "#ffffff",
  surface2: "#f4f4f4",
  surfaceTint: "#e0eed5",
  sidebarRowSelected: "#ffffff",
  ink: "#151a11",
  inkMuted: "#757575",
  inkHint: "#324d47",
  link: "#4c6a39",
  accent: "#4c6a39",
  accentSoft: "#85b46e",
  accentAlt: "#7461eb",
  positive: "#85b46e",
  negative: "#c10a0a",
  warning: "#a8a187",
  border: "#e8e8e8",
} as const;

export type PaletteKey = keyof typeof palette;

/** The token that carries each palette color. The page gradient stops have none. */
export const paletteTokens: Partial<Record<PaletteKey, string>> = {
  surface: "--vines-surface",
  surface2: "--vines-surface-2",
  surfaceTint: "--vines-surface-tint",
  sidebarRowSelected: "--vines-sidebar-row-selected",
  ink: "--vines-ink",
  inkMuted: "--vines-ink-muted",
  inkHint: "--vines-ink-hint",
  link: "--vines-link",
  accent: "--vines-accent",
  accentSoft: "--vines-accent-soft",
  accentAlt: "--vines-accent-alt",
  positive: "--vines-positive",
  negative: "--vines-negative",
  warning: "--vines-warning",
  border: "--vines-border",
};

/** One canvas pixel as a CSS color that every consumer parses: `#rrggbb` or `rgba()`. */
export function pixelToCss(pixel: ArrayLike<number>): string {
  const [r, g, b, a] = [pixel[0]!, pixel[1]!, pixel[2]!, pixel[3]!];
  if (a === 255) {
    return "#" + [r, g, b].map((n) => n.toString(16).padStart(2, "0")).join("");
  }
  return `rgba(${r},${g},${b},${Math.round((a / 255) * 1000) / 1000})`;
}

/**
 * The palette as it is drawn right now: each color is its `--vines-*` token
 * resolved on the document root, so it follows the host's theme. A theme may
 * give a color in any CSS form (`oklch()`, `color-mix()`, ...), so each one is
 * painted on a canvas and read back as sRGB. A color that cannot be resolved
 * keeps its default.
 */
export function livePalette(doc: Document = document): Record<PaletteKey, string> {
  const result: Record<PaletteKey, string> = {...palette};
  const ctx = doc.createElement("canvas").getContext("2d", {willReadFrequently: true});
  if (!ctx || !doc.defaultView) {
    return result;
  }
  const probe = doc.createElement("span");
  probe.style.display = "none";
  doc.documentElement.appendChild(probe);
  try {
    for (const [key, token] of Object.entries(paletteTokens) as [PaletteKey, string][]) {
      /* an undeclared token would compute to the inherited text color */
      if (!doc.defaultView.getComputedStyle(probe).getPropertyValue(token).trim()) continue;
      probe.style.color = `var(${token})`;
      const color = doc.defaultView.getComputedStyle(probe).color;
      ctx.clearRect(0, 0, 1, 1);
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, 1, 1);
      result[key] = pixelToCss(ctx.getImageData(0, 0, 1, 1).data);
    }
  } finally {
    probe.remove();
  }
  return result;
}


/**
 * Every `--vines-*` token, on both the component host and the document root.
 *
 * A color token reads the host's theme first: Moss (or any Weave host) sets
 * `--weave-color-<role>` on the document root, and custom properties inherit
 * into every shadow root. The fallback is the Vines color, used when the host
 * offers no theme, when its theme lacks that role, and outside a Weave host.
 *
 * Tokens with no single matching role (`--vines-page-bg`, `--vines-accent-alt`),
 * or whose role needs a change in a dark theme, read a `--vines-themed-*`
 * property that `hostThemeTokens` derives from the theme at document level.
 */
export const vinesTokens: CSSResult = css`
  :host, :root {
    /* Surfaces */
    --vines-page-bg: var(--vines-themed-page-bg, linear-gradient(180deg, #e0eed5 0%, #f5f5f3 55%));
    --vines-surface: var(--weave-color-surface, #ffffff);
    --vines-surface-raised: var(--weave-color-surface-raised, #ffffff);
    --vines-surface-2: var(--weave-color-surface-sunken, #f4f4f4);
    --vines-surface-tint: var(--weave-color-accent-subtle, #e0eed5);
    --vines-sidebar-row-selected: var(--vines-themed-row-selected, var(--weave-color-surface-raised, #ffffff));
    --vines-sidebar-row-hover: var(--weave-color-surface-hover, rgba(255,255,255,0.6));
    --vines-row-hover: var(--weave-color-surface-hover, rgba(21,26,17,0.04));
    /* the primary button only, always with --vines-on-accent text; other buttons are a surface */
    --vines-button-bg: var(--weave-color-button-bg, #4c6a39);
    --vines-button-bg-hover: var(--weave-color-button-bg-hover, #445e33);
    --vines-overlay: var(--weave-color-overlay, rgba(113,113,122,0.33));

    /* Ink */
    --vines-ink: var(--weave-color-text, #151a11);
    --vines-ink-muted: var(--weave-color-text-muted, #757575);
    --vines-ink-hint: var(--weave-color-text, #324d47);
    --vines-link: var(--weave-color-accent, #4c6a39);
    /* text and icons drawn on an accent, positive, negative or warning fill */
    --vines-on-accent: var(--weave-color-text-on-accent, #ffffff);

    /* Accents */
    --vines-accent: var(--weave-color-accent, #4c6a39);
    /* also the text of unread channels and the fill of count badges, so a theme gives a strong one */
    --vines-accent-soft: var(--vines-themed-accent-soft, #85b46e);
    --vines-accent-alt: var(--vines-themed-accent-alt, #7461eb);
    --vines-positive: var(--weave-color-success, #85b46e);
    --vines-negative: var(--weave-color-danger, #c10a0a);
    --vines-warning: var(--weave-color-warning, #a8a187);

    /* Shape and depth */
    --vines-radius-s: 8px;
    --vines-radius-m: 10px;
    --vines-radius-l: 12px;
    --vines-radius-pill: 999px;
    --vines-shadow-card: 0 1px 3px var(--weave-color-shadow, rgba(21,26,17,0.06));
    --vines-shadow-row: 0 1px 2px var(--weave-color-shadow, rgba(21,26,17,0.08));
    --vines-shadow-pop: var(--vines-themed-shadow-pop, 0 2px 8px var(--weave-color-shadow, rgba(0,0,0,0.12)));
    --vines-border: var(--weave-color-border, #e8e8e8);

    /* Type */
    --vines-font: 'Inter Variable', 'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
    --vines-font-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    --vines-text-s: 12px;
    --vines-text-m: 14px;
    --vines-text-l: 16px;
  }
`;


/**
 * Document-level rules that apply only while the host offers a theme
 * (`data-weave-theme` on the root, set by `followHostTheme`).
 * The `--vines-themed-*` properties inherit into every shadow root.
 */
export const hostThemeTokens: CSSResult = css`
  html:root[data-weave-theme] {
    /* Moss draws its group sidebar, right next to the page, in plain app-bg. The page keeps that
       hue, from slightly deeper and richer at the top to a lighter tint at the bottom. */
    --vines-themed-page-bg: linear-gradient(180deg,
      oklch(from var(--weave-color-app-bg) calc(l - 0.015) calc(c * 1.5) h) 0%,
      color-mix(in oklab, var(--weave-color-app-bg) 45%, var(--weave-color-surface)) 100%);
    --vines-themed-accent-soft: color-mix(in oklab, var(--weave-color-accent) 78%, var(--weave-color-text));
    --vines-themed-accent-alt: color-mix(in oklab, var(--weave-color-accent) 50%, var(--weave-color-text-muted));
  }
  /* native controls, scrollbars and form fields follow a dark theme */
  html:root[data-weave-theme][data-weave-color-scheme='dark'] {
    color-scheme: dark;
    /* A darker top disappears next to the group sidebar in a dark theme. The page starts lighter
       instead, and stays lighter than both the sidebar (app-bg) and the content pane (surface). */
    --vines-themed-page-bg: linear-gradient(180deg,
      oklch(from var(--weave-color-app-bg) calc(l + 0.1) calc(c * 1.8) h) 0%,
      oklch(from var(--weave-color-app-bg) calc(l + 0.06) calc(c * 1.5) h) 100%);
    /* surface-raised is about as light as that page */
    /* a shadow does not show on a dark surface, so popups and floating buttons also get a thin edge */
    --vines-themed-shadow-pop: 0 0 0 1px color-mix(in oklab, var(--weave-color-text) 22%, var(--weave-color-surface)),
      0 2px 8px var(--weave-color-shadow);
    /* code blocks: GitHub's dark syntax colors (markdown/code-css.ts holds the light ones) */
    --vines-themed-code-bg: var(--weave-color-surface-sunken);
    --vines-themed-code-text: var(--weave-color-text);
    --vines-themed-code-keyword: #ff7b72;
    --vines-themed-code-title: #d2a8ff;
    --vines-themed-code-constant: #79c0ff;
    --vines-themed-code-string: #a5d6ff;
    --vines-themed-code-builtin: #ffa657;
    --vines-themed-code-comment: #8b949e;
    --vines-themed-code-name: #7ee787;
    --vines-themed-code-bullet: #f2cc60;
    --vines-themed-code-added: #aff5b4;
    --vines-themed-code-added-bg: #033a16;
    --vines-themed-code-deleted: #ffdcd7;
    --vines-themed-code-deleted-bg: #67060c;
    --vines-themed-row-selected: color-mix(in oklab, var(--weave-color-text) 17%, var(--weave-color-surface-raised));
  }
`;


/**
 * Third-party token sets, derived from the vines tokens.
 * `html:root` outranks the frameworks' own `:root` declarations.
 */
export const frameworkTokenMap: CSSResult = css`
  html:root {
    /* ---- UI5 Web Components (Horizon parameter names) ---- */
    /* Horizon's parameters are literals (not derived from --sapBrandColor), so each
       family of blues and each "72" font stack is mapped on its own. */
    --sapFontFamily: var(--vines-font);
    --sapFontBoldFamily: var(--vines-font);
    --sapFontSemiboldFamily: var(--vines-font);
    --sapFontSemiboldDuplexFamily: var(--vines-font);
    --sapFontHeaderFamily: var(--vines-font);
    --sapFontLightFamily: var(--vines-font);
    --sapFontBlackFamily: var(--vines-font);
    --sapButton_FontFamily: var(--vines-font);
    --sapButton_Emphasized_FontFamily: var(--vines-font);
    --sapContent_MonospaceFontFamily: var(--vines-font-mono);
    --sapFontSize: var(--vines-text-m);
    --sapBrandColor: var(--vines-accent);
    --sapHighlightColor: var(--vines-accent);
    --sapSelectedColor: var(--vines-accent);
    --sapActiveColor: var(--vines-surface-tint);
    --sapTextColor: var(--vines-ink);
    --sapLinkColor: var(--vines-link);
    --sapContent_LabelColor: var(--vines-ink-muted);
    --sapContent_FocusColor: var(--vines-accent);
    --sapBackgroundColor: var(--vines-surface);
    --sapBaseColor: var(--vines-surface);
    --sapShell_Background: var(--vines-surface);
    --sapGroup_ContentBackground: var(--vines-surface);
    --sapGroup_ContentBorderColor: var(--vines-border);
    --sapList_Background: var(--vines-surface);
    --sapList_BorderColor: var(--vines-border);
    --sapList_Hover_Background: var(--vines-row-hover);
    --sapList_SelectionBackgroundColor: var(--vines-surface-tint);
    --sapButton_Background: var(--vines-surface);
    --sapButton_BorderColor: var(--vines-border);
    --sapButton_TextColor: var(--vines-ink);
    --sapButton_Hover_Background: var(--vines-surface-2);
    --sapButton_Hover_TextColor: var(--vines-ink);
    --sapButton_Hover_BorderColor: var(--vines-accent);
    --sapButton_Active_Background: var(--vines-surface);
    --sapButton_Lite_TextColor: var(--vines-ink);
    --sapButton_Lite_Hover_Background: var(--vines-row-hover);
    --sapButton_Emphasized_Background: var(--vines-button-bg);
    --sapButton_Emphasized_BorderColor: var(--vines-button-bg);
    --sapButton_Emphasized_TextColor: var(--vines-on-accent);
    --sapButton_Emphasized_Hover_TextColor: var(--vines-on-accent);
    --sapButton_Emphasized_Active_Background: var(--vines-button-bg-hover);
    --sapButton_Emphasized_Active_BorderColor: var(--vines-button-bg-hover);
    --sapButton_Emphasized_Active_TextColor: var(--vines-on-accent);
    --sapButton_BorderCornerRadius: var(--vines-radius-s);
    --sapElement_BorderCornerRadius: var(--vines-radius-l);
    --sapField_BorderCornerRadius: var(--vines-radius-m);
    --sapPopover_BorderCornerRadius: var(--vines-radius-l);
    --sapTile_BorderCornerRadius: var(--vines-radius-l);
    --sapField_Background: var(--vines-surface-2);
    --sapField_BorderColor: var(--vines-border);
    --sapField_Hover_Background: var(--vines-surface-2);
    --sapField_Focus_BorderColor: var(--vines-accent);
    --sapField_PlaceholderTextColor: var(--vines-ink-muted);
    --sapPositiveColor: var(--vines-positive);
    --sapNegativeColor: var(--vines-negative);
    --sapCriticalColor: var(--vines-warning);
    --sapInformativeColor: var(--vines-accent);
    --sapContent_BadgeBackground: var(--vines-accent-soft);
    --sapContent_BadgeTextColor: var(--vines-on-accent);
    --sapScrollBar_FaceColor: var(--vines-border);
    --sapScrollBar_TrackColor: transparent;
    /* hover / active / selected states that Horizon paints blue */
    --sapButton_Lite_Hover_TextColor: var(--vines-ink);
    --sapButton_Emphasized_Hover_Background: var(--vines-button-bg-hover);
    --sapButton_Emphasized_Hover_BorderColor: var(--vines-button-bg-hover);
    --sapButton_IconColor: var(--vines-ink);
    --sapButton_Active_BorderColor: var(--vines-accent);
    --sapButton_Active_TextColor: var(--vines-accent);
    --sapButton_Selected_Background: var(--vines-surface-tint);
    --sapButton_Selected_BorderColor: var(--vines-accent);
    --sapButton_Selected_TextColor: color-mix(in srgb, var(--vines-accent) 70%, var(--vines-ink));
    --sapButton_Selected_Hover_Background: var(--vines-surface-tint);
    --sapButton_Selected_Hover_BorderColor: var(--vines-accent);
    --sapButton_Track_Selected_Background: var(--vines-accent);
    --sapButton_Track_Selected_BorderColor: var(--vines-accent);
    --sapButton_Handle_Selected_Background: var(--vines-surface);
    --sapContent_BusyColor: var(--vines-accent);
    --sapField_Hover_BorderColor: var(--vines-accent);
    --sapField_Active_BorderColor: var(--vines-accent);
    --sapList_SelectionBorderColor: var(--vines-accent);
    --sapList_Active_Background: var(--vines-surface-tint);
    --sapLink_Hover_Color: var(--vines-accent);
    /* plain surfaces, lines and text, which Horizon writes as literals of its own light or dark set */
    --sapPageHeader_Background: var(--vines-surface);
    --sapPageFooter_Background: var(--vines-surface);
    --sapTile_Background: var(--vines-surface);
    --sapGroup_TitleBackground: var(--vines-surface);
    --sapList_FooterBackground: var(--vines-surface);
    --sapList_GroupHeaderBackground: var(--vines-surface);
    --sapField_Focus_Background: var(--vines-surface);
    --sapButton_Lite_Active_Background: var(--vines-surface);
    --sapField_ReadOnly_Background: var(--vines-surface-2);
    --sapList_Hover_SelectionBackground: var(--vines-surface-tint);
    --sapPageFooter_BorderColor: var(--vines-border);
    --sapGroup_TitleBorderColor: var(--vines-border);
    --sapList_GroupHeaderBorderColor: var(--vines-border);
    --sapObjectHeader_BorderColor: var(--vines-border);
    --sapButton_TokenBorderColor: var(--vines-border);
    --sapButton_Lite_Hover_BorderColor: var(--vines-border);
    --sapField_ReadOnly_BorderColor: var(--vines-border);
    --sapButton_Lite_Active_BorderColor: var(--vines-accent);
    --sapField_TextColor: var(--vines-ink);
    --sapList_TextColor: var(--vines-ink);
    --sapList_Active_TextColor: var(--vines-ink);
    --sapList_TableGroupHeaderTextColor: var(--vines-ink);
    --sapGroup_TitleTextColor: var(--vines-ink);
    --sapTile_TitleTextColor: var(--vines-ink);
    --sapContent_IconColor: var(--vines-ink);
    --sapLink_SubtleColor: var(--vines-ink);
    --sapNeutralTextColor: var(--vines-ink);
    --sapButton_Handle_TextColor: var(--vines-ink);
    --sapContent_NonInteractiveIconColor: var(--vines-ink-muted);
    --sapTile_IconColor: var(--vines-ink-muted);
    --sapTile_TextColor: var(--vines-ink-muted);
    --sapContent_Selected_ForegroundColor: var(--vines-accent);
    --sapButton_Handle_Background: var(--vines-surface);
    --sapButton_Handle_BorderColor: var(--vines-surface);
    --sapButton_Handle_Hover_Background: var(--vines-surface);
    --sapButton_Handle_Hover_BorderColor: var(--vines-surface);
    --sapButton_Handle_Selected_BorderColor: var(--vines-surface);
    --sapButton_Handle_Selected_Hover_Background: var(--vines-surface);
    --sapButton_Handle_Selected_Hover_BorderColor: var(--vines-surface);
    --sapButton_TokenBackground: var(--vines-surface);
    --sapContent_BadgeBorderColor: var(--vines-surface);
    --sapContent_Selected_Background: var(--vines-surface);
    --sapList_HeaderBackground: var(--vines-surface);
    --sapObjectHeader_Background: var(--vines-surface);
    --sapToolbar_Background: var(--vines-surface);
    --sapContent_ImagePlaceholderBackground: var(--vines-surface-2);
    --sapField_Selector_Hover_Background: var(--vines-surface-2);
    --sapList_AlternatingBackground: var(--vines-surface-2);
    --sapList_TableGroupHeaderBackground: var(--vines-surface-2);
    --sapObjectHeader_Hover_Background: var(--vines-surface-2);
    --sapTile_Hover_Background: var(--vines-surface-2);
    --sapTile_Active_Background: var(--vines-surface-2);
    --sapContent_Selected_Hover_Background: var(--vines-surface-tint);
    --sapContent_ForegroundBorderColor: var(--vines-border);
    --sapList_HeaderBorderColor: var(--vines-border);
    --sapPageHeader_BorderColor: var(--vines-border);
    --sapProgress_Background: var(--vines-border);
    --sapTile_Interactive_BorderColor: var(--vines-border);
    --sapToolbar_SeparatorColor: var(--vines-border);
    --sapButton_Handle_Selected_TextColor: var(--vines-accent);
    --sapButton_Track_Selected_Hover_Background: var(--vines-accent);
    --sapButton_Track_Selected_Hover_BorderColor: var(--vines-accent);
    --sapContent_DragAndDropActiveColor: var(--vines-accent);
    --sapContent_Selected_TextColor: var(--vines-accent);
    --sapLink_Active_Color: var(--vines-accent);
    --sapList_FooterTextColor: var(--vines-ink);
    --sapList_HeaderTextColor: var(--vines-ink);
    --sapObjectHeader_Title_TextColor: var(--vines-ink);
    --sapPageFooter_TextColor: var(--vines-ink);
    --sapPageHeader_TextColor: var(--vines-ink);
    --sapProgress_TextColor: var(--vines-ink);
    --sapButton_Track_Background: color-mix(in srgb, var(--vines-ink) 25%, var(--vines-surface));
    --sapButton_Track_BorderColor: color-mix(in srgb, var(--vines-ink) 25%, var(--vines-surface));
    --sapButton_Track_Hover_Background: color-mix(in srgb, var(--vines-ink) 32%, var(--vines-surface));
    --sapButton_Track_Hover_BorderColor: color-mix(in srgb, var(--vines-ink) 32%, var(--vines-surface));
    --sapContent_ImagePlaceholderForegroundColor: var(--vines-ink-muted);
    --sapObjectHeader_Subtitle_TextColor: var(--vines-ink-muted);
    --sapProgress_Value_Background: color-mix(in srgb, var(--vines-accent) 40%, var(--vines-surface));
    --sapTitleColor: var(--vines-ink);
    --sapContent_ForegroundTextColor: var(--vines-ink);
    --sapButton_Track_TextColor: var(--vines-ink);
    --sapButton_Track_Selected_TextColor: var(--vines-on-accent);
    --sapButton_ReadOnly_TokenBackground: var(--vines-surface);
    --sapField_HelpBackground: var(--vines-surface);
    --sapField_Hover_HelpBackground: var(--vines-surface);
    --sapField_Focus_HelpBackground: var(--vines-surface);
    --sapList_GroupHeaderTextColor: var(--vines-ink);
    --sapInfobar_Hover_Background: var(--vines-surface);
    --sapInfobar_Active_Background: var(--vines-surface);
    --sapTile_OverlayBackground: var(--vines-surface);
    --sapTile_OverlayForegroundColor: var(--vines-ink);
    --sapTile_Hover_ContentBackground: var(--vines-surface);
    --sapTile_Active_ContentBackground: var(--vines-surface);
    --sapHighlightTextColor: var(--vines-on-accent);
    --sapContent_TextShadow: none;
    /* fields: no Horizon underline or inset outline */
    --sapField_BackgroundStyle: none;
    --sapField_Hover_BackgroundStyle: none;
    --sapField_Shadow: none;
    --sapField_Hover_Shadow: none;
    /* popups: spec shadow (the radius is a private parameter, see themeStyles) */
    --sapContent_Shadow0: var(--vines-shadow-pop);
    --sapContent_Shadow1: var(--vines-shadow-pop);
    --sapContent_Shadow2: var(--vines-shadow-pop);
    --sapContent_Shadow3: var(--vines-shadow-pop);

    /* ---- Shoelace ---- */
    --sl-font-sans: var(--vines-font);
    --sl-font-mono: var(--vines-font-mono);
    --sl-color-primary-50: color-mix(in srgb, var(--vines-accent) 8%, var(--vines-surface));
    --sl-color-primary-100: color-mix(in srgb, var(--vines-accent) 16%, var(--vines-surface));
    --sl-color-primary-200: color-mix(in srgb, var(--vines-accent) 32%, var(--vines-surface));
    --sl-color-primary-300: color-mix(in srgb, var(--vines-accent) 48%, var(--vines-surface));
    --sl-color-primary-400: color-mix(in srgb, var(--vines-accent) 72%, var(--vines-surface));
    --sl-color-primary-500: var(--vines-accent);
    --sl-color-primary-600: color-mix(in srgb, var(--vines-accent) 88%, var(--vines-ink));
    --sl-color-primary-700: color-mix(in srgb, var(--vines-accent) 76%, var(--vines-ink));
    --sl-color-primary-800: color-mix(in srgb, var(--vines-accent) 64%, var(--vines-ink));
    --sl-color-primary-900: color-mix(in srgb, var(--vines-accent) 52%, var(--vines-ink));
    --sl-color-neutral-0: var(--vines-surface);
    --sl-color-neutral-50: var(--vines-surface-2);
    --sl-color-neutral-100: var(--vines-surface-2);
    --sl-color-neutral-200: var(--vines-border);
    --sl-color-neutral-300: var(--vines-border);
    --sl-color-neutral-400: var(--vines-ink-muted);
    --sl-color-neutral-500: var(--vines-ink-muted);
    --sl-color-neutral-600: var(--vines-ink-muted);
    --sl-color-neutral-700: var(--vines-ink);
    --sl-color-neutral-800: var(--vines-ink);
    --sl-color-neutral-900: var(--vines-ink);
    --sl-color-neutral-950: var(--vines-ink);
    --sl-color-neutral-1000: var(--vines-ink);
    --sl-border-radius-small: var(--vines-radius-s);
    --sl-border-radius-medium: var(--vines-radius-m);
    --sl-border-radius-large: var(--vines-radius-l);
    --sl-border-radius-x-large: var(--vines-radius-l);
    --sl-input-border-radius-medium: var(--vines-radius-m);
    --sl-input-background-color: var(--vines-surface-2);
    --sl-input-border-color: var(--vines-border);
    --sl-input-focus-ring-color: color-mix(in srgb, var(--vines-accent) 30%, transparent);
    --sl-shadow-small: var(--vines-shadow-row);
    --sl-shadow-medium: var(--vines-shadow-card);
    --sl-shadow-large: var(--vines-shadow-pop);
    --sl-overlay-background-color: var(--vines-overlay);

    /* ---- Vaadin Lumo (the files table) ---- */
    --lumo-font-family: var(--vines-font);
    --lumo-primary-color: var(--vines-accent);
    --lumo-primary-text-color: var(--vines-accent);
    --lumo-base-color: var(--vines-surface);
    --lumo-body-text-color: var(--vines-ink);
    --lumo-secondary-text-color: var(--vines-ink-muted);
    --lumo-header-text-color: var(--vines-ink);
    --lumo-tertiary-text-color: var(--vines-ink-muted);
    --lumo-disabled-text-color: color-mix(in srgb, var(--vines-ink) 40%, transparent);
    --lumo-primary-contrast-color: var(--vines-on-accent);
    --lumo-primary-color-50pct: color-mix(in srgb, var(--vines-accent) 50%, transparent);
    --lumo-primary-color-10pct: color-mix(in srgb, var(--vines-accent) 10%, transparent);
    --lumo-contrast: var(--vines-ink);
    --lumo-contrast-30pct: color-mix(in srgb, var(--vines-ink) 30%, transparent);
    --lumo-contrast-40pct: color-mix(in srgb, var(--vines-ink) 40%, transparent);
    --lumo-contrast-50pct: color-mix(in srgb, var(--vines-ink) 50%, transparent);
    --lumo-contrast-60pct: color-mix(in srgb, var(--vines-ink) 60%, transparent);
    --lumo-contrast-70pct: color-mix(in srgb, var(--vines-ink) 70%, transparent);
    --lumo-contrast-80pct: color-mix(in srgb, var(--vines-ink) 80%, transparent);
    --lumo-contrast-90pct: color-mix(in srgb, var(--vines-ink) 90%, transparent);
    --lumo-contrast-5pct: var(--vines-row-hover);
    --lumo-contrast-10pct: var(--vines-surface-2);
    --lumo-contrast-20pct: var(--vines-border);
    --lumo-border-radius-s: var(--vines-radius-s);
    --lumo-border-radius-m: var(--vines-radius-m);
    --lumo-border-radius-l: var(--vines-radius-l);
    --lumo-error-color: var(--vines-negative);
    --lumo-success-color: var(--vines-positive);
  }
`;


/** Token-based element rules shared by every component (and the document). */
export const themeStyles: CSSResult = css`
  * {
    scrollbar-width: thin;
    scrollbar-color: var(--vines-border) transparent;
  }

  /* UI5's private \`--_ui5_*\` parameters are injected as a \`:host {}\` rule inside each
     component's shadow root, so a document-level value never reaches them. A rule on the
     element from the outer tree does outrank \`:host\`, which is why these live here and are
     part of sharedStyles and of the document sheet. */
  ui5-input, ui5-multi-input, ui5-combobox, ui5-multi-combobox, ui5-date-picker, ui5-step-input, ui5-select {
    /* the focus ring follows the field's corner; Horizon draws it at .25rem */
    --_ui5_input_focus_border_radius: var(--_ui5_input_border_radius);
  }

  ui5-textarea {
    --_ui5_textarea_focus_border_radius: var(--sapField_BorderCornerRadius);
  }

  ui5-dialog, ui5-popover, ui5-responsive-popover, ui5-menu {
    --_ui5_popup_border_radius: var(--vines-radius-l);
  }

  ui5-switch {
    --_ui5_switch_text_with_label_font_family: var(--vines-font);
  }

  a, .linky {
    color: var(--vines-link);
    text-decoration: none;
  }
  a:hover, .linky:hover {
    text-decoration: underline;
    cursor: pointer;
  }

  blockquote {
    border-left: 4px solid var(--vines-accent-soft);
    padding: 0px 5px 2px 12px;
    margin: 10px 0px 0px 0px;
  }

  mark {
    padding: 0px 2px 0px 2px;
  }

  code {
    background: var(--vines-surface-2);
    font-family: var(--vines-font-mono);
    padding: 5px;
  }

  pre > code {
    display: block;
  }

  .mention {
    background: var(--vines-surface-tint);
    color: var(--vines-ink-hint);
    padding: 0px 3px 0px 2px;
    border-radius: var(--vines-radius-s);
    text-decoration: none;
  }

  .not-received {
    color: var(--vines-warning);
  }

  .fail {
    background: color-mix(in srgb, var(--vines-negative) 12%, transparent);
  }

  .timeHr {
    border: none;
    border-bottom: 2px dashed var(--vines-border);
    flex-grow: 1;
    height: 0px;
  }
`;


const DOCUMENT_STYLE_ID = "vines-theme";

/**
 * Apply the theme at document level: a `<style>` in `<head>` plus, when the
 * platform supports it, an adopted stylesheet, so the `html:root` overrides
 * win against frameworks that inject their own theme parameters either way.
 * Safe to call more than once.
 */
export function installDocumentTheme(doc: Document = document): void {
  if (doc.head.querySelector(`#${DOCUMENT_STYLE_ID}`)) {
    return;
  }
  const text = [vinesTokens, hostThemeTokens, frameworkTokenMap, themeStyles].map((sheet) => sheet.cssText).join("\n");
  const style = doc.createElement("style");
  style.id = DOCUMENT_STYLE_ID;
  style.textContent = text;
  doc.head.appendChild(style);
  if (typeof CSSStyleSheet !== "undefined" && "adoptedStyleSheets" in doc) {
    try {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(text);
      doc.adoptedStyleSheets = [...doc.adoptedStyleSheets, sheet];
    } catch {
      /* constructable stylesheets unsupported: the <style> tag carries the theme alone */
    }
  }
}
