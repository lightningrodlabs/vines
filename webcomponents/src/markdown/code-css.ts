import {css} from "lit";

/** Syntax colors: GitHub's light set. A dark theme replaces them through the
 *  `--vines-themed-code-*` properties, see hostThemeTokens in theme.ts. */
export const codeStyles = css`
  pre code.hljs {
    display: block;
    overflow-x: auto;
      text-wrap: auto;
    padding: 1em;
    /*background: rgb(234, 234, 234);*/
    border: 1px solid rgba(125, 125, 125, 0.64)
  }

  code.hljs {
    padding: 3px 5px
  }

  .hljs {
    color: var(--vines-themed-code-text, #24292e);
    background: var(--vines-themed-code-bg, #ffffff)
  }

  .hljs-doctag,
  .hljs-keyword,
  .hljs-meta .hljs-keyword,
  .hljs-template-tag,
  .hljs-template-variable,
  .hljs-type,
  .hljs-variable.language_ {
    /* prettylights-syntax-keyword */
    color: var(--vines-themed-code-keyword, #d73a49)
  }

  .hljs-title,
  .hljs-title.class_,
  .hljs-title.class_.inherited__,
  .hljs-title.function_ {
    /* prettylights-syntax-entity */
    color: var(--vines-themed-code-title, #6f42c1)
  }

  .hljs-attr,
  .hljs-attribute,
  .hljs-literal,
  .hljs-meta,
  .hljs-number,
  .hljs-operator,
  .hljs-variable,
  .hljs-selector-attr,
  .hljs-selector-class,
  .hljs-selector-id {
    /* prettylights-syntax-constant */
    color: var(--vines-themed-code-constant, #005cc5)
  }

  .hljs-regexp,
  .hljs-string,
  .hljs-meta .hljs-string {
    /* prettylights-syntax-string */
    color: var(--vines-themed-code-string, rgba(162, 87, 9, 0.94))
  }

  .hljs-built_in,
  .hljs-symbol {
    /* prettylights-syntax-variable */
    color: var(--vines-themed-code-builtin, #e36209)
  }

  .hljs-comment,
  .hljs-code,
  .hljs-formula {
    /* prettylights-syntax-comment */
    color: var(--vines-themed-code-comment, #6a737d)
  }

  .hljs-name,
  .hljs-quote,
  .hljs-selector-tag,
  .hljs-selector-pseudo {
    /* prettylights-syntax-entity-tag */
    color: var(--vines-themed-code-name, #22863a)
  }

  .hljs-subst {
    /* prettylights-syntax-storage-modifier-import */
    color: var(--vines-themed-code-text, #24292e)
  }

  .hljs-section {
    /* prettylights-syntax-markup-heading */
    color: var(--vines-themed-code-constant, #005cc5);
    font-weight: bold
  }

  .hljs-bullet {
    /* prettylights-syntax-markup-list */
    color: var(--vines-themed-code-bullet, #735c0f)
  }

  .hljs-emphasis {
    /* prettylights-syntax-markup-italic */
    color: var(--vines-themed-code-text, #24292e);
    font-style: italic
  }

  .hljs-strong {
    /* prettylights-syntax-markup-bold */
    color: var(--vines-themed-code-text, #24292e);
    font-weight: bold
  }

  .hljs-addition {
    /* prettylights-syntax-markup-inserted */
    color: var(--vines-themed-code-added, #22863a);
    background-color: var(--vines-themed-code-added-bg, #f0fff4)
  }

  .hljs-deletion {
    /* prettylights-syntax-markup-deleted */
    color: var(--vines-themed-code-deleted, #b31d28);
    background-color: var(--vines-themed-code-deleted-bg, #ffeef0)
  }

  .hljs-char.escape_,
  .hljs-link,
  .hljs-params,
  .hljs-property,
  .hljs-punctuation,
  .hljs-tag {
    /* purposely ignored */

  }
`
