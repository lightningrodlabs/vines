import {css, html, TemplateResult} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import "@ui5/webcomponents/dist/Icon.js";
import "@ui5/webcomponents-icons/dist/slim-arrow-right.js";
import "@ui5/webcomponents-icons/dist/slim-arrow-down.js";
import {AgentId, AgentIdMap, DnaId, DnaMultiElement, EntryId, ViewModel} from "@ddd-qc/lit-happ";
//import {ThreadsPerspective} from "../../viewModels/threads.perspective";
import {msg} from "@lit/localize";
import {multiJumpEvent, HideEvent} from "../../events";
import {ThreadsDvm} from "../../viewModels/threads.dvm";
import {renderProfileAvatar} from "../../render";
import {sharedStyles} from "../../styles";
import {groupIconStyle, PersonThread, personThreads, renderGroupIcon} from "../../groups";
import {distinctFaces, distinctNames} from "../../person";
import {consume} from "@lit/context";
import {weClientContext} from "../../contexts";
import {WeServicesEx} from "@ddd-qc/we-utils";


/**
 *
 */
@customElement("dm-multi-lister")
export class DmMultiLister extends DnaMultiElement<ThreadsDvm> {

  constructor() {
    super(ThreadsDvm.DEFAULT_BASE_ROLE_NAME);
  }

  /** -- Properties -- */

  @consume({context: weClientContext, subscribe: true})
  weServices?: WeServicesEx;

  @property() showArchived?: string;
  @property() selectedAgent?: AgentId;

  @state() private _collapsed = false;

  /** Observed perspective from zvm */
  // @property({type: Object, attribute: false, hasChanged: (_v, _old) => true})
  // threadsPerspective!: ThreadsPerspective;


  /** -- Methods -- */

  /** A new message or name changes a zvm, which does not notify the subscribers of its dvm */
  private _zvms: Map<string, ViewModel[]> = new Map();

  private watchZvms(dnaId: DnaId, dvm: ThreadsDvm) {
    this._zvms.get(dnaId.b64)?.forEach((zvm) => zvm.unsubscribe(this));
    const zvms = [dvm.threadsZvm, dvm.profilesZvm];
    zvms.forEach((zvm) => zvm.subscribe(this, ''));
    this._zvms.set(dnaId.b64, zvms);
  }

  override connectedCallback() {
    super.connectedCallback();
    for (const [dnaId, dvm] of this._dvms.entries()) {
      this.watchZvms(dnaId, dvm);
    }
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    this._zvms.forEach((zvms) => zvms.forEach((zvm) => zvm.unsubscribe(this)));
    this._zvms.clear();
  }

  protected override async dvmUpdated(dnaId: DnaId, newDvm: ThreadsDvm): Promise<void> {
    this.watchZvms(dnaId, newDvm);
    /** The dvm is stored after this returns, and that alone does not trigger a render */
    setTimeout(() => this.requestUpdate());
  }


  /** One person: how they look, and the groups they write in with what is unread in each */
  private renderPerson(agent: AgentId, threads: PersonThread[], hidden: boolean): {latest: number, keep: boolean, tmpl: TemplateResult<1>} {
    const counts = threads.map((t) => {
      const perspective = t.dvm.threadsZvm.perspective;
      return perspective.getAllNotificationsForPp(t.ppAh).length || (perspective.unreads.get(t.ppAh)?.[1].length ?? 0);
    });
    const total = counts.reduce((a, b) => a + b, 0);
    const notified = threads.some((t) => t.dvm.threadsZvm.perspective.getAllNotificationsForPp(t.ppAh).length > 0);
    const isNew = threads.some((t) => t.dvm.threadsZvm.perspective.newThreads.has(t.ppAh));
    const isSelected = !!this.selectedAgent && this.selectedAgent.equals(agent);

    const profiles = threads.map((t) => t.profile);
    const names = distinctNames(profiles).join(" / ");
    const faces = distinctFaces(profiles);
    const more = faces.length - 2;

    let badge = html``;
    if (total > 0) {
      badge = html`<ui5-tag hide-state-icon class="${notified? "notifBadge" : "unreadBadge"}">${total}</ui5-tag>`;
    } else if (isNew) {
      badge = html`<ui5-tag hide-state-icon class="notifBadge">${msg("New")}</ui5-tag>`;
    }

    const hideShowBtn = html`
        <ui5-button icon=${hidden? "show" : "hide"} tooltip=${hidden? msg("Show") : msg("Hide")} design="Transparent" class="showBtn"
                    @click=${(e: any) => {
                        e.stopPropagation();
                        this.dispatchEvent(new CustomEvent<HideEvent>('archive', {
                            detail: {hide: !hidden, address: agent, type: "DM", threadsZvms: threads.map((t) => t.dvm.threadsZvm)},
                            bubbles: true, composed: true
                        }));
                    }}></ui5-button>`;

    const hint = threads.map((t) => `${t.profile.nickname} · ${t.group.name}`).join("\n");
    return {
      latest: threads[0]!.latest,
      keep: isSelected || isNew || total > 0,
      tmpl: html`
          <div id=${agent.b64} class="threadItem person" title=${hint}
               style=${isSelected? "background: var(--vines-sidebar-row-selected); box-shadow: var(--vines-shadow-row);" : ""}
               @click=${(_e: any) => this.dispatchEvent(multiJumpEvent(threads[0]!.ppAh, agent, threads[0]!.group.dnaId, names))}>
              <div class="faces">
                  ${faces.slice(0, 2).map((face) => renderProfileAvatar(this, agent, face, 'XS'))}
                  ${more > 0? html`<span class="more">+${more}</span>` : html``}
              </div>
              <div class="who">
                  <div class="names" style="font-weight:${total > 0 || isSelected? "bold" : "normal"}">${names}</div>
                  <div class="groups">
                      ${threads.map((t, i) => html`
                          <span>${renderGroupIcon(t.group, 14)}<span class="groupName">${t.group.name}</span>${counts[i]! > 0 && threads.length > 1? html`<b>${counts[i]}</b>` : html``}</span>`)}
                  </div>
              </div>
              ${hideShowBtn}
              ${badge}
          </div>
      `};
  }


  /** */
  override render() {
    const dvms = [...this._dvms.values()];
    /** The same person has the same key in every group: one row each */
    const agents = new AgentIdMap<true>();
    for (const dvm of dvms) {
      for (const agent of dvm.threadsZvm.perspective.dmAgents.keys()) {
        agents.set(agent, true);
      }
    }
    const rows: {latest: number, keep: boolean, tmpl: TemplateResult<1>}[] = [];
    for (const agent of agents.keys()) {
      const isHidden = (t: PersonThread) => !!t.dvm.threadsZvm.perspective.hiddens[EntryId.from(agent).b64];
      const threads = personThreads(agent, dvms, this.cells, this.weServices).filter((t) => this.showArchived || !isHidden(t));
      if (threads.length > 0) {
        rows.push(this.renderPerson(agent, threads, threads.every(isHidden)));
      }
    }
    rows.sort((a, b) => b.latest - a.latest);
    /** A closed section still lists the open DM and the DMs with unread, notified or new messages */
    const allTreeItems: TemplateResult<1>[] = rows.filter((r) => !this._collapsed || r.keep).map((r) => r.tmpl);

    /** Handle empty tree case */
    if (!this._collapsed && allTreeItems.length == 0) {
      allTreeItems.push(html`<div style="color: var(--vines-ink-muted); text-align: center; margin-top: 10px; cursor: default">${msg('No messages found')}</div`)
    }

    /** render all */
    return html`
        <ui5-panel class="lister-panel ${this._collapsed? "collapsed" : ""}" fixed>
            <div slot="header" class="lister-panel-header"
                 @click=${(e: any) => {
                     if (e.target.closest && e.target.closest('ui5-button')) return;
                     this._collapsed = !this._collapsed;
                 }}>
                <ui5-icon class="lister-chevron" name=${this._collapsed? "slim-arrow-right" : "slim-arrow-down"}></ui5-icon>
                <div class="lister-panel-title">${msg("Direct Messages")}</div>
                <ui5-button icon="add" tooltip=${msg("New Direct Message")} design="Transparent"
                            style="color: var(--vines-ink-muted)"
                            @click=${(e: any) => {
                                e.stopPropagation();
                                e.preventDefault();
                                this.dispatchEvent(new CustomEvent<boolean>('createNewDm', {detail: true, bubbles: true, composed: true}));
                            }}>
                </ui5-button>
            </div>
            ${allTreeItems}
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
          /*overflow-y: auto;*/
          height: 100%;
        }
        

        .person {
          gap: 10px;
          height: auto;
          min-height: 48px;
          padding: 2px 8px;
          box-sizing: border-box;
        }

        .faces {
          display: flex;
          flex: none;
          align-items: center;
          min-width: 34px;
        }

        /* The picture of the most recently active group is in front */
        .faces > div {
          position: relative;
          z-index: 1;
        }

        .faces > div + div {
          margin-left: -14px;
          z-index: 0;
        }

        .faces .more {
          margin-left: 2px;
          font-size: 12px;
          color: var(--vines-ink-muted);
        }

        .who {
          flex-grow: 1;
          min-width: 0;
        }

        .names, .groups, .groupName {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .groups {
          display: flex;
          gap: 8px;
          font-size: 12px;
          color: var(--vines-ink-muted);
        }

        .groups > span {
          display: flex;
          align-items: center;
          gap: 4px;
          min-width: 0;
        }

        .groups b {
          color: var(--vines-accent-soft);
        }
        
      `,

    ];
  }
}
