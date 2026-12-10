import {LitElement} from "lit";
import {
  AppClient,
  AppWebsocket,
} from "@holochain/client";
import {
  RenderInfo,
  WeaveServices,
} from "@theweave/api";
import "@holochain-open-dev/profiles/dist/elements/profiles-context.js";
import {AppletViewInfo, ProfilesApi, CrossViewInfo} from "@ddd-qc/we-utils";
import {EntryId, ExternalAppProxy} from "@ddd-qc/cell-proxy/";
import {destructureCloneId, HCL} from "@ddd-qc/lit-happ";
import {AppletGroup, VinesApp} from "@vines/app";
import {ProfilesClient} from "@holochain-open-dev/profiles";
import {setSearchApp} from "./appletServices/search";


/** */
export async function createVinesApplet(renderInfo: RenderInfo, weServices: WeaveServices): Promise<LitElement> {
  console.log("createVinesApplet() type:", renderInfo.type);
  let appletGroups: AppletGroup[] = [];
  try {
      let accs = await weServices.myAccountabilitiesPerGroup();
      console.log("createVinesApplet() accs:", accs);
  } catch (e) {}
  /** cross-group-view */
  if (renderInfo.type == "cross-group-view") {
    const crossViewInfo = renderInfo as unknown as CrossViewInfo;
    //throw Error("cross-group-view not implemented by Vines");
    console.log("createVinesApplet() crossViewInfo", crossViewInfo);
    for (const [appletHash, appletClients] of crossViewInfo.applets.entries()) {
      const appWs = appletClients.appletClient as unknown as AppWebsocket; // WARN not sure about "unknown"
      const [profilesHcl, profilesAppProxy] = await createProfilesCellProxy(appletClients.profilesClient);
      const appletGroup: AppletGroup = {
        appWs,
        appId: await getAppId(appWs),
        appletId: new EntryId(appletHash),
        profilesHcl,
        profilesAppProxy,
        appletView: crossViewInfo.view,
      }
      appletGroups.push(appletGroup);
    }
  } else {
    /** applet-view */
    const appletViewInfo = renderInfo as unknown as AppletViewInfo;
    console.log("createVinesApplet()         client", appletViewInfo.appletClient);
    console.log("createVinesApplet() thisAppletHash", appletViewInfo.appletHash);

    const appWs = appletViewInfo.appletClient as AppWebsocket;
    const [profilesHcl, profilesAppProxy] = await createProfilesCellProxy(appletViewInfo.profilesClient);

    const appletGroup: AppletGroup = {
      appWs,
      appId: await getAppId(appWs),
      appletId: new EntryId(appletViewInfo.appletHash),
      profilesHcl,
      profilesAppProxy,
      appletView: appletViewInfo.view,
    }
    appletGroups = [appletGroup];
  }

  /** -- Create VinesApp -- */
  const app = await VinesApp.fromWe(weServices, undefined, renderInfo.type == "cross-group-view", appletGroups);
  /** Moss sends its searches to the main view */
  if (renderInfo.type == "applet-view" && renderInfo.view.type == "main") {
    setSearchApp(app);
  }
  return app;
}


/** -- main App ID -- */
export async function getAppId(appWs: AppWebsocket) {
  const mainAppInfo = await appWs.appInfo();
  if (!mainAppInfo) {
    throw Promise.reject("Missing Main AppInfo");
  }
  console.log("createVinesApplet() mainAppInfo", mainAppInfo);
  return mainAppInfo.installed_app_id;
}


/** */
export async function createProfilesCellProxy(profilesClient: ProfilesClient): Promise<[HCL, ExternalAppProxy]> {
  /** -- ProfilesClient -- */
  const profilesAppInfo = await profilesClient.client.appInfo();
  console.log("createVinesApplet() profilesAppInfo", profilesAppInfo, profilesClient.roleName);
  if (!profilesAppInfo) {
    throw Promise.reject("Missing Profiles AppInfo");
  }
  /* Check if roleName is actually a cloneId */
  let maybeCloneId = undefined;
  let profilesBaseRoleName = profilesClient.roleName;
  const maybeBaseRoleName = destructureCloneId(profilesClient.roleName);
  if (maybeBaseRoleName) {
    profilesBaseRoleName = maybeBaseRoleName[0];
    maybeCloneId = profilesClient.roleName;
  }
  const profilesHcl = new HCL(profilesAppInfo.installed_app_id, profilesBaseRoleName, maybeCloneId);
  /* Create profilesCellProxy */
  const profilesApi = new ProfilesApi(profilesClient);
  /** @ddd-qc/we-utils 0.36 ProfilesApi predates @holochain/client 0.21.1, which added
   * sendDirectSignal/grantDirectSignalCapability to AppClient. ExternalAppProxy never calls them. */
  const profilesAppProxy = new ExternalAppProxy(profilesApi as unknown as AppClient, "", 10 * 1000);
  await profilesAppProxy.fetchCells(profilesAppInfo.installed_app_id, profilesBaseRoleName);
  const profilesCellProxy = await profilesAppProxy.createCellProxy(profilesHcl);
  console.log("createVinesApplet() profilesCellProxy", profilesCellProxy);

  return [profilesHcl, profilesAppProxy];
}

