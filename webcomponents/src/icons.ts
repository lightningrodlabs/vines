import {unsafeRegisterIcon} from "@ui5/webcomponents-base/dist/asset-registries/Icons.js";


/** Icons of our own for the `icon` attribute of UI5 elements. */

/** The asset cube with a plus: the drawing of the add button of <wal-strip> in @theweave/elements,
 *  which does not export it. The lines are heavier, to match the UI5 icons beside it. */
export const ADD_ASSET_ICON = "vines/add-asset";
unsafeRegisterIcon("add-asset", {
  collection: "vines",
  packageName: "@vines/elements",
  viewBox: "-36 6 660 660",
  ltr: true,
  customTemplateAsString: `
    <g fill="none" stroke="currentColor" stroke-width="50" stroke-linejoin="round" stroke-linecap="round">
      <path d="M296 457L222 500L24 385V155L222 40L420 155V360" />
      <path d="M24 155L222 270L420 155M222 270V500" />
      <path d="M470 430V630M370 530H570" stroke-width="54" />
    </g>`,
});


/** The same cube, whole: an asset. */
export const ASSET_ICON = "vines/asset";
unsafeRegisterIcon("asset", {
  collection: "vines",
  packageName: "@vines/elements",
  viewBox: "-43 5 530 530",
  ltr: true,
  customTemplateAsString: `
    <g fill="none" stroke="currentColor" stroke-width="42" stroke-linejoin="round" stroke-linecap="round">
      <path d="M222 500L24 385V155L222 40L420 155V385Z" />
      <path d="M24 155L222 270L420 155M222 270V500" />
    </g>`,
});


/** The cube in a frame: an asset shown inside a message. */
export const EMBED_ASSET_ICON = "vines/embed-asset";
unsafeRegisterIcon("embed-asset", {
  collection: "vines",
  packageName: "@vines/elements",
  viewBox: "0 0 640 640",
  ltr: true,
  customTemplateAsString: `
    <g fill="none" stroke="currentColor" stroke-width="50" stroke-linejoin="round" stroke-linecap="round">
      <rect x="35" y="35" width="570" height="570" rx="70" />
      <path d="M320 131L482 226V414L320 509L158 414V226Z" />
      <path d="M158 226L320 320L482 226M320 320V509" />
    </g>`,
});


/** Three overlapping circles: the groups, brought together in one view. */
export const ALL_GROUPS_ICON = "vines/all-groups";
unsafeRegisterIcon("all-groups", {
  collection: "vines",
  packageName: "@vines/elements",
  viewBox: "0 0 640 640",
  ltr: true,
  customTemplateAsString: `
    <g fill="none" stroke="currentColor" stroke-width="46">
      <circle cx="320" cy="229" r="185" /><circle cx="215" cy="411" r="185" /><circle cx="425" cy="411" r="185" />
    </g>`,
});
