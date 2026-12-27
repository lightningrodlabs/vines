import {html, TemplateResult} from "lit";
import "@ui5/webcomponents/dist/Menu.js";
import "@ui5/webcomponents/dist/MenuItem.js";
import "@ui5/webcomponents-fiori/dist/NotificationList.js";
import {customElement, property} from "lit/decorators.js";
import {DnaElement} from "@ddd-qc/lit-happ";
import {ThreadsPerspective} from "../../viewModels/threads.perspective";

import {ThreadsDvm} from "../../viewModels/threads.dvm";
import {truncate} from "../../utils";
import {composeNotificationTitle, renderAvatar} from "../../render";
import {localized, msg} from "@lit/localize";
import {consume} from "@lit/context";
import {filesContext, weClientContext} from "../../contexts";
import {FilesDvm} from "@ddd-qc/files";
import {notification2JumpEvent} from "../../events";
import {WeServicesEx} from "@ddd-qc/we-utils";
import {composeFeedNotificationTitle} from "../../utils_feed";
import {NotifiableEvent} from "../../viewModels/threads.materialize";
import {timeAgo} from "../../features/timezone/utils";


/**
 * @element
 */
@localized()
@customElement("notification-list")
export class NotificationList extends DnaElement<unknown, ThreadsDvm> {

  /** */
  constructor() {
    super(ThreadsDvm.DEFAULT_BASE_ROLE_NAME)
  }


  /** Observed perspective from zvm */
  @property({type: Object, attribute: false, hasChanged: (_v, _old) => true})
  threadsPerspective!: ThreadsPerspective;

  @consume({context: filesContext, subscribe: true})
  filesDvm!: FilesDvm;

  @consume({context: weClientContext, subscribe: true})
  weServices!: WeServicesEx;

  @property({type: Boolean}) feed = false


  /** -- Methods -- */

  /** */
  protected override async dvmUpdated(newDvm: ThreadsDvm, oldDvm?: ThreadsDvm): Promise<void> {
    if (oldDvm) {
      oldDvm.threadsZvm.unsubscribe(this);
    }
    newDvm.threadsZvm.subscribe(this, 'threadsPerspective');
  }


  /** */
  override render() {
    //console.debug("<notification-list>.render()", this.threadsPerspective.inbox.size, this.threadsPerspective.inbox);
    if (this.threadsPerspective.inbox.size == 0) {
      return html`<div style="font-weight: bold;">${msg('empty')}</div>`;
    }

    const filteredInbox = this.threadsPerspective.filteredInbox();
    //console.log("<notification-list> filteredInbox", filteredInbox);
    let notifsLi: TemplateResult<1>[] = filteredInbox.map(
      ([linkAh, notif]) => {
        /* Skip New DM Notif. Used only for code not UI */
        if (notif.event == NotifiableEvent.NewDmThread) {
          return html``;
        }
        /** Content */
        const [notifTitle, notifBody, _jump] = this.feed
          ? composeFeedNotificationTitle(notif, this._dvm, this.filesDvm, this.weServices)
          : composeNotificationTitle(notif, this._dvm.threadsZvm, this.filesDvm, this.weServices);
        /** Author */
        const author = notif.author;
        const maybeProfile = this._dvm.profilesZvm.perspective.getProfile(author)
        const agentName = maybeProfile? maybeProfile.nickname :  msg("unknown");
        /** Timestamp */
        const date = new Date(notif.timestamp / 1000); // Holochain timestamp is in micro-seconds, Date wants milliseconds
        //const date_str = date.toLocaleString('en-US', {hour12: false});
        const date_str = timeAgo(date);
        const title = truncate(notifTitle, 120, true);
        /** */
        return html`
          <ui5-li-notification 
              show-close
              .vinesNotif=${notif}
              title-text=${title} 
              @close=${async (_e: any) => {await this._dvm.threadsZvm.deleteNotification(linkAh);}}>
              ${renderAvatar(this, this._dvm.profilesZvm, author, "XS")}
              <span slot="footnotes">${agentName}</span>
              <span slot="footnotes">${date_str}</span>
              <ui5-menu slot="menu" @item-click=${(_e: any) => this.dispatchEvent(notification2JumpEvent(notif))}>
                <ui5-menu-item text=${msg("Go to message")}></ui5-menu-item>
              </ui5-menu>
              ${notifBody}
          </ui5-li-notification>
        `;
      }
    );


    /** render all */
    return html`
        <ui5-notification-list @item-click=${(e: any) => {
            const notif = e.detail?.item?.vinesNotif;
            if (notif) this.dispatchEvent(notification2JumpEvent(notif));
        }}>
            ${notifsLi}
        </ui5-notification-list>
    `;
  }
}

