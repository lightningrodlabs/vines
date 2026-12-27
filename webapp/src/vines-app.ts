import {GetStrategy} from "@holochain-open-dev/core-types";
import {NetworkInfoResponse} from "@ddd-qc/lit-happ";
import {TransportStats} from "@holochain/client";
import {html, css, TemplateResult} from "lit";
import {state, customElement} from "lit/decorators.js";
import {ContextProvider} from "@lit/context";
import {msg, localized} from '@lit/localize';
import {
  AdminWebsocket,
  Signal,
  AppWebsocket,
  InstalledAppId,
} from "@holochain/client";
import {
  AppletView, CreatableName, Hrl, WAL, weaveUrlFromWal,
  WeaveServices,
} from "@theweave/api";
import {
    HCL,
    HappMultiElement,
    HvmDef,
    DvmDef,
    DnaViewModel, pascal, ActionId, Cell,
    HcConnectionOptions, DnaId,
} from "@ddd-qc/lit-happ";
import {
    ThreadsDvm,
    ThreadsEntryType,
    THREADS_DEFAULT_INTEGRITY_ZOME_NAME,
    filesContext,
    weClientContext,
    JumpEvent,
    VINES_DEFAULT_ROLE_NAME,
    onlineLoadedContext,
    toasty, hrl2Id, allFilesContext, networkCallerContext, networkStatsContext, NetworkStatsSource, getRandomHexColor, generateRandomName,
    renderWelcomeScreen, BeadInfo, determinerGroupProfile,
    isStewarded, isStructureSteward, isGroupStewardIn,
} from "@vines/elements";
import {getLocale, setLocale} from "./localization";

import {WeServicesEx} from "@ddd-qc/we-utils";
import {AppProxy, AgentId, EntryId, dec64} from "@ddd-qc/cell-proxy";
import {AssetViewInfo} from "@ddd-qc/we-utils";
import {ProfilesDvm} from "@ddd-qc/profiles-dvm";
import {FILES_DEFAULT_ROLE_NAME, FilesDvm} from "@ddd-qc/files";
import {DEFAULT_THREADS_DEF} from "./happDef";

import "./vines-page"
import {HAPP_BUILD_MODE, HappBuildModeType} from "@ddd-qc/lit-happ/dist/globals";

import * as APPV from './generated/version.js';
import {invoke} from "@tauri-apps/api/core";
import {happShareCodeContext, MyTauriConfig} from "./globals";
import {ICON_B64} from "./icon";
import {HappConnectInfo} from "./vines-index";
import {DELIVERY_INTERGRITY_ZOME_NAME, DeliveryEntryType} from "@ddd-qc/delivery";

//import Button from "@ui5/webcomponents/dist/Button";
//import {searchAgentPlugin} from "@holochain-open-dev/profiles/dist/elements/textarea-with-mentions";


/** Used by we-applet */
export interface VinesAssetQuery {
  detail: string,
  subjectType: string,
  subjectName: string,
  subjectAuthor?: AgentId,
}

export type AppletGroup = {
  appId: InstalledAppId,
  appletId: EntryId,
  appWs: AppWebsocket,
  profilesHcl: HCL,
  profilesAppProxy: AppProxy,
  appletView: AppletView,
}


/** */
@localized()
@customElement("vines-app")
export class VinesApp extends HappMultiElement {

  static override readonly HVM_DEF: HvmDef = DEFAULT_THREADS_DEF;

  @state() private _loadedLocal = false;
  @state() private _loadedNetwork = false;
  private _onlineLoadedProvider?: any;

  /** Unified view: the group of the selected conversation */
  @state() private _currentGroup = 0;
  private _filesProvider?: ContextProvider<typeof filesContext>;

  @state() private _hasHolochainFailed: boolean | undefined = undefined;

  /** happId -> am I progenitor */
  private _amIprogenitorMap = new Map<string, boolean>();
  /** happId -> am I a steward of the Moss group (looked up once, at startup) */
  private _amIgroupStewardMap = new Map<string, boolean>();


  /** We-applet specifics */
  @state() private _hasWeProfile = false;

  private _weProfilesDvm?: ProfilesDvm;
  protected _weServices?: WeServicesEx;

  public readonly appId?: InstalledAppId;
  public readonly appletView?: AppletView;


  /** -- Constructor -- */

  /** All arguments should be provided when constructed explicitly */
  constructor(private _adminWs?: AdminWebsocket, appletGroups?: AppletGroup[], isMulti?: boolean) {
    console.log("<vines-app>.ctor()", APPV.APP_VERSION, appletGroups?.length);
    const adminUrl = _adminWs
      ? undefined
      : HC_ADMIN_PORT
        ? new URL(`ws://localhost:${HC_ADMIN_PORT}`)
        : undefined;
    let tuples: [HcConnectionOptions, string | undefined, InstalledAppId | undefined][] = [];
    if (appletGroups && appletGroups.length > 0) {
      tuples = appletGroups.map((appletGroup) => [{socket: appletGroup.appWs, timeout: 20 * 1000}, APPV.HAPP_SHA256, appletGroup.appId]);
    } else {
        tuples = [[{port: HC_APP_PORT!, token: HAPP_TOKEN, timeout: 20 * 1000, adminUrl}, APPV.HAPP_SHA256 , HAPP_ID]];
    }
    console.log("<vines-app>.ctor() tuples", tuples);
    super(tuples, isMulti? !isMulti : true);
    /** Multigroup / Moss specific */
    if (appletGroups && appletGroups.length > 0) {
      this.appId = appletGroups[0]!.appId;
      this.appletView = appletGroups[0]!.appletView;
    } else {
      /** Single group ; grab progenitor info from local storage */
      const happId = tuples[0]![2]!;
      const maybe = localStorage.getItem("vinesMeProgenitor_" + happId);
      if (maybe) {
        this._amIprogenitorMap.set(happId, true)
      }
    }
    this._onlineLoadedProvider = new ContextProvider(this, onlineLoadedContext, false);
    /** */
    if (globalThis.IS_TAURI) {
        console.debug("REQUESTING TAURI CONFIG...");
        invoke<MyTauriConfig>("get_config").then((config: MyTauriConfig) => {
            console.log("GOT TAURI CONFIG: " + JSON.stringify(config));
            globalThis.TAURI_HAPP_SHA256 = config.happ_sha256;
            globalThis.TAURI_TARGET_ARC = config.arc;
            globalThis.TAURI_BOOTSTRAP_URL = config.bootstrap_url;
            this.hvms.forEach(([appProxy, _hvm]) => appProxy.setHappSha256(globalThis.TAURI_HAPP_SHA256!))
        })
    }
  }


  /**  */
  static async fromWe(
    weServices: WeaveServices,
    adminWs: AdminWebsocket | undefined,
    isMulti: boolean,
    appletGroups: AppletGroup[],
  ): Promise<VinesApp> {
    if (appletGroups.length == 0) {
      throw Error("<vines-app> needs at least one appletGroup");
    }
    /** Create VinesApp */
    const app = new VinesApp(adminWs, appletGroups, isMulti);
    /** Create WeServicesEx */
    const appletIds = appletGroups.map((group) => group.appletId);
    app._weServices = new WeServicesEx(weServices, appletIds);
    /** Cache all appletInfo and GroupInfo */
    for (const appletGroup of appletGroups) {
      const appletInfo = await weServices.appletInfo(appletGroup.appletId.hash);
      /** Determine progenitor in Moss non-cross-group context.
       *  Read the happ id and agent key off the AppletGroup, not off app.cells:
       *  the base element builds its hvms asynchronously, so cells can still be
       *  empty here and the lookup would silently fail (dialog shown "sometimes"). */
      if (!isMulti) {
        try {
          const groupHash = appletInfo?.groupsHashes[0];
          if (!groupHash) {
            throw Error("appletInfo has no group for applet " + appletGroup.appletId.b64);
          }
          console.debug("<vines-app>.fromWe() progenitor groupHash", groupHash);
          /** Moss's group store can lag at startup: retry a few times before failing closed */
          let progenitor = undefined;
          for (let attempt = 0; attempt < 5 && !progenitor; attempt += 1) {
            if (attempt > 0) {
              await new Promise((resolve) => setTimeout(resolve, 1000));
            }
            progenitor = await weServices.toolInstaller(appletGroup.appletId.hash, groupHash);
          }
          if (progenitor) {
            const myKey = new AgentId(appletGroup.appWs.myPubKey);
            app._amIprogenitorMap.set(appletGroup.appId, myKey.equals(progenitor));
          } else {
            console.warn("<vines-app>.fromWe() toolInstaller() returned nothing for", appletGroup.appletId.b64);
          }
        } catch (e) {
          console.warn("<vines-app>.fromWe() failed to determine progenitor", e);
        }
        /** For the "group stewards" stewardship choices */
        try {
          const groupHash = appletInfo?.groupsHashes[0];
          if (groupHash) {
            const accs = await weServices.myAccountabilitiesPerGroup();
            app._amIgroupStewardMap.set(appletGroup.appId, isGroupStewardIn(accs, groupHash));
          }
        } catch (e) {
          console.warn("<vines-app>.fromWe() failed to determine group stewardship", e);
        }
      }
      for (const group of appletInfo?.groupsHashes ?? []) {
        const groupInfo = await app._weServices.groupProfile(group);
        console.debug("<vines-app>.fromWe() groupInfo", groupInfo);
      }
    }
    /** Provide WeServicesEx as context */
    console.log(`\t\tProviding context "${weClientContext}" | in host `, app);
    new ContextProvider(app, weClientContext, app._weServices);
    /** Create Profiles Dvm from provided AppProxy */
    console.log("<vines-app>.fromWe()", appletIds);
    await app.createWeProfilesDvm(appletGroups[0]!.profilesAppProxy, appletGroups[0]!.profilesHcl);
    /** */
    return app;
  }


  /** Create a Profiles DVM out of a different happ */
  async createWeProfilesDvm(profilesProxy: AppProxy, profilesHcl: HCL): Promise<void> {
    const profilesAppInfo = await profilesProxy.appInfo();
    if (!profilesAppInfo) {
      throw Promise.reject("Missing Profiles AppInfo");
    }
    const profilesDef: DvmDef = {ctor: ProfilesDvm, baseRoleName: profilesHcl.baseRoleName, isClonable: false};
    const cell_infos = Object.values(profilesAppInfo.cell_info);
    console.log("createProfilesDvm() cell_infos:", cell_infos);
    /** Create Profiles DVM */
    const dvm: DnaViewModel = new profilesDef.ctor(this, profilesProxy, profilesHcl, false);
    console.log("createProfilesDvm() dvm", dvm);
    await this.setupWeProfilesDvm(dvm as ProfilesDvm, new AgentId(profilesAppInfo.agent_pub_key));
  }


  /** */
  async setupWeProfilesDvm(dvm: ProfilesDvm, agent: AgentId): Promise<void> {
    this._weProfilesDvm = dvm as ProfilesDvm;
    /** Load My profile */
    const maybeMyProfile = await this._weProfilesDvm.profilesZvm.probeProfile(agent.b64);
    if (maybeMyProfile) {
      // const maybeLang = maybeMyProfile.fields['lang'];
      // if (maybeLang) {
      //   console.log("Setting locale from We Profile", maybeLang);
      //   setLocale(maybeLang);
      // }
      this._hasWeProfile = true;
    }
    setLocale(this._weServices!.getLocale());
  }


  /** Handle global events */
  override connectedCallback() {
    super.connectedCallback();
    // @ts-ignore
    this.addEventListener('jump', this.onJump);
    this.addEventListener('sync', this.onSync);
    // @ts-ignore
    this.addEventListener('copy', this.onCopy);
  }

  override disconnectedCallback() {
    super.disconnectedCallback();
    // @ts-ignore
    this.removeEventListener('jump', this.onJump);
    this.removeEventListener('sync', this.onSync);
    // @ts-ignore
    this.removeEventListener('copy', this.onCopy);
    window.removeEventListener('resize', this.onShown);
    clearInterval(this._arrivalsInterval);
  }


  /** -- Getters -- */

  threadsDvm(idx: number): ThreadsDvm { return this.hvms[idx]![1].getDvm(ThreadsDvm.DEFAULT_BASE_ROLE_NAME)! as ThreadsDvm }

  filesDvm(idx: number): FilesDvm { return this.hvms[idx]![1].getDvm(FilesDvm.DEFAULT_BASE_ROLE_NAME)! as FilesDvm }

  get cells(): Cell[] {
    return this.hvms.map(([_appProxy, hvm]) => hvm.getDvm(ThreadsDvm.DEFAULT_BASE_ROLE_NAME)!.cell);
  }

  findThreadsDvm(dna: DnaId): ThreadsDvm | undefined {
      for (let i = 0; i < this.hvms.length; i += 1) {
          const dvm = this.threadsDvm(i);
          console.debug("findThreadsDvm() dvm", i, dvm.cell.address.dnaId.b64);
          if (dvm.cell.address.dnaId.equals(dna)) {
              return dvm;
          }
      }
      return undefined;
  }

    // Notify parent that the vines happ is ready
    override firstUpdated() {
        //console.log("<vines-app>.firstUpdated() vines-ready");
        const happId = this.appId ?? this.cells[0]!.appId;
        this.dispatchEvent(new CustomEvent('vines-ready', {
            detail: happId,
            bubbles: true,
            composed: true,
        }));
    }

  /** -- Methods -- */

  /** */
  handleSignal(sig: Signal) {
    console.log("<vines-app>.handleSignal()");
    for (const [appProxy, _hvm] of this.hvms) {
      appProxy.onSignal(sig);
    }
  }


  /** */
  override async hvmsConstructed() {
    console.log("<vines-app>.hvmsConstructed()", this.hvms.length, this._adminWs, this.appId, this.appletView);
    this._hasHolochainFailed = false;
    /** Provide Files DVM context  */
    console.log(`\t\tProviding context "${filesContext}" | in host `, this);
    // @ts-ignore
    this._filesProvider = new ContextProvider(this, filesContext, this.filesDvm(this._currentGroup));
    const allFilesDvm = this.hvms.map(([_proxy, hvm]) => hvm.getDvm(FilesDvm.DEFAULT_BASE_ROLE_NAME)! as FilesDvm)
    // @ts-ignore
    /*let _filesProvider =*/
    new ContextProvider(this, allFilesContext, allFilesDvm);
    /** */
    this.networkCaller?.setCapacity(20);
    this.networkCaller?.setCellAddr(this.threadsDvm(0).cell.address);
    //this.networkCaller?.startCallLoop(1000);
    // @ts-ignore
    new ContextProvider(this, networkCallerContext, this.networkCaller);
    /** Transport stats, from Moss when it sends them (only while its debugging
     *  panel is open) or, elsewhere, from the NetworkCaller loop. vines-page
     *  fetches them itself while one of its views is open and neither is. */
    const statsSource = new NetworkStatsSource(20, !!this._weServices);
    if (this._weServices) {
      this._weServices.onNetworkStatsUpdate((stats: TransportStats) => statsSource.add(stats));
    } else {
      this.networkCaller?.addCallback((r: NetworkInfoResponse) => {
        if (r.stats) {
          statsSource.add(r.stats);
        }
      });
    }
    // @ts-ignore
    new ContextProvider(this, networkStatsContext, statsSource);
    /** Grab Group Name and set happShareCodes */
    const allShareCodes: [string, string | null, string][] = this.hvms.map(([_proxy, hvm]) => {
      let customName = undefined;
      if (this._weServices) {
        const groupProfile = determinerGroupProfile((hvm.getDvm(ThreadsDvm.DEFAULT_BASE_ROLE_NAME) as ThreadsDvm)!.dnaProperties, [this._weServices, 0]);
        console.debug("<vines-app>.hvmsConstructed() groupProfile", groupProfile);
        if (groupProfile) customName = groupProfile.name;
      }
      const code = hvm.getHappShareCode(undefined, customName ?? hvm.appId);
      return [hvm.appId, hvm.happSha256, code ?? ""]
    });
    console.log("<vines-app>.hvmsConstructed() allShareCodes", allShareCodes);
    new ContextProvider(this, happShareCodeContext, allShareCodes);
  }


  /** */
  override async perspectiveInitializedFromLocal(): Promise<void> {
    console.debug("<vines-app> perspectiveInitializedFromLocal()");
    for (let i = 0; i < this.hvms.length; i += 1) {
      this.threadsDvm(i).threadsZvm.storeMainTopic();
      //const maybeProfile = await this.threadsDvm(i).profilesZvm.findProfile(this.filesDvm(i).cell.address.agentId);
      //console.debug("<vines-app> perspectiveInitializedFromLocal() maybeProfile", i, maybeProfile, this.threadsDvm(i).cell.address.agentId);
    }
    /** The unified view finds what is new itself: the groups' own views may not have been open.
     *  It does not mark any of it as seen: that is for the group's own view. */
    if (!this.isMainView) {
      await Promise.all(this.hvms.map((_hvm, i) => this.threadsDvm(i).threadsZvm.probeAllLatest(false)
        .catch((e: any) => console.warn("<vines-app> probeAllLatest() failed for group", i, e))));
    }
    this._arrivalsInterval = window.setInterval(this.probeArrivals, 30 * 1000);
    window.addEventListener('resize', this.onShown);
    /** Done */
    this._loadedLocal = true;
  }


  private _arrivalsInterval?: number;
  private _isProbingArrivals = false;
  private _wasHidden = false;

  /** Moss hides a view by giving its window no size */
  private onShown = () => {
    const isHidden = window.innerWidth == 0;
    if (this._wasHidden && !isHidden) {
      this.probeArrivals();
    }
    this._wasHidden = isHidden;
  }

  /** Look for messages that came in without a signal. The unified view does not while nobody can see it.
   *  A group's own view does, since it tells Moss what is new. */
  private probeArrivals = async () => {
    if (this._isProbingArrivals || (!this.isMainView && window.innerWidth == 0)) {
      return;
    }
    this._isProbingArrivals = true;
    for (let i = 0; i < this.hvms.length; i += 1) {
      try {
        await this.threadsDvm(i).threadsZvm.probeArrivals();
      } catch (e: any) {
        console.warn("<vines-app> probeArrivals() failed for group", i, e);
      }
    }
    this._isProbingArrivals = false;
  }


  /** */
  override async perspectiveInitializedFromNetwork(): Promise<void> {
    this._loadedNetwork = true;
    this._onlineLoadedProvider.setValue(true);
    console.debug("<vines-app> perspectiveInitializedFromNetwork() DONE")
  }




  /** */
  async onDumpNetworkLogs(_e: any) {
    console.log("onDumpNetworkLogs()")
    //await this.networkInfoAll();
    this.networkCaller?.dumpNetworkMetricsLogs();
  }


  /** */
  private onSync() {
    for (let i = 0; i < this.hvms.length; i += 1) {
      this.filesDvm(i).probeAll(GetStrategy.Network);
      this.threadsDvm(i).probeAll(GetStrategy.Network);
    }
  }


  /** Unified view: everything below reads and writes in the current group */
  private onSelectGroup(e: CustomEvent<DnaId>) {
    const idx = this.cells.findIndex((cell) => cell.address.dnaId.equals(e.detail));
    if (idx == -1) {
      console.warn("<vines-app>.onSelectGroup() unknown group", e.detail.b64);
      return;
    }
    this._currentGroup = idx;
    this._filesProvider?.setValue(this.filesDvm(idx));
  }


  /** Open Vines App if jump requested from a non-main view */
  async onJump(e: CustomEvent<JumpEvent>) {
    //console.log("<vines-app>.onJump()", e.detail);
    if ((e.detail.thread || e.detail.bead) && this.appletView && this.appletView.type != "main" && this._weServices) {
      // FIXME: get correct threadsDvm
      const wal: WAL = { hrl: [this.threadsDvm(0).cell.address.dnaId.hash, e.detail.thread? e.detail.thread.hash : e.detail.bead!.hash], context: undefined };
      //console.log("<vines-app>.onJump() wal", wal);
      /* await */ this._weServices.openAppletMain(dec64(this._weServices.appletIds[0]!), wal);
    }
  }


  /** copy can be requested from a non-main view */
  private async onCopy(e: CustomEvent<Hrl>) {
    if (!e.detail) {
      console.warn("Invalid copy event");
      return;
    }
    const hrl: Hrl = e.detail;
    const wurl = weaveUrlFromWal({hrl}/*, true*/);
    console.debug("onCopy() wurl", hrl, wurl);
    navigator.clipboard.writeText(wurl);
    if (this._weServices) {
      this._weServices.assets.assetToPocket({hrl});
    }
    toasty(msg("Copied Asset to clipboard"));
  }


  /** */
  private onRetryHolochain() {
    window.location.reload();
    // const btn = this.shadowRoot!.getElementById("retryBtn") as Button;
    // btn.disabled = true;
    // const allAppEntryTypes = await this.threadsDvm(0).fetchAllEntryDefs(); // FIXME 0
    // if (Object.values(allAppEntryTypes[THREADS_DEFAULT_COORDINATOR_ZOME_NAME]!).length == 0) {
    //   console.warn(`No entries found for ${THREADS_DEFAULT_COORDINATOR_ZOME_NAME}`);
    //   btn.disabled = false;
    // } else {
    //   this._hasHolochainFailed = false;
    // }
  }


  /** */
  renderFilesAsset(assetViewInfo: AssetViewInfo): TemplateResult<1> {
    console.log("<vines-app>.renderFilesAsset()",assetViewInfo);
    if (assetViewInfo.recordInfo!.integrityZomeName != DELIVERY_INTERGRITY_ZOME_NAME) {
      throw new Error(`Vines/we-applet: Unknown zome for ${assetViewInfo.recordInfo!.roleName} '${assetViewInfo.recordInfo!.integrityZomeName}'.`);
    }
    const entryType = pascal(assetViewInfo.recordInfo!.entryType);
    console.log("<vines-app> pascal entryType", entryType);
    switch (entryType) {
      case DeliveryEntryType.PrivateManifest:
      case DeliveryEntryType.PublicManifest: {
        const dh = new EntryId(assetViewInfo.wal.hrl[1])
        console.log("<vines-app> File entry:", dh);
        return html`
        <cell-context .cell=${this.filesDvm(0).cell}>
          <file-view .hash=${dh}></file-view>
        </cell-context>
      `;
        //return html`<file-view .hash=${dh} style="height: 100vh;"></file-view>`;
      }
      break;
      default:
        throw new Error(`Unknown entry type ${entryType}.`);
    }
  }


  /** */
  override render() {
    console.log("<vines-app>.render()", !this._hasHolochainFailed, this._loadedLocal, this._loadedNetwork, this._hasWeProfile, this.hvms.length);
      let adminBtn = html``;
      if (globalThis.IS_TAURI && HAPP_BUILD_MODE != HappBuildModeType.Retail) {
          adminBtn = html`
              <div style="width: 100%">
                <button id="retryBtn"
                        style="max-width:300px; margin:auto; display: block;"
                        @click=${async (_e: any) => {
                            this.dispatchEvent(new CustomEvent<HappConnectInfo>('app-selected', {detail: false, bubbles: true, composed: true}));
                        }}>
                    ${msg('Admin')}
                </button>
              </div>
            `;
      }
    /** Check init has been done */
    if (this._hasHolochainFailed == undefined) {
      return html`
          <div style="position:fixed; top:50%; width:100%; display:flex; flex-direction:column; gap:20px;">
              <ui5-busy-indicator delay="0" size="L" active
                                  style="color: var(--vines-negative)"
              ></ui5-busy-indicator>
              <div style="margin:auto; font-size:large">${msg('Connecting to Holochain')}</div>
          </div>
          ${adminBtn}
      `;
    }
    if (this._hasHolochainFailed || this.hvms.length == 0) {
      return html`
          <div style="position:fixed; top:50%; width:100%; display:flex; flex-direction:column; gap:20px;">
              <div style="margin:auto; font-size:large">
                  ${msg("Failed to connect to Holochain or \"Vines\" cell.")}
              </div>
              <ui5-button id="retryBtn" design="Emphasized"
                          style="max-width:300px; margin:auto;"
                          @click=${async (_e: any) => this.onRetryHolochain()}>
                  ${msg('Retry')}
              </ui5-button>
          </div>
      `;
    }
    if (!this._loadedLocal) {
      return html`
          <div style="position:fixed; top:50%; width:100%; display:flex; flex-direction:column; gap:20px;">
          <ui5-busy-indicator delay="0" size="L" active
                              style="color: var(--vines-warning)"
          ></ui5-busy-indicator>
              <div style="margin:auto; font-size:large">${msg('Collecting local data')}</div>
          </div>              
          ${adminBtn}
      `;
    }

    const happId = this.appId ?? this.cells[0]!.appId;
    const progenitor = this._amIprogenitorMap.get(happId);
    console.log("<vines-app> progenitor", progenitor, happId);
    /** Stewardship: the instance flag and whether this agent may change its structure */
    const props = this.threadsDvm(0).dnaProperties;
    const stewarded = isStewarded(props);
    const steward = isStructureSteward(props, {
      myKeyB64: this.cells[0]!.address.agentId.b64,
      isInstaller: !!progenitor,
      /** Standalone has no group: its creator stands in for the group's stewards */
      isGroupSteward: this._amIgroupStewardMap.get(happId) ?? !!progenitor,
    });

    let view = html``;
    if (this.appletView) {
      console.log("<vines-app> appletView", this.appletView);
      switch (this.appletView.type) {
        case "main":
          view = html`
              <vines-page
                      .wal=${(this.appletView as any).wal}
                      ?progenitor=${!!progenitor}
                      ?stewarded=${stewarded}
                      ?steward=${steward}
                      @dumpNetworkLogs=${this.onDumpNetworkLogs}
              ></vines-page>`;
          break;
        case "asset":
          const assetViewInfo = this.appletView as AssetViewInfo;
          if (!assetViewInfo.recordInfo) {
            throw new Error(`Threads/we-applet: Missing AssetViewInfo.recordInfo.`);
          }
          if (assetViewInfo.recordInfo.roleName == FILES_DEFAULT_ROLE_NAME) {
            view = this.renderFilesAsset(assetViewInfo);
          } else {
            if (assetViewInfo.recordInfo.roleName != VINES_DEFAULT_ROLE_NAME) {
              throw new Error(`Threads/we-applet: Unknown role name '${assetViewInfo.recordInfo.roleName}'.`);
            }
            if (assetViewInfo.recordInfo.integrityZomeName != THREADS_DEFAULT_INTEGRITY_ZOME_NAME) {
              throw new Error(`Threads/we-applet: Unknown zome '${assetViewInfo.recordInfo.integrityZomeName}'.`);
            }
            const entryType = pascal(assetViewInfo.recordInfo.entryType);
            const [dnaId, dhtId] = hrl2Id(assetViewInfo.wal.hrl);
            console.log("pascal entryType", assetViewInfo.recordInfo.entryType, entryType);

            const thisThreadDvm = this.findThreadsDvm(dnaId);
            if (!thisThreadDvm) {
              return html`
                  <div style="position:fixed; top:50%; width:100%; display:flex; flex-direction:column; gap:20px;">
                      <div style="margin:auto; font-size:large">${msg('Error: ThreadDvm not found')} (${dnaId.b64})
                      </div>
                  </div>
              `;
            }

            switch (entryType) {
              case ThreadsEntryType.ParticipationProtocol:
                const ppAh = new ActionId(dhtId.b64);
                console.log("asset ppAh:", ppAh);
                /** A Moss search hit opens the thread at the matching message */
                const searchBeadB64 = assetViewInfo.wal.context?.beadAh;
                const searchBeadAh = typeof searchBeadB64 == "string" ? new ActionId(searchBeadB64) : undefined;
                view = html`
                    <comment-thread-view assetview .threadHash=${ppAh} .beadAh=${searchBeadAh} style="height: 100%;"
                                         showInput="true"></comment-thread-view>`;
                break;
              case ThreadsEntryType.EncryptedBead:
                const encBeadAh = new ActionId(dhtId.b64);
                const baseBeadInfo: BeadInfo | null = thisThreadDvm!.threadsZvm.perspective.getBaseBeadInfo(encBeadAh);
                if (!baseBeadInfo) {
                  view = html`<chat-item assetview .hash=${encBeadAh} shortmenu></chat-item>`;
                } else {
                  view = html`
                      <comment-thread-view assetview
                                           .threadHash=${baseBeadInfo.bead.ppAh}
                                           .beadAh=${encBeadAh}
                                           style="height: 100%;"
                                           showInput="true"></comment-thread-view>`;
                }
            break;
          case ThreadsEntryType.TextBead:
          case ThreadsEntryType.AnyBead:
          case ThreadsEntryType.EntryBead:
            const beadAh = new ActionId(dhtId.b64);
            // view message in comment thread
            const beadInfo: BeadInfo | undefined = thisThreadDvm!.threadsZvm.perspective.getBeadInfo(beadAh);
            if (!beadInfo) {
              view = html`<chat-item assetview .hash=${beadAh} shortmenu></chat-item>`;
            } else {
              view = html`
                  <comment-thread-view assetview
                                       .threadHash=${beadInfo.bead.ppAh}
                                       .beadAh=${beadAh}
                                       style="height: 100%;"
                                       showInput="true"></comment-thread-view>`;
            }
            break;
          case ThreadsEntryType.SemanticTopic:
            view = html`
                <div>{SemanticTopic}</div>`
            break;
          default:
            throw new Error(`Unhandled entry type ${assetViewInfo.recordInfo.entryType}.`);
          }
        }
        break;
        case "creatable":
          const creatableViewInfo = this.appletView as {
            type: "creatable";
            name: CreatableName;
            resolve: (wal: WAL) => Promise<void>;
            cancel: () => Promise<void>;
            reject: (reason: any) => Promise<void>;
          };
          if (creatableViewInfo.name.toLowerCase() == "thread") {
            view = html`
                <creatable-thread-panel
                        @create=${async (e: CustomEvent<WAL>) => {
                            console.log("@create event", e.detail);
                            await creatableViewInfo.resolve(e.detail);
                        }}
                        @cancel=${(_e: any) => creatableViewInfo.cancel()}
                        @reject=${(e: CustomEvent<any>) => creatableViewInfo.reject(e.detail)}
                ></creatable-thread-panel>`;
          } else {
            throw new Error(`Unhandled creatable type ${creatableViewInfo.name}.`)
          }
          break;
        default:
          console.error("Unknown applet-view type", this.appletView);
          throw new Error(`Unknown applet-view type: ${(this.appletView as any).type}`);
      }
    } else {
      view = html`<vines-page ?progenitor=${!!progenitor} ?stewarded=${stewarded} ?steward=${steward} @dumpNetworkLogs=${this.onDumpNetworkLogs}></vines-page>`;
    }

    /** Import profile from Moss */
    let guardedView = view;
    const profilesZvm = this.threadsDvm(0).profilesZvm; // FIXME
    const maybeMyProfile = profilesZvm.getMyProfile();
    console.log("<vines-app> Profile", this._hasWeProfile, maybeMyProfile);
    if (!maybeMyProfile) {
      guardedView = renderWelcomeScreen(this, profilesZvm, ICON_B64, this._hasWeProfile? this._weProfilesDvm: undefined, getLocale(),
        /** Preview the language as soon as it is picked */
        (lang) => setLocale(lang));
    } else {
      if (!maybeMyProfile && HAPP_BUILD_MODE == HappBuildModeType.Debug) {
        /*await*/ profilesZvm.createMyProfile({nickname: generateRandomName(), fields: {lang: "en", color: getRandomHexColor()}});
      }
    }
    console.log("<vines-app>.render() cells length:", this.cells.length, this.isMainView);
    /** Render all Single View */
    if (this.isMainView) {
      return html`
          <cell-context .cell=${this.threadsDvm(0).cell}>
              <cell-multi-context .cells=${this.cells}>
                  ${guardedView}
              </cell-multi-context>
          </cell-context>
      `;
    }
    /** Render all Multi View */
    return html`
        <cell-context .cell=${this.threadsDvm(this._currentGroup).cell} @select-group=${this.onSelectGroup}>
            <cell-multi-context .cells=${this.cells}>
                <vines-page multi="true" ?stewarded=${false} ?steward=${true}></vines-page>
            </cell-multi-context>
        </cell-context>
    `;
  }


  /** */
  static override get styles() {
    return [
      css`
        :host {
          background: var(--vines-page-bg);
          display: block;
          height: 100vh;
          width: 100%;
          font-family: var(--vines-font);
          color: var(--vines-ink);
        }

        .column {
          display: flex;
          flex-direction: column;
        }

        .title {
          font-size: 20px;
        }

      `,

    ];
  }
}



