import {css, html} from "lit";
import {customElement, property, query} from "lit/decorators.js";
import {consume} from "@lit/context";
import {localized, msg, str} from "@lit/localize";
import {AgentId, DnaId, DnaMultiElement, ViewModel} from "@ddd-qc/lit-happ";
import {WeServicesEx} from "@ddd-qc/we-utils";
import "@ui5/webcomponents/dist/Popover.js";
import "@ui5/webcomponents/dist/Icon.js";
import "@ui5/webcomponents-icons/dist/slim-arrow-down.js";
import "@ui5/webcomponents-icons/dist/accept.js";
import Popover from "@ui5/webcomponents/dist/Popover";
import {ThreadsDvm} from "../viewModels/threads.dvm";
import {weClientContext} from "../contexts";
import {sharedStyles} from "../styles";
import {selectGroupThreadEvent} from "../events";
import {groupIconStyle, myProfileIn, PersonThread, personThreads, renderGroupIcon} from "../groups";
import {distinctFaces, namesDiffer} from "../person";
import {renderProfileAvatar} from "../render";


/**
 * Unified view, above the message box: says to whom and in which group the message goes,
 * and lets the user choose another group that has a conversation with the same person.
 */
@localized()
@customElement("dm-target-bar")
export class DmTargetBar extends DnaMultiElement<ThreadsDvm> {

  constructor() {
    super(ThreadsDvm.DEFAULT_BASE_ROLE_NAME);
  }

  @consume({context: weClientContext, subscribe: true})
  weServices?: WeServicesEx;

  @property() agent?: AgentId;
  /** The group that a message is sent to now */
  @property() dnaId?: DnaId;

  @query("#groups") private _menu!: Popover;

  private _zvms: Map<string, ViewModel[]> = new Map();

  /** Names and conversations can arrive later */
  protected override async dvmUpdated(dnaId: DnaId, newDvm: ThreadsDvm): Promise<void> {
    this._zvms.get(dnaId.b64)?.forEach((zvm) => zvm.unsubscribe(this));
    const zvms = [newDvm.threadsZvm, newDvm.profilesZvm];
    zvms.forEach((zvm) => zvm.subscribe(this, ''));
    this._zvms.set(dnaId.b64, zvms);
    setTimeout(() => this.requestUpdate());
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._zvms.forEach((zvms) => zvms.forEach((zvm) => zvm.unsubscribe(this)));
  }

  override connectedCallback() {
    super.connectedCallback();
    this._zvms.forEach((zvms) => zvms.forEach((zvm) => zvm.subscribe(this, '')));
  }


  private pick(t: PersonThread) {
    this._menu.open = false;
    if (!this.dnaId || !t.group.dnaId.equals(this.dnaId)) {
      this.dispatchEvent(selectGroupThreadEvent({dnaId: t.group.dnaId, thread: t.ppAh}));
    }
  }


  override render() {
    if (!this.agent || !this.dnaId) {
      return html``;
    }
    const threads = personThreads(this.agent, [...this._dvms.values()], this.cells, this.weServices);
    const current = threads.find((t) => t.group.dnaId.equals(this.dnaId!));
    if (!current) {
      return html``;
    }
    const mine = threads.map((t) => myProfileIn(t.dvm));
    const differ = namesDiffer(threads.map((t) => t.profile), mine);
    /** Who sees whom, for the names that are not the same in all groups */
    const note = (t: PersonThread) => {
      const me = myProfileIn(t.dvm).nickname;
      if (differ.mine) return msg(str`${t.profile.nickname} sees you as ${me}`);
      return differ.theirs? t.profile.nickname : "";
    };
    const myFace = distinctFaces(mine).length > 1? myProfileIn(current.dvm) : undefined;
    const group = html`${renderGroupIcon(current.group, 20)}<b class="name">${current.group.name}</b>`;
    return html`
        <div id="bar" style="--group: ${current.group.color}">
            ${myFace? renderProfileAvatar(this, null, myFace, "XS", "me") : html``}
            <span class="to">${msg("To")} <b>${current.profile.nickname}</b> ${msg("in")}</span>
            ${threads.length > 1? html`
                <button id="pick" aria-haspopup="menu" title=${msg("Choose the group to send to")}
                        @click=${(e: Event) => {
                            this._menu.opener = e.currentTarget as HTMLElement;
                            this._menu.open = !this._menu.open;
                        }}>${group}<ui5-icon name="slim-arrow-down"></ui5-icon></button>
                <ui5-popover id="groups" hide-arrow placement="Top" horizontal-align="Start">
                    ${threads.map((t) => html`
                        <button class="choice" @click=${() => this.pick(t)}>
                            <ui5-icon name="accept" style="visibility:${t == current? "visible" : "hidden"}"></ui5-icon>
                            ${renderGroupIcon(t.group, 24)}
                            <span class="texts"><b>${t.group.name}</b>${note(t)? html`<span class="note">${note(t)}</span>` : html``}</span>
                        </button>`)}
                </ui5-popover>
            ` : html`<span class="fixed">${group}</span>`}
        </div>
    `;
  }


  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      css`
        #bar {
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 4px 10px;
          padding: 4px 10px;
          min-height: 32px;
          border-radius: var(--vines-radius-m);
          border: 1px solid var(--group);
          background: color-mix(in oklab, var(--group) 10%, var(--vines-surface));
          color: var(--vines-ink);
          font-size: var(--vines-text-m);
        }
        .to, .name {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        button {
          font: inherit;
          color: inherit;
          cursor: pointer;
        }
        #pick, .fixed {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        #pick {
          height: 30px;
          padding: 0 8px;
          border: 1px solid var(--vines-border);
          border-radius: var(--vines-radius-s);
          background: var(--vines-surface-raised);
        }
        .choice {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          min-width: 220px;
          min-height: 44px;
          padding: 4px 12px 4px 4px;
          border: none;
          border-radius: var(--vines-radius-s);
          background: none;
          text-align: left;
        }
        .choice:hover {
          background: var(--vines-row-hover);
        }
        .texts {
          display: flex;
          flex-direction: column;
        }
        .note {
          font-size: 13px;
          color: var(--vines-ink-muted);
        }
      `,
    ];
  }
}
