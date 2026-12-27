import {css, type CSSResult} from "lit";


/** Token colors for the elements of @ddd-qc/files that write their own light-only ones. */
export const filesThemeStyles: Record<string, CSSResult> = {
  "file-table": css`
    .sort-header.active { color: var(--vines-link); }
  `,
  "file-preview": css`
    #preview { background: var(--vines-surface-2); color: var(--vines-ink); }
  `,
};


/**
 * Add those styles to the element classes. Their colors sit in a shadow root, out of reach of
 * an outside stylesheet, and Lit reads `elementStyles` for each new element. Call it once,
 * before the first one is created.
 */
export function themeFilesElements(registry: CustomElementRegistry = customElements): void {
  for (const [name, styles] of Object.entries(filesThemeStyles)) {
    registry.whenDefined(name).then((ctor) => {
      (ctor as unknown as {elementStyles?: unknown[]}).elementStyles?.push(styles);
    });
  }
}
