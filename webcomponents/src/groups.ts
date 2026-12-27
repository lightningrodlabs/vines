import {css, html, TemplateResult} from "lit";
import {ActionId, AgentId, Cell, DnaId, EntryId} from "@ddd-qc/lit-happ";
import {WeServicesEx} from "@ddd-qc/we-utils";
import {Profile as ProfileMat} from "@ddd-qc/profiles-dvm/dist/bindings/profiles.types";
import {msg} from "@lit/localize";
import {ThreadsDvm} from "./viewModels/threads.dvm";
import {determinerGroupProfile} from "./utils";
import {groupHue} from "./person";

/** How the unified view shows a group. Moss gives this view the name and icon of a group but not its
 *  theme, so the color is made from the group's id. */
export interface GroupLook {
  dnaId: DnaId;
  name: string;
  icon: string;
  color: string;
}

/** A group can have more than one copy of Vines: then the name of the copy is needed to tell them apart */
function nameWithCopy(name: string, idx: number, weServices: WeServicesEx): string {
  const infos = weServices.appletIds.map((id) => weServices.appletInfoCached(new EntryId(id)));
  const groupOf = (i: number) => infos[i]?.groupsHashes[0] && new DnaId(infos[i]!.groupsHashes[0]!).b64;
  const group = groupOf(idx);
  const copies = group? infos.filter((_info, i) => groupOf(i) == group).length : 1;
  return copies > 1 && infos[idx]!.appletName? `${name} · ${infos[idx]!.appletName}` : name;
}

export function groupLook(dvm: ThreadsDvm, cells: Cell[], weServices?: WeServicesEx): GroupLook {
  const dnaId = dvm.cell.address.dnaId;
  const idx = cells.findIndex((cell) => cell.address.dnaId.equals(dnaId));
  const profile = determinerGroupProfile(dvm.dnaProperties, weServices && idx >= 0? [weServices, idx] : undefined);
  const name = weServices && idx >= 0? nameWithCopy(profile.name, idx, weServices) : profile.name;
  return {dnaId, name, icon: profile.icon_src, color: `oklch(0.52 0.12 ${groupHue(dnaId.b64)})`};
}

/** Group icons are square, people are round */
export function renderGroupIcon(group: GroupLook, size: number): TemplateResult<1> {
  const box = `width:${size}px; height:${size}px; font-size:${Math.round(size * 0.6)}px; line-height:${size}px;`;
  return group.icon
    ? html`<img class="group-icon" src=${group.icon} alt="" style=${box}>`
    : html`<span class="group-icon" style="${box} background:${group.color}">${group.name.slice(0, 1).toUpperCase()}</span>`;
}

export const groupIconStyle = css`
  .group-icon {
    display: inline-block;
    flex: none;
    border-radius: 25%;
    object-fit: cover;
    text-align: center;
    font-weight: bold;
    color: var(--vines-on-accent);
  }
`;


/** The conversation with one person in one group */
export interface PersonThread {
  dvm: ThreadsDvm;
  group: GroupLook;
  ppAh: ActionId;
  profile: ProfileMat;
  /** Time of the newest known message */
  latest: number;
}

const UNKNOWN = (): ProfileMat => ({nickname: msg("unknown"), fields: {lang: "en"}}) as ProfileMat;

/** The conversations with this person in all groups, the most recently active first */
export function personThreads(agent: AgentId, dvms: ThreadsDvm[], cells: Cell[], weServices?: WeServicesEx): PersonThread[] {
  const found: PersonThread[] = [];
  for (const dvm of dvms) {
    const perspective = dvm.threadsZvm.perspective;
    const ppAh = perspective.dmAgents.get(agent);
    if (!ppAh) continue;
    const thread = perspective.threads.get(ppAh);
    const times = (perspective.unreads.get(ppAh)?.[1] ?? []).map(([_ah, ts]) => ts);
    const last = thread?.getLast(1)[0];
    found.push({
      dvm, ppAh,
      group: groupLook(dvm, cells, weServices),
      profile: dvm.profilesZvm.perspective.getProfile(agent) ?? UNKNOWN(),
      latest: Math.max(thread?.creationTime ?? 0, last?.creationTime ?? 0, ...times),
    });
  }
  return found.sort((a, b) => b.latest - a.latest);
}

/** My profile in a group */
export function myProfileIn(dvm: ThreadsDvm): ProfileMat {
  return dvm.profilesZvm.getMyProfile() ?? UNKNOWN();
}
