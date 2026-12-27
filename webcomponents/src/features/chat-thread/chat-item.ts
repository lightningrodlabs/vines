import {css, html, PropertyValues, TemplateResult} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {localized, msg} from "@lit/localize";
import {consume} from "@lit/context";
import {ActionId, AgentId, delay, DnaElement, HAPP_BUILD_MODE, HappBuildModeType, ValidatedBy} from "@ddd-qc/lit-happ";
import {ThreadsDvm} from "../../viewModels/threads.dvm";
import 'emoji-picker-element';
import {countQuickReaction, EMOJI_DATA_SOURCE, quickReactions, refreshQuickReactions} from "../../emoji-reactions";

import {renderAvatar, renderAvatarGroup, renderProfileAvatar} from "../../render";
import {MyValidationReceiptSet, ThreadsEntryType} from "../../bindings/threads.types";
import {beadJumpEvent, CommentRequest, favoritesEvent, ShowProfileEvent, threadJumpEvent,} from "../../events";
import {filesContext, weClientContext} from "../../contexts";
import {intoHrl, WeServicesEx} from "@ddd-qc/we-utils";
import {Hrl, weaveUrlToWAL} from "@theweave/api";
import {FilesDvm} from "@ddd-qc/files";
import {isParcelReady, lookupParcel} from "../../viewModels/dm-files";

import Menu from "@ui5/webcomponents/dist/Menu";
import Button from "@ui5/webcomponents/dist/Button";
import Popover from "@ui5/webcomponents/dist/Popover";

import {toasty} from "../../toast";
import {countValidReceipts, determineBeadName} from "../../utils";
import {Profile as ProfileMat} from "@ddd-qc/profiles-dvm/dist/bindings/profiles.types";
import {ThreadsPerspective} from "../../viewModels/threads.perspective";
import {AnyBeadMat, BeadInfo, EntryBeadMat} from "../../viewModels/threads.materialize";
import {ChatTextEdit} from "./chat-text-edit";
import {sharedStyles} from "../../styles";
import {GetStrategy} from "@holochain-open-dev/core-types";
import {resolveTimeZone} from "../timezone/utils";


/**
 * @element
 */
@localized()
@customElement("chat-item")
export class ChatItem extends DnaElement<unknown, ThreadsDvm> {

  /** Hash of bead to display */
  @property() hash!: ActionId;

  @property() prevBeadAh?: ActionId;

  /** Show author and time, also right after another message of the same author */
  @property({type: Boolean}) showMeta: boolean = false;

  /** In a direct message, my own messages stand on the right */
  @property({type: Boolean}) ownRight: boolean = false;

  @property({type: Boolean}) assetview: boolean = false;

  @property({type: Boolean}) shortmenu: boolean = false;

  @property({type: Boolean}) nomenu: boolean = false;

  @property({type: Boolean}) canEdit: boolean = false;

  /** Observed perspective from zvm */
  @property({type: Object, attribute: false, hasChanged: (_v, _old) => true})
  threadsPerspective!: ThreadsPerspective;

  @consume({context: weClientContext, subscribe: true})
  weServices?: WeServicesEx;

  @consume({context: filesContext, subscribe: true})
  _filesDvm!: FilesDvm;

  private _renderCount = 0;

  private _receipts: MyValidationReceiptSet[] = [];

  /** -- Methods -- */

  /**
   * Subscribe to ThreadsZvm
   * Note: In dvmUpdated() this._dvm is not set yet.
   */
  protected override async dvmUpdated(newDvm: ThreadsDvm, oldDvm?: ThreadsDvm): Promise<void> {
    //console.log("<chat-item>.dvmUpdated()", this.hash, newDvm.cell.address.dnaId.b64)
    if (oldDvm) {
      oldDvm.threadsZvm.unsubscribe(this);
    }
    newDvm.threadsZvm.subscribe(this, 'threadsPerspective');
  }


  /** Loads once the message is actually on screen. A channel renders its
   *  whole batch at once, and each item used to pull its reactions, receipts
   *  and original author on mount: two or three zome calls per message, most
   *  of them for messages below or above the fold that the reader may never
   *  scroll to. The bead itself is already in the perspective for a batch, so
   *  nothing visible waits on this. */
  private _visibility: IntersectionObserver | undefined = undefined;
  private _loaded: boolean = false;

  /** */
  protected override async firstUpdated(_changedProperties: PropertyValues) {
    super.firstUpdated(_changedProperties);
    this.observeVisibility();
  }


  /** */
  override connectedCallback() {
    super.connectedCallback();
    /** Re-observe if the node was moved before it had come into view. */
    if (this.hasUpdated) {
      this.observeVisibility();
    }
  }


  /** */
  override disconnectedCallback() {
    super.disconnectedCallback();
    this._visibility?.disconnect();
    this._visibility = undefined;
    this.clearQuickReactions();
  }


  /** */
  private observeVisibility() {
    if (this._loaded || this._visibility) {
      return;
    }
    this._visibility = new IntersectionObserver((entries) => {
      if (!entries.some((e) => e.isIntersecting)) {
        return;
      }
      this._visibility?.disconnect();
      this._visibility = undefined;
      this._loaded = true;
      /*await*/ this.loadOnceVisible();
    }, {rootMargin: "200px 0px"});
    this._visibility.observe(this);
  }


  /** */
  private async loadOnceVisible() {
    /** Probe bead and its reactions */
    await this.loadBead(GetStrategy.Local);
    /** Update if original author found. Answered from cache for any bead that
     *  came in through a batch fetch; only a bead first seen another way --
     *  a live tip of an imported message, say -- still asks the zome. */
    const maybe = await this._dvm.threadsZvm.getOriginalAuthor(this.hash);
    if (maybe) {
        //console.log("<chat-item> Original", prettyTimestamp(maybe[0]), this.hash.b64);
        this._dvm.threadsZvm.moveBead(this.hash, maybe[0]);
        this.requestUpdate();
    }
  }


  /** */
  protected override willUpdate(changedProperties: PropertyValues<this>) {
    super.willUpdate(changedProperties);
    //console.log("<chat-item>.willUpdate()", changedProperties, !!this._dvm, this.hash);
    if (this._dvm && (changedProperties.has("hash"))) {
      /*await*/ this.loadBead(GetStrategy.Local);
      this.canEdit = false;
      this.clearQuickReactions();
    }
    if (this.threadsPerspective && changedProperties.has("threadsPerspective")) {
      this.settleQuickReactions();
    }
  }


  /** */
  override updated() {
    /** Request ack if peers are online */
    if (this._dvm.perspective.myUnvalidatedBeads.has(this.hash.b64)) {
        this._dvm.processMyUnvalidated();
    }
  }


  /** */
  private async loadBead(strategy: GetStrategy) {
    await this._dvm.threadsZvm.fetchUnknownBead(this.hash, strategy);
    await this._dvm.threadsZvm.pullEmojiReactions(this.hash, strategy);
    await this._dvm.threadsZvm.probeCommentThread(this.hash, strategy);
    /** Receipts are the delivery ticks on your OWN messages, so there is nothing
     *  to ask for on someone else's -- this is the TODO that used to sit here.
     *  It matters because every visible message ran this at once: a screenful of
     *  them fires a burst of identical zome calls in the same tick and the proxy
     *  throttles all but the first, which is the "THROTTLING SPAM
     *  zThreads::get_my_receipts()" flood. A throttled call rejects, so it is
     *  caught rather than left as an unhandled rejection; the ticks then arrive
     *  with the next load. */
    const beadInfo = this._dvm.threadsZvm.perspective.getBeadInfo(this.hash);
    if (!beadInfo || !beadInfo.author.equals(this.cell.address.agentId)) {
      return;
    }
    const receipts = await this._dvm.threadsZvm.fetchMyReceipts(this.hash);
    if (receipts) {
      this._receipts = receipts;
    }
  }


  /** */
  onClickComment(maybeCommentThread: ActionId | null, subjectName: string, subjectType: string, viewType?: string) {
    this.dispatchEvent(new CustomEvent<CommentRequest>('commenting-clicked', {
      detail: {
        maybeCommentThread,
        subjectHashB64: this.hash.b64,
        subjectType,
        subjectName,
        viewType: viewType? viewType : "side"
      },
      bubbles: true,
      composed: true,
    }));
  }

  /** */
  onClickReply() {
    this.dispatchEvent(new CustomEvent<ActionId>('reply-clicked', {detail: this.hash, bubbles: true, composed: true,}));
  }

  /** -- Quick reactions -- */

  /**
   * A reaction reaches the perspective only when its link comes back, a moment after
   * the zome call. Until then a button would still show the old state, and a second
   * click would repeat the first instead of undoing it. So a click sets the state the
   * user wants (_reactionWanted) and the button shows it at once; calls go out one at
   * a time, each after the perspective shows the previous one (_reactionSent).
   */
  private _reactionWanted = new Map<string, boolean>();
  private _reactionSent = new Map<string, boolean>();
  private _reactionTimers = new Map<string, ReturnType<typeof setTimeout>>();
  /** After this, stop waiting for the link and show the perspective again */
  private static readonly REACTION_WAIT_MS = 15_000;

  private hasMyReaction(emoji: string): boolean {
    return this.threadsPerspective.hasEmojiReaction(this.hash, this.cell.address.agentId, emoji);
  }

  /** What a quick reaction button shows: the user's last click, else the perspective */
  private showsMyReaction(emoji: string): boolean {
    return this._reactionWanted.get(emoji) ?? this.hasMyReaction(emoji);
  }

  /** Each click toggles what the button shows */
  onClickQuickReaction(emoji: string) {
    const wanted = !this.showsMyReaction(emoji);
    this._reactionWanted.set(emoji, wanted);
    if (wanted) {
      /*await*/ countQuickReaction(emoji).then(() => refreshQuickReactions());
    }
    this.sendQuickReaction(emoji);
    this.requestUpdate();
  }

  /** Send the wanted state, unless a call is still waiting for its link */
  private sendQuickReaction(emoji: string) {
    const wanted = this._reactionWanted.get(emoji);
    if (wanted === undefined || this._reactionSent.has(emoji)) {
      return;
    }
    if (this.hasMyReaction(emoji) === wanted) {
      this._reactionWanted.delete(emoji);
      return;
    }
    this._reactionSent.set(emoji, wanted);
    this._reactionTimers.set(emoji, setTimeout(() => this.dropQuickReaction(emoji), ChatItem.REACTION_WAIT_MS));
    const call = wanted? this._dvm.publishEmoji(this.hash, emoji) : this._dvm.unpublishEmoji(this.hash, emoji);
    call.catch((e) => {
      console.error("Quick reaction failed", emoji, e);
      this.dropQuickReaction(emoji);
    });
  }

  /** The perspective changed: a sent call whose link arrived lets the next one go */
  private settleQuickReactions() {
    for (const [emoji, sent] of [...this._reactionSent]) {
      if (this.hasMyReaction(emoji) === sent) {
        clearTimeout(this._reactionTimers.get(emoji));
        this._reactionTimers.delete(emoji);
        this._reactionSent.delete(emoji);
        this.sendQuickReaction(emoji);
      }
    }
  }

  /** Give up on a reaction: the button shows the perspective again */
  private dropQuickReaction(emoji: string) {
    clearTimeout(this._reactionTimers.get(emoji));
    this._reactionTimers.delete(emoji);
    this._reactionSent.delete(emoji);
    this._reactionWanted.delete(emoji);
    this.requestUpdate();
  }

  private clearQuickReactions() {
    for (const timer of this._reactionTimers.values()) {
      clearTimeout(timer);
    }
    this._reactionTimers.clear();
    this._reactionSent.clear();
    this._reactionWanted.clear();
  }


  /** -- Hover bar -- */

  /**
   * The emoji picker and the "More" menu open from the hover bar. UI5 closes a popover
   * whose opener disappears, so the bar must stay while either is open: on the way from
   * the button to the picker, the pointer can cross outside the message row.
   */
  private isHoverPopupOpen(): boolean {
    const popover = this.shadowRoot!.getElementById("emojiPopover") as Popover | null;
    const menu = this.shadowRoot!.getElementById("moreMenu") as Menu | null;
    return !!popover?.open || !!menu?.open;
  }

  private setHoverBarShown(shown: boolean) {
    const bar = this.shadowRoot!.getElementById("buttonsPop") as HTMLElement | null;
    if (bar) {
      bar.style.display = shown? "flex" : "none";
    }
  }

  /**
   * A popup closed: drop the bar too, unless the pointer is back on the row.
   * One frame later, because "Add Reaction" in the More menu opens the picker
   * as the menu closes.
   */
  private onHoverPopupClosed() {
    requestAnimationFrame(() => {
      const row = this.shadowRoot!.getElementById("innerChatItem");
      if (!row?.matches(":hover") && !this.isHoverPopupOpen()) {
        this.setHoverBarShown(false);
      }
    });
  }


  /** */
  onClickAddEmoji(toggle = false) {
    const popover = this.shadowRoot!.getElementById("emojiPopover") as Popover;
    const btn = this.shadowRoot!.getElementById("buttonsPop") as HTMLElement;
    popover.opener = btn; popover.open = toggle? !popover.open : true;
  }


  /** */
  onMoreMenu(e: any) {
    console.debug("onMoreMenu item-click", e)
    switch (e.detail.item.id) {
      case "addReaction":
        this.onClickAddEmoji();
        break;
      case "addFavorite":
        this.dispatchEvent(favoritesEvent(this.hash, true));
        break;
      case "removeFavorite":
        this.dispatchEvent(favoritesEvent(this.hash, false));
        break;
      case "viewComments":
      case "createCommentThread":
        const maybeCommentThread = this.threadsPerspective.getCommentThreadForSubject(this.hash);
        const beadInfo = this.threadsPerspective.getBaseBeadInfo(this.hash)!;
        const typed = this.threadsPerspective.getBaseBead(this.hash)!;
        const beadName = determineBeadName(beadInfo.beadType, typed, this._filesDvm, this.weServices);
        this.onClickComment(maybeCommentThread, beadName, beadInfo.beadType, "side");
        break;
      case "intoHrl":
        const hrl: Hrl = intoHrl(this.cell.address.dnaId, this.hash);
        this.dispatchEvent(new CustomEvent<Hrl>("copy", {detail: hrl, bubbles: true, composed: true}));
        break;
      case "downloadItem": {
        const beadInfo = this.threadsPerspective.getBaseBeadInfo(this.hash)!;
        if (beadInfo.beadType == ThreadsEntryType.TextBead) {
          let value = this.threadsPerspective.getLatestEdit(this.hash)!;
          navigator.clipboard.writeText(value);
          toasty(msg("Copied Text to clipboard"));
        }
        if (beadInfo.beadType == ThreadsEntryType.EntryBead) {
          const entryBead = this.threadsPerspective.getBaseBead(this.hash) as EntryBeadMat;
          const lookup = lookupParcel(this._filesDvm.deliveryZvm.perspective, entryBead.sourceEh);
          if (lookup && !isParcelReady(lookup)) {
            toasty(msg("File not received yet"));
          } else {
            this._filesDvm.downloadFile(entryBead.sourceEh);
          }
        }
        if (beadInfo.beadType == ThreadsEntryType.AnyBead) {
          const anyBead = this.threadsPerspective.getBaseBead(this.hash) as AnyBeadMat;
          const wal = weaveUrlToWAL(anyBead.value);
          navigator.clipboard.writeText(anyBead.value);
          if (this.weServices) {
            this.weServices.assets.assetToPocket(wal);
          }
          toasty(msg("Copied Asset link to clipboard"));
        }
      }
        break;
      case "flagMessage":
        this._dvm.threadsZvm.flagBead(this.hash).then(async () => {
          await delay(100);
          this.requestUpdate()
        });
        toasty(msg("Message has been flagged"));
        break;
      case "receipts":
        this._dvm.threadsZvm.fetchMyReceipts(this.hash, true).then((resp) => {
          console.log("Receipts for", this.hash.b64, resp);
        });
        break;
    }
  }


  /** */
  renderTopVine(beadInfo: BeadInfo) {
    //console.debug("<chat-item>.renderTopVine()", this.prevBeadAh, beadInfo);
    const hasFarPrev = !beadInfo.bead.prevBeadAh.equals(beadInfo.bead.ppAh) && this.prevBeadAh && !beadInfo.bead.prevBeadAh.equals(this.prevBeadAh)
    const prevBeadInfo = this.threadsPerspective.getBaseBeadInfo(beadInfo.bead.prevBeadAh);
    if (!prevBeadInfo) {
      return html`
          <div style="height: 5px;"></div>`;
    }
    const prevBead = this.threadsPerspective.getBaseBead(beadInfo.bead.prevBeadAh)!;
    let prevProfile: ProfileMat = {nickname: "unknown", fields: {lang: "en"}} as ProfileMat;
    let prevAgent: AgentId | null = null;
    if (prevBeadInfo) {
      const maybePrevProfile = this._dvm.profilesZvm.perspective.getProfile(prevBeadInfo.author);
      if (maybePrevProfile) {
        prevProfile = maybePrevProfile;
        prevAgent = prevBeadInfo.author;
      }
    }
    //console.log(`hasFarPrev`, this.hash, hasFarPrev, beadInfo.bead.prevBeadAh, this.prevBeadAh)

    const topVineRow: TemplateResult<1> = hasFarPrev? html`
        <div class="topRow"
             style="display: flex; flex-direction: row; gap: 5px; font-size: small; align-items: center; color: var(--vines-accent); ">
            <div class="vineColumn" style="display: flex; flex-direction: column;">
                <div class="topVine" style="flex-grow:1;">
                    <div style="flex-grow:1;"></div>
                    <div class=""></div>
                </div>
                <div class="topVine" style="flex-grow:1;">
                    <div style="flex-grow:1;"></div>
                    <div class="vine replyVine"></div>
                </div>
            </div>
            ${renderProfileAvatar(this, prevAgent, prevProfile, "XS", "replyAvatar")}
            <div id="prevAuthor"
                 @click=${(e: any) => {
                     e.stopPropagation();
                     this.dispatchEvent(new CustomEvent<ShowProfileEvent>('show-profile', {
                         detail: {
                             agentId: prevBeadInfo.author,
                             x: e.clientX,
                             y: e.clientY
                         }, bubbles: true, composed: true
                     }));
                 }}>
                    @${prevProfile? prevProfile.nickname : "unknown"}
            </div>
            <div id="prevBeadName"
                 @click=${(e: any) => {
                     e.stopPropagation();
                     this.dispatchEvent(beadJumpEvent(beadInfo.bead.prevBeadAh))
                 }}>
                ${determineBeadName(prevBeadInfo.beadType, prevBead, this._filesDvm, this.weServices, 200)}
            </div>
        </div>
    ` : html`
        <div class="topVine">
            <div style="flex-grow:1;"></div>
            <div class="vine"></div>
        </div>
    `;
    /** */
    return topVineRow;
  }


  private _checkValidationInterval: any = undefined;

  /** The user's most used emoji, refreshed each time the pointer enters the row */
  @state() private _quickReactions: string[] = quickReactions();

  /** */
  override render(): TemplateResult<1> {
    console.debug("<chat-item>.render()", this.hash.b64, this._dvm.allCurrentOthers(), countValidReceipts(this._receipts));
    this._renderCount += 1;

    if (!this.hash) {
      return html`<div>No bead selected</div>`;
    }
    const beadInfo = this.threadsPerspective.getBeadInfo(this.hash);
    const baseBeadInfo = this.threadsPerspective.getBaseBeadInfo(this.hash);
    if (!beadInfo || !baseBeadInfo) {
      return html`
          <ui5-busy-indicator delay="0" size="M" active
                              style="margin:auto; width:100%; height:100%;"></ui5-busy-indicator>`;
    }
    const maybeCachedOriginal = this._dvm.threadsZvm.getCachedOriginalAuthor(this.hash);
    if (maybeCachedOriginal) {
        baseBeadInfo.author = new AgentId(maybeCachedOriginal[1]);
        baseBeadInfo.creationTime = maybeCachedOriginal[0];
    }
    //console.debug("<chat-item>.render()", prettyTimestamp(baseBeadInfo.creationTime), this.hash.b64);
    const isMine = baseBeadInfo.author.equals(this.cell.address.agentId);
    //const isNew = this.threadsPerspective.isNew(this.hash.b64);
    //const isPersistent = this.threadsPerspective.isPersistent(this.hash.b64);
    const validatedBy = this.threadsPerspective.getValidation(this.hash.b64);
    const canParticipate = this._dvm.threadsZvm.canParticipate(beadInfo.bead.ppAh, this.cell.address.agentId);
    const typed = this.threadsPerspective.getBaseBead(this.hash)!;
    const isFlagged = this.threadsPerspective.hasFlag(beadInfo.bead.ppAh, this.hash);
    //console.debug("<chat-item>.render() validatedBy", validatedBy, canParticipate, isFlagged, this.nomenu);
    const noPopover = this.nomenu || validatedBy === ValidatedBy.None || !canParticipate || isFlagged;
    /** hide if prevBead is less than a minute older than the current bead and is from the same author */
    let hidemeta = false;
    if (this.prevBeadAh && !this.showMeta) {
      const prevInfo = this.threadsPerspective.getBaseBeadInfo(this.prevBeadAh);
      if (prevInfo) {
        const diff = baseBeadInfo.creationTime - prevInfo.creationTime;
        hidemeta = baseBeadInfo.author.equals(prevInfo.author) && diff < 60 * 1000 * 1000; // 60 secs
      }
    }
    let beadAsSubjectName = determineBeadName(baseBeadInfo.beadType, typed, this._filesDvm, this.weServices);
    let item = html``;
    let downloadItem = html``;
    const itemClass = hidemeta? "" : "innerItem";
    if (baseBeadInfo.beadType == ThreadsEntryType.TextBead) {
      if (!this.canEdit) {
        item = html`<chat-text class="${itemClass}" .hash=${this.hash}></chat-text>`;
      } else {
        item = html`
            <chat-text-edit id="text-edit" class="${itemClass}" .hash=${this.hash}
                            @edit-bead=${async (e: CustomEvent<string | null>) => {
                                this.canEdit = false;
                                ///*let ah =*/ await this._dvm.publishMessage(ThreadsEntryType.TextBead, e.detail, beadInfo.bead.ppAh, undefined, undefined, this.weServices);
                                if (e.detail) {
                                    await this._dvm.threadsZvm.editMyTextBead(this.hash, e.detail);
                                }
                            }}
            ></chat-text-edit>`;
      }
      downloadItem = html`<ui5-menu-item id="downloadItem" icon="copy" text=${msg("Copy Text")}></ui5-menu-item>`;
    }
    if (baseBeadInfo.beadType == ThreadsEntryType.EntryBead) {
      item = html`<chat-file class="${itemClass}" .hash=${this.hash.b64}></chat-file>`;
      /** A private file still on its way cannot be downloaded yet */
      const fileLookup = lookupParcel(this._filesDvm.deliveryZvm.perspective, (typed as EntryBeadMat).sourceEh);
      const canDownload = !!fileLookup && isParcelReady(fileLookup);
      downloadItem = html`
          <ui5-menu-item id="downloadItem" icon="download" text=${msg("Download File")} ?disabled=${!canDownload}></ui5-menu-item>`;
    }
    if (baseBeadInfo.beadType == ThreadsEntryType.AnyBead) {
      item = html`
          <chat-wal class="${itemClass}" .hash=${this.hash}></chat-wal>`;
      downloadItem = this.weServices
        ? html`<ui5-menu-item id="downloadItem" text=${msg("Add Asset to Pocket")}></ui5-menu-item>`
        : html`<ui5-menu-item id="downloadItem" icon="chain-link" text=${msg("Copy Asset Link")}></ui5-menu-item>`;
    }

    if (isFlagged) {
      item = html`<span class="flagged">${msg("<Content has been flagged by a moderator>")}</span>`;
    }
    /** Determine the comment button to display depending on current comments for this message */
    const maybeCommentThread = this.threadsPerspective.getCommentThreadForSubject(this.hash);
    let commentThread = html``;
    let commentButton = html`
        <ui5-button icon="sys-add" tooltip=${msg("Create comment thread for this message")} design="Transparent"
                    style="border:none;"
                    @click="${(_e: any) => this.onClickComment(maybeCommentThread, beadAsSubjectName, baseBeadInfo.beadType, "side")}">
        </ui5-button>`;
    const hasComments = maybeCommentThread && this.threadsPerspective.threads.get(maybeCommentThread);
    if (hasComments) {
      commentButton = html`
          <ui5-button icon="discussion" tooltip=${msg("View comments on the side")} design="Transparent"
                      style="border:none;z-index:100;"
                      @click="${(_e: any) => this.onClickComment(maybeCommentThread, beadAsSubjectName, baseBeadInfo.beadType, "side")}">
          </ui5-button>`;
      const isUnread = this.threadsPerspective.unreads.has(maybeCommentThread);
      const commentLinkColor = isUnread? "var(--vines-accent-soft)" : "var(--vines-accent-alt)";
      const thread = this.threadsPerspective.threads.get(maybeCommentThread)!;
      const threadAvatar = renderAvatar(this, this._dvm.profilesZvm, thread.author, "XS");
      if (thread.beadLinksTree.length > 0) {
        /** Grab all authors */
        let authors: Record<string, number> = {};
        for (const bead of thread.beadLinksTree.values) {
          const beadInfo = this.threadsPerspective.getBeadInfo(bead.beadAh);
          if (!beadInfo) {
            console.warn("Bead not found in <chat-item>.render()", bead.beadAh);
            continue;
          }
          if (!authors[beadInfo.author.b64]) {
            authors[beadInfo.author.b64] = 0;
          }
          authors[beadInfo.author.b64]! += 1;
        }
        /** Create avatar group */
        const agents = Object.keys(authors).map((author) => new AgentId(author));
        const avatarGroup = Object.values(agents).length > 0
          ? Object.values(agents).length > 1
            ? renderAvatarGroup(this._dvm.profilesZvm, agents)
            : renderAvatar(this, this._dvm.profilesZvm, agents[0]!, "XS")
          : html``;

        commentThread = html`
            ${avatarGroup}
            <span class="thread-link" style="color: ${commentLinkColor}"
                  @click=${(_e: any) => this.dispatchEvent(threadJumpEvent(maybeCommentThread))}>
              ${thread.beadLinksTree.length > 1? "" + thread.beadLinksTree.length + " comments" : "" + thread.beadLinksTree.length + " comment"} 
            </span>
        `;
      } else {
        /** Display avatar of thread creator */
        commentThread = html`
            ${threadAvatar}
            <span class="thread-link" style="color: ${commentLinkColor}"
                  @click=${(_e: any) => this.dispatchEvent(threadJumpEvent(maybeCommentThread))}>
              ${msg("view comments")}
            </span>
        `;
      }
    }

    //console.log("<chat-item>.render() maybeCommentThread", maybeCommentThread, commentThread);

    const menuButton = html`
        <ui5-button id="menu-btn" icon="overflow" tooltip=${msg('More')} design="Transparent" style="border:none;"
                    @click=${(e: any) => {
                        e.preventDefault();
                        e.stopPropagation();
                        //console.log("onSettingsMenu()", e);
                        const menu = this.shadowRoot!.getElementById("moreMenu") as Menu;
                        const btn = this.shadowRoot!.getElementById("menu-btn") as Button;
                        /** A click on the opener does not close a UI5 popover: toggle it here */
                        menu.opener = btn; menu.open = !menu.open;
                    }}></ui5-button>`;

    const replyButton = /*this.cell.agentId.b64 == beadInfo.author? html`` :*/
      html`
          <ui5-button id="reply-btn" icon="response" tooltip=${msg('Reply')} design="Transparent" style="border:none;"
                      @click=${(_e: any) => this.onClickReply()}></ui5-button>`;

    const reactionButton = html`
        <ui5-button id="add-reaction-btn" icon="feedback" tooltip=${msg('Add Reaction')} design="Transparent"
                    style="border:none;"
                    @click=${(_e: any) => this.onClickAddEmoji(true)}></ui5-button>`;

    const isFavorite = this.threadsPerspective.favorites.map((id) => id.b64).includes(this.hash.b64);
    const starButton = isFavorite? html`
        <ui5-button id="star-btn" icon="favorite" tooltip=${msg("Remove from favorites")} design="Transparent"
                    style="border:none;"
                    @click=${(_e: any) => this.dispatchEvent(favoritesEvent(this.hash, false))}></ui5-button>
    ` : html`
        <ui5-button id="star-btn" icon="add-favorite" tooltip=${msg("Add to favorite")} design="Transparent"
                    style="border:none;"
                    @click="${(_e: any) => {
                        this.dispatchEvent(favoritesEvent(this.hash, true));
                        console.log("Favorites", this.threadsPerspective.favorites.length);
                    }}"></ui5-button>
    `;

    let sideButtons = [menuButton];
    //console.log("<chat-item> shortmenu", this.shortmenu)
    if (!this.shortmenu) {
      const quickButtons = this._quickReactions.map((emoji) => {
        const iReacted = this.showsMyReaction(emoji);
        return html`
            <button class="quick-reaction ${iReacted? "reacted" : ""}"
                    title=${iReacted? msg("Remove reaction") : msg("React with") + " " + emoji}
                    @click=${(_e: any) => this.onClickQuickReaction(emoji)}>${emoji}</button>`;
      });
      sideButtons = [reactionButton, ...quickButtons, html`<span class="bar-divider"></span>`];
      /** My text message, in a channel or a DM (an encrypted bead whose inner is text) */
      if (baseBeadInfo.beadType == ThreadsEntryType.TextBead && isMine) {
        sideButtons.push(html`
            <ui5-button id="edit-btn" icon="edit" tooltip=${msg("Edit")} design="Transparent" style="border:none;"
                        @click=${(_e: any) => this.canEdit = true}></ui5-button>
        `);
      }
      sideButtons.push(starButton, replyButton, commentButton, menuButton);
    }

    const timeZone = resolveTimeZone(this._dvm.profilesZvm.getMyProfile()?.fields["timezone"]);

    const date = new Date(baseBeadInfo.creationTime / 1000); // Holochain timestamp is in micro-seconds, Date wants milliseconds
    const date_str = date.toLocaleString('en-US', {hour12: false, timeZone});
    // const time_str
    //     = date.getHours().toString().padStart(2, '0').slice(-2)
    //     + ":"
    //     + date.getMinutes().toString().padStart(2, '0').slice(-2);

    const maybeProfile = this._dvm.profilesZvm.perspective.getProfile(baseBeadInfo.author);
    const agentName = maybeProfile? maybeProfile.nickname : "unknown";

    const isUnvalidated = this._dvm.perspective.myUnvalidatedBeads.has(this.hash.b64);

    const visible = "always-visible";
    //const alwaysVisible = isNew? "always-visible" : "";
    //               <ui5-icon class="pb-icon ${alwaysVisible}" name="validate"></ui5-icon>
    //               <ui5-icon class="pb-icon ${alwaysVisible}" name="sys-enter"></ui5-icon>


    /** start unvalidated */
    let msgStateIcon = html``;
      //     <sl-tooltip hoist content=${msg("Message received, but not validated yet")}>
      //         <sl-icon class="pb-icon ${visible}" name="exclamation-triangle"></sl-icon>
      //     </sl-tooltip>
      // `;

    if (isMine) {
        msgStateIcon = html`
          <sl-tooltip hoist content=${msg("Message self-validated, but not shared yet")}>
              <sl-icon class="pb-icon ${visible}" name="check-lg"></sl-icon>
          </sl-tooltip>
      `;
    }
    if (validatedBy == ValidatedBy.Peer) {
      msgStateIcon = html`
          <sl-tooltip hoist content=${msg("Message validated by another peer")}>
              <sl-icon class="pb-icon ${visible}" name="check2-all"></sl-icon>
          </sl-tooltip>`
    }
    if (validatedBy == ValidatedBy.Network) {
      // TODO: Holochain doesnt check if enough validation receipts have been received, so for now
      // we dont display any difference with ValidatedBy.Peer
      msgStateIcon = html`
          <sl-tooltip hoist content=${msg("Message validated by the network")}>
              <sl-icon class="pb-icon ${visible}" name="patch-check"></sl-icon>
          </sl-tooltip>`
    } else {
      if (!this._checkValidationInterval) {
        this._dvm.threadsZvm.subscribeBeadValidation(this.hash, this);
      }
    }

    // ${isMine? html`${countValidReceipts(this._receipts)}` : html``}

    /** render all */
    return html`
        <!-- The whole row, with its reply line: the bar sits above that line, and must not close on the way to it -->
        <div id="innerChatItem" class=${this.ownRight && isMine? "own" : ""} style="position: relative;"
             @mouseenter=${(_e: any) => {
                 this.setHoverBarShown(true);
                 if (!this.shortmenu) {
                     refreshQuickReactions().then((q) => {
                         if (q.join() !== this._quickReactions.join()) {
                             this._quickReactions = q;
                         }
                     });
                 }
             }}
             @mouseleave=${(_e: any) => {
                 if (!this.isHoverPopupOpen()) {
                     this.setHoverBarShown(false);
                 }
             }}>
            <!-- <div>${this._renderCount} ; ${this.hash.b64}</div> -->
            ${validatedBy !== ValidatedBy.None? html`` : html`<div class="grey-veil"></div>`}
            ${isUnvalidated? html`<div class="green-veil"></div>` : html``}
            <!-- Vine row -->
            ${hidemeta? html`` : this.renderTopVine(baseBeadInfo)}
            <!-- main horizontal div (row) -->
            <div id=${"chat-item__" + this.hash.b64} class="chatItem">
                <!-- avatar column -->
                <div id="avatarColumn" style="display: flex; flex-direction: column;">
                    ${hidemeta? html`` : renderAvatar(this, this._dvm.profilesZvm, baseBeadInfo.author, "S")}
                    <div style="display:flex; flex-direction:row; flex-grow:1; margin-top:1px; position:relative;">
                        <div id="colMeta" class="${hidemeta? "meta" : "no-meta"}" style="position: absolute; left:5px;">
                          ${hidemeta? msgStateIcon : html``}
                        </div>
                        <div style="flex-grow:1;"></div>
                        <div class="vine"></div>
                    </div>
                </div>
                <!-- message column -->
                <div id="messageColumn">
                    <div id="nameRow">
                        ${hidemeta? html`` : html`
                            <span id="agentName">${agentName}</span>
                            <span class="chatDate">${date_str}</span>
                            ${msgStateIcon}
                            <!-- <button @click=${() => this.requestUpdate()}>refresh</button> -->
                        `}
                        <span style="flex-grow: 1"></span>
                        <span id="nameEnd" style="width:10px"></span>
                    </div>
                    ${item}
                    ${this.canEdit? html`
                        <div style="font-size: small; margin-top:-2px; margin-bottom:5px">
                            ${msg("escape to")} <span class="linky"
                                                      @click=${() => this.canEdit = false}>${msg("cancel")}</span> •
                            ${msg("enter to")} <span class="linky"
                                                     @click=${async () => {
                                                         this.canEdit = false;
                                                         const elem = this.shadowRoot!.getElementById("text-edit") as ChatTextEdit;
                                                         /*let ah =*/
                                                         await this._dvm.threadsZvm.editMyTextBead(this.hash, elem.value);
                                                     }}>${msg("save")}</span>
                        </div>` : html``}
                    <emoji-bar .hash=${this.hash}></emoji-bar>
                </div>
                <!-- Popovers -->
                ${noPopover ? html`` : html`<div id="buttonsPop">${sideButtons}</div>`}
                <ui5-popover id="emojiPopover" header-text=${msg("Add Reaction")}
                             @close=${() => this.onHoverPopupClosed()}>
                    <emoji-picker class="light" data-source=${EMOJI_DATA_SOURCE}
                                  @emoji-click=${(event: any) => {
                                      const unicode = event?.detail?.unicode
                                      console.log("emoji-click: " + unicode)
                                      if (unicode) {
                                          /*await*/ this._dvm.publishEmoji(this.hash, unicode);
                                      }
                                      const popover = this.shadowRoot!.getElementById("emojiPopover") as Popover;
                                      if (popover.open) {
                                          popover.open = false;
                                      }
                                  }}></emoji-picker>
                </ui5-popover>
                <ui5-menu id="moreMenu" @item-click=${this.onMoreMenu}
                          @close=${() => this.onHoverPopupClosed()}>
                    <ui5-menu-item id="addReaction" icon="feedback" text=${msg("Add Reaction")}></ui5-menu-item>
                    ${isFavorite
                            ? html`
                                <ui5-menu-item id="removeFavorite" icon="favorite"
                                               text=${msg("Remove from favorites")}></ui5-menu-item>`
                            : html`
                                <ui5-menu-item id="addFavorite" icon="add-favorite"
                                               text=${msg("Add to favorite")}></ui5-menu-item>`}
                    ${hasComments
                            ? html`
                                <ui5-menu-item id="viewComments" icon="discussion"
                                               text=${msg("View comment thread")}></ui5-menu-item>`
                            : html`
                                <ui5-menu-item id="createCommentThread" icon="sys-add"
                                               text=${msg("Create new comment thread")}></ui5-menu-item>`}
                    ${this.weServices
                            ? html`
                                <ui5-menu-item id="intoHrl" text=${msg("Add Message to Pocket")}></ui5-menu-item>`
                            : html`
                                <ui5-menu-item id="intoHrl" icon="chain-link"
                                               text=${msg("Copy Message Link")}></ui5-menu-item>`}
                    ${downloadItem}
                    <ui5-menu-item id="flagMessage"
                                   ?disabled=${!this._dvm.threadsZvm.isSelfModerator(beadInfo.bead.ppAh) || isFlagged}
                                   icon="flag" text=${msg("Report Message")}></ui5-menu-item>
                    ${HAPP_BUILD_MODE !== HappBuildModeType.Retail? html``: html`
                    <ui5-menu-item id="receipts"
                                   icon="receipt" text=${msg("Receipts")}></ui5-menu-item>`}
                </ui5-menu>
            </div>

            <!-- Reply row -->
            <div id="replyRow" style="display:flex; flex-direction:row; min-height: ${hasComments? "36px" : "0px"};">
                <div id="bottomLeft" style="display: flex; flex-direction: column;;">
                    <div style="display: flex; flex-direction: row; flex-grow:1;">
                        <!-- split in middle horizontal -->
                        <div style="flex-grow:1;"></div>
                        <div class="vine  ${maybeCommentThread? "bordered" : ""}"></div>
                    </div>
                    <div style="display: flex; flex-direction: row; flex-grow:1;">
                        <!-- split in middle horizontal -->
                        <div style="flex-grow:1;"></div>
                        <div class="vine"></div>
                    </div>
                </div>
                <div style="display:flex; flex-direction:row;">
                    ${commentThread}
                </div>
            </div>
        </div>
    `;

  }

  /** */
  static override get styles() {
    return [
      sharedStyles,
      css`
        :host {
          max-width: 100%;
        }

        #menu-btn::part(icon) {
          transform: rotate(90deg);
        }

        #avatarColumn:hover {
          cursor: pointer;
        }

        /* Sits above the message rather than on top of it: at top:5px it landed
           on the toolbar of an embedded asset, which is the first thing in the
           message body. Overlapping the message above is fine -- it only shows
           on hover, and the row above is not interactive at that point. */
        #buttonsPop {
          padding: 1px 2px 1px 2px;
          border-radius: 8px;
          border: 1px solid var(--vines-border);
          display: none;
          background: var(--vines-surface);
          position: absolute;
          top: -14px;
          right: 5px;
          z-index: 10;
          align-items: center;
        }

        .quick-reaction {
          font-size: 1.1rem;
          line-height: 1;
          width: 2rem;
          height: 2rem;
          padding: 0;
          border: 1px solid transparent;
          border-radius: 6px;
          background: transparent;
          cursor: pointer;
        }

        .quick-reaction:hover {
          background: var(--vines-surface-tint);
        }

        .quick-reaction.reacted {
          border-color: var(--vines-accent-soft);
          background: var(--vines-surface-tint);
        }

        .bar-divider {
          width: 1px;
          align-self: stretch;
          margin: 6px 2px;
          background: var(--vines-border);
        }

        /* Keep the picker on the app tokens, so that it follows the theme and not the OS scheme */
        emoji-picker {
          display: block;
          --background: var(--vines-surface);
          --border-color: var(--vines-border);
          --button-hover-background: var(--vines-surface-tint);
          --button-active-background: var(--vines-accent-soft);
          --indicator-color: var(--vines-accent);
          --input-border-color: var(--vines-border);
          --input-font-color: var(--vines-ink);
          --input-placeholder-color: var(--vines-ink-muted);
          --input-border-radius: var(--vines-radius-s);
          --outline-color: var(--vines-accent);
          --category-font-color: var(--vines-ink);
        }

        #agentName {
          font-family: "72";
          font-weight: bold;
          color: var(--vines-ink);
        }

        #bottomLeft {
          width: 58px;
        }

        .topVine {
          display: flex;
          flex-direction: row;
          min-height: 15px;
          width: 58px;
          margin-bottom: 1px;
        }

        #prevAuthor {
          font-weight: bold
        }

        #prevAuthor:hover {
          text-decoration: underline;
          cursor: pointer;
        }

        #prevBeadName {
          flex-grow: 1;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        #prevBeadName:hover {
          color: var(--vines-ink);
          cursor: pointer;
        }

        .vine {
          flex-grow: 1;
          border-left: 2px solid var(--vines-border);
        }

        .replyVine {
          border-top: 2px solid var(--vines-border);
          border-top-left-radius: 10px;
        }

        .bordered {
          border-bottom: 2px solid var(--vines-border);
          border-bottom-left-radius: 10px;
        }

        emoji-bar {
          margin-bottom: 5px;
          /*margin-top:5px;*/
        }

        .innerItem {
          margin-top: 5px;
          margin-bottom: 10px;
        }

        .flagged {
          color: var(--vines-ink-muted);
          font-style: italic;
        }

        /** Both veils are decoration: positioned, they paint above the row and would
         *  otherwise take the mouse, so the row's hover menu never opened on a message
         *  still waiting for validation receipts. */
        .green-veil {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: color-mix(in srgb, var(--vines-surface-tint) 60%, transparent);
          pointer-events: none;
          /*z-index: 50;*/
        }

        .grey-veil {
          position: absolute;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background-color: var(--vines-row-hover);
          pointer-events: none;
          /*z-index: 50;*/
        }

        .chatItem {
          display: flex;
          flex-direction: row;
          gap: 18px;
          /*min-height: 55px;*/
          margin: 0px 5px 0px 5px;
          overflow: auto;
        }

        #messageColumn {
          display: flex;
          flex-direction: column;
          flex-grow: 1;
          overflow: auto;
          position: relative;
        }

        #nameRow {
          display: flex;
          flex-direction: row;
          align-items: flex-end;
        }

        /* My own message in a DM: mirrored, in a bubble no wider than its text */
        .own .chatItem, .own #nameRow {
          flex-direction: row-reverse;
        }

        .own .topRow {
          flex-direction: row-reverse !important;
        }

        /* the bubble is tinted already */
        .own .green-veil {
          display: none;
        }

        .own .vine {
          border: none;
        }

        .own .vineColumn {
          display: none !important;
        }

        .own .topRow {
          margin-right: 70px;
        }

        .own .topRow #prevBeadName {
          flex-grow: 0;
        }

        .own #messageColumn {
          flex-grow: 0;
          max-width: 80%;
          padding: 3px 12px;
          margin: 1px 0px;
          box-sizing: border-box;
          border-radius: var(--vines-radius-l);
          background: var(--vines-surface-tint);
        }

        .own .chatDate {
          margin: 0px 10px 3px 0px;
        }

        .own #replyRow {
          justify-content: flex-end;
        }

        /* above the bubble, which reaches the edge where the bar would lie */
        .own #buttonsPop {
          top: -32px;
        }

        #innerChatItem {
          container-type: inline-size;
        }

        #avatarColumn {
          min-width: 48px;
        }

        .chatAvatar {
          margin: 2px 0px 0px 2px;
        }

        /* Narrow views (e.g. an asset embedded in a small panel): shrink the avatar */
        @container (max-width: 360px) {
          .chatItem {
            gap: 8px;
          }
          #avatarColumn {
            min-width: 32px;
          }
          /* keep the vine centered under the smaller avatar (5px margin + 32/2) */
          #bottomLeft, .topVine {
            width: 42px;
          }
          #avatarColumn .chatAvatar {
            width: 2rem;
            height: 2rem;
            min-width: 2rem;
            min-height: 2rem;
            font-size: var(--_ui5_avatar_fontsize_XS);
          }
        }

        .replyAvatar {
          margin: 0px -7px 0px -5px;
          transform: scale(0.6);
          outline: var(--vines-accent) solid 1px;
        }

        .chatDate {
          margin: 0px 0px 3px 10px;
          font-size: 12px;
          color: var(--vines-ink-muted);
        }

        .thread-link {
          cursor: pointer;
          padding-top: 7px;
          margin-left: 5px;
        }

        .linky {
          color: var(--vines-link);
        }

        .linky:hover {
          text-decoration: underline;
          cursor: pointer;
        }

        .no-meta {
          padding-left: 10px;
          left: 5px;
          font-size: 0px !important;
          color: var(--vines-ink-muted);
          padding-top: 1px;
        }

        .chatItem:hover .no-meta {
          font-size: 16px;
        }

        .pb-icon {
          margin-left: 12px;
          color: var(--vines-ink-muted);
          font-size: 0px;            
        }

        .always-visible {
            font-size: 16px;
        }

        .chatItem:hover .pb-icon {
          font-size: 16px;
        }
          
        .pb-icon:hover {
          cursor: pointer;
        }
          
      `,];
  }
}
