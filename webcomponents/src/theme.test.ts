import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {THEME_COLOR_ROLES} from "@theweave/api/dist/theme.js";
import {
  palette, paletteTokens, pixelToCss, vinesTokens, hostThemeTokens, frameworkTokenMap, themeStyles,
  installDocumentTheme,
} from "./theme.ts";

const SPEC_TOKENS = [
  "--vines-page-bg", "--vines-surface", "--vines-surface-2", "--vines-surface-tint",
  "--vines-sidebar-row-selected", "--vines-sidebar-row-hover", "--vines-row-hover",
  "--vines-ink", "--vines-ink-muted", "--vines-ink-hint", "--vines-link",
  "--vines-accent", "--vines-accent-soft", "--vines-accent-alt",
  "--vines-positive", "--vines-negative", "--vines-warning",
  "--vines-radius-s", "--vines-radius-m", "--vines-radius-l", "--vines-radius-pill",
  "--vines-shadow-card", "--vines-shadow-row", "--vines-shadow-pop", "--vines-border",
  "--vines-font", "--vines-font-mono", "--vines-text-s", "--vines-text-m", "--vines-text-l",
  "--vines-on-accent", "--vines-button-bg", "--vines-button-bg-hover", "--vines-overlay",
];

/** token, the host role it follows, and the Vines color used without a host theme */
const ROLE_TOKENS: [string, string, string][] = [
  ["--vines-surface", "surface", "#ffffff"],
  ["--vines-surface-raised", "surface-raised", "#ffffff"],
  ["--vines-surface-2", "surface-sunken", "#f4f4f4"],
  ["--vines-surface-tint", "accent-subtle", "#e0eed5"],
  ["--vines-sidebar-row-hover", "surface-hover", "rgba(255,255,255,0.6)"],
  ["--vines-row-hover", "surface-hover", "rgba(21,26,17,0.04)"],
  ["--vines-button-bg", "button-bg", "#4c6a39"],
  ["--vines-button-bg-hover", "button-bg-hover", "#445e33"],
  ["--vines-ink", "text", "#151a11"],
  ["--vines-ink-muted", "text-muted", "#757575"],
  ["--vines-ink-hint", "text", "#324d47"],
  ["--vines-link", "accent", "#4c6a39"],
  ["--vines-on-accent", "text-on-accent", "#ffffff"],
  ["--vines-accent", "accent", "#4c6a39"],
  ["--vines-positive", "success", "#85b46e"],
  ["--vines-negative", "danger", "#c10a0a"],
  ["--vines-warning", "warning", "#a8a187"],
  ["--vines-border", "border", "#e8e8e8"],
];

test("palette carries the spec's hex values", () => {
  assert.equal(palette.ink, "#151a11");
  assert.equal(palette.accent, "#4c6a39");
  assert.equal(palette.accentAlt, "#7461eb");
  assert.equal(palette.pageBgTop, "#e0eed5");
  assert.equal(palette.pageBgBottom, "#f5f5f3");
  assert.equal(palette.negative, "#c10a0a");
});

test("vinesTokens declares every spec token", () => {
  const text = vinesTokens.cssText;
  for (const name of SPEC_TOKENS) {
    assert.ok(text.includes(`${name}:`), `missing ${name}`);
  }
});

test("vinesTokens uses the spec values", () => {
  const text = vinesTokens.cssText.replace(/\s+/g, " ");
  assert.ok(text.includes("--vines-page-bg: var(--vines-themed-page-bg, linear-gradient(180deg, #e0eed5 0%, #f5f5f3 55%))"));
  assert.ok(text.includes("--vines-radius-l: 12px"));
  assert.ok(text.includes("--vines-shadow-card: 0 1px 3px var(--weave-color-shadow, rgba(21,26,17,0.06))"));
  assert.ok(text.includes("--vines-font: 'Inter Variable'"));
});

test("each color token follows a host role and falls back to the Vines color", () => {
  const text = vinesTokens.cssText.replace(/\s+/g, " ");
  for (const [token, role, fallback] of ROLE_TOKENS) {
    assert.ok(text.includes(`${token}: var(--weave-color-${role}, ${fallback});`), `${token} does not follow ${role}`);
  }
});

test("vinesTokens reads only roles of the host's vocabulary", () => {
  const roles = [...vinesTokens.cssText.matchAll(/--weave-color-([a-z-]+)/g)].map((m) => m[1]);
  assert.ok(roles.length > 0);
  for (const role of roles) {
    assert.ok((THEME_COLOR_ROLES as readonly string[]).includes(role!), `unknown role ${role}`);
  }
});

test("every read of a host role has a fallback", () => {
  for (const sheet of [vinesTokens, frameworkTokenMap, themeStyles]) {
    assert.doesNotMatch(sheet.cssText, /var\(--weave-color-[a-z-]+\)/);
  }
});

test("hostThemeTokens applies only under a host theme", () => {
  const text = hostThemeTokens.cssText.replace(/\s+/g, " ");
  for (const rule of text.split("}").filter((r) => r.trim())) {
    assert.match(rule, /html:root\[data-weave-theme\]/);
  }
  assert.ok(text.includes("--vines-themed-accent-alt:"));
  assert.ok(text.includes("--vines-themed-row-selected:"));
  assert.ok(vinesTokens.cssText.includes("--vines-sidebar-row-selected: var(--vines-themed-row-selected, var(--weave-color-surface-raised, #ffffff))"));
  assert.ok(text.includes("--vines-themed-page-bg: linear-gradient("));
  /* every derived property that a sheet reads is declared, and each read has a fallback */
  const codeCss = readFileSync(new URL("./markdown/code-css.ts", import.meta.url), "utf8");
  for (const [, name, next] of (vinesTokens.cssText + codeCss).matchAll(/var\((--vines-themed-[a-z-]+)(.)/g)) {
    assert.ok(text.includes(`${name}:`), `undeclared ${name}`);
    assert.equal(next, ",", `${name} has no fallback`);
  }
  assert.match(text, /\[data-weave-color-scheme='dark'\] \{ color-scheme: dark;[^}]*--vines-themed-page-bg: linear-gradient\(/);
});

test("frameworkTokenMap covers the plain UI5 surfaces and text, so no white box shows in a dark theme", () => {
  const text = frameworkTokenMap.cssText.replace(/\s+/g, " ");
  for (const p of ["--sapPageFooter_Background", "--sapPageHeader_Background", "--sapTile_Background",
                   "--sapGroup_TitleBackground", "--sapList_GroupHeaderBackground", "--sapField_Focus_Background"]) {
    assert.ok(text.includes(`${p}: var(--vines-surface);`), `missing ${p}`);
  }
  for (const p of ["--sapField_TextColor", "--sapList_TextColor", "--sapGroup_TitleTextColor", "--sapContent_IconColor"]) {
    assert.ok(text.includes(`${p}: var(--vines-ink);`), `missing ${p}`);
  }
});

/* An unmapped neutral stays white or near-black under a dark theme: a white box, or text that
   disappears. Families that carry a status color keep Horizon's own light and dark pairs. */
test("frameworkTokenMap maps every white and near-black parameter of the installed UI5", () => {
  const bundle = readFileSync(new URL(
    "../../node_modules/@ui5/webcomponents-theming/dist/generated/themes/sap_horizon/parameters-bundle.css.js",
    import.meta.url), "utf8");
  const keepsHorizon = /Accept|Attention|Critical|Information|Negative|Neutral_|Positive|Reject|Success|Invalid|Warning|IndicationColor|Avatar_|Illustrative|Contrast|Shell|Slider|_Tab_|sapTab|Legend|Calendar|Chart|Assistant|Emphasized|Message|Accent/;
  const neutral = [...bundle.matchAll(/(--sap\w+):\s*(?:#fff|#131e29);/g)].map((m) => m[1]!)
    .filter((name) => !keepsHorizon.test(name));
  assert.ok(neutral.length > 20, "found the UI5 parameters");
  const missing = neutral.filter((name) => !frameworkTokenMap.cssText.includes(`${name}:`));
  assert.deepEqual([...new Set(missing)], []);
});

/* The `button-bg` role is the primary button and pairs with `text-on-accent`. The Moss default
   is black, so on an ordinary button, with ink text, the label disappears. */
test("only the emphasized button uses the primary button colors", () => {
  const text = frameworkTokenMap.cssText.replace(/\s+/g, " ");
  assert.ok(text.includes("--sapButton_Background: var(--vines-surface);"));
  assert.ok(text.includes("--sapButton_TextColor: var(--vines-ink);"));
  assert.ok(text.includes("--sapButton_Emphasized_Background: var(--vines-button-bg);"));
  assert.ok(text.includes("--sapButton_Emphasized_TextColor: var(--vines-on-accent);"));
  for (const [, param] of text.matchAll(/(--[\w-]+): var\(--vines-button-bg(?:-hover)?\)/g)) {
    assert.match(param!, /^--sapButton_Emphasized_/);
  }
});

test("frameworkTokenMap mixes toward tokens, never toward a fixed white or black", () => {
  assert.doesNotMatch(frameworkTokenMap.cssText, /\b(white|black)\b/);
});

test("paletteTokens name declared tokens", () => {
  for (const [key, token] of Object.entries(paletteTokens)) {
    assert.ok(key in palette, `unknown palette key ${key}`);
    assert.ok(vinesTokens.cssText.includes(`${token}:`), `undeclared ${token}`);
  }
});

test("pixelToCss gives hex for opaque pixels and rgba otherwise", () => {
  assert.equal(pixelToCss([21, 26, 17, 255]), "#151a11");
  assert.equal(pixelToCss([0, 0, 0, 0]), "rgba(0,0,0,0)");
  assert.equal(pixelToCss([255, 255, 255, 128]), "rgba(255,255,255,0.502)");
});

test("frameworkTokenMap derives third-party tokens from vines tokens", () => {
  const text = frameworkTokenMap.cssText.replace(/\s+/g, " ");
  assert.ok(text.includes("html:root"));
  assert.ok(text.includes("--sapFontFamily: var(--vines-font)"));
  assert.ok(text.includes("--sapBrandColor: var(--vines-accent)"));
  assert.ok(text.includes("--sl-font-sans: var(--vines-font)"));
  assert.ok(text.includes("--lumo-font-family: var(--vines-font)"));
  assert.doesNotMatch(text, /#[0-9a-fA-F]{3,8}\b/, "no raw hex in the framework map");
});

test("frameworkTokenMap covers every UI5 font family parameter", () => {
  const text = frameworkTokenMap.cssText.replace(/\s+/g, " ");
  for (const p of ["--sapFontBoldFamily", "--sapFontSemiboldFamily", "--sapFontSemiboldDuplexFamily",
                   "--sapFontHeaderFamily", "--sapFontLightFamily", "--sapFontBlackFamily",
                   "--sapButton_FontFamily", "--sapButton_Emphasized_FontFamily"]) {
    assert.ok(text.includes(`${p}: var(--vines-font)`), `missing ${p}`);
  }
  assert.ok(text.includes("--sapContent_MonospaceFontFamily: var(--vines-font-mono)"));
});

test("frameworkTokenMap neutralises Horizon's blue hover, selected and field styles", () => {
  const text = frameworkTokenMap.cssText.replace(/\s+/g, " ");
  for (const p of ["--sapButton_Lite_Hover_TextColor", "--sapButton_Emphasized_Hover_Background",
                   "--sapButton_Emphasized_Hover_BorderColor", "--sapButton_IconColor",
                   "--sapButton_Selected_Background", "--sapButton_Selected_BorderColor",
                   "--sapButton_Selected_TextColor", "--sapButton_Track_Selected_Background",
                   "--sapButton_Track_Selected_BorderColor", "--sapContent_BusyColor",
                   "--sapField_Hover_BorderColor", "--sapField_Active_BorderColor",
                   "--sapList_SelectionBorderColor", "--sapList_Active_Background", "--sapLink_Hover_Color",
                   "--sapButton_Active_BorderColor", "--sapButton_Active_TextColor"]) {
    assert.match(text, new RegExp(`${p}: [^;]*var\\(--vines-`), `missing ${p}`);
  }
  assert.ok(text.includes("--sapField_BackgroundStyle: none"));
  assert.ok(text.includes("--sapField_Hover_BackgroundStyle: none"));
  assert.ok(text.includes("--sapField_Shadow: none"));
  assert.ok(text.includes("--sapField_Hover_Shadow: none"));
});

test("frameworkTokenMap gives popups the spec shadow", () => {
  const text = frameworkTokenMap.cssText.replace(/\s+/g, " ");
  for (const p of ["--sapContent_Shadow0", "--sapContent_Shadow1", "--sapContent_Shadow2", "--sapContent_Shadow3"]) {
    assert.ok(text.includes(`${p}: var(--vines-shadow-pop)`), `missing ${p}`);
  }
});

/* UI5 injects its private `--_ui5_*` parameters as a `:host {}` rule inside each component's
   shadow root. A document-level declaration never outranks that, so these overrides must be
   rules on the element in the outer tree, which themeStyles supplies. */
test("themeStyles sets UI5 private parameters on the elements, not on the document", () => {
  assert.ok(!frameworkTokenMap.cssText.includes("--_ui5_"), "no private UI5 parameter on html:root");
  const text = themeStyles.cssText.replace(/\s+/g, " ");
  assert.match(text, /ui5-input[^{]*\{[^}]*--_ui5_input_focus_border_radius: var\(--_ui5_input_border_radius\)/);
  assert.match(text, /ui5-textarea[^{]*\{[^}]*--_ui5_textarea_focus_border_radius: var\(--sapField_BorderCornerRadius\)/);
  assert.match(text, /ui5-dialog[^{]*\{[^}]*--_ui5_popup_border_radius: var\(--vines-radius-l\)/);
  assert.match(text, /ui5-popover[^{]*\{[^}]*--_ui5_popup_border_radius: var\(--vines-radius-l\)/);
  assert.match(text, /ui5-switch[^{]*\{[^}]*--_ui5_switch_text_with_label_font_family: var\(--vines-font\)/);
});

test("themeStyles has no raw colors", () => {
  assert.doesNotMatch(themeStyles.cssText, /#[0-9a-fA-F]{3,8}\b/);
});

test("installDocumentTheme appends one style tag and is idempotent", () => {
  const appended: any[] = [];
  const doc: any = {
    head: {
      querySelector: (sel: string) => appended.find(e => `#${e.id}` === sel) ?? null,
      appendChild: (el: any) => { appended.push(el); return el; },
    },
    createElement: (_tag: string) => ({id: "", textContent: ""}),
    adoptedStyleSheets: [],
  };
  installDocumentTheme(doc);
  installDocumentTheme(doc);
  assert.equal(appended.length, 1);
  assert.equal(appended[0].id, "vines-theme");
  assert.ok(appended[0].textContent.includes("--vines-ink:"));
  assert.ok(appended[0].textContent.includes("--sapFontFamily:"));
  assert.ok(appended[0].textContent.includes("html:root[data-weave-theme]"));
});
