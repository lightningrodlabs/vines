import {css, html, LitElement, nothing, PropertyValues} from "lit";
import {customElement, property, state} from "lit/decorators.js";
import {
  ActionId,
  AgentIdMap,
  decodeHappJoinInfo,
  delay,
  DnaElement,
  DnaId,
  EntryId,
  HappBuildModeType,
  intoDhtId,
  NetworkInfoResponse,
} from "@ddd-qc/lit-happ";
import QRCode from 'qrcode'

/** Theme: bundled Inter + the soft paper tokens, applied at document level */
import "@fontsource-variable/inter";
import {setDefaultFontLoading} from "@ui5/webcomponents-base/dist/config/Fonts.js";
import {getTheme, setTheme} from "@ui5/webcomponents-base/dist/config/Theme.js";
import {attachBoot} from "@ui5/webcomponents-base/dist/Boot.js";
import applyTheme from "@ui5/webcomponents-base/dist/theming/applyTheme.js";
import {followHostTheme, installDocumentTheme, onVinesThemeChange, themeFilesElements} from "@vines/elements";
/** Registers the loaders of the other UI5 themes; each theme is fetched only when set.
 *  Not `Assets.js`, which also registers every UI5 language and CLDR set. */
import "@ui5/webcomponents-theming/dist/generated/json-imports/Themes.js";
import "@ui5/webcomponents/dist/generated/json-imports/Themes.js";
import "@ui5/webcomponents-fiori/dist/generated/json-imports/Themes.js";


/** @ui5/webcomponents-fiori */
import "@ui5/webcomponents-fiori/dist/NotificationListItem.js";
import "@ui5/webcomponents/dist/MenuSeparator.js";
/** @ui5/webcomponents */
import "@ui5/webcomponents/dist/Avatar.js"
import "@ui5/webcomponents/dist/AvatarGroup.js"
import "@ui5/webcomponents/dist/Tag.js";
import "@ui5/webcomponents/dist/BusyIndicator.js";
import "@ui5/webcomponents/dist/Button.js";
import "@ui5/webcomponents/dist/Card.js";
import "@ui5/webcomponents/dist/CardHeader.js";
import '@ui5/webcomponents/dist/CheckBox.js';
import "@ui5/webcomponents/dist/ListItemCustom.js";
import "@ui5/webcomponents/dist/Dialog.js";
import "@ui5/webcomponents/dist/Icon.js";
import "@ui5/webcomponents/dist/Label.js";
import "@ui5/webcomponents/dist/List.js";
import "@ui5/webcomponents/dist/Input.js";
import "@ui5/webcomponents/dist/Menu.js";
import "@ui5/webcomponents/dist/MenuItem.js";
import '@ui5/webcomponents/dist/MultiComboBox.js';
import '@ui5/webcomponents/dist/MultiComboBoxItem.js';
import "@ui5/webcomponents/dist/MultiInput.js";
import '@ui5/webcomponents/dist/features/InputSuggestions.js';
import "@ui5/webcomponents/dist/Option.js";
import "@ui5/webcomponents/dist/Panel.js";
import "@ui5/webcomponents/dist/Popover.js";
import "@ui5/webcomponents/dist/ProgressIndicator.js";
import "@ui5/webcomponents/dist/features/InputSuggestions.js";
import '@ui5/webcomponents/dist/RadioButton.js';
import "@ui5/webcomponents/dist/Select.js";
import "@ui5/webcomponents/dist/SegmentedButton.js";
import "@ui5/webcomponents/dist/SegmentedButtonItem.js";
import "@ui5/webcomponents/dist/ListItemStandard.js";
import "@ui5/webcomponents/dist/Switch.js";
import "@ui5/webcomponents/dist/SuggestionItem.js";
import "@ui5/webcomponents/dist/Toast.js";
import "@ui5/webcomponents/dist/Token.js"
import "@ui5/webcomponents/dist/Tree.js"
import "@ui5/webcomponents/dist/TreeItem.js";
import "@ui5/webcomponents/dist/TreeItemCustom.js";

import Dialog from "@ui5/webcomponents/dist/Dialog";
import Panel from "@ui5/webcomponents/dist/Panel";
import Popover from "@ui5/webcomponents/dist/Popover";
import Input from "@ui5/webcomponents/dist/Input";
import Menu from "@ui5/webcomponents/dist/Menu";
import Button from "@ui5/webcomponents/dist/Button";
import RadioButton from "@ui5/webcomponents/dist/RadioButton";
import SegmentedButtonItem from "@ui5/webcomponents/dist/SegmentedButtonItem";

/** @ui5/webcomponents-icons */
//import "@ui5/webcomponents-icons/dist/allIcons.js";
import "@ui5/webcomponents-icons/dist/action-settings.js"
import "@ui5/webcomponents-icons/dist/activate.js"
import "@ui5/webcomponents-icons/dist/action.js"
import "@ui5/webcomponents-icons/dist/accept.js"
import "@ui5/webcomponents-icons/dist/add.js"
import "@ui5/webcomponents-icons/dist/add-folder.js"
import "@ui5/webcomponents-icons/dist/add-favorite.js"
import "@ui5/webcomponents-icons/dist/alphabetical-order.js"
import "@ui5/webcomponents-icons/dist/attachment.js"
import "@ui5/webcomponents-icons/dist/attachment-text-file.js"
import "@ui5/webcomponents-icons/dist/attachment-photo.js"
import "@ui5/webcomponents-icons/dist/attachment-video.js"
import "@ui5/webcomponents-icons/dist/attachment-audio.js"
import "@ui5/webcomponents-icons/dist/attachment-zip-file.js"
import "@ui5/webcomponents-icons/dist/arrow-bottom.js"
import "@ui5/webcomponents-icons/dist/bell.js"
import "@ui5/webcomponents-icons/dist/bookmark.js"
import "@ui5/webcomponents-icons/dist/copy.js"
import "@ui5/webcomponents-icons/dist/chain-link.js"
import "@ui5/webcomponents-icons/dist/close-command-field.js"
import "@ui5/webcomponents-icons/dist/cloud.js"
import "@ui5/webcomponents-icons/dist/collapse-all.js"
import "@ui5/webcomponents-icons/dist/comment.js"
import "@ui5/webcomponents-icons/dist/customer.js"
import "@ui5/webcomponents-icons/dist/document.js"
import "@ui5/webcomponents-icons/dist/document-text.js"
import "@ui5/webcomponents-icons/dist/download-from-cloud.js"
import "@ui5/webcomponents-icons/dist/decline.js"
import "@ui5/webcomponents-icons/dist/delete.js"
import "@ui5/webcomponents-icons/dist/developer-settings.js"
import "@ui5/webcomponents-icons/dist/discussion.js"
import "@ui5/webcomponents-icons/dist/documents.js"
import "@ui5/webcomponents-icons/dist/dropdown.js"
import "@ui5/webcomponents-icons/dist/download.js"
import "@ui5/webcomponents-icons/dist/edit.js"
import "@ui5/webcomponents-icons/dist/electrocardiogram.js"
import "@ui5/webcomponents-icons/dist/email.js"
import "@ui5/webcomponents-icons/dist/error.js"
import "@ui5/webcomponents-icons/dist/expand-all.js"
import "@ui5/webcomponents-icons/dist/feedback.js"
import "@ui5/webcomponents-icons/dist/favorite.js"
import "@ui5/webcomponents-icons/dist/favorite-list.js"
import "@ui5/webcomponents-icons/dist/flag.js"
import "@ui5/webcomponents-icons/dist/group.js"
import "@ui5/webcomponents-icons/dist/home.js"
import "@ui5/webcomponents-icons/dist/hide.js"
import "@ui5/webcomponents-icons/dist/history.js"
import "@ui5/webcomponents-icons/dist/inbox.js"
import "@ui5/webcomponents-icons/dist/information.js"
import "@ui5/webcomponents-icons/dist/journey-arrive.js"
import "@ui5/webcomponents-icons/dist/journey-depart.js"
import "@ui5/webcomponents-icons/dist/less.js"
import "@ui5/webcomponents-icons/dist/list.js"
import "@ui5/webcomponents-icons/dist/menu2.js"
import "@ui5/webcomponents-icons/dist/move.js"
import "@ui5/webcomponents-icons/dist/microphone.js"
import "@ui5/webcomponents-icons/dist/message-success.js"
import "@ui5/webcomponents-icons/dist/marketing-campaign.js"
import "@ui5/webcomponents-icons/dist/navigation-down-arrow.js"
import "@ui5/webcomponents-icons/dist/nav-back.js"
import "@ui5/webcomponents-icons/dist/number-sign.js"
import "@ui5/webcomponents-icons/dist/open-command-field.js"
import "@ui5/webcomponents-icons/dist/org-chart.js"
import "@ui5/webcomponents-icons/dist/open-folder.js"
import "@ui5/webcomponents-icons/dist/overflow.js"
import "@ui5/webcomponents-icons/dist/paper-plane.js"
import "@ui5/webcomponents-icons/dist/person-placeholder.js"
import "@ui5/webcomponents-icons/dist/picture.js"
import "@ui5/webcomponents-icons/dist/process.js"
import "@ui5/webcomponents-icons/dist/product.js"
import "@ui5/webcomponents-icons/dist/pdf-attachment.js"
import "@ui5/webcomponents-icons/dist/pull-down.js"
import "@ui5/webcomponents-icons/dist/qr-code.js"
import "@ui5/webcomponents-icons/dist/receipt.js"
import "@ui5/webcomponents-icons/dist/response.js"
import "@ui5/webcomponents-icons/dist/record.js"
import "@ui5/webcomponents-icons/dist/save.js"
import "@ui5/webcomponents-icons/dist/search.js"
import "@ui5/webcomponents-icons/dist/sort.js"
import "@ui5/webcomponents-icons/dist/slim-arrow-left.js"
import "@ui5/webcomponents-icons/dist/slim-arrow-right.js"
import "@ui5/webcomponents-icons/dist/share.js"
import "@ui5/webcomponents-icons/dist/share-2.js"
import "@ui5/webcomponents-icons/dist/sys-add.js"
import "@ui5/webcomponents-icons/dist/sys-enter.js"
import "@ui5/webcomponents-icons/dist/sys-enter-2.js"
import "@ui5/webcomponents-icons/dist/show.js"
import "@ui5/webcomponents-icons/dist/stop.js"
import "@ui5/webcomponents-icons/dist/synchronize.js"
import "@ui5/webcomponents-icons/dist/time-account.js"
import "@ui5/webcomponents-icons/dist/thing-type.js"
import "@ui5/webcomponents-icons/dist/delete.js"
import "@ui5/webcomponents-icons/dist/user-edit.js"
import "@ui5/webcomponents-icons/dist/upload-to-cloud.js"
import "@ui5/webcomponents-icons/dist/unfavorite.js"
import "@ui5/webcomponents-icons/dist/validate.js"
import "@ui5/webcomponents-icons/dist/warning.js"
import "@ui5/webcomponents-icons/dist/workflow-tasks.js"

/**  */
import {AgentId, HappJoinInfo, LinkableId, MyDictionary} from "@ddd-qc/cell-proxy";

import '@vaadin/grid/theme/lumo/vaadin-grid.js';
import '@vaadin/grid/theme/lumo/vaadin-grid-selection-column.js';

import '@shoelace-style/shoelace/dist/themes/light.css';
import {setBasePath} from '@shoelace-style/shoelace/dist/utilities/base-path.js';
import "@shoelace-style/shoelace/dist/components/dialog/dialog.js";
import "@shoelace-style/shoelace/dist/components/button/button.js";
import "@shoelace-style/shoelace/dist/components/icon/icon.js";
import "@shoelace-style/shoelace/dist/components/icon-button/icon-button.js";

import 'css-doodle';

import {SlDialog} from "@shoelace-style/shoelace";
import ValueState from "@ui5/webcomponents-base/dist/types/ValueState.js";

import {
  AnyBeadMat,
  Bead,
  beadJumpEvent,
  catchThrottled,
  CommentRequest,
  composeNotificationTitle,
  ConfirmDialog,
  defaultLimitations,
  defaultModeration,
  downloadFilesAsZip,
  EditTopicRequest,
  ExportFilesDialog,
  FavoritesEvent,
  favoritesJumpEvent,
  filesContext,
  filesJumpEvent,
  getThisAppletId,
  HideEvent,
  ICollapsable,
  ImportConfirmed,
  ImportData,
  ImportSummaryDialog,
  InputBar,
  JumpEvent,
  latestThreadName,
  loadImportFile,
  loadImportZipFile,
  MainViewType,
  markdownItMentions,
  md,
  multiJumpEvent,
  NewDmRequest,
  GroupThread,
  selectGroupEvent,
  networkCallerContext,
  networkStatsContext,
  NetworkStatsSource,
  NotifiableEvent,
  NotifySetting,
  onlineLoadedContext,
  parseSearchInput,
  ParticipationProtocol,
  ProfilePanel,
  renderAvatar,
  RulesEdit,
  RulesView,
  sharedStyles,
  ShowProfileEvent,
  ShowRulesEvent,
  simplifyMimeType,
  SpecialSubjectType,
  Subject,
  THIS_APPLET_ID,
  Thread,
  threadJumpEvent,
  ThreadsDnaPerspective,
  ThreadsDvm,
  ThreadsEntryType,
  ThreadsPerspective,
  toasty,
  unimportedProfiles,
  ViewEmbedDialog,
  ViewEmbedEvent,
  VinesInputEvent,
  weaveUrlToWal,
  weClientContext,
  ExportSummaryDialog,
} from "@vines/elements";

import {intoHrl, WeServicesEx, wrapPathInSvg} from "@ddd-qc/we-utils";

import {FrameNotification, Hrl, PeerStatusUpdate, WAL} from "@theweave/api";
import {consume} from "@lit/context";

import {Profile as ProfileMat} from "@ddd-qc/profiles-dvm";
import {FileTableItem} from "@ddd-qc/files/dist/elements/file-table";
// @ts-ignore
import {FileButton} from "@ddd-qc/files/dist/elements/file-button";
import {FilesDvm, FilesDvmPerspective, FileView, isFileValid, splitFile, SplitObject} from "@ddd-qc/files";
//import {StoreDialog} from "@ddd-qc/files/dist/elements/store-dialog";
import {HAPP_BUILD_MODE} from "@ddd-qc/lit-happ/dist/globals";
import {msg, str} from "@lit/localize";
import {getLocale, setLocale} from "./localization";
import {mdiInformationOutline} from "@mdi/js";
import {AgentPubKeyB64, HoloHashB64, HoloHashType, Timestamp} from "@holochain/client";
import {NetworkCaller} from "@ddd-qc/lit-happ/dist/NetworkCaller";
import {GetStrategy} from "@holochain-open-dev/core-types";
import {APP_VERSION} from "./generated/version";
import {APK_LINK, happShareCodeContext, isMobile} from "./globals";
import {ImportFilesData} from "@vines/elements/src/features/migration/import-utils";
/** Runtime imports go through the package index: vite aliases "@vines/elements" to
 *  webcomponents/src, so the "@vines/elements/src/..." form only works for types. */
import {
  acceptDmDeliveries,
  commitFileCopy,
  commitPrivateFileForDm,
  FileAlreadyPublicError,
  findLocalCopies,
  resumeDmDeliveries,
  sendPrivateCopyForDm,
} from "@vines/elements";

setBasePath('/shoelace-assets');
setDefaultFontLoading(false);
setTheme("sap_horizon");
installDocumentTheme();
themeFilesElements();
/** The UI5 parameters that the theme does not map come from Horizon's own light or dark set */
onVinesThemeChange(({scheme}) => setTheme(scheme == "dark"? "sap_horizon_dark" : "sap_horizon"));
followHostTheme();
/** UI5 reads its theme once while it starts. A setTheme() after that read and before the end of
 *  the start is stored but not applied, so apply the current one when the start is done. */
attachBoot(() => applyTheme(getTheme()));

// HACK: For some reason hc-sandbox gives the dna name as the cell name instead of the role name...
const FILES_CELL_NAME = HAPP_BUILD_MODE == HappBuildModeType.Debug? 'dFiles' : 'rFiles';
console.log("<vines-page> FILES_CELL_NAME", FILES_CELL_NAME);


/**
 * @element
 */
@customElement("vines-page")
export class VinesPage extends DnaElement<ThreadsDnaPerspective, ThreadsDvm> {

  constructor() {
    super(ThreadsDvm.DEFAULT_BASE_ROLE_NAME);
    window.addEventListener('beforeunload', async (_e: any) => {
      if (!this.weServices) {
        this.onBeforeUnload();
      }
    });
  }


  /** -- Properties -- */

  @property({type: Boolean}) progenitor?: boolean;

  /** The instance was created stewarded: only stewards change its structure */
  @property({type: Boolean}) stewarded?: boolean;
  /** This agent may create categories and channels and move channels (always true when not stewarded) */
  @property({type: Boolean}) steward?: boolean;

  /** Structure controls show for everyone unless the instance is stewarded and this agent is not a steward */
  get canEditStructure(): boolean {
    return !this.stewarded || !!this.steward;
  }

  @consume({context: filesContext, subscribe: true})
  _filesDvm!: FilesDvm;

  @consume({context: networkCallerContext, subscribe: true})
  @property() networkCaller!: NetworkCaller;

  /** Transport stats, from Moss when running in it. See network-stats-source.ts. */
  @consume({context: networkStatsContext, subscribe: true})
  @property() statsSource?: NetworkStatsSource;

  @consume({context: happShareCodeContext, subscribe: true})
  @property() happShareCodes!: [string, string | null, string][];

  @consume({context: weClientContext, subscribe: true})
  weServices!: WeServicesEx;

  @consume({context: onlineLoadedContext, subscribe: true})
  onlineLoaded!: boolean;

  /** Observed perspective from zvm */
  @property({type: Object, attribute: false, hasChanged: (_v, _old) => true})
  threadsPerspective!: ThreadsPerspective;

  @property() multi: boolean = false;

  @property() wal?: WAL;


  /** -- Private state -- */

  /** Left & Lister */
  @state() private _canShowLeft = true;
  /** Side panel widths, remembered across sessions */
  @state() private _leftWidth: number = Number(localStorage.getItem("vinesLeftWidth")) || 300;
  @state() private _commentWidth: number = Number(localStorage.getItem("vinesCommentWidth")) || 350;
  @state() private _listerToShow: string | null = "topics-option";
  @state() private _collapseAll: boolean = false;
  @state() private _topicOrderType: string = "custom";
  @state() private _canViewArchivedSubjects = false;
  @state() private _selectedAgent: AgentId | undefined = undefined; // for cross-view only since we don't know which thread from which tool to use
  @state() private _createTopicHash: ActionId | undefined = undefined;
  /** Set while the create-category dialog is standing in for "create a channel". */
  private _createChannelAfterTopic: boolean = false;

  /** Right panels */
  @state() private _canShowComments = false;
  @state() private _canShowSearchResults = false;
  @state() private _canShowDebug = false;

  /** Main */
  @state() private _waitingForBeadCommit: Bead | undefined = undefined;
  @state() private _mainView: MainViewType | undefined = undefined;
  /** Unified view: the names that the selected person has in the groups */
  @state() private _personNames?: string;
  @state() private _replyToAh: ActionId | undefined = undefined;
  /** Unified view: the message box of a channel is closed at first, so that nobody writes to a group by accident */
  @state() private _isReplyOpen: boolean = false;
  /** Unified view: ids of the groups that are not shown */
  @state() private _hiddenGroups: Set<string> = new Set(JSON.parse(localStorage.getItem("vinesHiddenGroups") ?? "[]"));
  @state() private _selectedThreadHash: ActionId | undefined = undefined;
  @state() private _selectedBeadAh: ActionId | undefined = undefined;
  @state() private _currentCommentRequest: CommentRequest | undefined = undefined;
  @state() private _selectedCommentThreadHash: LinkableId | undefined = undefined
  private _selectedCommentThreadSubjectName: string = '';


  private _threadStack: ActionId[] = [];

  // @ts-ignore
  private _isDmListVisible: boolean = true;

  private _dmListObs = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      this._isDmListVisible = entry.isIntersecting;
      const dmSign = this.shadowRoot!.getElementById("dmSign") as HTMLElement;
      console.log("IntersectionObserver()", !!dmSign)
      if (dmSign) {
        dmSign.style.display = this._isDmListVisible? "none" : "flex";
      }
      // if (entry.isIntersecting) {
      //   console.log('The div is visible');
      // } else {
      //   console.log('The div is not visible');
      // }
    });
  }, {
    root: null,
    rootMargin: '0px',
    threshold: 0.05
  });


  /** File upload */
  @state() private _splitObj: SplitObject | undefined = undefined;

  /** Set by the files DVM subscription; a change means a delivery signal arrived. The
   *  subscription assigns the same object every time, so the change check must not compare. */
  @property({type: Object, attribute: false, hasChanged: (_v, _old) => true})
  filesPerspective?: FilesDvmPerspective;
  private _dmAcceptInFlight = new Set<HoloHashB64>();
  private _dmRetryAt = new Map<HoloHashB64, number>();
  @state() _uploadingFile: boolean = false;


  /** Notifications */
  private _lastKnownNotificationIndex = 0;


  /** -- Getters -- */

  get createTopicDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("create-topic-dialog") as Dialog;
  }

  get editChannelDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("edit-channel-dialog") as Dialog;
  }

  get editTopicDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("edit-topic-dialog") as Dialog;
  }

  get createThreadDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("create-thread-dialog") as Dialog;
  }

  get confirmThreadDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("confirm-thread-dialog") as Dialog;
  }

  get profileDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("profile-dialog") as Dialog;
  }

  get waitDialogElem(): Dialog {
    return this.shadowRoot!.getElementById("wait-dialog") as Dialog;
  }

  get importDialogElem(): Dialog {
      return this.shadowRoot!.getElementById("import-dialog") as Dialog;
  }

  get exportDialogElem(): ExportSummaryDialog {
    return this.shadowRoot!.getElementById("export-dialog") as ExportSummaryDialog;
  }

  get exportFilesDialogElem(): ExportFilesDialog {
    return this.shadowRoot!.getElementById("export-files-dialog") as ExportFilesDialog;
  }


  /** -- Methods -- */


  /** */
  async onBeforeUnload() {
    console.warn("<vines-page>.onBeforeUnload()");
    await this._dvm.setLocation(null);
  }

  /** Handle 'jump' event */
  override connectedCallback() {
    super.connectedCallback();
    /** Moss shows this view again */
    window.addEventListener('resize', this.markSelectedSeen);
    // @ts-ignore
    this.addEventListener('popstate', this.onPopState);
    // @ts-ignore
    this.addEventListener('jump', this.onJump);
    // @ts-ignore
    this.addEventListener('show-rules', this.onShowRules);
    // @ts-ignore
    this.addEventListener('show-profile', this.onShowProfile);
    this.addEventListener('edit-profile', this.onEditProfile);
    // @ts-ignore
    this.addEventListener('archive', this.onArchive);
    // @ts-ignore
    this.addEventListener('view-embed', this.onViewEmbed);
    // @ts-ignore
    this.addEventListener('favorites', this.onFavorites);
    // @ts-ignore
    this.addEventListener('view-file', this.onViewFile);
    // @ts-ignore
    // Event from Files webcomponents
    this.addEventListener('view', this.onViewFile);
    // @ts-ignore
    this.addEventListener('mouseup', this.handleMouse);
    // @ts-ignore
    this.addEventListener('copy', this.onCopy); // For debugging
    // @ts-ignore
    this.addEventListener('loop-network-info', this.onLoopNetworkInfo);
    // @ts-ignore
    this.addEventListener('vines-input-commit', this.onInputCommit);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    window.removeEventListener('resize', this.markSelectedSeen);
    clearTimeout(this._markSeenTimer);
    this._filesDvm?.unsubscribe(this);
    // @ts-ignore
    this.removeEventListener('popstate', this.onPopState);
    // @ts-ignore
    this.removeEventListener('jump', this.onJump);
    this.removeEventListener('edit-profile', this.onEditProfile);
    // @ts-ignore
    this.removeEventListener('show-profile', this.onShowProfile);
    // @ts-ignore
    this.removeEventListener('show-rules', this.onShowRules);
    // @ts-ignore
    this.removeEventListener('archive', this.onArchive);
    // @ts-ignore
    this.removeEventListener('view-embed', this.onViewEmbed);
    // @ts-ignore
    this.removeEventListener('favorites', this.onFavorites);
    // @ts-ignore
    this.removeEventListener('view-file', this.onViewFile);
    // @ts-ignore
    this.removeEventListener('view', this.onViewFile);
    // @ts-ignore
    this.removeEventListener('mouseup', this.handleMouse);
    // @ts-ignore
    this.removeEventListener('copy', this.onCopy);
    // @ts-ignore
    this.removeEventListener('loop-network-info', this.onLoopNetworkInfo);
    this._liveNetworkViews.clear();
    if (this._livePoll !== undefined) {
      clearInterval(this._livePoll);
      this._livePoll = undefined;
    }
    // @ts-ignore
    this.removeEventListener('vines-input-commit', this.onInputCommit);
  }


  /** Which of vines' own views want live network data right now.
   *
   *  Stats come from Moss when it sends them, but Moss only does that while its
   *  own debugging panel is open. So while a view here is open and nothing has
   *  arrived for a few seconds, vines asks for stats itself; the moment Moss (or
   *  the NetworkCaller loop outside Moss) is feeding the source, it stops. Gossip
   *  and fetch metrics are never provided by Moss, so inside Moss they are asked
   *  for while the health panel is open. Nothing polls while no view is open. */
  private _liveNetworkViews: Set<"health" | "peers"> = new Set();
  private _livePoll: number | undefined = undefined;
  private _livePollRunning: boolean = false;

  private openLiveNetworkView(view: "health" | "peers") {
    this._liveNetworkViews.add(view);
    if (this._livePoll !== undefined) {
      return;
    }
    const tick = async () => {
      if (this._livePollRunning || !this.networkCaller) {
        return;
      }
      this._livePollRunning = true;
      try {
        if (this.statsSource && !this.statsSource.isFresh(3000)) {
          this.statsSource.add(await this.networkCaller.callNetworkStats());
        }
        if (this._liveNetworkViews.has("health") && this.statsSource?.fromMoss) {
          await this.networkCaller.callNetworkMetrics();
          (this.shadowRoot!.getElementById("nhp") as LitElement | null)?.requestUpdate();
        }
      } catch (e: any) {
        console.warn("Live network poll failed", e);
      } finally {
        this._livePollRunning = false;
      }
    };
    /*await*/ tick();
    this._livePoll = window.setInterval(tick, 2000);
  }

  /** */
  private closeLiveNetworkView(view: "health" | "peers") {
    this._liveNetworkViews.delete(view);
    if (this._liveNetworkViews.size == 0 && this._livePoll !== undefined) {
      clearInterval(this._livePoll);
      this._livePoll = undefined;
    }
  }


  /** */
  onLoopNetworkInfo(_e: any) {
    console.debug("<vines-page> onLoopNetworkInfo()")
    if (!this.networkCaller?.isLooping()) {
      console.debug("<vines-page> Start loop")
      this.networkCaller?.startCallLoop(2000);
    } else {
      this.networkCaller?.stopCallLoop();
    }
  }


  /** */
  async onInputCommit(e: CustomEvent<VinesInputEvent>) {
    console.log("<vines-page> onInputCommit()", e.detail);
    let ppAh = e.detail.ppAh;
    /** In the unified view the current group can change before this is done */
    const dvm = this._dvm;
    const filesDvm = this._filesDvm;
    /** The message box of this conversation, to give back what could not be sent */
    const sameInputBar = () => this._dvm === dvm && this._selectedThreadHash?.equals(e.detail.ppAh)
      ? this.shadowRoot!.getElementById("input-bar") as InputBar : null;
    /** Determine replyToAh */
    let replyToAh = this._replyToAh;
    if (!this._selectedThreadHash || this._selectedThreadHash != ppAh) {
      replyToAh = undefined;
    }
    /** The placeholder has to be built with the same prevBead the message will
     *  be published with. publishMessage()'s 5th argument IS the bead's
     *  prevBeadAh, so on a reply the committed bead points at the message being
     *  replied to, not at the end of the thread. Built without it, the
     *  placeholder never matches what arrives and the "sending" dots never stop. */
    /** Only when there is something to publish. Set for an empty commit, this
     *  waited for a message that never came and hid the input until a reload.
     *  It is cleared when the publish returns; the render-time check below
     *  only ends the wait early if the bead shows up first. */
    if (e.detail.text || e.detail.wal) {
      this._waitingForBeadCommit = await dvm.threadsZvm.createNextBead(ppAh, replyToAh);
    }
    /** DM */
    if (e.detail.agent) {
      console.debug("onInputCommit() is DM");
      try {
          await dvm.publishDm(e.detail.agent, ThreadsEntryType.TextBead, e.detail.text!, undefined, this.weServices);
      } catch(e:any) {
          toasty(msg("Publish DM failed: ") + e.failure);
      } finally {
          this._waitingForBeadCommit = undefined;
      }
      return;
    }
    this._selectedBeadAh = undefined;
    this._replyToAh = undefined;
    /** The message lands at the bottom of the thread, so follow it there even if
     *  the reader had scrolled up into history. */
    const chatView = this.shadowRoot!.getElementById("chat-view") as any;
    if (chatView && chatView.jumpToNewest) {
      chatView.jumpToNewest();
    }
    /** Cleanup */
    /* Create Text Message */
    if (e.detail.text) {
      if (this._currentCommentRequest) {
        ppAh = await this.publishCommentThread(this._currentCommentRequest);
        this._currentCommentRequest = undefined;
      }
      if (!ppAh) {
        console.error("No thread selected");
        this._waitingForBeadCommit = undefined;
        return;
      }
      try {
        await dvm.publishMessage(ThreadsEntryType.TextBead, e.detail.text, ppAh, undefined, replyToAh, this.weServices);
      } catch(error:any) {
        toasty(msg("Publish Message failed: ") + error.failure);
        const inputBar = sameInputBar();
        if (inputBar) {
          inputBar.setValue(e.detail.text);
        }
        console.warn(e);
      } finally {
        this._waitingForBeadCommit = undefined;
      }
    }
    /* Create Wal Message */
    if (e.detail.wal) {
      //const entryInfo = await this.weServices.entryInfo(maybeHrl.hrl);
      try {
        // TODO: make sure hrl is an entryHash
        await dvm.publishMessage(ThreadsEntryType.AnyBead, e.detail.wal, ppAh, undefined, replyToAh, this.weServices);
      } catch(error:any) {
        toasty(msg("Publish Message failed: ") + error.failure);
        console.warn(error);
        const inputBar = sameInputBar();
        if (inputBar) {
          inputBar.setWal(e.detail.wal);
        }
      } finally {
        this._waitingForBeadCommit = undefined;
      }
    }
    /* Create File Message */
    if (e.detail.file) {
      console.log("<vines-page>.onCreateFileMessage()", e.detail.file.name, e.detail.file, filesDvm);
      this._uploadingFile = true;
      this.requestUpdate();
      splitFile(e.detail.file, filesDvm.dnaProperties.maxChunkSize).then(async (obj) => {
        this._splitObj = obj;
        /** A DM file must not be published to the group */
        const otherAgent = dvm.threadsZvm.isThreadDm(ppAh);
        if (otherAgent) {
          /*await*/ this.sendPrivateFileMessage(e.detail.file!, obj, otherAgent, ppAh, replyToAh);
          return;
        }
        const restoreFile = () => {
          this._waitingForBeadCommit = undefined;
          const inputBar = sameInputBar();
          if (inputBar && e.detail.file) {
            inputBar.setFile(e.detail.file!);
          }
          this._splitObj = undefined;
          this._uploadingFile = false;
        };
        const publishFileBead = async (eh: EntryId) => {
          console.debug("<vines-page> publishFileBead", eh);
          const type = simplifyMimeType(e.detail.file!.type);
          try {
            await dvm.publishMessage(
              ThreadsEntryType.EntryBead,
              { eh, size: e.detail.file!.size, type },
              ppAh,
              undefined,
              replyToAh,
              this.weServices,
            );
          } catch(error:any) {
            toasty(msg("Publish Message failed: ") + error.failure);
            console.warn("Publish Message failed:", error);
            restoreFile();
            return;
          }
          this._splitObj = undefined;
          this._uploadingFile = false;
        };
        /** The chain holds a file's bytes once by default (see dm-files.ts): reuse a public
         *  copy; a private one, sent in a DM, is only duplicated with consent. */
        const copies = findLocalCopies(filesDvm.deliveryZvm.perspective, obj.dataHash);
        if (copies.publicEh) {
          await publishFileBead(copies.publicEh);
          return;
        }
        if (copies.privateEh) {
          const consented = await this.askFileCopyConsent(
            msg("This file was sent privately in a direct message. Sharing it with the group keeps a second copy of it on your chain."));
          if (!consented) {
            restoreFile();
            return;
          }
          try {
            const eh = await commitFileCopy(filesDvm, e.detail.file!, obj, false);
            await publishFileBead(eh);
          } catch (error: any) {
            toasty(msg("Failed to load file"));
            console.warn("commitFileCopy() failed:", error);
            restoreFile();
          }
          return;
        }
        const succeeded = filesDvm.startPublishFile(e.detail.file!, obj, [], dvm.profilesZvm.perspective.agents, publishFileBead);
        if (!succeeded) {
          toasty(msg("Failed to load file"));
          restoreFile();
        }
      });
      //console.log("<vines-page>.onCreateFileMessage() requestUpdate()");
    }
  }


  /** */
  handleMouse(event: any) {
    // Handle the back/forward button press
    //console.log('handleMouse()', event);
    if (event.button === 4 || event.button === 5) {
      event.preventDefault();
      if (event.button === 4) { // back button
        console.log('Back button pressed - implement custom behavior');
        this.goBack();
      } else {
        // go forward
        // FIXME
      }
    }
  }


  /** */
  private _debugThreadAh?: ActionId;

  async onCopy(e: CustomEvent<Hrl>) {
    if (!e.detail) {
      console.warn("Invalid copy event");
      return;
    }
    const hrl: Hrl = e.detail;
    const dhtId = intoDhtId(hrl[1]);
    console.debug("HRL", new DnaId(hrl[0]).b64, dhtId.b64);
    //this._canShowDebug = true;
    //this._debugThreadAh = threadAh;
  }

  /** */
  getDeepestElemAt(x: number, y: number): HTMLElement {
    const elem = this.shadowRoot!.elementFromPoint(x, y) as HTMLElement;
    let shadow: HTMLElement = elem;
    let shadower: HTMLElement | undefined = undefined;
    do {
      shadower = undefined;
      if (shadow.shadowRoot) {
        shadower = shadow.shadowRoot!.elementFromPoint(x, y) as HTMLElement;
      }
      if (shadower) {
        shadow = shadower;
      }
    } while (shadower);
    return shadow;
  }


  /** In dvmUpdated() this._dvm is not already set! */
  protected override async dvmUpdated(newDvm: ThreadsDvm, oldDvm?: ThreadsDvm): Promise<void> {
    //console.log("<vines-page>.dvmUpdated()", this.hash, newDvm.cell.address.dnaId.b64);
    /* Subscribe to ThreadsZvm */
    if (oldDvm) {
      oldDvm.threadsZvm.unsubscribe(this);
    }
    newDvm.threadsZvm.subscribe(this, 'threadsPerspective');
    /** The unified view changed group: what is already there is not news */
    if (oldDvm) {
      this._lastKnownNotificationIndex = newDvm.perspective.signaledNotifications.length;
      return;
    }
    md.use(markdownItMentions, {
          getValidNames: () => {
              const profiles: [ActionId, ProfileMat][] = unimportedProfiles((this._dvm ?? newDvm).profilesZvm);
              const names: string[] = profiles.map(([_actionId, profile]) => profile.nickname);
              names.push("all");
              //console.log("markdownIt getValidNames()", names);
              return names;
          },
          getAgentKey: (name:string): AgentPubKeyB64 => {
              const agents = (this._dvm ?? newDvm).profilesZvm.perspective.agentByName[name];
              if (!agents || agents.length == 0) {
                  return this.cell.address.agentId.b64;
              }
              return agents[0]!.b64;
          }
      });
  }


  /** */
  async onViewFile(e: CustomEvent<EntryId>) {
    const dialog = this.shadowRoot!.getElementById("view-file-dialog") as SlDialog;
    const fileView = this.shadowRoot!.getElementById("file-viewer") as FileView;
    console.log("onViewFile() FileDvm list:", this._filesDvm.zomeNames.join(", "))
    fileView.hash = e.detail;
    dialog.open = true;
  }

  /** */
  async onViewEmbed(e: CustomEvent<ViewEmbedEvent>) {
    const dialog = this.shadowRoot!.getElementById("view-embed") as ViewEmbedDialog;
    dialog.open(e.detail.blobUrl, e.detail.mime, e.detail.name);
  }


  private _abortConfirmController = new AbortController();

  /** */
  async onArchive(e: CustomEvent<HideEvent>) {
    const threadsZvms = e.detail.threadsZvms ?? [this._dvm.threadsZvm];
    const verb = e.detail.hide? msg("Hide") : msg("Unhide");
    const dialog = this.shadowRoot!.getElementById("confirm-hide-topic") as ConfirmDialog;
    this._abortConfirmController.abort();
    this._abortConfirmController = new AbortController();
    /** DM */
    if (e.detail.address.hashType == HoloHashType.Agent) {
      const agentId = new AgentId(e.detail.address.b64)
      dialog.title = verb + " " + msg("DM channel") + "?";
      this.addEventListener('confirmed', async (_f) => {
        if (e.detail.hide) {
          await Promise.all(threadsZvms.map((zvm) => zvm.hideDmThread(agentId)));
          toasty(msg(`DM channel hidden`));
        } else {
          await Promise.all(threadsZvms.map((zvm) => zvm.unhideDmThread(agentId)));
          toasty(msg("DM channel unhidden"));
        }
      }, { signal: this._abortConfirmController.signal });
      dialog.open();
      return;
    }
    /** Topic or Channel */
    const dhtId = intoDhtId(e.detail.address.b64);
    const type = e.detail.type == "Topic"? msg("Category") : msg("Channel");
    dialog.title = `${verb} ${type}?`;
    this.addEventListener('confirmed', async (_f) => {
      if (e.detail.hide) {
        await this._dvm.threadsZvm.hideSubject(dhtId);
        toasty(`${type} ${msg("hidden")}`);
      } else {
        await this._dvm.threadsZvm.unhideSubject(dhtId);
        toasty(`${type} ${msg("unhidden")}`);
      }
    }, { signal: this._abortConfirmController.signal });
    dialog.open();
  }


  /** */
  onShowRules(e: CustomEvent<ShowRulesEvent>) {
    console.log("onShowRules()", e.detail)
    const elem = this.getDeepestElemAt(e.detail.x, e.detail.y);
    //console.log("onShowProfile() elem", elem)
    const popover = this.shadowRoot!.getElementById("rulesPop") as Popover;
    const sub = this.shadowRoot!.getElementById("rulesPanel") as RulesView;
    const thread = this._dvm.threadsZvm.perspective.threads.get(e.detail.ppAh);
    if (thread) {
      sub.limitations = thread.pp.limitations;
      sub.moderation = thread.pp.moderation;
      sub.requestUpdate();
      popover.opener = elem; popover.open = true;
    }
  }


  /** */
  onShowProfile(e: CustomEvent<ShowProfileEvent>) {
    console.log("onShowProfile()", e.detail)
    const elem = this.getDeepestElemAt(e.detail.x, e.detail.y);
    //console.log("onShowProfile() elem", elem)
    const popover = this.shadowRoot!.getElementById("profilePop") as Popover;
    const sub = this.shadowRoot!.getElementById("profilePanel") as ProfilePanel;
    sub.hash = e.detail.agentId;
    sub.requestUpdate();
    popover.opener = elem; popover.open = true;
  }


  /** */
  onEditProfile(_e: any) {
    /*await*/ this.profileDialogElem.open = true;
  }


  /** -- Update -- */

  // /** DEBUG */
  // protected override async willUpdate(changedProperties: PropertyValues<this>) {
  //  super.willUpdate(changedProperties);
  //   console.log("<vines-page>.willUpdate()", changedProperties);
  // }


  /** -- Methods -- */

  /** */
  private validateTitle(inputId: string, prev?: string): string | undefined {
    const input = this.shadowRoot!.getElementById(inputId) as Input;
    const name = input.value.trim();
    let childDivs = input.querySelectorAll('div');
    console.debug("validateTitle()", inputId);
    /** Must be different from previous */
    if (prev && prev == name) {
      input.valueState = ValueState.Negative;
      childDivs[0]!.innerText = msg("Must be different from current title");
      return;
    }
    /** Must be at least 3 chars for link anchors */
    const minLimit = Math.max(3, this._dvm.dnaProperties.minTopicNameLength);
    if (name.length < minLimit) {
      input.valueState = ValueState.Negative;
      /** Works even though Lit throws an error when inputing a valid title afterwords */
      childDivs[0]!.innerText = msg(str`Minimum ${minLimit} characters`);
      return;
    }
    if (name.length > this._dvm.dnaProperties.maxTopicNameLength) {
      input.valueState = ValueState.Negative;
      childDivs[0]!.innerText = msg(str`Maximum ${this._dvm.dnaProperties.maxTopicNameLength} characters`);
      return;
    }
    const regex = new RegExp(`^["a-zA-Z0-9-_ "]+$`);
    const isValid = regex.test(name);
    if (!isValid) {
      input.valueState = ValueState.Negative;
      childDivs[0]!.innerText = msg("Invalid characters");
      return;
    }
    //console.log("validateTopic() success", childDivs);
    input.valueState = ValueState.None;
    input.value = "";
    return name;
  }


  /** */
  async onCreateTopic(_e: any) {
    const title = this.validateTitle("topicTitleInput");
    if (!title) {
      return;
    }
    const topicAh = await this._dvm.threadsZvm.publishSemanticTopic(title);
    this.createTopicDialogElem.open = false;
    /** Started from the first-run panel: carry on into the channel itself,
     *  otherwise the installer is left with a category and no way of knowing a
     *  channel is the next step. */
    if (this._createChannelAfterTopic) {
      this._createChannelAfterTopic = false;
      this._createTopicHash = topicAh;
      /*await*/ this.createThreadDialogElem.open = true;
    }
  }


  /** */
  async onEditTopic(_e: any) {
    const topicHash = this.editTopicDialogElem.getAttribute('TopicHash');
    if (!topicHash) {
      throw Promise.reject("Missing TopicHash attribute");
    }
    const current = this._dvm.threadsZvm.perspective.semanticTopics.get(new ActionId(topicHash))![0];
    const title = this.validateTitle("editTopicTitleInput", current);
    if (!title) {
      return;
    }
    await this._dvm.threadsZvm.editSemanticTopic(new ActionId(topicHash), title);
    this.editTopicDialogElem.open = false;
  }


  /** */
  async onEditChannel(_e: any) {
    const hash = this.editChannelDialogElem.getAttribute('ChannelHash');
    if (!hash) {
      throw Promise.reject("Missing ChannelHash attribute");
    }
    const current = this._dvm.threadsZvm.perspective.threads.get(new ActionId(hash))!.title;
    const title = this.validateTitle("editChannelTitleInput", current);
    if (!title) {
      return;
    }
    await this._dvm.threadsZvm.editThreadTitle(new ActionId(hash), title);
    this.editChannelDialogElem.open = false;
  }


  /** The panel's "create a channel" path. A channel lives under a category, and
   *  on a fresh install there is no category yet, so this starts there and picks
   *  the channel dialog up again in onCreateTopic(). With one category already
   *  present it goes straight to the channel. */
  onCreateFirstChannel() {
    if (!this.canEditStructure) return;
    const topics = Array.from(this._dvm.threadsZvm.perspective.semanticTopics.keys());
    if (topics.length == 1) {
      this._createTopicHash = topics[0];
      /*await*/ this.createThreadDialogElem.open = true;
      return;
    }
    if (topics.length > 1) {
      this._listerToShow = "topics-option";
      return;
    }
    this._createChannelAfterTopic = true;
    /*await*/ this.createTopicDialogElem.open = true;
  }


  /** */
  async onCreateThread() {
    console.debug("onCreateThread()");
    /** Check purpose */
    const input = this.shadowRoot!.getElementById("threadPurposeInput") as Input;
    const purpose = input.value.trim();
    if (purpose.length < 1) {
      input.valueState = ValueState.Negative;
      return;
    }
    const regex = new RegExp(`^["a-zA-Z0-9-_ "]+$`);
    const isValid = regex.test(purpose);
    if (!isValid) {
      input.valueState = ValueState.Negative;
      const errorMsg = this.shadowRoot!.getElementById("channelErrorMsg") as HTMLElement;
      console.log("ValidateTopic() channel", errorMsg);
      errorMsg.textContent = msg("Invalid characters");
      return;
    }
    input.valueState = ValueState.None;
    /** Check Rules */
    const rules = this.shadowRoot!.getElementById("rulesEdit") as RulesEdit;
    if (!rules.isValid()) {
      return;
    }
    /** Check Subject */
    if (!this._createTopicHash) {
      console.warn("Missing Topic hash");
      return;
    }
    /** Set confirm view data */
    let rulesEdit = this.shadowRoot!.getElementById("rulesEdit") as RulesEdit;
    const confirmRulesView = this.shadowRoot!.getElementById("confirm-rules-view") as RulesView;
    confirmRulesView.limitations = rulesEdit.limitations;
    confirmRulesView.moderation = rulesEdit.moderation;
    /** Create directly if default rules */
    if (rulesEdit.isDefault) {
      /*await*/ this.onConfirmedCreateThread();
      return;
    }
    /** Display Confirm Dialog */
    this.confirmThreadDialogElem.headerText = msg("Confirm new channel") + ": " + purpose;
    /*await*/ this.confirmThreadDialogElem.open = true;

  }

  /** */
  async onConfirmedCreateThread() {
    /** Grab data */
    const input = this.shadowRoot!.getElementById("threadPurposeInput") as Input;
    const purpose = input.value.trim();
    let rulesEdit = this.shadowRoot!.getElementById("rulesEdit") as RulesEdit;
    /** Publish */
    const [_ts, ppAh] = await this._dvm.threadsZvm.publishThreadFromSemanticTopic(
      this.weServices? new EntryId(this.weServices.appletIds[0]!) : THIS_APPLET_ID,
      this._createTopicHash!,
      purpose,
      rulesEdit.limitations,
      rulesEdit.moderation,
    );
    /** cleanup */
    input.valueState = ValueState.None;
    input.value = "";
    rulesEdit.reset();
    (this.shadowRoot!.getElementById("advancedPanel") as Panel).collapsed = true;
    this.confirmThreadDialogElem.open = false;
    this.createThreadDialogElem.open = false;
    /** Jump to new thread */
    this.dispatchEvent(threadJumpEvent(ppAh));
  }


  /** DM files are delivered through the files module; accept what a DM peer sends without the
   *  files inbox's Accept button, and poke transfers that stalled while one side was offline.
   *  Only the main view does this: several views of the same cell would each reply. */
  private async maintainDmDeliveries(): Promise<void> {
    if (!this._filesDvm || !this._filesDvm.isMainView || !this._dvm) {
      return;
    }
    try {
      const dmAgents = this._dvm.threadsZvm.perspective.dmAgents;
      await acceptDmDeliveries(this._filesDvm, dmAgents, this._dmAcceptInFlight);
      await resumeDmDeliveries(this._filesDvm, dmAgents, this._dvm.allCurrentOthers(), this._dmRetryAt, Date.now());
    } catch (e: any) {
      console.warn("maintainDmDeliveries() failed:", e);
    }
  }


  /** DM files go through the files module's private path: committed on this chain, delivered to
   *  the other party only, never published. There is no callback, so wait for the manifest. */
  private async sendPrivateFileMessage(file: File, splitObj: SplitObject, otherAgent: AgentId, ppAh: ActionId, replyToAh?: ActionId): Promise<void> {
    /** In the unified view the current group can change before this is done */
    const dvm = this._dvm;
    const filesDvm = this._filesDvm;
    const inputBar = this.shadowRoot!.getElementById("input-bar") as InputBar;
    try {
      let eh: EntryId;
      try {
        eh = await commitPrivateFileForDm(filesDvm, file, splitObj, otherAgent);
      } catch (e: any) {
        if (!(e instanceof FileAlreadyPublicError)) {
          throw e;
        }
        /** The chain holds a file's bytes once by default (see dm-files.ts); a second,
         *  private copy of a file already shared with the group needs consent. */
        const consented = await this.askFileCopyConsent(
          msg("This file is already shared with the group. Sending it privately keeps a second copy of it on your chain."));
        if (!consented) {
          if (inputBar) {
            inputBar.setFile(file);
          }
          return;
        }
        eh = await sendPrivateCopyForDm(filesDvm, file, splitObj, otherAgent);
      }
      await dvm.publishMessage(
        ThreadsEntryType.EntryBead,
        {eh, size: file.size, type: simplifyMimeType(file.type)},
        ppAh,
        undefined,
        replyToAh,
        this.weServices,
      );
    } catch (e: any) {
      toasty(msg("Publish Message failed: ") + (e.failure ?? e.message ?? e));
      console.warn("sendPrivateFileMessage() failed:", e);
      if (inputBar) {
        inputBar.setFile(file);
      }
    } finally {
      this._splitObj = undefined;
      this._uploadingFile = false;
      this._waitingForBeadCommit = undefined;
    }
  }


  @state() private _fileCopyPrompt = "";

  /** Asks before a file's bytes get a second copy on this chain. Resolves with the answer. */
  private async askFileCopyConsent(prompt: string): Promise<boolean> {
    this._fileCopyPrompt = prompt;
    await this.updateComplete;
    const dialog = this.shadowRoot!.getElementById("confirm-file-copy") as ConfirmDialog;
    dialog.title = msg("Keep a second copy?");
    return dialog.confirm();
  }


  /** */
  async publishDmFromProfilePanel(inputText: string) {
    console.log("<vines-page>.publishDmFromProfilePanel()", inputText, this._dvm.profilesZvm)
    const sub = this.shadowRoot!.getElementById("profilePanel") as ProfilePanel;
    const otherAgent: AgentId = sub.hash;
    //console.log("publishDmFromProfilePanel() otherAgent", otherAgent)
      try {
    await this._dvm.publishDm(otherAgent, ThreadsEntryType.TextBead, inputText, undefined, this.weServices);
    } catch(e:any) {
        toasty(msg("Publish DM failed: ") + e.failure);
        return;
    }
    this._replyToAh = undefined;
    this._selectedBeadAh = undefined;
    //await delay(1000);
    //this.dispatchEvent(beadJumpEvent(beadAh));
    const dmThreadAh = this._dvm.threadsZvm.perspective.dmAgents.get(otherAgent);
    if (dmThreadAh) {
      this.dispatchEvent(threadJumpEvent(dmThreadAh));
    }
  }


  /** */
  async onCreateSemanticTopic(topic: string) {
    await this._dvm.threadsZvm.publishSemanticTopic(topic);
  }


  private async _publishFileRec(files: File[], index: number) {
    if (index < 0) {
      toasty("Finished importing and uploading all files");
      return;
    }
    const file = files[index]!;
    this._file = file;
    const splitObj = await splitFile(file, this._filesDvm.dnaProperties.maxChunkSize);

    const onComplete = async (_manifestEh: any) => {
      toasty(msg("File successfully shared") + ": " + file.name);
      this._file = undefined;
      await delay(50);
      this.requestUpdate();
      await this._publishFileRec(files, index - 1);
    };

    const succeeded = this._filesDvm.startPublishFile(
      file,
      splitObj,
      [],
      this._dvm.profilesZvm.perspective.agents,
      onComplete,
    );
    if (!succeeded) {
      this._file = undefined;
      toasty(msg(str`Error: File "${file.name}" already shared to group or stored locally`));
    }
  }

  private _importFiles(importData: ImportFilesData): void {
    // const snapshot = importData.json.zDelivery as DeliverySnapshot;
    toasty(`Importing ${importData.files.length}`);
    /*await*/ this._publishFileRec(importData.files, importData.files.length - 1);
  }


  private _canSpin = false;
  /** After the first render only */
  override async firstUpdated() {
    console.log("<vines-page> firstUpdated()", this._dvm.threadsZvm.perspective.globalProbeLogTs);

    //const data = ; // Put import test data here
    //this.updateComplete.then(() => this.onImportFile(data));

    /** Register the loop callback */
    this.networkCaller!.addCallback((r: NetworkInfoResponse) => {
      //console.log("<vines-page>.networkCaller callback", metrics);
      if (r.error != undefined) {
        return;
      }
      /** Update peer-list */
      const elem = this.shadowRoot!.getElementById("peer-status") as LitElement;
      if (elem) {
          elem.requestUpdate();
      }
      /** Show spinner if there are pending requests */
      let total = 0;
      for (const peerUrls of Object.values(r.metrics!.fetch_state_summary.pending_requests)) {
        total += peerUrls.length;
      }
      const toggled = this._canSpin != total > 0;
      if (toggled) {
        this._canSpin = total > 0;
        this.requestUpdate();
      }
    });

    /** Start observing the div */
    const dmList = this.shadowRoot!.getElementById("dmLister") as HTMLElement;
    if (dmList) {
      this._dmListObs.observe(dmList);
    }

    /** Generate test data */
    //await this._dvm.threadsZvm.generateTestData("");

    /** If no global commit log ; commit first one */
    if (!this.multi && !this._dvm.threadsZvm.perspective.globalProbeLogTs) {
      console.log("<vines-page> Calling commitFirstGlobalLog()");
      await this._dvm.threadsZvm.zomeProxy.commitFirstGlobalLog();
    }

    /** WARN: this can commit an entry */
    if (!this.multi) {
        await this._dvm.threadsZvm.probeAllLatest();
    }

    /** Select Topics */
    const topicsBtn = this.shadowRoot!.getElementById("topics-option") as SegmentedButtonItem;
    if (topicsBtn) {
      topicsBtn.selected = true;
    }

    /** Grab all AppletIds & GroupProfiles */
    if (this.weServices) {
      console.debug("<vines-page>.firstUpdated() cacheFullAppletInfo", this.weServices);
      //const appletIds = await this._dvm.threadsZvm.pullAppletIds();
      console.debug("<vines-page> firstUpdated() appletIds", this._dvm.threadsZvm.perspective.appletIds);
      for (const appletId of this._dvm.threadsZvm.perspective.appletIds) {
        //console.debug("<vines-page> firstUpdated() cacheFullAppletInfo() appletId", appletId);
        /*const res =*/ await this.weServices.cacheFullAppletInfo(appletId);
        //console.debug("<vines-page> firstUpdated() cacheFullAppletInfo() res", res);
      }
      /** Register callback */
      try {
        this.weServices.onBeforeUnload(() => this.onBeforeUnload());
        this.weServices.onPeerStatusUpdate((peerStatusList: PeerStatusUpdate) => {
            //console.log("<vines-page>.onPeerStatusUpdate()", Object.keys(peerStatusList).length);
            const livePeers = new Set(this._dvm.livePeers.map(id => id.b64));
            let hasNewPeer = false;
            for (const [peer, peerStatus] of Object.entries(peerStatusList)) {
                const agentId = new AgentId(peer);
                //console.debug("<vines-page>.onPeerStatusUpdate()", peerStatus.status, peerStatus.lastSeen);
                if (!livePeers.has(peer) && peerStatus.status == "online") {
                    //console.log("Adding livePeer from PeerStatus", agentId.short);
                    this._dvm.storePresence(agentId, peerStatus.lastSeen);
                    /** The set is updated as we go: it used to be a snapshot taken
                     *  before the loop, so every peer in an update looked new and
                     *  each one started its own probe. */
                    livePeers.add(peer);
                    hasNewPeer = true;
                } else {
                  if (livePeers.has(peer) && peerStatus.status == "offline") {
                    this._dvm.unstorePresence(agentId);
                  }
                }
            }
            /** One probe for the whole update, and not while one is still
             *  running: a probe walks every subject, so overlapping passes make
             *  the same zome calls a few ms apart and the proxy throttles them
             *  ("THROTTLING SPAM zThreads::probe_pps_from_subject_hash()"). */
            if (hasNewPeer) {
                this.probeAllSoon();
            }
        });
        setLocale(this.weServices.getLocale());
        this.weServices.onLocaleChange((locale: string) => {
            console.log("<vines-page>.onLocaleChange()", locale);
            //setLocale(locale);
            window.location.reload();
        });
      } catch (e) {
          // weServicesMock might not implement
      }
    }
    /** Display requested WAL if any */
    if (this.wal && new DnaId(this.wal.hrl[0]).equals(this.cell.address.dnaId)) {
        const actionId = new ActionId(this.wal.hrl[1]);
        const bead = await this._dvm.threadsZvm.mustFetchUnknownBead(actionId, GetStrategy.Local);
        //const bead = this.threadsPerspective.getBead(actionId);
        const thread = this.threadsPerspective.getParticipationProtocol(actionId);
        const jumpEvent = {
            type: MainViewType.Thread,
            thread: thread? actionId : undefined,
            bead: bead? actionId : undefined,
            history: undefined,
        }
        if (bead || thread) {
            console.debug("<vines-page> Jumping to requested WAL", jumpEvent);
            this.onJump(new CustomEvent<JumpEvent>('jump', {
                detail: jumpEvent,
                bubbles: true,
                composed: true
            }));
        } else {
            console.debug("<vines-page> requested WAL not found", new ActionId(this.wal.hrl[1]));
        }
    }
    /** Need this to get all manifests at startup */
    this._filesDvm.probeAll(GetStrategy.Local);
    /** Delivery signals (a DM file being sent to us) re-render this element */
    this._filesDvm.subscribe(this, 'filesPerspective');
    /** */
    this.requestUpdate();
    /** */
    this.pingAllOthers();
  }


  /** */
  private _cachedUnread: Map<HoloHashB64, [HoloHashB64, Timestamp][]> = new Map();
  private _cachedNew: HoloHashB64[] = [];

  protected override async updated(_changedProperties: PropertyValues) {
    //console.log("<vines-page>.updated()");
    if (_changedProperties.has('filesPerspective') || _changedProperties.has('threadsPerspective')) {
      /*await*/ this.maintainDmDeliveries();
    }
    /** ??? */
    try {
      const chatView = this.shadowRoot!.getElementById("chat-view") as LitElement;
      const view = await chatView.updateComplete;
      //console.log("ChatView.parent.updated() ", view, chatView.scrollTop, chatView.scrollHeight, chatView.clientHeight)
      if (!view || this.multi) { // in multi-view, tell thread-view to update
        //console.log("<vines-page>.updated() chatView", this.multi);
        /** Request a new update for scrolling to work */
        chatView.requestUpdate();
      }
    } catch (e: any) {
      /** i.e. element not present */
    }


    // /** in multi-view, tell thread-view to update */
    // if (this.multi) {
    //     const el = this.shadowRoot!.getElementById("chat-view") as ChatThreadMultiView;
    //     if (el) {
    //       el.requestUpdate();
    //     }
    // }


    /** Unmark beads from currently selected thread */
    if (this._selectedThreadHash) {
      if (this._dvm.threadsZvm.perspective.unreads.has(this._selectedThreadHash)) {
        console.log("<vines-page> deleteNotification selected unread", this._selectedThreadHash.b64);
        this._dvm.threadsZvm.unstoreUnreadThread(this._selectedThreadHash);
        this.markSelectedSeen();
      }
      const prevThreadNotifs = this._dvm.threadsZvm.perspective.getAllNotificationsForPp(this._selectedThreadHash);
      for (const [linkAh, _notif] of prevThreadNotifs) {
        console.log("<vines-page> deleteNotification selected notif", linkAh.b64);
        /*await*/
        const threadsZvm = this._dvm.threadsZvm;
        delay(1000).then(() => {
          catchThrottled(threadsZvm.deleteNotification(linkAh));
          //this._dvm.threadsZvm.notifySubscribers();
        }); // FOR UNKNOWN REASON (holochain bug?) Link record might not be available immediately even though holochain told us about it...
      }

    }

    /** Grab AssetInfo for all AnyBeads */
    if (this.weServices) {
      for (const [beadInfo, typed] of this._dvm.threadsZvm.perspective.beads.values()) {
        if (beadInfo.beadType != ThreadsEntryType.AnyBead) {
          continue;
        }
        const anyBead = typed as AnyBeadMat;
        const wal = weaveUrlToWal(anyBead.value);
        if (!this.weServices.assetInfoCached(wal)) {
          const maybe = await this.weServices.assets.assetInfo(wal);
          if (maybe) {
            this.requestUpdate();
          }
        }
      }
      /** Notify Frame of some new content: FIXME move to zvm? */
        //const allCount = this._dvm.threadsZvm.perspective.unreadThreads.size + this._dvm.threadsZvm.perspective.newThreads.size;
      const comparableNew = Array.from(this._dvm.threadsZvm.perspective.newThreads.entries())
        .filter(([ppAh, _subjectId]) => !this._dvm.threadsZvm.announcedPps.has(ppAh.b64))
        .map(([_ppAh, subjectId]) => subjectId.b64);
      //console.debug("<vines-page>.updated() weServices comparableNew", comparableNew);
      //if (allCount > 0 && (comparableUnread != this._cachedUnread || comparableNew != this._cachedNew)) {
      for (const threadAh of comparableNew) {
        if (!this._cachedNew.includes(threadAh)) {
          console.log("<vines-page>.updated() weServices New thread", threadAh);
          this.weServices.notifyFrame([{
            title: "New thread",
            body: "",
            notification_type: msg('Conversations'),
            //notification_type: "content",
            icon_src: wrapPathInSvg(mdiInformationOutline),
            urgency: 'medium',
            aboutWal: {hrl: intoHrl(this.cell.address.dnaId, intoDhtId(threadAh))},
            timestamp: Date.now(),
          }]);
        }
      }
      this._cachedNew = comparableNew;
      const comparableUnread: Map<HoloHashB64, [HoloHashB64, Timestamp][]> = new Map(Array.from(this._dvm.threadsZvm.perspective.unreads.entries())
        .map(([threadId, [_subId, bead_ids]]) => [threadId.b64, bead_ids.map(([id, ts]) => [id.b64, ts])]));
      for (const [threadAhB64, bead_tuples] of Array.from(comparableUnread.entries())) {
        const threads = Array.from(this._cachedUnread.keys());
        if (threads.includes(threadAhB64)) {
          let threadAh = new ActionId(threadAhB64);
          for (const tuple of bead_tuples) {
            if (this._cachedUnread.get(threadAhB64)!.includes(tuple)) {
              //console.log("<vines-page>.updated() weServices New message", threadAh);
              this.weServices.notifyFrame([{
                title: "New message",
                body: "",
                notification_type: msg('Conversations'),
                //notification_type: "content",
                icon_src: wrapPathInSvg(mdiInformationOutline),
                urgency: 'medium',
                aboutWal: {hrl: intoHrl(this.cell.address.dnaId, threadAh)},
                timestamp: tuple[1] / 1000,
              }]);
            }
          }
        }
      }
      this._cachedUnread = comparableUnread;
    }

    /** Create popups from signaled Notifications */
    const weNotifs = [];
    for (const notif of this.perspective.signaledNotifications.slice(this._lastKnownNotificationIndex)) {
      //console.log("<vines-page> signaledNotifications", notif.author, notif);
      /* Skip New DM Notif. Used only for code not UI */
      if (notif.event == NotifiableEvent.NewDmThread) {
        continue;
      }
      const maybeProfile = this._dvm.profilesZvm.perspective.getProfile(notif.author);
      const author = maybeProfile? maybeProfile.nickname : "unknown";
      const canPopup = !notif.author.equals(this.cell.address.agentId) || HAPP_BUILD_MODE == HappBuildModeType.Debug;
      const [notifTitle, notifBody, jump] = composeNotificationTitle(notif, this._dvm.threadsZvm, this._filesDvm, this.weServices);
      let message = `${msg("from")} @${author}.`;
      if (notifBody != "") {
        message = `"${notifBody}" ${msg("from")} @${author}.`;
      }
      /** in-app toast */
      if (canPopup) {
        toasty(notifTitle + " " + message, jump, this);
      }

      /** Weave Notification */
      if (this.weServices) {

        const myNotif: FrameNotification = {
          title: notifTitle,
          body: message,
          notification_type: msg('Conversations'), //notif.event,
          icon_src: wrapPathInSvg(mdiInformationOutline),
          urgency: 'high',
          timestamp: notif.timestamp / 1000,
          aboutWal: {hrl: intoHrl(this.cell.address.dnaId, notif.content)},
          fromAgent: notif.author.hash,
          //forAgents?: AgentPubKey[];
        }
        weNotifs.push(myNotif);

      }
      this._lastKnownNotificationIndex += 1;
    }
    if (this.weServices && weNotifs.length > 0) {
      this.weServices.notifyFrame(weNotifs);
    }
  }


  /** */
  async handleColorChange(e: any) {
    console.log("handleColorChange: " + e.target.lastValueEmitted)
    const color = e.target.lastValueEmitted;
    const profile = this._dvm.profilesZvm.getMyProfile()!;
    const avatar = profile.fields['avatar'];
    await this.setMyProfile(profile.nickname, avatar, color);
  }


  /** */
  async setMyProfile(nickname: string, avatar?: string, color?: string) {
    console.log("updateProfile() called:", nickname)
    const fields: MyDictionary<string> = {};
    if (color) fields['color'] = color;
    if (avatar) fields['avatar'] = avatar;
    try {
      if (this._dvm.profilesZvm.perspective.getProfile(this._dvm.cell.address.agentId)) {
        await this._dvm.profilesZvm.updateMyProfile({nickname, fields});
      } else {
        await this._dvm.profilesZvm.createMyProfile({nickname, fields});
      }
    } catch (e: any) {
      console.log("createMyProfile() failed");
      console.log(e);
    }
  }


  /** */
  private async onSaveProfile(profile: ProfileMat) {
    console.log("onSaveProfile()", profile)
    try {
      await this._dvm.profilesZvm.updateMyProfile(profile);
      /** Localized elements redraw in place once the new locale loads */
      const lang = profile.fields['lang'];
      if (lang && getLocale() != lang) {
          await setLocale(lang);
      }
    } catch (e: any) {
      await this._dvm.profilesZvm.createMyProfile(profile);
    }
    this.profileDialogElem.open = false;
    await delay(100); // Necessary to make sure our new profile is displayed since vines-page is not reactive to ProfilesZome
    this.requestUpdate();
  }


  /** */
  async pingActiveOthers() {
    console.log("Pinging All Active");
    const currentPeers = this._dvm.allCurrentOthers(this._dvm.profilesZvm.perspective.agents);
    await this._dvm.pingPeers(null, currentPeers);
  }


  /** */
  async pingAllOthers() {
    const agents = this._dvm.profilesZvm.perspective.agents.filter((agentKey: AgentId) => !agentKey.equals(this.cell.address.agentId));
    console.log("Pinging All Others", agents);
    await this._dvm.pingPeers(null, agents);
  }


  /** */
  async onEditChannelClicked(e: CustomEvent<ActionId>) {
    console.log("onEditChannelClicked()", e.detail);
    //const request = e.detail;
    const title = this._dvm.threadsZvm.perspective.threads.get(e.detail)!.title;
    console.log("onEditChannelClicked() title", title);
    const input = this.shadowRoot!.getElementById("editChannelTitleInput") as HTMLInputElement;
    input.value = title;
    this.editChannelDialogElem.setAttribute('ChannelHash', e.detail.b64);
    this.editChannelDialogElem.open = true;
  }


  /** */
  async onEditTopicClicked(e: CustomEvent<EditTopicRequest>) {
    console.log("onEditTopicClicked()", e.detail);
    const request = e.detail;
    const input = this.shadowRoot!.getElementById("editTopicTitleInput") as HTMLInputElement;
    input.value = request.subjectName;
    this.editTopicDialogElem.setAttribute('TopicHash', request.topicHash.b64);
    this.editTopicDialogElem.open = true;
  }

  /** */
  async onMergeTopicClicked(e: CustomEvent<EditTopicRequest>) {
      console.log("onMergeTopicClicked()", e.detail);
      //this._dvm.threadsZvm.meerg
  }

  /** Peer-status updates arrive in bursts, and each new peer used to start a
   *  full probe. At most one runs at a time, with at most one more queued. */
  private _probeRunning: boolean = false;
  private _probeQueued: boolean = false;
  private probeAllSoon() {
    if (this._probeRunning) {
      this._probeQueued = true;
      return;
    }
    this._probeRunning = true;
    Promise.resolve(this._dvm.probeAll(GetStrategy.Local))
        .catch((e:any) => console.warn("probeAll() failed", e))
        .finally(() => {
          this._probeRunning = false;
          /** A peer coming online is what starts a probe; a DM transfer may have waited for it.
           *  The files DVM is probed too: a delivery notice sent while we were offline sits in
           *  the DHT inbox until processInbox runs, which nothing else does after startup. */
          this._filesDvm?.probeAll(GetStrategy.Local);
          /*await*/ this.maintainDmDeliveries();
          if (this._probeQueued) {
            this._probeQueued = false;
            this.probeAllSoon();
          }
        });
  }


  /** */
  async onReplyClicked(e: CustomEvent<ActionId>) {
    console.log("onReplyClicked()", e.detail);
    const beadAh = e.detail;
    const inputBar = this.shadowRoot!.getElementById("input-bar") as InputBar;
    this._replyToAh = beadAh;
    if (inputBar) {
      inputBar.focusInput();
    } else {
      await this.openReply();
    }
  }


  /** Unified view: shows the message box of a channel */
  private async openReply() {
    this._isReplyOpen = true;
    await this.updateComplete;
    const inputBar = this.shadowRoot!.getElementById("input-bar") as InputBar | null;
    await inputBar?.updateComplete;
    inputBar?.focusInput();
  }


  /** Unified view: remembers the choice */
  private setHiddenGroups(hidden: Set<string>) {
    this._hiddenGroups = hidden;
    localStorage.setItem("vinesHiddenGroups", JSON.stringify([...hidden]));
  }


  /** Unified view: starts or opens a conversation in the chosen group */
  private async onNewDm(e: CustomEvent<NewDmRequest>) {
    (this.shadowRoot!.getElementById("pick-agent-dialog") as Dialog).open = false;
    const {dnaId, agent} = e.detail;
    if (!await this.selectGroup(dnaId)) {
      return;
    }
    const threadsZvm = this._dvm.threadsZvm;
    threadsZvm.directPeers = [agent];
    try {
      const ppAh = await threadsZvm.createDmThread(agent, this.weServices);
      this.dispatchEvent(multiJumpEvent(ppAh, agent, dnaId));
    } catch (err: any) {
      console.warn("createDmThread() failed", err);
      toasty(msg("Failed to start the conversation"));
    }
  }


  /** */
  async showSideCommentThread(commentThreadAh: ActionId, subjectName: string) {
    // /** Save input field before switching */
    // if (this._selectedCommentThreadHash && this._canShowComments) {
    //   const commentView = this.shadowRoot!.getElementById("comment-view") as CommentThreadView;
    //   if (commentView) {
    //     this._dvm.storeThreadInput(new ActionId(this._selectedCommentThreadHash.b64), commentView.value);
    //   }
    // }
    /** */
    this._canShowComments = true;
    this._selectedCommentThreadHash = commentThreadAh;
    this._selectedCommentThreadSubjectName = subjectName;
  }


  /** */
  async onCommentingClicked(e: CustomEvent<CommentRequest>) {
    console.log("onCommentingClicked()", e.detail);
    const request = e.detail;

    if (request.viewType == "side") {
      if (!request.maybeCommentThread) {
        request.maybeCommentThread = await this.publishCommentThread(request);
      }
      await this.showSideCommentThread(request.maybeCommentThread, request.subjectName);
      return;
    }
    /** Main */
    if (!request.maybeCommentThread) {
      this._currentCommentRequest = request;
      return;
    }
  }

  /** */
  async onDeleteChannel(ppAh: ActionId, thread: Thread) {
    console.log("<vines-page>.onDeleteChannel()", ppAh.b64, thread);
    const dialog = this.shadowRoot!.getElementById("confirm-delete-channel") as ConfirmDialog;
    const primaryTitle = latestThreadName(thread.title, thread.pp, this._dvm.threadsZvm);
    dialog.title = msg(str`Delete Channel "${primaryTitle}" ?`);
    this._abortConfirmController.abort();
    this._abortConfirmController = new AbortController();
    this.addEventListener('confirmed', async (_f) => {
        await this._dvm.threadsZvm.zomeProxy.deleteParticipationProtocol(ppAh.hash);
        // TODO: Toast when delete pulse received instead
        toasty(msg(`Channel deleted`));
        this.requestUpdate();
    },{ signal: this._abortConfirmController.signal });
    dialog.open();
  }


  /** */
  async publishCommentThread(request: CommentRequest) {
    const subject: Subject = {
      address: request.subjectHashB64,
      name: request.subjectName,
      typeName: request.subjectType,
      appletId: getThisAppletId(this.weServices),
      dnaHashB64: this.cell.address.dnaId.b64,
    };
    const pp: ParticipationProtocol = {
      purpose: "comment",
      subject,
      limitations: defaultLimitations(),
      moderation: defaultModeration(),
    };
    console.debug("publishCommentThread() appletId", subject.appletId, request.subjectHashB64);
    const [_ts, ppAh] = await this._dvm.threadsZvm.publishParticipationProtocol(pp);
    return ppAh;
  }


  // /** */
  // async onPopState(e: CustomEvent<PopStateEvent>) {
  //   console.log("onPopState()", e);
  // }


  /** */
  async onFavorites(e: CustomEvent<FavoritesEvent>) {
    if (e.detail.canAdd) {
      await this._dvm.threadsZvm.addFavorite(e.detail.beadAh);
      toasty(msg("Message added to favorites"), favoritesJumpEvent(), this);
    } else {
      await this._dvm.threadsZvm.removeFavorite(e.detail.beadAh);
      toasty(msg("Message removed from favorites"), favoritesJumpEvent(), this);
    }
  }


  /** */
  goBack() {
    if (this._threadStack.length < 2) {
      return;
    }
    const prev = this._threadStack[this._threadStack.length - 2];
    //console.log("goBack()", this._threadStack, prev);
    this.dispatchEvent(threadJumpEvent(prev!));
  }


  private _wantedGroup?: DnaId;

  /** Unified view: makes this group the current one, and waits until this page reads from it.
   *  Returns false if another group was asked for meanwhile, or the group is not there. */
  private async selectGroup(dnaId: DnaId, keepConversation = false): Promise<boolean> {
    this._wantedGroup = dnaId;
    const isCurrent = () => this.cell.address.dnaId.equals(dnaId) && this._dvm.cell.address.dnaId.equals(dnaId);
    if (isCurrent()) {
      return true;
    }
    /** Leave the conversation of the group we go away from */
    const prevThread = this._selectedThreadHash;
    const prevDvm = this._dvm;
    if (!keepConversation) {
      this._selectedThreadHash = undefined;
      this._selectedAgent = undefined;
      this._selectedBeadAh = undefined;
    }
    this._replyToAh = undefined;
    prevDvm.setLocation(null);
    if (prevThread) {
      /*await*/ prevDvm.threadsZvm.markThreadSeen(prevThread);
    }
    prevDvm.threadsZvm.directPeers = [];
    this._isReplyOpen = false;
    const prevFilesDvm = this._filesDvm;
    this.dispatchEvent(selectGroupEvent(dnaId));
    if (this._filesDvm !== prevFilesDvm) {
      prevFilesDvm.unsubscribe(this);
      this._filesDvm.subscribe(this, 'filesPerspective');
    }
    for (let i = 0; i < 250 && this._wantedGroup === dnaId; i += 1) {
      if (isCurrent()) {
        return true;
      }
      await delay(20);
    }
    if (this._wantedGroup === dnaId) {
      console.warn("<vines-page>.selectGroup() group did not load", dnaId.b64);
    }
    return false;
  }


  /** Unified view: the conversation stays open, and what is written goes to another of its groups */
  async onSelectGroupThread(e: CustomEvent<GroupThread>) {
    const {dnaId, thread, replyTo} = e.detail;
    if (!this._dvm.cell.address.dnaId.equals(dnaId)) {
      const agent = this._selectedAgent;
      const inputBar = this.shadowRoot!.getElementById("input-bar") as InputBar;
      const text = inputBar? inputBar.value : "";
      /** The text moves along, so it is no longer a draft in the group it leaves */
      if (inputBar) {
        inputBar.setValue("");
        await inputBar.updateComplete;
      }
      this._groupThread = e.detail;
      const isThere = await this.selectGroup(dnaId, true);
      this._groupThread = undefined;
      if (!isThere) {
        return;
      }
      this._selectedThreadHash = thread;
      this._dvm.threadsZvm.directPeers = agent? [agent] : [];
      this._dvm.setLocation(thread);
      await this.updateComplete;
      const newBar = this.shadowRoot!.getElementById("input-bar") as InputBar;
      if (newBar) {
        await newBar.updateComplete;
        if (text) newBar.setValue(text);
      }
    }
    this._replyToAh = replyTo;
    (this.shadowRoot!.getElementById("input-bar") as InputBar)?.focusInput();
  }

  private _groupThread?: GroupThread;

  /** The thread changes in the same render as the group that it is in */
  protected override willUpdate(changedProperties: PropertyValues<this>) {
    super.willUpdate(changedProperties);
    if (this._groupThread && this._dvm.cell.address.dnaId.equals(this._groupThread.dnaId)) {
      this._selectedThreadHash = this._groupThread.thread;
    }
  }


  /** */
  async onJump(e: CustomEvent<JumpEvent>) {
    console.log("<vines-page>.onJump()", e.detail, this._selectedThreadHash);
    if (e.detail.dnaId && !await this.selectGroup(e.detail.dnaId)) {
      return;
    }
    this.closePopups();
    if (isMobile()) {
      this._canShowLeft = false;
    }
    const maybePrevThreadId = this._selectedThreadHash; // this.selectedThreadHash can change value during this function call (changed by other functions handling events I guess).

    /** Reset state */
    this._replyToAh = undefined;
    this._isReplyOpen = false;
    this._selectedAgent = undefined;


    // /** Cache and reset input-bar text */
    // const inputBar = this.shadowRoot!.getElementById("input-bar") as InputBar;
    // if (inputBar && maybePrevThreadId) {
    //   console.warn("<vines-page>.onJump() cachedInput Storing input-bar:", inputBar.value, maybePrevThreadId.short)
    //   this._dvm.storeThreadInput(maybePrevThreadId, inputBar.value);
    // }

    /** Set new state */
    this._mainView = e.detail.type;
    switch (e.detail.type) {
      case MainViewType.Favorites:
      case MainViewType.Files:
        this._selectedThreadHash = undefined;
        this._selectedBeadAh = undefined;
        this._selectedAgent = undefined;
        break;
      case MainViewType.MultiThread:
      case MainViewType.Thread:
        /** Figure out the new thread to jump to */
        let nextThreadAh = e.detail.thread;
        if (!e.detail.thread && e.detail.bead) {
          const beadInfo = this._dvm.threadsZvm.perspective.getBeadInfo(e.detail.bead);
          nextThreadAh = beadInfo!.bead.ppAh;
        }
        //console.log("onJump() Thread", maybePrevThreadId, nextThreadAh);
        if (!maybePrevThreadId || !nextThreadAh!.equals(maybePrevThreadId)) {
          this._selectedThreadHash = nextThreadAh;
          this._selectedAgent = e.detail.agent;
          /** Set lastProbeTime and clear the notifications of the previous thread */
          if (maybePrevThreadId) {
            /*await*/ this._dvm.threadsZvm.markThreadSeen(maybePrevThreadId);
          }
          // Add to stack
          //console.log!("onJump() Add to stack?", e.detail.history, this._selectedThreadHash, this._threadStack);
          if (!e.detail.history) {
            if (this._threadStack.length == 0 || !this._threadStack![this._threadStack!.length - 1]!.equals(this._selectedThreadHash!)) {
              //console.log!("onJump() Add to stack: yes");
              this._threadStack.push(this._selectedThreadHash!);
              if (this._threadStack.length > 20) {
                this._threadStack.shift();
              }
              const hl = this.shadowRoot!.getElementById("hisLister") as LitElement;
              if (hl) hl.requestUpdate();
            }
          } else {
            // TODO: Put on top of stack?
          }
        }
        this._selectedBeadAh = e.detail.bead;
        this._selectedAgent = e.detail.agent;
        /** The unified view shows a conversation by its person */
        if (this.multi && !this._selectedAgent && this._selectedThreadHash) {
          this._selectedAgent = this._dvm.threadsZvm.isThreadDm(this._selectedThreadHash) ?? undefined;
        }
        this._personNames = e.detail.title;
        if (this.multi) {
          this._dvm.threadsZvm.directPeers = this._selectedAgent? [this._selectedAgent] : this._dvm.profilesZvm.perspective.agents;
        }
        break;
    }
    /*await*/
    this._dvm.setLocation(this._selectedThreadHash? this._selectedThreadHash : null);
    this._dvm.threadsZvm.unstoreNewThread(this._selectedThreadHash);
  }


  /* */
  closePopups() {
    /** Close any opened popover */
    const popover = this.shadowRoot!.getElementById("notifPopover") as Popover;
    if (popover.open) {
      popover.open = false;
    }
    const pop = this.shadowRoot!.getElementById("notifSettingsPopover") as Popover;
    if (pop.open) {
      pop.open = false;
    }
    const searchPopElem = this.shadowRoot!.getElementById("searchPopover") as Popover;
    if (searchPopElem.open) {
      searchPopElem.open = false;
    }
    const profilePopElem = this.shadowRoot!.getElementById("profilePop") as Popover;
    if (profilePopElem.open) {
      profilePopElem.open = false;
    }
    const netPopElem = this.shadowRoot!.getElementById("networkPopover") as Popover;
    if (netPopElem.open) {
      netPopElem.open = false;
    }
    const sharePopElem = this.shadowRoot!.getElementById("shareNetworkPopover") as Popover;
    if (sharePopElem.open) {
      sharePopElem.open = false;
    }
    const apkPopElem = this.shadowRoot!.getElementById("apkPopover") as Popover;
    if (apkPopElem.open) {
      apkPopElem.open = false;
    }
  }


  /** */
  onNotifSettingsChange() {
    console.log("onNotifSettingsChange()");
    if (!this._selectedThreadHash) {
      console.error("onNotifSettingsChange() failed. No thread selected")
      return;
    }
    const allRadio = this.shadowRoot!.getElementById("notifSettingsAll") as RadioButton;
    const mentionRadio = this.shadowRoot!.getElementById("notifSettingsMentions") as RadioButton;
    const neverRadio = this.shadowRoot!.getElementById("notifSettingsNever") as RadioButton;
    if (allRadio.checked) {
      this._dvm.threadsZvm.publishNotifSetting(this._selectedThreadHash, NotifySetting.AllMessages);
      //console.log("notifSetting checked", NotifySettingType.AllMessages);
      return;
    }
    if (mentionRadio.checked) {
      this._dvm.threadsZvm.publishNotifSetting(this._selectedThreadHash, NotifySetting.MentionsOnly);
      //console.log("notifSetting checked", NotifySettingType.MentionsOnly);
      return;
    }
    if (neverRadio.checked) {
      this._dvm.threadsZvm.publishNotifSetting(this._selectedThreadHash, NotifySetting.Never);
      //console.log("notifSetting checked", NotifySettingType.Never);
      return;
    }
  }


  /** */
  downloadTextFile(filename: string, content: string): void {
    console.debug("downloadTextFile()", filename, content.length);
    const blob = new Blob([content], {type: 'text/plain'});
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  }


  /** */
  private addSearch(str: string) {
    const field = this.shadowRoot!.getElementById("search-field") as Input;
    let ws = "";
    if (field.value.length > 0 && field.value[field.value.length - 1] != " ") {
      ws = " "
    }
    field.value += ws + str;
    field.focus();
  }


  /**  */
  /** Drag a panel edge to resize it. The handle is the last child of the panel. */
  startResize(e: PointerEvent, side: "left" | "comment") {
    e.preventDefault();
    const handle = e.currentTarget as HTMLElement;
    const panel = handle.parentElement!;
    const rect = panel.getBoundingClientRect();
    panel.classList.add("resizing");
    handle.setPointerCapture(e.pointerId);
    const onMove = (ev: PointerEvent) => {
      if (side == "left") {
        this._leftWidth = Math.round(Math.min(600, Math.max(200, ev.clientX - rect.left)));
      } else {
        this._commentWidth = Math.round(Math.min(800, Math.max(250, rect.right - ev.clientX)));
      }
    };
    const onUp = () => {
      handle.removeEventListener("pointermove", onMove);
      handle.removeEventListener("pointerup", onUp);
      handle.removeEventListener("pointercancel", onUp);
      panel.classList.remove("resizing");
      if (side == "left") {
        localStorage.setItem("vinesLeftWidth", String(this._leftWidth));
      } else {
        localStorage.setItem("vinesCommentWidth", String(this._commentWidth));
      }
    };
    handle.addEventListener("pointermove", onMove);
    handle.addEventListener("pointerup", onUp);
    handle.addEventListener("pointercancel", onUp);
  }


  /** Expand or collapse every lister in the side panel */
  collapseAllListers(collapse: boolean) {
    this._collapseAll = collapse;
    for (const id of ["mineLister", "topicsLister", "hisLister"]) {
      const lister = this.shadowRoot!.getElementById(id) as unknown as ICollapsable;
      if (lister) {
        lister.collapseAll(collapse);
      }
    }
  }


  /** */
  async onViewMenu(e: any) {
    switch (e.detail.item.id) {
      case "view-topics": this._listerToShow = "topics-option"; break;
      case "view-mine": this._listerToShow = "mine-option"; break;
      case "view-tools":
        /** Get and Cache appletInfo for each known applet */
        await this.pullLatestAppletInfos();
        this._listerToShow = "tools-option";
        break;
      case "expandAll": this.collapseAllListers(false); break;
      case "collapseAll": this.collapseAllListers(true); break;
      case "sort-custom": this._topicOrderType = "custom"; break;
      case "sort-alpha": this._topicOrderType = "alpha"; break;
      case "sort-chrono": this._topicOrderType = "chrono"; break;
      case "toggleHidden": this._canViewArchivedSubjects = !this._canViewArchivedSubjects; break;
      case "markRead": this.onCommitBtn(e); break;
    }
  }


  async pullLatestAppletInfos() {
    console.log("pullLatestAppletInfos()", !!this.weServices);
    if (this.weServices) {
      const appletIds: EntryId[] = await this._dvm.threadsZvm.pullAppletIds(GetStrategy.Local); // FIXME: GetStrategy
      console.log("pullLatestAppletInfos() appletIds", appletIds);
      for (const appletId of appletIds) {
        await this.weServices.appletInfo(appletId.b64);
      }
    }
  }


  onImportFile = (data: ImportData) => {
    console.log("onImportFile()", this, data);
    const summary = this.shadowRoot!.getElementById("importSummary") as ImportSummaryDialog;
    console.log("onImportFile() summary", summary);
    summary.open(data);
  }

  /** */
  override render() {
    console.log("<vines-page>.render()", this.happSha256(), this._waitingForBeadCommit, this._collapseAll, this.onlineLoaded, this._mainView, this._selectedThreadHash, this._selectedAgent, !!this._splitObj);
    //console.log("<vines-page>.render() jump", this.perspective.threadInputs[this.selectedThreadHash], this.selectedThreadHash);

    if (this.perspective.importing) {
      const pct = Math.floor(this.perspective.importingPct * 100);
      return html`
          <div style="position:fixed; top:50%; width:100%; display:flex; flex-direction:column; gap:20px;">
              <div style="margin: auto;">${msg('Importing data...')}</div>
              ${pct >= 0? html`
                    <ui5-progress-indicator .value=${pct} style="width: 50%; margin:auto;"></ui5-progress-indicator>
              ` : html`
                  <ui5-busy-indicator delay="0" size="L" active
                                      style="margin:auto; color: var(--vines-accent-soft)"
                  ></ui5-busy-indicator> 
              `}
          </div>
      `;
    }

    let uploadState;
    if (this._splitObj) {
      uploadState = this._filesDvm.perspective.uploadStates[this._splitObj.dataHash];
    }

    /** Check if the bead has been committed */
    if (this._waitingForBeadCommit) {
        console.debug("<vines-page>.render() this._waitingForBeadCommit", this._waitingForBeadCommit, this._selectedThreadHash);
        if (!this._selectedThreadHash || !this._selectedThreadHash.equals(new ActionId(this._waitingForBeadCommit.ppAh))) {
            this._waitingForBeadCommit = undefined;
        } else {
            const thread = this._dvm.threadsZvm.perspective.threads.get(this._selectedThreadHash)!;
            const beads = thread.getLast(1);
            if (beads.length > 0) {
                const [beadInfo, _] = this._dvm.threadsZvm.perspective.beads.get(beads[0]!.beadAh)!;
                if (beadInfo.author.equals(this.cell.address.agentId) && beadInfo.bead.prevBeadAh.equals(new ActionId(this._waitingForBeadCommit.prevBeadAh))) {
                    this._waitingForBeadCommit = undefined;
                }
            }
        }
    }

    /** Default: the faint Vines mark with a hint */
    let primaryTitle = msg("No channel selected");
    const emptyMark = html`<div class="vines-mark"></div>`;
    let centerSide = html`
        <div id="emptyPane">
            ${emptyMark}
            <div class="hint">
                ${this.multi? msg("Pick a person or a channel on the left") : msg("Pick a channel on the left, or create one with +")}
            </div>
        </div>`;
    /** First run for the progenitor (not in cross-group view): offer import or a first channel */
    const isFirstRun = !this.multi && this._dvm.threadsZvm.perspective.threads.size == 0 && this.progenitor;
    /** Favorites */
    if (this._mainView == MainViewType.Favorites) {
      centerSide = html`<favorites-view></favorites-view>`
      primaryTitle = msg("Favorites");
    }

    /** render the selected thread */
    if (this._selectedThreadHash && (this._mainView == MainViewType.Thread || this._mainView == MainViewType.MultiThread)) {
      const thread = this._dvm.threadsZvm.perspective.threads.get(this._selectedThreadHash);
      //console.warn("<vines-page>.render() thread", !!thread, this._selectedThreadHash.short);
      if (!thread) {
        console.log("<vines-page>.render() ensurePp");
        this._dvm.threadsZvm.ensurePp(this._selectedThreadHash, GetStrategy.Local);
      } else {
        primaryTitle = latestThreadName(thread.title, thread.pp, this._dvm.threadsZvm);
        const dmThread = this._dvm.threadsZvm.isThreadDm(this._selectedThreadHash);
        if (dmThread) {
          console.log("<vines-page>.render() dmThread", dmThread);
          const profile = this._dvm.profilesZvm.perspective.getProfile(dmThread);
          primaryTitle = (this.multi && this._personNames) || (profile? profile.nickname : "unknown");
        }
        /** Set input bar 'topic' */
        let topic = msg("Reply");
        if (thread.pp.subject.typeName == SpecialSubjectType.SemanticTopic) {
          const pair = this._dvm.threadsZvm.perspective.semanticTopics.get(new ActionId(thread.pp.subject.address));
          if (pair) {
            topic = pair[0];
          }
        }
        /** Check uploading state */
        let pct = 100;
        if (uploadState) {
          /** auto refresh since we can't observe filesDvm */
          delay(5000).then(() => {this.requestUpdate()});
          pct = Math.ceil(uploadState.chunks.length / uploadState.splitObj.numChunks * 100)
        }

        let maybeReplyAuthorName = "unknown"
        if (this._replyToAh) {
          const beadInfo = this._dvm.threadsZvm.perspective.getBeadInfo(this._replyToAh);
          if (beadInfo) {
            const maybeProfile = this._dvm.profilesZvm.perspective.getProfile(beadInfo.author);
            if (maybeProfile) {
              maybeReplyAuthorName = maybeProfile.nickname;
            }
          }
        }

        const isEditOther = this._dvm.threadsZvm.isEditThreadFromPeer(this._selectedThreadHash);
        const canParticipate = this._dvm.threadsZvm.canParticipate(this._selectedThreadHash, this.cell.address.agentId);
        const canDisplayInput = !isEditOther && canParticipate && !uploadState && !this._uploadingFile;

        /** Unified view: a channel is in one group, a DM can be in several */
        const isMultiChannel = this.multi && !dmThread;
        const dnaId = this._dvm.cell.address.dnaId;
        if (isMultiChannel) {
          primaryTitle = "";
        }
        const isWriting = !isMultiChannel || this._isReplyOpen;
        const threadView = this.multi && dmThread
          ? html`
                    <chat-thread-multi-view id="chat-view" .agent=${this._selectedAgent}
                                            .beadAh=${this._selectedBeadAh}></chat-thread-multi-view>`
          : html`
                    <chat-thread-view id="chat-view" .threadHash=${this._selectedThreadHash}
                                      .beadAh=${this._selectedBeadAh}></chat-thread-view>`;

        let typingMsg = "";
        let typers: AgentIdMap<Timestamp> | undefined = this._dvm.perspective.typings.get(this._selectedThreadHash);
        //console.debug("text-input typers", typers);
        if (typers) {
          /* Filter old signals */
          const now = Date.now();
          const typersArray = Array.from(typers.entries())
            .filter(([typer, ts]) => {
              console.debug("typer", typer, now, ts, now - ts);
              return now - ts < 20 * 1000;
            });
          /* Concat names */
          if (typersArray.length > 0) {
            for (const [typer, _ts] of typers) {
              const maybeProfile = this._dvm.profilesZvm.perspective.getProfile(typer);
              const nickname = maybeProfile? maybeProfile.nickname : msg("Unknown");
              typingMsg += nickname + ", "
            }
            typingMsg = typingMsg.slice(0, -2);
            typingMsg += msg(" is typing...");
          }
        }
        const targetBar = !this.multi || !canDisplayInput? html`` : dmThread
          ? html`<dm-target-bar .agent=${this._selectedAgent} .dnaId=${dnaId}></dm-target-bar>`
          : html`<channel-reply-bar .dnaId=${dnaId} .threadHash=${this._selectedThreadHash} ?writing=${this._isReplyOpen}
                                    @open-reply=${() => this.openReply()}></channel-reply-bar>`;
        centerSide = html`
            ${isMultiChannel? html`<channel-group-banner .dnaId=${dnaId} .threadHash=${this._selectedThreadHash}></channel-group-banner>` : html``}
            <presence-panel .hash=${this._selectedThreadHash}></presence-panel>
            ${threadView}
            ${uploadState || this._uploadingFile? html`
                <div id="uploadCard">
                    <div style="padding:5px;">${msg('Uploading file:')} ${uploadState? uploadState.file.name : "..."}
                    </div>
                    <ui5-progress-indicator style="width:100%;" value=${uploadState? pct : 0}></ui5-progress-indicator>
                </div>
            ` : html`
                <div class="reply-info" style="display: ${this._currentCommentRequest? "block" : "none"}">
                    ${msg("About")} "${this._currentCommentRequest? this._currentCommentRequest.subjectName : ''}"
                    <ui5-button icon="delete" design="Transparent"
                                style="border:none; padding:0px"
                                @click=${(_e: any) => {this._currentCommentRequest = undefined;}}></ui5-button>
                </div>
                <div class="reply-to-div" style="display: ${this._replyToAh? "flex" : "none"}; background: var(--vines-surface-2);">
                    ${msg("Replying to")}<span
                        style="font-weight: bold; color: var(--vines-accent); margin-left:3px;">${maybeReplyAuthorName}</span>
                    <div style="flex-grow: 1"></div>
                    <ui5-button icon="decline" design="Transparent"
                                style="border:none; padding:0px"
                                @click=${(_e: any) => {this._replyToAh = undefined;}}></ui5-button>
                </div>
                ${typingMsg? html`<div id="typing-div">${typingMsg}</div>` : html``}
            `}
            ${targetBar}
            ${isWriting? html`<vines-input-bar id="input-bar"
                             style="display: ${canDisplayInput? "block" : "none"}"
                             ?busy=${!!this._waitingForBeadCommit}
                             .topic=${topic}
                             .threadHash=${this._selectedThreadHash}></vines-input-bar>` : html``}
        `;
      }
    }

    /** This agent's profile info */
    let myProfile = this._dvm.profilesZvm.getMyProfile();
    if (!myProfile) {
      myProfile = {nickname: "unknown", fields: {lang: "en"}} as ProfileMat;
    }
    /** The profile's language overrides Moss's. Moss's applies only while the profile has none. */
    let lang = myProfile.fields['lang'];
    if (!lang) {
      lang = this.weServices? this.weServices.getLocale() : "en";
    }
    if (lang != getLocale()) {
      setLocale(lang);
    }

    const avatar = renderAvatar(this, this._dvm.profilesZvm, this.cell.address.agentId, "XS");

    const publicFilesItems = Array.from(this._filesDvm.deliveryZvm.perspective.publicParcels.entries())
      .map(([ppEh, pprm]) => {
        const isLocal = !!this._filesDvm.deliveryZvm.perspective.localPublicManifests.get(ppEh);
        const profile = pprm.author? this._dvm.profilesZvm.perspective.getProfile(pprm.author) : undefined;
        return {
          ppEh: ppEh.b64,
          description: pprm.description,
          timestamp: pprm.creationTs,
          author: profile,
          isLocal,
          isPrivate: false
        } as FileTableItem;
      });
    console.log("publicFilesItems", publicFilesItems.length);
    /** Render File View */
    if (this._mainView == MainViewType.Files) {
      primaryTitle = msg("Shared Files");
      console.log("dFiles this._filesDvm", this._filesDvm);
      console.log("dFiles dnaProperties", this._filesDvm.dnaProperties);
      console.log("dFiles filesDvm cell", this._filesDvm.cell);
      centerSide = html`
          <cell-context .cell=${this._filesDvm.cell} style="height: 100%">
              <div style="height: 100%; display: flex; flex-direction: column; gap: 10px; margin-left:10px; margin-top:10px;">
                  <div style="display: flex; flex-direction: row; gap:15px;">
                      <ui5-button icon="upload-to-cloud" design="Emphasized"
                                  ?disabled=${!!this._file}
                                  @click=${() => this.openFile()}>
                          ${this._file? msg("Uploading...") : msg("Upload File")}
                      </ui5-button>
                  </div>
                  <file-table type="group" notag view nolocal noselect
                              style="flex-grow: 1;"
                              .items=${publicFilesItems}
                              @download=${(e: CustomEvent<EntryId>) => {
                                  console.log("download", e.detail.b64);
                                  /*await*/ this._filesDvm.downloadFile(e.detail)
                              }}
                  ></file-table>
              </div>
          </cell-context>
      `;
    }

    const searchValue = this.shadowRoot!.getElementById("search-field")? (this.shadowRoot!.getElementById("search-field") as Input).value : "";
    const searchParameters = parseSearchInput(searchValue, this._dvm.profilesZvm.perspective);

    let notifSetting = NotifySetting.MentionsOnly; // default
    if (this._selectedThreadHash) {
      notifSetting = this._dvm.threadsZvm.perspective.getNotifSetting(this._selectedThreadHash, this.cell.address.agentId);
    }
    //console.log("<vines-page>.render() notifSettings", notifSetting, this._selectedThreadHash);

    /** Group Info */
//    const groupProfile = determinerGroupProfile(this._dvm.dnaProperties, [this.weServices, 0]);

    /** Get network info for this cell */
      //const sId = this.cell.address.str;
      //const networkInfos = this.appProxy && this.appProxy.networkInfoLogs[sId]? this.appProxy.networkInfoLogs[sId] : [];
      //const networkInfo = networkInfos && networkInfos.length > 0 ? networkInfos[networkInfos.length - 1]![1] : null;

    let topicsLister = html`
            <topics-lister id="topicsLister" 
                           style="display: ${this._listerToShow == "topics-option"? "block" : "none"}"
                           .order=${this._topicOrderType}
                           .showArchivedTopics=${this._canViewArchivedSubjects}
                           .selectedThreadHash=${this._selectedThreadHash}
                           ?stewarded=${this.stewarded}
                           ?steward=${this.steward}
                           @createThreadClicked=${(e: CustomEvent<ActionId>) => {
                              if (!this.canEditStructure) return;
                              this._createTopicHash = e.detail;
                              /*await*/ this.createThreadDialogElem.open = true;
                          }}>
            </topics-lister>
        `;
    let  mineLister = html`
            <my-threads-lister id="mineLister"
                               style="display: ${this._listerToShow == "mine-option"? "block" : "none"}"
                               ?collapsed=${this._collapseAll}
                               .showArchivedSubjects=${this._canViewArchivedSubjects}
                               .selectedThreadHash=${this._selectedThreadHash}
                               @createThreadClicked=${(e: CustomEvent<ActionId>) => {
                                  this._createTopicHash = e.detail;
                                  /*await*/ this.createThreadDialogElem.open = true;
                              }}>
            </my-threads-lister>
        `;
    let toolLister = html`
        <tool-lister   id="toolLister"
                       style="display: ${this._listerToShow == "tools-option"? "block" : "none"}"
                       ?collapsed=${this._collapseAll}
                       .selectedThreadHash=${this._selectedThreadHash}
    ></tool-lister>`;


    const dmLister = this.multi? html`
        <dm-multi-lister nobtn
                         .showArchived=${this._canViewArchivedSubjects}
                         .selectedAgent=${this._selectedAgent}
                         .hiddenGroups=${this._hiddenGroups}
                         @createNewDm=${(_e: any) => {
                             const dialog = this.shadowRoot!.getElementById("pick-agent-dialog") as Dialog;
                             /*await*/ dialog.open = true;
                         }}
        ></dm-multi-lister>
    ` : html`
        <dm-lister id="dmLister" nobtn
                   .order=${this._topicOrderType}
                   .showArchived=${this._canViewArchivedSubjects}
                   .selectedThreadHash=${this._selectedThreadHash}
                   @createNewDm=${(_e: any) => {
                       const dialog = this.shadowRoot!.getElementById("pick-agent-dialog") as Dialog;
                       /*await*/ dialog.open = true;
                   }}
        ></dm-lister>
    `;


    let hisLister = html`
        <history-lister id="hisLister"
                        ?collapsed=${this._collapseAll}
                        .showArchived=${this._canViewArchivedSubjects}
                        .selectedThreadHash=${this._selectedThreadHash}
                        .threadStack=${this._threadStack}
        ></history-lister>
    `;
    hisLister = html``;

    const toggleLeftBtn = html`
        <ui5-button icon="open-command-field" tooltip=${msg("Show side panel")}
                    class="${this._canShowLeft? "pressed" : ""}                    
                    slot=" startButton"
        style="margin-right:5px; display: ${this._canShowLeft? "none" : ""}"
        @click=${(_e: any) => this._canShowLeft = true} >
        </ui5-button>
    `;

    let maybeBackBtn = html``;
    let commentButton = html``;
    let deleteChannelButton = html``;
    let thread: Thread | undefined = undefined;
    if (this._selectedThreadHash) {
      thread = this._dvm.threadsZvm.perspective.threads.get(this._selectedThreadHash);
      if (thread) {
        /* Get subject and set back button */
        if (thread.pp.subject.typeName == SpecialSubjectType.EntryBead
          || thread.pp.subject.typeName == SpecialSubjectType.TextBead
          || thread.pp.subject.typeName == SpecialSubjectType.AnyBead
          || thread.pp.subject.typeName == SpecialSubjectType.EncryptedBead) {
          const subjectAh = new ActionId(thread.pp.subject.address);
          const subjectBead = this._dvm.threadsZvm.perspective.getBeadInfo(subjectAh);
          if (subjectBead) {
            maybeBackBtn = html`
                <ui5-button icon="nav-back" slot="startButton"
                            @click=${(_e: any) => this.dispatchEvent(beadJumpEvent(subjectAh))}></ui5-button>`;
          }
        }

        /** Determine comment button */
        const maybeCommentThread: ActionId | null = this.threadsPerspective.getCommentThreadForSubject(this._selectedThreadHash);
        let hasUnreadComments = false;
        if (maybeCommentThread != null) {
          hasUnreadComments = this.threadsPerspective.unreads.has(maybeCommentThread);
        }
        const commentRequest: CommentRequest = {
            maybeCommentThread,
            subjectHashB64: this._selectedThreadHash.b64,
            subjectType: SpecialSubjectType.ParticipationProtocol,
            subjectName: thread!.title,
            viewType: "side"
        };
        const commentClickedEvent = {detail: commentRequest,  bubbles: true, composed: true} as CustomEvent<CommentRequest>;
        //console.log("<topics-lister> maybeCommentThread", maybeCommentThread, hasUnreadComments);
        /** One button whether or not the discussion exists yet: opening it creates it */
        commentButton = html`
            <ui5-button icon="discussion"
                        tooltip=${hasUnreadComments? msg("New in channel discussion") : msg("Channel discussion")}
                        design=${hasUnreadComments? "Negative" : "Transparent"}
                        @click=${(e: any) => {
                            e.stopPropagation();
                            this.onCommentingClicked(commentClickedEvent)
                        }}></ui5-button>`;
        if (thread.pp.moderation.canDeleteThread && thread.pp.moderation.moderators.length == 1
          && new AgentId(thread.pp.moderation.moderators[0]!).equals(this.cell.address.agentId)) {
          deleteChannelButton = html`
              <ui5-button id="delete-channel-btn" icon="delete" tooltip=${msg("Delete Channel (cannot be undone)")} design="Transparent"
                          style="border:none; padding:0px;"
                          @click="${(_e: any) => this.onDeleteChannel(this._selectedThreadHash!, thread!)}"></ui5-button>            
          `;
        }
      }
    }

    /* Custom Segmented buttons */
    /** Show Cross-view or group-view */
    const topLeft = html`
        <!-- Top bar: places on the left, list actions on the right -->
        <div id="topBar">
            <ui5-button icon="close-command-field" design="Transparent" class="top-btn" tooltip=${msg('Close side panel')}
                        @click=${(_e: any) => this._canShowLeft = false}></ui5-button>
            <ui5-button icon="favorite-list" design="Transparent" tooltip=${msg("Favorites")}
                        class="top-btn ${this._mainView == MainViewType.Favorites? "active" : ""}"
                        @click=${() => this.dispatchEvent(favoritesJumpEvent())}></ui5-button>
            <ui5-button icon="documents" design="Transparent" tooltip=${msg("Files")}
                        class="top-btn ${this._mainView == MainViewType.Files? "active" : ""}"
                        @click=${() => this.dispatchEvent(filesJumpEvent())}></ui5-button>
            <span style="flex-grow:1"></span>
            <ui5-button id="viewMenuBtn" icon="show" design="Transparent" class="top-btn" tooltip=${msg("View options")}
                        @click=${(_e: any) => {
                            const menu = this.shadowRoot!.getElementById("viewMenu") as Menu;
                            const btn = this.shadowRoot!.getElementById("viewMenuBtn") as Button;
                            menu.opener = btn; menu.open = !menu.open;
                        }}></ui5-button>
            ${this._listerToShow == "topics-option" && this.canEditStructure? html`
                <ui5-button icon="add" design="Transparent" class="top-btn"
                            tooltip=${msg("New Category")}
                            @click=${(_e: any) => this.createTopicDialogElem.open = true}></ui5-button>` : html``}
        </div>
        <ui5-menu id="viewMenu" @item-click=${(e: any) => this.onViewMenu(e)}>
            ${this.weServices? html`
                <ui5-menu-item id="view-topics" text=${msg("Channels")}
                               icon=${this._listerToShow == "topics-option"? "accept" : nothing}></ui5-menu-item>
                <ui5-menu-item id="view-mine" text=${msg("My activity")}
                               icon=${this._listerToShow == "mine-option"? "accept" : nothing}></ui5-menu-item>
                <ui5-menu-item id="view-tools" text=${msg("Threads by tool")}
                               icon=${this._listerToShow == "tools-option"? "accept" : nothing}></ui5-menu-item>` : html``}
            ${this.weServices? html`<ui5-menu-separator></ui5-menu-separator>` : html``}
            <ui5-menu-item id="expandAll" icon="expand-all" text=${msg("Expand all")}></ui5-menu-item>
            <ui5-menu-item id="collapseAll" icon="collapse-all" text=${msg("Collapse all")}></ui5-menu-item>
            <ui5-menu-separator></ui5-menu-separator>
            <ui5-menu-item id="sort-custom" text=${msg("Custom order")}
                           icon=${this._topicOrderType == "custom"? "accept" : nothing}></ui5-menu-item>
            <ui5-menu-item id="sort-alpha" text=${msg("Sort alphabetically")}
                           icon=${this._topicOrderType == "alpha"? "accept" : nothing}></ui5-menu-item>
            <ui5-menu-item id="sort-chrono" text=${msg("Sort by creation time")}
                           icon=${this._topicOrderType == "chrono"? "accept" : nothing}></ui5-menu-item>
            <ui5-menu-separator></ui5-menu-separator>
            <ui5-menu-item id="toggleHidden" text=${msg("Show hidden items")}
                           icon=${this._canViewArchivedSubjects? "accept" : nothing}></ui5-menu-item>
            <ui5-menu-separator></ui5-menu-separator>
            <ui5-menu-item id="markRead" icon="email-read" text=${msg("Mark all as read")}></ui5-menu-item>
        </ui5-menu>
    `;

    const filteredInbox = this._dvm.threadsZvm.perspective.filteredInbox();
    //console.log("filteredInbox", filteredInbox);

    const dmSign = html`
        <div id="dmSign" style="cursor: pointer; z-index: 100"
             @click=${() => {
                 const div = this.shadowRoot!.getElementById("listerGroup") as HTMLElement;
                 if (div) {
                     div.scrollTop = div.scrollHeight - div.clientHeight;
                 }
             }}>
            <ui5-icon name="arrow-bottom" style="color: var(--vines-ink); margin-right: 3px;"></ui5-icon>
            <div>${msg("DMs")}</div>
        </div>`;

    const leftSide = this.multi? html`
        ${dmSign}
        <div style="display:flex; align-items:center; gap:8px; height:44px; margin:0 5px 8px 10px; min-width:0">
            <div style="flex-grow:1; overflow:hidden; white-space:nowrap; text-overflow:ellipsis; font-size:1.1rem">
                ${msg("Unified group view")}
            </div>
            <group-filter .hiddenGroups=${this._hiddenGroups}
                          @hidden-groups=${(e: CustomEvent<Set<string>>) => this.setHiddenGroups(e.detail)}></group-filter>
        </div>
        <div id="listerGroup" style="display:flex; flex-direction:column; overflow:auto">
            ${dmLister}
            <channels-multi-lister .selectedThreadHash=${this._selectedAgent? undefined : this._selectedThreadHash}
                                   .selectedDnaId=${this._dvm.cell.address.dnaId}
                                   .hiddenGroups=${this._hiddenGroups}></channels-multi-lister>
            <div style="min-height: 50px"></div>
        </div>
    ` : html`
        ${topLeft}
        ${dmSign}
        <div id="listerGroup" style="display: flex; flex-direction: column; overflow: auto">
            ${mineLister}
            ${topicsLister}
            ${toolLister}
            ${hisLister}
            ${dmLister}
            <div style="min-height: 50px"></div>
        </div>
    `;

    const happJoinInfo = this.happJoinInfo();
    const myNickname = myProfile.nickname;

    /** Render all */
    return html`
        <div id="mainDiv"
             @commenting-clicked=${this.onCommentingClicked}
             @reply-clicked=${this.onReplyClicked}
             @select-group-thread=${this.onSelectGroupThread}
             @edit-channel-clicked=${this.onEditChannelClicked}
             @edit-topic-clicked=${this.onEditTopicClicked}
             @merge-topic-clicked=${this.onMergeTopicClicked}>

            <div id="leftSide" class="leftSide ${this._canShowLeft? "" : "closed"}"
                 style="width:${this._leftWidth}px; min-width:${this._leftWidth}px; max-width:${this._leftWidth}px;">
                ${leftSide}
                <div style="flex-grow: 1"></div>
                <!-- Not in the unified view: the profile and all of the settings are those of one group.
                     Hidden, not left out: the page looks up the popovers in it. -->
                <div id="profile-row" style=${this.multi? "display:none" : nothing}>
                    <div style="display: flex; flex-direction:row; align-items: center; flex-grow:1; min-width: 0; margin-left:2px">
                        ${avatar}
                        <div id="myNickname">${myNickname}</div>
                    </div>
                    <ui5-button id="settingsBtn" class="bottom-btn"
                                design="Transparent" icon="action-settings" tooltip=${msg("Settings")}
                                @click=${(_e: any) => {
                                    const settingsMenu = this.shadowRoot!.getElementById("settingsMenu") as Menu;
                                    const settingsBtn = this.shadowRoot!.getElementById("settingsBtn") as Button;
                                    settingsMenu.opener = settingsBtn; settingsMenu.open = !settingsMenu.open;
                                }}>
                    </ui5-button>
                    <ui5-menu id="settingsMenu" header-text=${msg("Settings")}
                              @item-click=${(e: any) => this.onSettingsMenu(e)}>
                        <ui5-menu-item id="editProfileItem" text=${msg("Edit Profile")}
                                       icon="user-edit"></ui5-menu-item>
                        ${globalThis.IS_TAURI
                                ? html`<ui5-menu-item id="gotoadmin" icon="share" text=${msg("Change group")}></ui5-menu-item>` 
                                : html`<ui5-menu-item id="shareNetwork" icon="cloud" text=${msg("Share invite code")} ></ui5-menu-item>`}                        
                        <ui5-menu-separator></ui5-menu-separator>
                        <ui5-menu-item id="peersItem" text=${msg("Online peers")} icon="group"></ui5-menu-item>
                        <ui5-menu-item id="networkHealthItem" text=${msg("Network health")}
                                       icon="electrocardiogram"></ui5-menu-item>
                        <ui5-menu-separator></ui5-menu-separator>
                        <ui5-menu-item id="exportItem" text=${msg('Export')} icon="save"></ui5-menu-item>
                        ${this.canEditStructure? html`
                        <ui5-menu-item id="importCommitItem" text=${msg("Import")}
                                       icon="open-folder"></ui5-menu-item>` : html``}
                        <!-- <ui5-menu-item id="importOnlyItem" text=${msg("Import temporarily")}
                                       icon="open-folder"></ui5-menu-item> -->
                        <ui5-menu-item id="dumpItem" text="Dump Threads logs"></ui5-menu-item>                         
                        ${HAPP_BUILD_MODE == HappBuildModeType.Retail? html`
                            <ui5-menu-separator></ui5-menu-separator>
                            <ui5-menu-item id="bugItem" text=${msg("Report Bug")} icon="marketing-campaign"></ui5-menu-item>
                        ` : html`
                            <!-- <ui5-menu-item id="syncItem" text="Probe peers for content"
                                           icon="download-from-cloud"></ui5-menu-item> -->
                            <ui5-menu-separator></ui5-menu-separator>
                            <ui5-menu-item id="exportAllItem" text="Export probeAll" icon="save"></ui5-menu-item>
                            <ui5-menu-item id="eraseItem" text="Erase logs"></ui5-menu-item>
                            <ui5-menu-item id="dumpFilesItem" text="Dump Files logs"></ui5-menu-item>
                            <ui5-menu-item id="dumpNetworkItem" text="Dump Network logs"></ui5-menu-item>
                        `}
                        <ui5-menu-item id="__version" disabled text="v${APP_VERSION}"></ui5-menu-item>
                    </ui5-menu>

                    <!-- Network Health Panel -->
                    <ui5-popover id="networkPopover"
                                 @open=${() => this.openLiveNetworkView("health")}
                                 @close=${() => this.closeLiveNetworkView("health")}>
                        <div slot="header"
                             style="display:flex; flex-direction:row; width:100%; margin:5px; font-weight: bold;">
                            <abbr title=${this.cell.address.dnaId.b64}>${msg("Network Health")}</abbr>
                            <div style="flex-grow: 1;"></div>
                        </div>
                        <network-health-panel id="nhp" style="max-width: 100%;"></network-health-panel>
                        <div slot="footer"
                             style="display:flex; flex-direction:row; gap: 10px; width:100%; margin:5px; margin-right:0px;">
                            <div style="flex-grow: 1;"></div>
                            ${this.statsSource?.fromMoss? html`` : this.networkCaller.isLooping()
                                    ? html`<ui5-button style="border-color: var(--vines-negative); color: var(--vines-negative)" 
                                            @click=${() => {
                                                this.dispatchEvent(new CustomEvent<boolean>('loop-network-info', {
                                                    detail: false, bubbles: true, composed: true
                                                }));
                                                this.requestUpdate();
                                                const elem = this.shadowRoot!.getElementById("nhp") as LitElement;
                                                if (elem) {
                                                    elem.requestUpdate();
                                                }
                                            }}>
                                        ${msg('Stop')}
                                    </ui5-button>`
                                    :html`<ui5-button @click=${() => {
                                        this.dispatchEvent(new CustomEvent<boolean>('loop-network-info', {
                                            detail: true, bubbles: true, composed: true
                                        }));
                                        this.requestUpdate();
                                        const elem = this.shadowRoot!.getElementById("nhp") as LitElement;
                                        if (elem) {
                                            elem.requestUpdate();
                                        }
                                    }}>${msg('Start')}
                                    </ui5-button>`
    }
                            <ui5-button design="Emphasized" @click=${() => {
                                const popover = this.shadowRoot!.getElementById("networkPopover") as Popover;
                                if (popover.open) {
                                    popover.open = false;
                                }
                            }}>
                                ${msg('Close')}
                            </ui5-button>
                        </div>
                    </ui5-popover>
                    <!-- APK link -->
                    <ui5-popover id="apkPopover">
                        <h3 style="margin:0px; margin-bottom:10px;">
                            <div style="width: fit-content; margin:auto; margin-bottom:5px;">${msg('APK download link')}</div>
                            <div id="popover-happ" style="cursor:pointer"
                                 @click=${async () => {
                                     console.debug("writing to clipboard: " + APK_LINK);
                                     await navigator.clipboard.writeText(APK_LINK);
                                     toasty(msg("Download link copied to clipboard"), undefined, this);
                                 }}>
                            </div>
                        </h3>
                        <div id="qrcode-apk" style="width:100%"></div>
                        <a .href=${APK_LINK} target="_blank" style="width:100%; word-wrap:break-word">${APK_LINK}</a>
                    </ui5-popover>
                    <!-- Share Network -->
                    <ui5-popover id="shareNetworkPopover">
                        <div slot="header"
                             style="display:flex; flex-direction:row; width:100%; margin:5px; font-weight: bold;">
                            ${msg("Invite Code")}
                            <div style="flex-grow: 1;"></div>
                        </div>
                        <div>${msg('Share this code to give access to this group')}:</div>
                        <sl-tooltip placement="left" style="--show-delay: 500; --max-width: 800px;">
                            <div slot="content" style="display: flex; flex-direction:column; gap:4px;">
                                <div>happId: ${happJoinInfo?.happId}</div>
                                <div>customName: ${happJoinInfo?.customName}</div>
                                <div style="overflow: hidden">happSha256: ${happJoinInfo?.happSha256}</div>
                                <div>networkSeed: ${happJoinInfo?.networkSeed}</div>
                                <div>bootstrapUrls: ${happJoinInfo?.bootstrapUrls}</div>
                            </div>
                            <div id="qrcode-space" style="width:100%; cursor:help;"></div>
                        </sl-tooltip>
                        <div slot="footer"
                             style="display:flex; flex-direction:row; gap:10px; width:100%; margin:5px; margin-right:0px;">
                            <div style="flex-grow: 1;"></div>
                            <ui5-button slot="footer" design="Transparent"
                                        @click=${async () => {
                                            const popover0 = this.shadowRoot!.getElementById("shareNetworkPopover") as Popover;
                                            if (popover0.open) {
                                                popover0.open = false;
                                            }
                                            const popover = this.shadowRoot!.getElementById("apkPopover") as Popover;
                                            const btn = this.shadowRoot!.getElementById("settingsBtn") as HTMLElement;
                                            if (popover && btn) {
                                                /*await*/ popover.opener = btn; popover.open = true;
                                            }}}>
                                ${msg('Android App')}
                            </ui5-button>
                            <ui5-button slot="footer" design="Emphasized"
                                        @click=${async () => {
                                            const popover = this.shadowRoot!.getElementById("shareNetworkPopover") as Popover;
                                            if (popover.open) {
                                                popover.open = false;
                                            }
                                            await navigator.clipboard.writeText(this.happShareCode());
                                            toasty(msg("Copied share code to clipboard"));
                                        }}>${msg('Copy Invite Code')}
                            </ui5-button>
                        </div>
                    </ui5-popover>
                </div>
                <div class="resize-handle right" @pointerdown=${(e: PointerEvent) => this.startResize(e, "left")}></div>
            </div>
            <div id="mainSide">
                <div id="topicBar">
                    ${toggleLeftBtn}
                    ${maybeBackBtn}
                    <div id="primaryTitle"
                         @click=${(e: any) => {
                             e.stopPropagation();
                             if (this._selectedThreadHash) {
                                 this.dispatchEvent(new CustomEvent<ShowRulesEvent>('show-rules', {
                                     detail: {
                                         ppAh: this._selectedThreadHash,
                                         x: e.clientX,
                                         y: e.clientY
                                     }, bubbles: true, composed: true
                                 }));
                             }
                         }}>
                        ${primaryTitle}
                    </div>
                    ${this._selectedThreadHash === undefined || !thread
                            ? html``
                            : html`
                                <div id="topBarChannelBtns" style="margin-left: 25px; display: flex;">

                                    ${!this.multi && this.cell.address.agentId.equals(thread.author)? html`
                                        <ui5-button id=${"edit-" + this._selectedThreadHash.b64} icon="edit"
                                                    tooltip=${msg("Edit Title")} design="Transparent"
                                                    @click=${(_e: any) => {/*await */
                                                        this.onEditChannelClicked({
                                                            detail: this._selectedThreadHash!,
                                                            bubbles: true,
                                                            composed: true
                                                        } as CustomEvent<ActionId>)
                                                    }}></ui5-button>` : html``}

                                    <ui5-button id="notifSettingsBtn"
                                                icon="bell" design="Transparent"
                                                tooltip=${msg('Notifications Settings')}
                                                @click=${() => {
                                                    console.log("notifSettingsBtn.click()");
                                                    const popover = this.shadowRoot!.getElementById("notifSettingsPopover") as Popover;
                                                    if (popover.open) {
                                                        popover.open = false;
                                                        return;
                                                    }
                                                    const shellbar = this.shadowRoot!.getElementById("topicBar");
                                                    if (!shellbar) {
                                                        console.error("Missing topicBar HTML Element");
                                                    }
                                                    popover.opener = shellbar!; popover.open = true;
                                                }}>
                                    </ui5-button>

                                    <copy-wal-button .dnaId=${this.cell.address.dnaId}
                                                     .hash=${this._selectedThreadHash}
                                                     name=${msg("Channel")}
                                                     style="color: var(--vines-ink); display: block;"></copy-wal-button>
                                    ${commentButton}
                                    ${this.multi? html`` : deleteChannelButton}
                                </div>
                            `
                    }
                    <div style="flex-grow: 1"></div>
                    <ui5-input id="search-field" placeholder=${msg('Search')} show-clear-icon
                               @input=${(e: any) => {
                                   console.log("<search-field> @input", e.keyCode, e);
                                   let searchElem = this.shadowRoot!.getElementById("search-field") as Input;
                                   let searchPopElem = this.shadowRoot!.getElementById("searchPopover") as Popover;
                                   if (searchElem.value == "") {
                                       searchPopElem.open = false;
                                       this._canShowSearchResults = false;
                                       this.requestUpdate(); // important
                                       return;
                                   }
                                   searchPopElem.opener = searchElem; searchPopElem.preventInitialFocus = true; searchPopElem.open = true;
                                   searchPopElem.headerText = `${msg("SEARCH FOR")}: ${searchElem.value}`;
                               }}
                               @keypress=${(e: any) => {
                                   console.log("<search-field> @keypress", e.keyCode, e);
                                   let searchElem = this.shadowRoot!.getElementById("search-field") as Input;
                                   let searchPopElem = this.shadowRoot!.getElementById("searchPopover") as Popover;
                                   //let searchResultElem = this.shadowRoot!.getElementById("search-result-panel") as Popover;
                                   if (searchElem.value != "") {
                                       if (e.keyCode === 13) {
                                           searchPopElem.open = false;
                                           this._canShowSearchResults = true;
                                           this.requestUpdate(); // important
                                       } else {
                                           if (!searchPopElem.open) {
                                               searchPopElem.opener = searchElem; searchPopElem.preventInitialFocus = true; searchPopElem.open = true;
                                           }
                                       }
                                   } else {
                                       // TODO: check if this code branch is actually useful
                                       this._canShowSearchResults = false;
                                       this.requestUpdate(); // important
                                   }
                               }}
                    >
                        <ui5-icon slot="icon" name="search"></ui5-icon>
                    </ui5-input>
                    <div style="flex-grow: 1"></div>
                    <div id="topBarBtnGroup">
                        ${
                                HAPP_BUILD_MODE == HappBuildModeType.Retail? html`` : /*html``*/
                                        html`<ui5-button icon="developer-settings"
                                                         @click=${() => this._canShowDebug = !this._canShowDebug}></ui5-button>`
                        }
                        <ui5-button id="sync-button" icon="synchronize"  tooltip=${msg('synchronize')}
                                    @click=${() => {
                                        const btn = this.shadowRoot!.getElementById("sync-button")!;
                                        btn.classList.add('spinning');
                                        setTimeout(() => {
                                            btn.classList.remove('spinning');
                                            //isRotating = false;
                                        }, 1000);
                                        this._filesDvm.probeAll(GetStrategy.Network);
                                        this._dvm.probeAll(GetStrategy.Network);
                                        this.requestUpdate();
                        }}></ui5-button>
                        <!-- The inbox is of one group. The unified view shows mentions in its list. -->
                        <div style="display:${this.multi? "none" : "flex"}; flex-direction: row-reverse; align-items: center;">
                            <ui5-button icon="inbox" tooltip=${msg('Inbox')}
                                        style="color: ${filteredInbox.length? "var(--vines-accent-soft)" : ""}"
                                        @click=${() => {
                                            console.log("inboxButton.click()")
                                            const popover = this.shadowRoot!.getElementById("notifPopover") as Popover;
                                            if (popover.open) {
                                                popover.open = false;
                                                return;
                                            }
                                            const shellbar = this.shadowRoot!.getElementById("topicBar");
                                            popover.opener = shellbar!; popover.open = true;
                                        }}>
                                ${filteredInbox.length? html`<span class="numberBadge">${filteredInbox.length}</span>` : html``}
                            </ui5-button>
                        </div>
                        <all-groups-button ?multi=${this.multi}></all-groups-button>
                    </div>
                </div>

                <ui5-popover id="searchPopover" header-text="SEARCH FOR: " hide-arrow placement="Bottom"
                             horizontal-align="Stretch">
                    <div class="popover-content">
                        <ui5-list selection-mode="None" separators="None">
                          <ui5-li-group class="search-group-header" header-text=${msg("Search Options")}>
                            <ui5-li @click=${(_e: any) => this.addSearch("in:")}><b>in:</b> <i>thread</i></ui5-li>
                            <ui5-li @click=${(_e: any) => this.addSearch("from:")}><b>from:</b> <i>user</i></ui5-li>
                            <ui5-li @click=${(_e: any) => this.addSearch("mentions:")}><b>mentions:</b> <i>user</i>
                            </ui5-li>
                            <ui5-li @click=${(_e: any) => this.addSearch("before:")}><b>before:</b> <i>date</i></ui5-li>
                            <ui5-li @click=${(_e: any) => this.addSearch("after:")}><b>after:</b> <i>date</i></ui5-li>
                          </ui5-li-group>
                        </ui5-list>
                    </div>
                </ui5-popover>

                <ui5-popover id="notifPopover" header-text=${msg('Inbox')} placement="Bottom" horizontal-align="End"
                             hide-arrow style="max-width: 500px">
                    <notification-list></notification-list>
                </ui5-popover>

                <ui5-popover id="notifSettingsPopover" placement="Bottom" horizontal-align="Start" hide-arrow
                             header-text=${msg("Notification settings for this channel")}>
                    <div style="flex-direction: column; display: flex">
                        <ui5-radio-button id="notifSettingsAll" name="GroupA" text=${msg("All Messages")}
                                          @change=${(_e: any) => this.onNotifSettingsChange()}
                                          ?checked=${(notifSetting == NotifySetting.AllMessages) as Boolean}>
                        </ui5-radio-button>
                        <ui5-radio-button id="notifSettingsMentions" name="GroupA"
                                          text=${msg("Mentions and Replies Only")}
                                          @change=${(_e: any) => this.onNotifSettingsChange()}
                                          ?checked=${(notifSetting == NotifySetting.MentionsOnly) as Boolean}></ui5-radio-button>
                        <ui5-radio-button id="notifSettingsNever" name="GroupA" text=${msg("Never")}
                                          @change=${(_e: any) => this.onNotifSettingsChange()}
                                          ?checked=${(notifSetting == NotifySetting.Never) as Boolean}></ui5-radio-button>
                    </div>
                </ui5-popover>

                <div id="lowerSide">
                    <div id="centerSide">
                        ${centerSide}
                    </div>
                    ${this._canShowComments? html`
                        <!-- .subjectName="${this._selectedCommentThreadSubjectName}" -->
                        <div id="commentSide" style="min-width:${this._commentWidth}px; max-width:${this._commentWidth}px;">
                            <comment-thread-view id="comment-view"
                                                 ?busy=${!!this._waitingForBeadCommit}
                                                 .threadHash=${this._selectedCommentThreadHash}
                                                 showInput="true"
                                                 @close=${(_e: any) => this._canShowComments = false}></comment-thread-view>
                            <div class="resize-handle left" @pointerdown=${(e: PointerEvent) => this.startResize(e, "comment")}></div>
                        </div>` : html``}
                    ${this._canShowSearchResults? html`
                                <div id="rightSide">
                                    <search-result-panel .parameters=${searchParameters}></search-result-panel>
                                </div>`
                            : html``}
                    ${HAPP_BUILD_MODE === HappBuildModeType.Retail? html`` : html`
                        <vines-graph id="debugSide" .threadHash=${this._debugThreadAh}
                                     style="display:${this._canShowDebug? 'block' : 'none'};background: var(--vines-surface-tint);"></vines-graph>
                        <!-- <anchor-tree id="debugSide"
                        style="display:${this._canShowDebug? 'block' : 'none'};background: var(--vines-surface-tint);"></anchor-tree> -->
                    `}
                </div>
            </div>
            <!-- DIALOGS -->
            <ui5-dialog id="first-run-dialog" header-text=${msg("Get started")} style="width: 640px; max-width: 95vw;"
                        .open=${isFirstRun && !this._firstRunDismissed}
                        @close=${() => this._firstRunDismissed = true}>
                <import-panel
                        @import-requested=${(_e: CustomEvent) => {
                          loadImportFile(this._dvm as ThreadsDvm, this.onImportFile);
                        }}
                        @create-channel-requested=${(_e: CustomEvent) => this.onCreateFirstChannel()}
                ></import-panel>
            </ui5-dialog>
            <ui5-dialog id="wait-dialog">
                <ui5-busy-indicator delay="0" size="L" active
                                    style="padding-top:20px; width:100%;"></ui5-busy-indicator>
            </ui5-dialog>
            <ui5-dialog id="view-agents-dialog" style="width:600px;" header-text=${msg('Peers')}
                        @open=${() => this.openLiveNetworkView("peers")}
                        @close=${() => this.closeLiveNetworkView("peers")}>
                <peer-list id="peer-status-list"
                           @avatar-clicked=${async (e: any) => {
                               e.stopPropagation();
                               console.log("@avatar-clicked", e.detail);
                               this.dispatchEvent(new CustomEvent<ShowProfileEvent>('show-profile', {
                                   detail: {
                                       agentId: e.detail,
                                       x: window.innerWidth / 2,
                                       y: window.innerHeight / 2
                                   }, bubbles: true, composed: true
                               }));
                           }}>
                </peer-list>
                <div class="dialog-footer" style="margin-top: 10px;">
                <ui5-button
                        @click=${(_e: any) => {
                            const dialog = this.shadowRoot!.getElementById("view-agents-dialog") as Dialog;
                            dialog.open = false
                        }}>
                    ${msg("Close")}
                </ui5-button>
                ${this.networkCaller.isLooping()? html`
                    <ui5-button
                               @click=${() => {
                                    this.dispatchEvent(new CustomEvent<boolean>('loop-network-info', {
                                        detail: false, bubbles: true, composed: true
                                    }));
                                    this.requestUpdate();
                                    const elem = this.shadowRoot!.getElementById("peer-status-list") as LitElement;
                                    if (elem) {
                                        elem.requestUpdate();
                                    }
                                }}>
                        ${msg('Stop pinging')}
                    </ui5-button>
                ` : html`
                    <ui5-button design="Emphasized"
                                @click=${() => {
                                    this.dispatchEvent(new CustomEvent<boolean>('loop-network-info', {
                                        detail: true, bubbles: true, composed: true
                                    }));
                                    this.requestUpdate();
                                    const elem = this.shadowRoot!.getElementById("peer-status-list") as LitElement;
                                    if (elem) {
                                        elem.requestUpdate();
                                    }
                    }}>
                        ${msg("Ping peers")}
                    </ui5-button>
                `}
            </div>
            </ui5-dialog>
            <!-- View members dialog -->
            <ui5-dialog id="pick-agent-dialog" style="width:600px;" header-text=${msg('Select a peer')}>
                ${this.multi? html`
                <new-dm-picker .dnaId=${this._dvm.cell.address.dnaId} @new-dm=${this.onNewDm}></new-dm-picker>` : html`
                <peer-list id="message-peer-list"
                        @avatar-clicked=${async (e: any) => {
                            console.log("@avatar-clicked", e.detail)
                            const dialog = this.shadowRoot!.getElementById("pick-agent-dialog") as Dialog;
                            dialog.open = false;
                            const ppAh = await this._dvm.threadsZvm.createDmThread(e.detail, this.weServices);
                            this.dispatchEvent(threadJumpEvent(ppAh));
                        }}>
                </peer-list>`}
                <div class="dialog-footer" style="margin-top: 10px;">
                <ui5-button
                        @click=${(_e: any) => {
                            const dialog = this.shadowRoot!.getElementById("pick-agent-dialog") as Dialog;
                            dialog.open = false
                        }}>
                    ${msg("Cancel")}
                </ui5-button>
                ${this.multi? html`` : this.networkCaller.isLooping()? html`
                    <ui5-button
                               @click=${() => {
                                   this.dispatchEvent(new CustomEvent<boolean>('loop-network-info', {
                                       detail: false, bubbles: true, composed: true
                                   }));
                                   this.requestUpdate();
                                   const elem = this.shadowRoot!.getElementById("message-peer-list") as LitElement;
                                   if (elem) {
                                       elem.requestUpdate();
                                   }
                               }}>
                        ${msg('Stop pinging')}
                    </ui5-button>
                ` : html`
                    <ui5-button design="Emphasized"
                                @click=${() => {
                                    this.dispatchEvent(new CustomEvent<boolean>('loop-network-info', {
                                        detail: true, bubbles: true, composed: true
                                    }));
                                    this.requestUpdate();
                                    const elem = this.shadowRoot!.getElementById("message-peer-list") as LitElement;
                                    if (elem) {
                                        elem.requestUpdate();
                                    }
                                }}>
                        ${msg("Ping peers")}
                    </ui5-button>
                `}
            </div>
            </ui5-dialog>
            <!-- View Rules Dialog/Popover -->
            <ui5-popover id="rulesPop" placement="Right" hide-arrow allow-target-overlap
                         style="min-width: 0px; max-width: 800px;">
                <rules-view id="rulesPanel"></rules-view>
            </ui5-popover>
            <!-- Profile Dialog/Popover -->
            <ui5-popover id="profilePop" hide-arrow allow-target-overlap placement="Right" style="min-width: 0px;">
                <profile-panel id="profilePanel"
                               @edit-profile=${(_e: any) => (this.shadowRoot!.getElementById("profilePop") as Popover).open = false}
                               @vines-input-commit=${(e: CustomEvent<VinesInputEvent>) => {
                                   e.stopPropagation(); /*e.preventDefault();*/
                                   console.log("onInputCommit.ProfilePanel()", e.detail);
                                   if (!e.detail.text) throw Error("Missing text in input event");
                                   /*await*/ this.publishDmFromProfilePanel(e.detail.text);
                                   const profilePopElem = this.shadowRoot!.getElementById("profilePop") as Popover;
                                   if (profilePopElem.open) {
                                       profilePopElem.open = false;
                                   }
                               }}
                ></profile-panel>
            </ui5-popover>
            <ui5-dialog id="profile-dialog" header-text=${msg("Edit Profile")}>
                <vines-edit-profile
                        allowCancel
                        .profile=${myProfile}
                        .saveProfileLabel=${msg('Edit Profile')}
                        @cancel-edit-profile=${() => this.profileDialogElem.open = false}
                        @save-profile=${(e: CustomEvent) => this.onSaveProfile(e.detail)}
                ></vines-edit-profile>
            </ui5-dialog>
            <!-- Import Dialog -->
            <ui5-dialog id="import-dialog" header-text=${msg("Import Data")}>
                <div slot="header" style="display:flex; flex-direction: row; width:100%; align-items:center;">
                    <h3 >IMPORT DATA</h3>
                    <div style="flex-grow: 1"></div>
                    <ui5-button slot="footer"
                                @click=${() => this.importDialogElem.open = false}>
                        ${msg('Close')}
                    </ui5-button>
                </div>
                <import-panel
                        @import-requested=${(e: CustomEvent<boolean>) => {
                          if (!e.detail) {
                            loadImportZipFile((d) => this._importFiles(d));
                          } else {
                            loadImportFile(this._dvm as ThreadsDvm, this.onImportFile);
                          }
                          this.importDialogElem.open = false;
                        }}
                ></import-panel>
            </ui5-dialog>            
            <!-- Confirm Dialog -->
            <confirm-dialog id="confirm-hide-topic"></confirm-dialog>
            <confirm-dialog id="confirm-delete-channel"></confirm-dialog>
            <confirm-dialog id="confirm-file-copy">
              <div style="padding: 10px; max-width: 400px;">${this._fileCopyPrompt}</div>
            </confirm-dialog>
            <!-- View Embed Dialog -->
            <view-embed-dialog id="view-embed"></view-embed-dialog>
            <!-- View File Dialog -->
            <cell-context .cell=${this._filesDvm.cell} style="height: 100%">
                <sl-dialog id="view-file-dialog" label=${msg("File Info")}>
                    <file-view id="file-viewer"></file-view>
                </sl-dialog>
            </cell-context>
            <!-- Import Summary Dialog -->
            <import-summary-dialog id="importSummary"
                                   @import-confirmed=${(e: CustomEvent<ImportConfirmed>) => {
                                     if (!this.canEditStructure) return;
                                     /*await*/ this._dvm.importPerspective(e.detail);
                                   }} ></import-summary-dialog>
            <export-files-dialog id="export-files-dialog" 
                                 .items=${publicFilesItems}
                                 @export-confirmed=${async (e: CustomEvent<Set<string>>) => {
                                     const files_json = await this._filesDvm.exportPerspective();
                                     if (e.detail.size == 0) {
                                         this.downloadTextFile("vines_files.json", files_json);
                                         toasty(msg(`Exported File Manifests into Downloads folder`));
                                         return;
                                     }
                                     const pairs = await Promise.all(Array.from(e.detail).map(async (ppEhB64) => this._filesDvm.fetchFile(new EntryId(ppEhB64))));
                                     const files = pairs.map((pair) => pair[1]);
                                     const blob = new Blob([files_json], { type: "application/json" });
                                     const manifest = new File([blob], "vines_files.json", { type: "application/json" });
                                     files.push(manifest);
                                     await downloadFilesAsZip(files, "vines_files.zip");
                                     toasty(msg(`Exported Files into Downloads folder`));
                                 }}></export-files-dialog>
            <export-summary-dialog id="export-dialog"
                                   @export-confirmed=${async (e: CustomEvent<Set<string>>) => {
                                     const content = this._dvm.exportPerspective(APP_VERSION, e.detail);
                                     this.downloadTextFile("dump_threads.json", content);
                                     toasty(msg(`Exported data in Downloads folder`));
                                   }}
                                   @export-files=${async (_e: any) => {
                                     //await this._filesDvm.deliveryZvm.probeDht(GetStrategy.Local);
                                       this._filesDvm.probeAll(GetStrategy.Local);
                                       this.exportFilesDialogElem.open();
                                       this.requestUpdate();
            }}></export-summary-dialog>
            <!-- Create Topic Dialog -->
            <ui5-dialog id="create-topic-dialog" header-text=${msg('Create Category')}>
                <section>
                    <div>
                        <ui5-label for="topicTitleInput">${msg("Title")}:</ui5-label>
                        <ui5-input id="topicTitleInput"
                                   @keydown=${(e: any) => {
                                       if (e.keyCode === 13) {
                                           e.stopPropagation(); /*e.preventDefault();*/
                                           this.onCreateTopic(e);
                                       }
                                   }}>
                            <div id="topicErrorMsg" slot="valueStateMessage">${msg("Minimum 3 characters")}</div>
                        </ui5-input>
                    </div>
                </section>
                <div slot="footer" class="dialog-footer">
                    <ui5-button @click=${() => this.createTopicDialogElem.open = false}>
                        ${msg("Cancel")}
                    </ui5-button>
                    <ui5-button id="createTopicDialogButton" design="Emphasized" @click=${this.onCreateTopic}>
                        ${msg("Create")}
                    </ui5-button>
                </div>
            </ui5-dialog>
            <!-- EditChannelDialog -->
            <ui5-dialog id="edit-channel-dialog" header-text=${msg('Edit Channel Title')}>
                <section>
                    <div>
                        <ui5-label for="editChannelTitleInput">${msg("Title")}:</ui5-label>
                        <ui5-input id="editChannelTitleInput"
                                   @keydown=${(e: any) => {
                                       if (e.keyCode === 13) {
                                           /*e.preventDefault();*/
                                           this.onEditChannel(e);
                                       }
                                   }}>
                            <div id="editChannelErrorMsg" slot="valueStateMessage">${msg("Minimum 3 characters")}</div>
                        </ui5-input>
                    </div>
                </section>
                <div slot="footer" class="dialog-footer">
                    <ui5-button @click=${() => this.editChannelDialogElem.open = false}>
                        ${msg("Cancel")}
                    </ui5-button>
                    <ui5-button id="createChannelDialogButton" design="Emphasized" @click=${this.onEditChannel}>
                        ${msg("Save")}
                    </ui5-button>
                </div>
            </ui5-dialog>
            <!-- EditTopicDialog -->
            <ui5-dialog id="edit-topic-dialog" header-text=${msg('Edit Category')}>
                <section>
                    <div>
                        <ui5-label for="editTopicTitleInput">${msg("Title")}:</ui5-label>
                        <ui5-input id="editTopicTitleInput"
                                   @keydown=${(e: any) => {
                                       if (e.keyCode === 13) {
                                           /*e.preventDefault();*/
                                           this.onEditTopic(e);
                                       }
                                   }}>
                            <div id="editTopicErrorMsg" slot="valueStateMessage">${msg("Minimum 3 characters")}</div>
                        </ui5-input>
                    </div>
                </section>
                <div slot="footer" class="dialog-footer">
                    <ui5-button @click=${() => this.editTopicDialogElem.open = false}>
                        ${msg("Cancel")}
                    </ui5-button>
                    <ui5-button id="editTopicDialogButton" design="Emphasized" @click=${this.onEditTopic}>
                        ${msg("Save")}
                    </ui5-button>
                </div>
            </ui5-dialog>
            <!-- CreateThreadDialog -->
            <ui5-dialog id="create-thread-dialog" header-text=${msg("Create New Channel")}>
                <section>
                    <div>
                        <ui5-label for="threadPurposeInput">${msg("Title")}:</ui5-label>
                        <ui5-input id="threadPurposeInput"
                                   @keydown=${async (e: any) => {
                                       if (e.keyCode === 13) {
                                           /*e.preventDefault();*/
                                           await this.onCreateThread();
                                       }
                                   }}>
                            <div id="channelErrorMsg" slot="valueStateMessage">${msg("Minimum 1 character")}</div>
                        </ui5-input>
                    </div>
                    <ui5-panel id="advancedPanel" header-text=${msg("Advanced")} collapsed
                               style="margin-top:15px; border:none;">
                        <rules-edit id="rulesEdit"></rules-edit>
                    </ui5-panel>
                </section>
                <div slot="footer" class="dialog-footer">
                    <ui5-button @click=${() => this.createThreadDialogElem.open = false}>
                        ${msg("Cancel")}
                    </ui5-button>
                    <ui5-button id="createThreadDialogButton" design="Emphasized"
                                @click=${async () => await this.onCreateThread()}>
                        ${msg("Create")}
                    </ui5-button>
                </div>
            </ui5-dialog>
            <ui5-dialog id="confirm-thread-dialog" header-text=${msg("Confirm New Channel")}>
                <section>
                    <div style="border: 1px solid var(--vines-border); padding:10px; padding-bottom:0px">
                        <rules-view id="confirm-rules-view"></rules-view>
                    </div>
                    <div style="font-weight: bold; margin-top:20px;">
                        <div style="width: fit-content; margin: auto;">
                            ${msg('Rules cannot be changed once the channel has been created')}
                        </div>
                    </div>
                </section>
                <div slot="footer" class="dialog-footer">
                    <ui5-button @click=${() => this.confirmThreadDialogElem.open = false}>
                        ${msg("Cancel")}
                    </ui5-button>
                    <ui5-button id="confirmThreadDialogButton" design="Emphasized"
                                @click=${async () => await this.onConfirmedCreateThread()}>
                        ${msg("Confirm")}
                    </ui5-button>
                </div>
            </ui5-dialog>
    `;
  }


  /** The first-run dialog stays closed once dismissed; the sidebar offers the same actions */
  @state() private _firstRunDismissed = false;
  @state() private _file: File | undefined = undefined;

  /** */
  private openFile() {
    console.log("<vines-page>.openFile()", this._filesDvm.dnaProperties);
    this._file = undefined;
    var input = document.createElement('input');
    input.type = 'file';
    input.oncancel = async (_e: any) => {
      console.log("<vines-page>.openFile() Canceled");
    }
    input.onchange = (e: any) => {
      console.log("<vines-page>.openFile() target download file", this._filesDvm.dnaProperties, e.target.files, e);
      const file = e.target.files[0];
      if (!isFileValid(file, this._filesDvm.dnaProperties)) {
        return;
      }
      this._file = file;
      splitFile(file, this._filesDvm.dnaProperties.maxChunkSize).then((splitObj) => {
        console.log("splitFile output", file, splitObj);
        const succeeded = this._filesDvm.startPublishFile(file, splitObj, []/*this._selectedTags*/, this._dvm.profilesZvm.perspective.agents,
          async (_manifestEh) => {
            toasty(msg("File successfully shared") + ": " + file.name);
            console.log("<vines-page>.openFile() File upload complete. requesting update.");
            this._file = undefined;
            await delay(50); // required
            this.requestUpdate();
          });
        if (!succeeded) {
          this._file = undefined;
          toasty(msg("Error: File already shared to group or stored locally"));
        }
      });
    }
    input.click();
  }


  /** */
  async onGroupMenu(e: any): Promise<void> {
    console.log("onGroupMenu item-click", e)
    switch (e.detail.item.id) {
      case "viewArchived":
        this._canViewArchivedSubjects = !this._canViewArchivedSubjects;
        break;
      case "markAllRead":
        this.onCommitBtn(e);
        break;
    }
  }

  /** */
  happShareCode(): string {
    if (!this.happShareCodes) return "";
    const maybe = this.happShareCodes.find(([name, _sha256, _code]) => name == this._dvm.hcl.appId);
    return maybe? maybe[2] : "null";
  }

  happJoinInfo(): HappJoinInfo | null {
    if (!this.happShareCodes) return null;
    const maybe = this.happShareCodes.find(([name, _sha256, _code]) => name == this._dvm.hcl.appId);
    if (maybe) {
      if (!maybe[2] || maybe[2].length < 1) return null;
      try {
        return decodeHappJoinInfo(maybe[2]);
      } catch(e) {
        console.warn("happJoinInfo() failed", e);
      }
    }
    return null;
  }

  /** */
  happSha256(): string {
      const maybe = this.happShareCodes.find(([name, _sha256, _code]) => name == this._dvm.hcl.appId);
      return maybe && maybe[1]? maybe[1] : "null";
  }

  /** */
  async onShareNetwork(): Promise<void> {
    const popover = this.shadowRoot!.getElementById("shareNetworkPopover") as Popover;
    const btn = this.shadowRoot!.getElementById("settingsBtn") as HTMLElement;
    /** Generate and add QR code for space */
    const space = this.shadowRoot!.getElementById("qrcode-space") as HTMLElement;
    const existingImg = space.querySelector('img')
    if (!existingImg) {
      let generateQR: string;
      try {
        generateQR = await QRCode.toDataURL(this.happShareCode());
        const img = document.createElement('img');
        img.src = generateQR;
        img.style.display = "flex";
        img.style.margin = "auto";
        space.append(img);
      } catch (err) {
        console.error(err);
      }
    }
    /** Generate and add QR code for APK */
    const apk = this.shadowRoot!.getElementById("qrcode-apk") as HTMLElement;
    const existingImgApk = apk.querySelector('img')
    if (!existingImgApk) {
      let generateQR: string;
      try {
        generateQR = await QRCode.toDataURL(APK_LINK);
        const img = document.createElement('img');
        img.src = generateQR;
        img.style.display = "flex";
        img.style.margin = "auto";
        apk.append(img);
      } catch (err) {
        console.error(err);
      }
    }
    /** */
    /*await*/ popover.opener = btn; popover.open = true;
  }

  /** */
  async onSettingsMenu(e: any): Promise<void> {
    console.log("item-click", e);
    /*await*/ this.waitDialogElem.open = true;
    let content = "";
    switch (e.detail.item.id) {
      case "peersItem": {
        await this.updateComplete;
        const dialog = this.shadowRoot!.getElementById("view-agents-dialog") as Dialog;
        /*await*/ dialog.open = true;
        break;
      }
      case "networkHealthItem": {
        const popover = this.shadowRoot!.getElementById("networkPopover") as Popover;
        const anchor = this.shadowRoot!.getElementById("settingsBtn") as HTMLElement;
        popover.opener = anchor; popover.open = true;
        break;
      }
      case "editProfileItem":
          /*await*/ this.profileDialogElem.open = true;
        break;
      case "shareNetwork":
        await this.onShareNetwork()
        break;
      // @ts-ignore
      case "exportAllItem":
        if (content == "") content = await this._dvm.exportAllPerspective(APP_VERSION);
      case "exportItem":
        /*await*/ this.exportDialogElem.open()
        break;
      case "importCommitItem":
        //this.importDvm(true);
        if (this.canEditStructure) {
          /*await*/ this.importDialogElem.open = true;
        }
        break;
      case "importOnlyItem":
        loadImportFile(this._dvm as ThreadsDvm, this.onImportFile);
        break;
      case "syncItem":
        this._filesDvm.probeAll(GetStrategy.Local);
        this._dvm.probeAll(GetStrategy.Local);
        break;
      case "bugItem":
        window.open(`https://github.com/lightningrodlabs/threads/issues/new`, '_blank');
        break;
      case "dumpItem":
        this._dvm.dumpCallLogs();
        this._dvm.dumpSignalLogs();
        break;
      case "eraseItem":
        this._dvm.purgeLogs();
        break;
      case "dumpFilesItem":
        this._filesDvm.dumpCallLogs();
        this._filesDvm.dumpSignalLogs();
        break;
      case "dumpNetworkItem":
        this.dispatchEvent(new CustomEvent('dumpNetworkLogs', {detail: null, bubbles: true, composed: true}));
        break;
        case "gotoadmin":
            this.dispatchEvent(new CustomEvent('app-selected', {detail: false, bubbles: true, composed: true}));
            break;
    }
    this.waitDialogElem.open = false;
  }


  /** */
  async refresh(_e?: any) {
    await this._dvm.threadsZvm.zomeProxy.probeInbox(GetStrategy.Network);
    console.log("Inbox:", this._dvm.threadsZvm.perspective.inbox.size);
  }


  private _markSeenTimer?: ReturnType<typeof setTimeout>;

  /** What arrives in the open conversation counts as read, also for my other views and after a restart.
   *  Not when Moss hides this view: then its window has no size. */
  private markSelectedSeen = () => {
    clearTimeout(this._markSeenTimer);
    this._markSeenTimer = setTimeout(() => {
      if (window.innerWidth > 0 && this._selectedThreadHash) {
        /*await*/ this._dvm.threadsZvm.markThreadSeen(this._selectedThreadHash);
      }
    }, 1000);
  }


  /** */
  async onCommitBtn(_e?: any) {
    toasty(msg("All marked 'read' and cleared Inbox"));
    await this._dvm.threadsZvm.commitAllProbeLogs();
    await this._dvm.threadsZvm.flushInbox();
    /** */
    this._dvm.threadsZvm.flushNewAndUnreads();

  }


  /** */
  static override get styles() {
    return [
      sharedStyles,
      css`
        :host {
          display: block;
          height: 100vh;
          width: 100vw;
          background: var(--vines-page-bg);
          color: var(--vines-ink);
          font-family: var(--vines-font);
        }

        /* Same height as the ui5-buttons beside it (2.25rem); pill-shaped, with the
           focus ring following the pill */
        #search-field {
          border: 1px solid var(--vines-border);
          --sapField_PlaceholderTextColor: var(--vines-ink-muted);
          --sapField_Background: var(--vines-surface);
          --sapField_Hover_Background: var(--vines-surface);
          --_ui5_input_border_radius: var(--vines-radius-pill);
          --_ui5_input_focus_border_radius: var(--vines-radius-pill);
        }

        #search-field::part(root) {
          background: var(--vines-surface);
          color: var(--vines-ink-muted);
        }

        #search-field::part(clear-icon) {
          color: var(--vines-ink-muted);
        }

        .spinning {
          animation: spin 2s linear infinite; /* Adjust duration and easing */
        }

        @keyframes spin {
          0% {
            transform: rotate(0deg);
          }
          100% {
            transform: rotate(360deg);
          }
        }

        abbr {
          text-decoration: none;
        }

        .reply-info {
          margin: 0px 10px -9px 10px;
          padding: 5px;
          border: 1px solid var(--vines-border);
        }

        .reply-to-div {
          flex-direction: row;
          margin: 0px 12px -4px;
          border-radius: var(--vines-radius-l);
          font-size: var(--vines-text-s);
          padding-left: 5px;
          align-items: center;
          color: var(--vines-ink);
        }

        .ui5-select-label-root {
          font-size: larger;
          font-weight: bold;
        }

        /* 8px gutter on the left edge; the cards in #lowerSide carry the other three */
        #mainDiv {
          display: flex;
          flex-direction: row;
          height: inherit;
          padding-left: 8px;
        }

          /* Mobile */
          @media (max-width: 500px) {
              .leftSide {
                  width: 100%!important;
                  min-width: 100%!important;
                  max-width: 100%!important;
              }
          } 
          
          .leftSide {
              width: 300px;
              min-width: 300px;
              max-width: 300px;
              position:relative;
              display: flex;
              flex-direction: column;
              overflow: clip;
              overflow-clip-margin: 8px; /* room for the resize handle in the gap */
              transition: width 0.2s ease, min-width 0.2s ease, max-width 0.2s ease;
          }

          .leftSide.closed {
              width: 0 !important;
              min-width: 0 !important;
              max-width: 0 !important;
              overflow-clip-margin: 0;
              /* zero width alone leaves the resize handle and the focused button usable and partly
                 visible at the edge; hide the content once the slide is over */
              visibility: hidden;
              transition: width 0.2s ease, min-width 0.2s ease, max-width 0.2s ease, visibility 0s 0.2s;
          }

          .leftSide.resizing {
              transition: none;
          }

          @media (prefers-reduced-motion: reduce) {
              .leftSide, .leftSide.closed { transition: none; }
          }

          .resize-handle {
              position: absolute;
              top: 0;
              bottom: 0;
              width: 6px;
              cursor: col-resize;
              z-index: 5;
              touch-action: none;
              user-select: none;
          }
          /* 6px wide, centred in the 8px gap between the panes; the panes clip with an
             8px margin so the handle can sit outside their box */
          .resize-handle.right { right: -7px; }
          .resize-handle.left { left: -7px; }
          .resize-handle:hover, .resizing > .resize-handle {
              background: color-mix(in srgb, var(--vines-accent) 35%, transparent);
          }
          /* no text selection while a pane is being dragged */
          #mainDiv:has(.resizing) {
              user-select: none;
          }
          @media (max-width: 500px) {
              .resize-handle { display: none; }
          }
  
        #profilePop::part(content) {
          padding: 0px;
        }

        /* Same height as #topicBar so the lister and the message card start on one line */
        #topBar {
          display: flex;
          flex-direction: row;
          align-items: center;
          gap: 0px;
          height: 44px;
          box-sizing: border-box;
          padding: 0 5px 0 2px;
          background: transparent;
        }

        ui5-button.top-btn {
          height: 30px;
          color: var(--vines-accent);
        }

        ui5-button.top-btn.active {
          background: var(--vines-accent);
          color: var(--vines-on-accent);
        }

        #myNickname {
          margin-left: 8px;
          flex-grow: 1;
          min-width: 0;
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
          font-weight: 500;
          color: var(--vines-ink);
        }

        #profile-row {
          display: flex;
          flex-direction: row;
          align-items: center;
          margin-bottom: 2px;
          padding-right: 5px;
          background: transparent;
        }

        /* Profile, Files, Favorites and Settings share the row and should read as
           one set: the icons up a size, the avatar down one (XS), both 2.5rem. */
        #profile-row ui5-button.bottom-btn {
          height: 2.5rem;
          min-width: 2.5rem;
        }
        #profile-row ui5-button.bottom-btn::part(icon) {
          width: 1.35rem;
          height: 1.35rem;
        }
        /* All four, not just width and height: ui5's XS rule also sets min-width and
           min-height to 2rem, and this row is allowed to shrink, so with only
           width/height raised the width was squeezed back towards 2rem while the
           height stayed 2.5rem -- an oval. */
        #profile-row ui5-avatar {
          width: 2.5rem;
          height: 2.5rem;
          min-width: 2.5rem;
          min-height: 2.5rem;
          flex-shrink: 0;
        }

        #mainSide {
          overflow: auto;
          display: flex;
          flex-grow: 1;
          flex-direction: column;
          z-index: 1;
        }

        #lowerSide {
          background: transparent;
          display: flex;
          flex-direction: row;
          flex-grow: 1;
          overflow-y: auto;
          gap: 8px;
          padding: 0 8px 8px 8px;
        }

        /* The message area is a white card on the page gradient */
        #centerSide {
          flex-grow: 1;
          overflow: auto;
          display: flex;
          flex-direction: column;
          position: relative;
          background: var(--vines-surface);
          border-radius: var(--vines-radius-l);
          box-shadow: var(--vines-shadow-card);
        }

        presence-panel {
          position: absolute;
          top: 30px;
          right: 40px;
        }

        /* Side panels get the same card treatment as the message area */
        #favoritesSide, #rightSide, #commentSide {
          background: var(--vines-surface);
          border-radius: var(--vines-radius-l);
          box-shadow: var(--vines-shadow-card);
          overflow: hidden;
        }

        #favoritesSide {
          flex-direction: column;
          min-width: 350px;
          max-width: 350px;
        }

        #rightSide {
          width: 500px;
        }

        #commentSide {
          position: relative;
          flex-direction: column;
          min-width: 350px;
          max-width: 350px;
          overflow: clip;
          overflow-clip-margin: 8px; /* room for the resize handle in the gap */
        }

        .chatAvatar {
          margin-top: 5px;
          margin-left: 5px;
          margin-bottom: 5px;
          margin-right: 5px;
          min-width: 48px;
        }

        #threadTitle {
          font-size: 18px;
          font-weight: bold;
        }

        #uploadCard {
          margin: auto;
          margin-bottom: 10px;
          border-radius: var(--vines-radius-m);
          min-width: 350px;
          width: 90%;
          padding: 5px;
          display: flex;
          flex-direction: column;
          border: 1px solid var(--vines-border);
          background: var(--vines-surface-tint);
          box-shadow: var(--vines-shadow-pop);
        }

        #group-div {
          display: flex;
          flex-direction: row;
          cursor: pointer;
          background: none;
          padding-right: 7px;
          border-bottom: 1px solid var(--vines-border);
          margin-bottom: 7px;
        }

        #lister-select {
          width: auto;
          border: none;
          background: none;
          padding-left: 5px;
          padding-right: 7px;
          margin: 15px 1px 5px 1px;
        }

        #group-div:hover,
        #lister-select:hover {
          z-index: 0;
          background: var(--vines-sidebar-row-hover);
          border-radius: var(--vines-radius-s);
        }

        .popover-content {
          display: flex;
          flex-direction: column;
          justify-content: center;
          margin-top: -20px;
          margin-left: -12px;
        }

        .flex-column {
          display: flex;
          flex-direction: column;
        }

        .popover-footer {
          display: flex;
          justify-content: flex-end;
          width: 100%;
          align-items: center;
          padding: 0.5rem 0;
        }

        /* Empty message pane: the app mark in accent at low strength, hint beneath */
        #emptyPane {
          flex-grow: 1;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 20px;
        }

        .vines-mark {
          width: min(220px, 50%);
          aspect-ratio: 1;
          background: var(--vines-accent);
          opacity: 0.15;
          -webkit-mask: url(vines-mark.png) no-repeat center / contain;
          mask: url(vines-mark.png) no-repeat center / contain;
        }

        #emptyPane .hint {
          text-align: center;
          color: var(--vines-ink-muted);
          font-size: var(--vines-text-m);
        }

        .search-group-header {
          text-transform: uppercase;
          padding-top: 0px;
        }

        vines-input-bar {
          margin: 3px 3px 10px 10px;
        }

        #topicBar {
          background: transparent;
          padding: 0px 8px;
          height: 44px;
          display: flex;
          flex-direction: row;
          color: var(--vines-ink);
          align-items: center;
          z-index: inherit;
        }

        #topicBar ui5-button {
          color: var(--vines-ink);
          border: none;
        }

        #topicBar ui5-button.pressed {
          background: var(--vines-sidebar-row-selected);
          box-shadow: var(--vines-shadow-row);
        }

        #membersCount:hover {
          color: var(--vines-ink);
        }

        #topicBar ui5-button:hover {
          background: var(--vines-sidebar-row-hover);
        }

        #topBarBtnGroup {
          display: flex;
          flex-direction: row;
          gap: 3px;
          align-items: center
        }

        .numberBadge {
          background: var(--vines-accent-soft);
          color: var(--vines-on-accent);
          border-radius: var(--vines-radius-pill);
          padding: 1px 9px;
          font-size: 10px;
          font-weight: bold;
          z-index: 10;
        }

        #primaryTitle {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          font-size: 18px;
        }

        #primaryTitle:hover {
          text-decoration: underline;
          cursor: pointer;
        }

        #chat-view {
          padding-bottom: 20px; /* HACK: Find a better way for fixing ButtonsPop overlap for last small message */
        }

        #typing-div {
          padding-left: 70px;
          padding-bottom: 5px;
          font-size: var(--vines-text-s);
          color: var(--vines-ink-muted);
        }

        #dmSign {
          /*width: 50px;*/
          flex-direction: row;
          border-radius: var(--vines-radius-pill);
          background: var(--vines-surface-2);
          position: absolute;
          bottom: 100px;
          left: 90px;
          display: none;
          box-shadow: var(--vines-shadow-pop);
          padding: 10px;
        }
      `,
    ];
  }
}
