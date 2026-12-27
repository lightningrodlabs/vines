import {css, html, TemplateResult} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {localized, msg} from "@lit/localize";
import "@ui5/webcomponents/dist/Icon.js";
import "@ui5/webcomponents-icons/dist/slim-arrow-right.js";
import "@ui5/webcomponents-icons/dist/slim-arrow-down.js";
import {ActionId, DnaId} from "@ddd-qc/lit-happ";
import {NotifySetting} from "../../bindings/threads.types";
import {threadJumpEvent} from "../../events";
import {groupIconStyle, groupLook, renderGroupIcon} from "../../groups";
import {sharedStyles} from "../../styles";
import {latestThreadName} from "../../utils";
import {ThreadsDvm} from "../../viewModels/threads.dvm";
import {NotifiableEvent} from "../../viewModels/threads.materialize";
import {GroupsElement} from "../groups-element";


interface ChannelRow {
  ppAh: ActionId;
  name: string;
  mentions: number;
  unread: number;
  isNew: boolean;
  isDraft: boolean;
  latest: number;
}


/**
 * Unified view: the channels with something new in them, under the group they are in.
 * Muted and hidden channels are left out. The open channel stays until the user leaves it.
 */
@localized()
@customElement("channels-multi-lister")
export class ChannelsMultiLister extends GroupsElement {

  @property() selectedThreadHash?: ActionId;
  /** The group of the open channel */
  @property() selectedDnaId?: DnaId;
  /** Ids of the groups that the user does not want to see */
  @property() hiddenGroups: Set<string> = new Set();

  @state() private _collapsed = false;

  /** Threads whose notification setting was asked for (false) or is known (true) */
  private _settingKnown: Map<string, boolean> = new Map();


  /** Also asks for the setting the first time. Until it is known, a channel counts as muted, so that a muted one never shows. */
  private isMuted(dvm: ThreadsDvm, ppAh: ActionId): boolean {
    if (!this._settingKnown.has(ppAh.b64)) {
      this._settingKnown.set(ppAh.b64, false);
      dvm.threadsZvm.pullNotifSettings(ppAh)
        .catch((e) => console.warn("<channels-multi-lister> pullNotifSettings() failed", e))
        .finally(() => {
          this._settingKnown.set(ppAh.b64, true);
          this.requestUpdate();
        });
    }
    return !this._settingKnown.get(ppAh.b64)
      || dvm.threadsZvm.perspective.notifSettings.get(ppAh)?.get(dvm.cell.address.agentId) === NotifySetting.Never;
  }


  /** Mentions first, then the most recent */
  private rowsOf(dvm: ThreadsDvm): ChannelRow[] {
    const perspective = dvm.threadsZvm.perspective;
    const rows: ChannelRow[] = [];
    for (const [ppAh, thread] of perspective.threads.entries()) {
      if (!thread.pp || thread.pp.purpose == "comment" || thread.pp.purpose == "EDIT" || dvm.threadsZvm.isThreadDm(ppAh)) {
        continue;
      }
      const unreads = perspective.unreads.get(ppAh)?.[1] ?? [];
      const notifs = perspective.getAllNotificationsForPp(ppAh).map(([_ah, notif]) => notif);
      const isNew = perspective.newThreads.has(ppAh);
      const isDraft = !!perspective && !!dvm.perspective.threadInputs.get(ppAh);
      const isSelected = this.isSelected(dvm, ppAh);
      if (!isSelected) {
        if (unreads.length == 0 && notifs.length == 0 && !isNew && !isDraft) {
          continue;
        }
        if (perspective.hiddens[ppAh.b64] || perspective.hiddens[thread.pp.subject.address]) {
          continue;
        }
        if (this.isMuted(dvm, ppAh) && !isDraft) {
          continue;
        }
      }
      rows.push({
        ppAh, isNew, isDraft,
        name: latestThreadName(thread.title, thread.pp, dvm.threadsZvm),
        mentions: notifs.filter((n) => n.event == NotifiableEvent.Mention || n.event == NotifiableEvent.Reply).length,
        unread: Math.max(unreads.length, notifs.length),
        latest: Math.max(thread.creationTime, ...unreads.map(([_ah, ts]) => ts), ...notifs.map((n) => n.timestamp)),
      });
    }
    return rows.sort((a, b) => Math.sign(b.mentions) - Math.sign(a.mentions) || b.latest - a.latest);
  }


  private isSelected(dvm: ThreadsDvm, ppAh: ActionId): boolean {
    return !!this.selectedThreadHash && this.selectedThreadHash.equals(ppAh)
      && !!this.selectedDnaId && this.selectedDnaId.equals(dvm.cell.address.dnaId);
  }


  private renderRow(dvm: ThreadsDvm, row: ChannelRow): TemplateResult<1> {
    const isSelected = this.isSelected(dvm, row.ppAh);
    const isBold = isSelected || row.unread > 0 || row.isNew;
    return html`
        <div class="threadItem channel" title=${row.name}
             style=${isSelected? "background: var(--vines-sidebar-row-selected); box-shadow: var(--vines-shadow-row);" : ""}
             @click=${() => this.dispatchEvent(threadJumpEvent(row.ppAh, undefined, dvm.cell.address.dnaId))}>
            <span class="name" style="font-weight:${isBold? "bold" : "normal"}"># ${row.name}</span>
            ${row.isDraft && !isSelected? html`<span class="draft">${msg("Draft")}</span>` : html``}
            ${row.mentions > 0? html`<ui5-tag hide-state-icon class="mentionBadge">@ ${row.mentions}</ui5-tag>` : html``}
            ${row.unread > 0? html`<ui5-tag hide-state-icon class="unreadBadge">${row.unread}</ui5-tag>`
              : row.isNew && !isSelected? html`<ui5-tag hide-state-icon class="notifBadge">${msg("New")}</ui5-tag>` : html``}
        </div>`;
  }


  /** */
  override render() {
    const sections = this.dvms
      .filter((dvm) => !this.hiddenGroups.has(dvm.cell.address.dnaId.b64))
      .map((dvm) => ({dvm, rows: this.rowsOf(dvm)}));
    const total = sections.reduce((sum, s) => sum + s.rows.filter((r) => r.unread > 0 || r.isNew).length, 0);
    /** A closed section still lists the open channel */
    const shown = sections
      .map((s) => ({...s, rows: this._collapsed? s.rows.filter((r) => this.isSelected(s.dvm, r.ppAh)) : s.rows}))
      .filter((s) => s.rows.length > 0);
    return html`
        <ui5-panel class="lister-panel ${this._collapsed? "collapsed" : ""}" fixed>
            <div slot="header" class="lister-panel-header" @click=${() => this._collapsed = !this._collapsed}>
                <ui5-icon class="lister-chevron" name=${this._collapsed? "slim-arrow-right" : "slim-arrow-down"}></ui5-icon>
                <div class="lister-panel-title">${msg("Unread channels")}</div>
                ${this._collapsed && total > 0? html`<ui5-tag hide-state-icon class="unreadBadge">${total}</ui5-tag>` : html``}
            </div>
            ${shown.map((s) => {
                const group = groupLook(s.dvm, this.cells, this.weServices);
                return html`
                    <div class="group" title=${group.name}>${renderGroupIcon(group, 20)}<span class="name">${group.name}</span></div>
                    ${s.rows.map((row) => this.renderRow(s.dvm, row))}`;
            })}
            ${!this._collapsed && shown.length == 0? html`<div class="empty">${msg("No unread channels")}</div>` : html``}
        </ui5-panel>
    `;
  }


  /** */
  static override get styles() {
    return [
      sharedStyles,
      groupIconStyle,
      css`
        :host {
          display: block;
        }
        .group {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 8px 8px 4px;
          font-size: 14px;
          font-weight: bold;
          color: var(--vines-ink);
        }
        .name {
          flex-grow: 1;
          min-width: 0;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .channel {
          gap: 6px;
          padding: 0 8px 0 36px;
        }
        .draft {
          flex: none;
          font-size: 12px;
          font-style: italic;
          color: var(--vines-ink-muted);
        }
        .mentionBadge::part(root) {
          background: var(--vines-negative);
          color: var(--vines-on-accent);
        }
        .empty {
          margin-top: 10px;
          text-align: center;
          color: var(--vines-ink-muted);
          cursor: default;
        }
      `,
    ];
  }
}
