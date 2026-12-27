import {css, html} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {keyed} from "lit/directives/keyed.js";
import {localized, msg} from "@lit/localize";
import {AgentId, DnaId} from "@ddd-qc/lit-happ";
import {groupIconStyle, groupLook, renderGroupIcon} from "../groups";
import {sharedStyles} from "../styles";
import {GroupsElement} from "./groups-element";
import "./peer-list";


export type NewDmRequest = {dnaId: DnaId, agent: AgentId};

/** Unified view: chooses a group, then a person in it. Emits `new-dm`. */
@localized()
@customElement("new-dm-picker")
export class NewDmPicker extends GroupsElement {

  /** The group chosen at first */
  @property() dnaId?: DnaId;

  @state() private _picked?: DnaId;


  override render() {
    const dvm = this.dvmOf(this._picked) ?? this.dvmOf(this.dnaId) ?? this.dvms[0];
    if (!dvm) {
      return html``;
    }
    const current = dvm.cell.address.dnaId;
    const groups = this.dvms.map((d) => groupLook(d, this.cells, this.weServices));
    return html`
        ${groups.length > 1? html`
            <div class="label">${msg("In which group?")}</div>
            <div id="groups" role="radiogroup">
                ${groups.map((group) => html`
                    <button role="radio" aria-checked=${group.dnaId.equals(current)} style="--group: ${group.color}"
                            @click=${() => this._picked = group.dnaId}>
                        ${renderGroupIcon(group, 20)}<span>${group.name}</span>
                    </button>`)}
            </div>` : html``}
        ${keyed(current.b64, html`
            <cell-context .cell=${dvm.cell}>
                <peer-list pick @avatar-clicked=${(e: CustomEvent<AgentId>) => {
                    e.stopPropagation();
                    this.dispatchEvent(new CustomEvent<NewDmRequest>('new-dm', {
                        detail: {dnaId: current, agent: e.detail}, bubbles: true, composed: true
                    }));
                }}></peer-list>
            </cell-context>`)}
    `;
  }


  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      css`
        .label {
          margin-bottom: 6px;
          color: var(--vines-ink-muted);
        }
        #groups {
          display: flex;
          flex-wrap: wrap;
          gap: 8px;
          margin-bottom: 12px;
        }
        button {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 36px;
          padding: 0 12px;
          border: 1px solid var(--vines-border);
          border-radius: var(--vines-radius-m);
          background: var(--vines-surface-raised);
          color: var(--vines-ink);
          font: inherit;
          cursor: pointer;
        }
        button[aria-checked="true"] {
          border: 2px solid var(--group);
          background: color-mix(in oklab, var(--group) 10%, var(--vines-surface));
          font-weight: bold;
        }
      `,
    ];
  }
}
