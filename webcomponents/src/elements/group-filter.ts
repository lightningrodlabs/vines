import {css, html, PropertyValues} from "lit";
import {customElement, property, query} from "lit/decorators.js";
import {localized, msg, str} from "@lit/localize";
import {EntryId} from "@ddd-qc/lit-happ";
import "@ui5/webcomponents/dist/Popover.js";
import "@ui5/webcomponents/dist/Icon.js";
import "@ui5/webcomponents-icons/dist/slim-arrow-down.js";
import "@ui5/webcomponents-icons/dist/accept.js";
import "@ui5/webcomponents-icons/dist/filter.js";
import Popover from "@ui5/webcomponents/dist/Popover";
import {groupIconStyle, groupLook, renderGroupIcon} from "../groups";
import {sharedStyles} from "../styles";
import {GroupsElement} from "./groups-element";


/** Unified view: chooses the groups to show. Emits `hidden-groups` with the ids of the others. */
@localized()
@customElement("group-filter")
export class GroupFilter extends GroupsElement {

  @property() hiddenGroups: Set<string> = new Set();

  @query("#menu") private _menu!: Popover;


  /** Moss connects the shown groups to this view in its sidebar */
  protected override updated(changed: PropertyValues<this>) {
    super.updated(changed);
    const appletIds = this.weServices?.appletIds ?? [];
    if (!this.weServices || this.cells.length != appletIds.length) {
      return;
    }
    const shown = appletIds.filter((_id, i) => !this.hiddenGroups.has(this.cells[i]!.address.dnaId.b64));
    const report = shown.join();
    if (report == (this._reported ?? appletIds.join())) {
      return;
    }
    this._reported = report;
    /** Older versions of Moss do not have this call, and the wrapper does not pass it on */
    this.weServices["_inner"].setShownApplets?.(shown.length == appletIds.length? undefined : shown.map((id) => new EntryId(id).hash))
      .catch((e: any) => console.warn("setShownApplets() failed", e));
  }

  /** The groups that Moss knows are shown. Before the first report: all. */
  private _reported?: string;


  private toggle(id: string) {
    const next = new Set(this.hiddenGroups);
    if (!next.delete(id)) {
      next.add(id);
    }
    /** At least one group stays */
    if (this.dvms.some((dvm) => !next.has(dvm.cell.address.dnaId.b64))) {
      this.dispatchEvent(new CustomEvent<Set<string>>('hidden-groups', {detail: next, bubbles: true, composed: true}));
    }
  }


  override render() {
    const groups = this.dvms.map((dvm) => groupLook(dvm, this.cells, this.weServices));
    if (groups.length < 2) {
      return html``;
    }
    const isShown = (id: string) => !this.hiddenGroups.has(id);
    const count = groups.filter((g) => isShown(g.dnaId.b64)).length;
    return html`
        <button id="btn" aria-haspopup="menu" title=${msg("Choose the groups to show")}
                @click=${(e: Event) => {
                    this._menu.opener = e.currentTarget as HTMLElement;
                    this._menu.open = !this._menu.open;
                }}>
            <ui5-icon name="filter"></ui5-icon>
            <span>${count == groups.length? msg("All groups") : msg(str`${count} of ${groups.length} shown`)}</span>
            <ui5-icon name="slim-arrow-down"></ui5-icon>
        </button>
        <ui5-popover id="menu" hide-arrow placement="Bottom" horizontal-align="End">
            ${groups.map((group) => html`
                <button class="choice" role="menuitemcheckbox" aria-checked=${isShown(group.dnaId.b64)}
                        @click=${() => this.toggle(group.dnaId.b64)}>
                    <ui5-icon name="accept" style="visibility:${isShown(group.dnaId.b64)? "visible" : "hidden"}"></ui5-icon>
                    ${renderGroupIcon(group, 24)}<span>${group.name}</span>
                </button>`)}
        </ui5-popover>
    `;
  }


  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      css`
        :host {
          display: block;
          flex: none;
        }
        button {
          font: inherit;
          color: var(--vines-ink);
          cursor: pointer;
        }
        #btn {
          display: flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 10px;
          border: 1px solid var(--vines-border);
          border-radius: var(--vines-radius-s);
          background: var(--vines-surface-raised);
          font-size: 13px;
          white-space: nowrap;
        }
        .choice {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          min-width: 200px;
          min-height: 40px;
          padding: 4px 12px 4px 4px;
          border: none;
          border-radius: var(--vines-radius-s);
          background: none;
          text-align: left;
        }
        .choice:hover {
          background: var(--vines-row-hover);
        }
      `,
    ];
  }
}
