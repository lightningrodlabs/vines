import {localized, msg} from "@lit/localize";
import {css, html, LitElement, PropertyValues} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {consume} from "@lit/context";
import {DnaId, EntryId} from "@ddd-qc/lit-happ";
import {WeServicesEx} from "@ddd-qc/we-utils";
import {AppletHash} from "@theweave/api";
import Popover from "@ui5/webcomponents/dist/Popover.js";
import "@ui5/webcomponents/dist/Button.js";
import "@ui5/webcomponents/dist/List.js";
import "@ui5/webcomponents/dist/ListItemStandard.js";
import {weClientContext} from "../contexts";
import {sharedStyles} from "../styles";
import {ALL_GROUPS_ICON} from "../icons";


/** One group's copy of this tool */
export type GroupInstance = {appletHash: AppletHash, name: string, icon?: string};


/** The copies of this tool that the all-groups view shows, sorted by name. */
export async function loadGroupInstances(weServices: WeServicesEx): Promise<GroupInstance[]> {
  const found = await Promise.all(weServices.appletIds.map(async (id) => {
    const appletHash = new EntryId(id).hash;
    const info = await weServices.appletInfo(appletHash);
    const groups = await Promise.all((info?.groupsHashes ?? []).map((g) => weServices.groupProfile(new DnaId(g).hash)));
    const known = groups.filter((g) => !!g);
    return {
      appletHash,
      name: known.map((g) => g.name).join(", ") || info?.appletName || msg("Unknown"),
      icon: known[0]?.icon_src as string | undefined,
      toolName: info?.appletName ?? "",
    };
  }));
  /** A group can have two copies of the tool: only the name of the copy tells them apart */
  const count = (name: string) => found.filter((i) => i.name == name).length;
  return found
    .map(({toolName, ...i}) => ({...i, name: count(i.name) > 1 && toolName? `${i.name} · ${toolName}` : i.name}))
    .sort((a, b) => a.name.localeCompare(b.name));
}


/**
 * In one group's view: opens the unified view of all groups.
 * In the view of all groups: lists the groups, to open one of them.
 * Shows nothing outside of Moss.
 */
@localized()
@customElement("all-groups-button")
export class AllGroupsButton extends LitElement {

  /** Set in the view of all groups */
  @property({type: Boolean}) multi: boolean = false;

  @consume({context: weClientContext, subscribe: true})
  @property({attribute: false})
  weServices?: WeServicesEx;

  /** What Moss calls this tool */
  @state() private _toolId?: string;
  @state() private _groups: GroupInstance[] = [];


  /** */
  protected override willUpdate(changed: PropertyValues<this>) {
    super.willUpdate(changed);
    if (this.weServices && (changed.has("weServices") || changed.has("multi"))) {
      this.load(this.weServices).catch((e) => console.warn("<all-groups-button> failed to read groups", e));
    }
  }


  /** */
  private async load(weServices: WeServicesEx) {
    if (this.multi) {
      this._groups = await loadGroupInstances(weServices);
      return;
    }
    const appletId = weServices.appletIds[0];
    const info = appletId? await weServices.appletInfo(new EntryId(appletId).hash) : undefined;
    /** Older versions of Moss only have appletBundleId */
    this._toolId = info?.toolCompatibilityId ?? info?.appletBundleId;
  }


  /** */
  private onClick() {
    if (!this.multi) {
      /*await*/ this.weServices!.openCrossGroupMain(this._toolId!);
      return;
    }
    const popover = this.shadowRoot!.getElementById("groups") as Popover;
    popover.opener = this.shadowRoot!.getElementById("btn")!;
    popover.open = !popover.open;
  }


  /** */
  private openGroup(group: GroupInstance) {
    (this.shadowRoot!.getElementById("groups") as Popover).open = false;
    /*await*/ this.weServices!.openAppletMain(group.appletHash);
  }


  /** */
  override render() {
    if (!this.weServices || (this.multi? this._groups.length == 0 : !this._toolId)) {
      return html``;
    }
    return html`
        <ui5-button id="btn" icon=${ALL_GROUPS_ICON}
                    tooltip=${this.multi? msg("Open a group") : msg("Unified group view")}
                    @click=${() => this.onClick()}></ui5-button>
        ${this.multi? html`
            <ui5-popover id="groups" header-text=${msg("Open a group")} placement="Bottom" horizontal-align="End" hide-arrow>
                <ui5-list separators="None">
                    ${this._groups.map((group) => html`
                        <ui5-li @click=${() => this.openGroup(group)}>
                            <div class="group">
                                ${group.icon? html`<img src=${group.icon} alt="">` : html``}
                                <span>${group.name}</span>
                            </div>
                        </ui5-li>`)}
                </ui5-list>
            </ui5-popover>
        ` : html``}
    `;
  }


  /** */
  static override get styles() {
    return [
      sharedStyles,
      css`
        :host {
          display: inline-flex;
        }

        ui5-button {
          color: var(--vines-ink);
          border: none;
        }

        ui5-button:hover {
          background: var(--vines-sidebar-row-hover);
        }

        #groups::part(content) {
          padding: 0;
        }

        .group {
          display: flex;
          align-items: center;
          gap: 10px;
        }

        img {
          width: 28px;
          height: 28px;
          border-radius: 50%;
          object-fit: cover;
        }
      `,];
  }
}
