/** Who may change an instance's structure: create categories and channels, and move
 *  channels between categories. Chosen once, at install, in the `stewardship` DNA
 *  property. The choices that include "people" also read the `stewards` list. */
export const STEWARDSHIPS = [
  "everyone",
  "groupStewards",
  "installer",
  "installerAndPeople",
  "groupStewardsAndPeople",
] as const;
export type Stewardship = (typeof STEWARDSHIPS)[number];

/** The DNA properties this rule reads. `stewardship` is not in the zome's
 *  ThreadsProperties: the integrity zome ignores keys it does not know, so the UI
 *  reads it straight from the decoded properties. */
export type StewardshipProperties = {
  stewardship?: string;
  stewards?: string[];
};

/** What the UI knows about this agent */
export type StewardContext = {
  myKeyB64: string;
  /** Added the tool to the group in Moss, or created the space standalone */
  isInstaller: boolean;
  /** A current steward of the Moss group; every member of an unstewarded group is one */
  isGroupSteward: boolean;
};

/** The instance's stewardship; a missing or unknown value means everyone */
export function stewardshipOf(props: StewardshipProperties | undefined): Stewardship {
  const value = props?.stewardship;
  return (STEWARDSHIPS as readonly string[]).includes(value ?? "") ? (value as Stewardship) : "everyone";
}

/** Whether only some members may change the structure */
export function isStewarded(props: StewardshipProperties | undefined): boolean {
  return stewardshipOf(props) != "everyone";
}

/** Whether this agent may change the instance's structure */
export function isStructureSteward(props: StewardshipProperties | undefined, me: StewardContext): boolean {
  const listed = (props?.stewards ?? []).includes(me.myKeyB64);
  switch (stewardshipOf(props)) {
    case "everyone": return true;
    case "installer": return me.isInstaller;
    case "installerAndPeople": return me.isInstaller || listed;
    case "groupStewards": return me.isGroupSteward;
    case "groupStewardsAndPeople": return me.isGroupSteward || listed;
  }
}

/** Whether Moss's `myAccountabilitiesPerGroup()` answer makes this member a steward of
 *  the given group. Moss lists only current roles, so an expired stewardship is absent;
 *  in an unstewarded Moss group every member is a Progenitor. */
export function isGroupStewardIn(
  accountabilitiesPerGroup: ReadonlyArray<readonly [Uint8Array, ReadonlyArray<{role: {name: string}}>]>,
  groupHash: Uint8Array,
): boolean {
  const sameHash = (a: Uint8Array) => a.length == groupHash.length && a.every((byte, i) => byte == groupHash[i]);
  const entry = accountabilitiesPerGroup.find(([hash]) => sameHash(hash));
  return !!entry && entry[1].some((acc) => acc.role.name == "Steward" || acc.role.name == "Progenitor");
}

/** Whether this agent may rename a category or channel.
 *  The zome lets only its author rename it. In a stewarded instance renaming is
 *  structure, so the author must also be a steward (`canEditStructure`). */
export function canRename(isAuthor: boolean, canEditStructure: boolean): boolean {
  return isAuthor && canEditStructure;
}
