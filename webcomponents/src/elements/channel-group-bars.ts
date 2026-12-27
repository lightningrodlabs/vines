import {css, html} from "lit";
import {customElement, property} from "lit/decorators.js";
import {localized, msg, str} from "@lit/localize";
import {ActionId, DnaId, EntryId} from "@ddd-qc/lit-happ";
import "@ui5/webcomponents/dist/Button.js";
import {groupIconStyle, GroupLook, groupLook, myProfileIn, renderGroupIcon} from "../groups";
import {distinctFaces} from "../person";
import {renderProfileAvatar} from "../render";
import {sharedStyles} from "../styles";
import {latestThreadName} from "../utils";
import {GroupsElement} from "./groups-element";


const barStyle = css`
  .bar {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 4px 10px;
    background: color-mix(in oklab, var(--group) 10%, var(--vines-surface));
    color: var(--vines-ink);
  }
  .name {
    min-width: 0;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  b {
    flex: none;
  }
`;


/** What both bars show: a channel and its group */
class ChannelGroupElement extends GroupsElement {

  @property() dnaId?: DnaId;
  @property() threadHash?: ActionId;

  protected get group(): GroupLook | undefined {
    const dvm = this.dvmOf(this.dnaId);
    return dvm && groupLook(dvm, this.cells, this.weServices);
  }

  protected get channelName(): string {
    const dvm = this.dvmOf(this.dnaId);
    const thread = this.threadHash && dvm?.threadsZvm.perspective.threads.get(this.threadHash);
    return dvm && thread? latestThreadName(thread.title, thread.pp, dvm.threadsZvm) : "";
  }
}


/** Unified view, above the messages of a channel: says which group the channel is in */
@localized()
@customElement("channel-group-banner")
export class ChannelGroupBanner extends ChannelGroupElement {

  private openInGroup() {
    const idx = this.cells.findIndex((cell) => cell.address.dnaId.equals(this.dnaId!));
    const appletId = this.weServices?.appletIds[idx];
    if (appletId) {
      /*await*/ this.weServices!.openAppletMain(new EntryId(appletId).hash,
        {hrl: [this.dnaId!.hash, this.threadHash!.hash], context: undefined});
    }
  }

  override render() {
    const group = this.group;
    if (!group) {
      return html``;
    }
    return html`
        <div class="bar" style="--group: ${group.color}">
            ${renderGroupIcon(group, 30)}
            <b>${group.name}</b><span class="sep">›</span>
            <span class="name" title=${this.channelName}># ${this.channelName}</span>
            ${this.weServices? html`<ui5-button @click=${() => this.openInGroup()}>${msg(str`Open in ${group.name}`)}</ui5-button>` : html``}
        </div>`;
  }

  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      barStyle,
      css`
        :host {
          display: block;
          flex: none;
        }
        .bar {
          min-height: 48px;
          box-sizing: border-box;
          border-bottom: 2px solid var(--group);
          border-radius: var(--vines-radius-m) var(--vines-radius-m) 0 0;
        }
        .sep {
          color: var(--vines-ink-muted);
        }
        .name {
          flex-grow: 1;
        }
        ui5-button {
          flex: none;
        }
      `,
    ];
  }
}


/**
 * Unified view, below the messages of a channel. First a button, so that nobody writes to a group by accident.
 * With `writing`, the line above the message box that says where the message goes.
 */
@localized()
@customElement("channel-reply-bar")
export class ChannelReplyBar extends ChannelGroupElement {

  @property({type: Boolean}) writing: boolean = false;

  override render() {
    const group = this.group;
    if (!group) {
      return html``;
    }
    if (!this.writing) {
      return html`
          <button id="open" style="--group: ${group.color}"
                  @click=${() => this.dispatchEvent(new CustomEvent<void>('open-reply', {bubbles: true, composed: true}))}>
              ${renderGroupIcon(group, 20)}<span class="name">${msg(str`Reply in ${group.name}`)}</span>
          </button>`;
    }
    const dvm = this.dvmOf(this.dnaId)!;
    const differs = distinctFaces(this.dvms.map((d) => myProfileIn(d))).length > 1;
    return html`
        <div class="bar" style="--group: ${group.color}">
            ${differs? renderProfileAvatar(this, null, myProfileIn(dvm), "XS", "me") : html``}
            <span>${msg("To")}</span>
            <span class="name"><b># ${this.channelName}</b></span>
            <span>${msg("in")}</span>
            ${renderGroupIcon(group, 20)}<b>${group.name}</b>
        </div>`;
  }

  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      barStyle,
      css`
        :host {
          display: block;
          flex: none;
        }
        .bar {
          margin: 4px 10px;
          min-height: 32px;
          border: 1px solid var(--group);
          border-radius: var(--vines-radius-m);
          font-size: var(--vines-text-m);
        }
        #open {
          display: flex;
          align-items: center;
          gap: 10px;
          max-width: calc(100% - 20px);
          height: 44px;
          margin: 8px 10px 12px;
          padding: 0 16px;
          border: 1px solid var(--group);
          border-radius: var(--vines-radius-m);
          background: var(--vines-surface-raised);
          color: var(--vines-ink);
          font: inherit;
          font-weight: bold;
          cursor: pointer;
        }
        #open:hover {
          background: color-mix(in oklab, var(--group) 10%, var(--vines-surface));
        }
      `,
    ];
  }
}
