import {css, html, /*PropertyValues,*/} from "lit";
import {tooltipOnlyWhenClipped} from "../../utils";
import {consume} from "@lit/context";
import {customElement, property} from "lit/decorators.js";
import {ActionId, ZomeElement} from "@ddd-qc/lit-happ";
import {ThreadsZvm} from "../../viewModels/threads.zvm";
import {ThreadsPerspective} from "../../viewModels/threads.perspective";
import {localized, msg} from "@lit/localize";
import {CommentRequest, EditTopicRequest, HideEvent, SpecialSubjectType, threadJumpEvent} from "../../events";
import {onlineLoadedContext} from "../../contexts";
import {sharedStyles} from "../../styles";
import {ICollapsable} from "./topics-lister";


/**
 *
 */
@localized()
@customElement("history-lister")
export class HistoryLister extends ZomeElement<ThreadsPerspective, ThreadsZvm> implements ICollapsable {

  constructor() {
    super(ThreadsZvm.DEFAULT_ZOME_NAME);
  }

  /** -- Properties -- */

  @property({type: Boolean}) history?: boolean = false;
  @property({type: Boolean}) collapsed?: boolean = true;

  @property() showArchivedTopics?: string;

  @property() selectedThreadHash?: ActionId;

  @property() threadStack?: ActionId[];

  @consume({context: onlineLoadedContext, subscribe: true})
  onlineLoaded!: boolean;


  /** -- Methods -- */

  // /** Don't update during online loading */
  // override shouldUpdate(changedProperties: PropertyValues<this>) {
  //   const shouldnt = !super.shouldUpdate(changedProperties);
  //   if (shouldnt) {
  //     return false;
  //   }
  //   /** Don't update during loading */
  //   if (changedProperties.has("perspective") && !this.onlineLoaded) {
  //     return false;
  //   }
  //   return true;
  // }


  /** */
  collapseAll(canCollapse: boolean): void {
    this.collapsed = canCollapse;
  }

  /** */
  onClickCommentPp(maybeCommentThread: ActionId | null, ppAh: ActionId, subjectName: string) {
    this.dispatchEvent(new CustomEvent<CommentRequest>('commenting-clicked', {
      detail: {
        maybeCommentThread,
        subjectHashB64: ppAh.b64,
        subjectType: SpecialSubjectType.ParticipationProtocol,
        subjectName,
        viewType: "side"
      }, bubbles: true, composed: true
    }));
  }

  /** */
  onClickCommentTopic(maybeCommentThread: ActionId | null, topicAh: ActionId, subjectName: string) {
    this.dispatchEvent(new CustomEvent<CommentRequest>('commenting-clicked', {
      detail: {
        maybeCommentThread,
        subjectHashB64: topicAh.b64,
        subjectType: SpecialSubjectType.SemanticTopic,
        subjectName,
        viewType: "side"
      }, bubbles: true, composed: true
    }));
  }

  /** */
  onClickEditTopic(topicHash: ActionId, subjectName: string) {
    this.dispatchEvent(new CustomEvent<EditTopicRequest>('edit-topic-clicked', {
      detail: {topicHash, subjectName},
      bubbles: true,
      composed: true
    }));
  }

  /** */
  onClickEditChannel(ppAh: ActionId) {
    this.dispatchEvent(new CustomEvent<ActionId>('edit-channel-clicked', {
      detail: ppAh,
      bubbles: true,
      composed: true
    }));
  }


  /** */
  override render() {
    console.log("<history-lister>.render()", this.threadStack?.length);

    let threads = this.threadStack?.map((ppAh) => {
      const thread = this.perspective.threads.get(ppAh);
      if (!thread) {
        return html`<ui5-busy-indicator delay="0" size="M" active style="width:100%; height:100%;"></ui5-busy-indicator>`;
      }
      //console.log("this.selectedThreadHash", this.selectedThreadHash, ppAh);
      const isSelected = false;
      //const isSelected = this.selectedThreadHash && this.selectedThreadHash.equals(ppAh);
      const isThreadHidden = this._zvm.perspective.hiddens[ppAh.b64]? this._zvm.perspective.hiddens[ppAh.b64] : false;
      const maybeUnreadThread = this.perspective.unreads.get(ppAh);
      const hasNewBeads = maybeUnreadThread && maybeUnreadThread[1].length > 0;
      const threadIsNew = this.perspective.newThreads.has(ppAh);
      if (!thread.pp || (isThreadHidden && !this.showArchivedTopics) || thread.pp.purpose == "comment") {
        return html``;
      }

      /** 'new', 'notif' or 'unread' badge to display */
        //let badge = html`<ui5-tag hide-state-icon>0</ui5-tag>`;
      let badge = html`<div style="min-width: 26px"></div>`;
      let notifCount = this._zvm.perspective.getAllNotificationsForPp(ppAh).length;
      if (threadIsNew) {
        badge = html`
            <ui5-tag hide-state-icon class="notifBadge">${msg("new")}</ui5-tag>`;
      } else {
        if (notifCount > 0) {
          badge = html`
              <ui5-tag hide-state-icon class="notifBadge">${notifCount}</ui5-tag>`;
        } else {
          if (hasNewBeads) {
            badge = html`
                <ui5-tag hide-state-icon class="unreadBadge">${maybeUnreadThread[1].length}</ui5-tag>`;
          }
        }
      }

      const hideShowBtn = this.showArchivedTopics && isThreadHidden?
        html`
            <ui5-button icon="show" tooltip=${msg("Show")} design="Transparent"
                        class="showBtn" style="${isSelected? "color: var(--vines-ink);" : ""}"
                        @click=${async (e: any) => {
          e.stopPropagation();
          this.dispatchEvent(new CustomEvent<HideEvent>('archive', {
            detail: {
              hide: false,
              address: ppAh,
              type: "Channel"
            }, bubbles: true, composed: true
          }));
        }}></ui5-button>
        ` : html`
                  <ui5-button icon="hide" tooltip=${msg("Hide")} design="Transparent"
                              class="showBtn" style="${isSelected? "color: var(--vines-ink);" : ""}"
                              @click=${async (e: any) => {
          e.stopPropagation();
          this.dispatchEvent(new CustomEvent<HideEvent>('archive', {
            detail: {
              hide: true,
              address: ppAh,
              type: "Channel"
            }, bubbles: true, composed: true
          }));
        }}></ui5-button>`;

      return html`
          <sl-tooltip content=${thread.title} style="--show-delay:1000" disabled @mouseover=${tooltipOnlyWhenClipped}>
            <div id=${ppAh.b64} class="threadItem" 
                 style="
                 font-weight:${hasNewBeads && !threadIsNew? "bold" : "normal"}; 
                 ${threadIsNew || notifCount? "color: var(--vines-accent-soft);" : ""}
                 ${isSelected? "background: var(--vines-sidebar-row-selected); box-shadow: var(--vines-shadow-row); color: var(--vines-ink);" : ""}
                 "
                 @click=${(_e: any) => this.dispatchEvent(threadJumpEvent(ppAh, true))}>
                ${badge}
                <span class="rowTitle" style="flex-grow:1;margin-left:10px;margin-right:10px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis;font-weight: ${hasNewBeads || isSelected? "bold" : ""}; color: var(--vines-ink);">${thread.title}</span>
                ${this.cell.address.agentId.equals(thread.author)? html`<ui5-button id=${"edit-" + ppAh.b64} icon="edit" tooltip=${msg("Edit Title")} design="Transparent"
                            style="border:none;display: none"
                            @click=${(_e: any) => this.onClickEditChannel(ppAh)}></ui5-button>` : html``}
                ${hideShowBtn}
            </div>
          </sl-tooltip>
    `
    });

    //console.log("<topics-lister>.render() threads", threads);
    if (!threads || threads.length == 0) {
      threads = [html`<div class="threadItem">
                 <span style="margin-left:28px;margin-right:10px;color: var(--vines-ink-muted)">${msg('None')}</span>
            </div>`];
    }

    /** render all */
    return html`
        <ui5-panel ?collapsed=${this.collapsed}
                   @toggle=${(e: any) => {
      //console.log("<history-lister> TOGGLED", e.target.collapsed); 
      this.collapsed = e.target.collapsed;
    }}>
            <div slot="header" style="display:flex; flex-direction:row; overflow:hidden;width: 100%;">
                <span style="height: 1.2rem">${msg("Recently Viewed")}</span>
            </div>
        ${threads}
        </ui5-panel>
    `;
  }


  /** */
  static override get styles() {
    return [
      sharedStyles,
      css`
        :host {
          /*display: block;*/
          display: flex;
          flex-direction: column;
          /*overflow-y: auto;*/
          /*height: 100%;*/
          padding-bottom: 20px;
        }

        ui5-panel {
          display: flex;
          flex-direction: column;
          /*padding: 7px;*/
          border: none;
          background: transparent;
          margin-bottom: 4px;
          --_ui5_panel_header_height: 2.25rem;
        }

        ui5-panel::part(content) {
          padding: 0;
          padding-left: 7px;
          background: transparent;
        }

        ui5-panel::part(header) {
          border: none;
          color: var(--vines-ink-muted);
        }

        ui5-panel::part(header):hover {
          color: var(--vines-ink) !important;
          background: var(--vines-sidebar-row-hover);
          border-radius: var(--vines-radius-s);
        }


        ui5-panel::part(header):hover > ui5-button {
          display: block !important;
        }
        
      `,

    ];
  }
}
