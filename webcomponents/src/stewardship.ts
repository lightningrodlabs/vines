import {ThreadsProperties} from "./bindings/threads.types";

/** Whether the instance was created stewarded: only stewards change its structure
 *  (categories, channels, and which category a channel sits in). */
export function isStewarded(props: Pick<ThreadsProperties, "stewarded"> | undefined): boolean {
  return !!props?.stewarded;
}

/** Whether this agent may change the instance's structure.
 *  Everyone may in an unstewarded instance. In a stewarded one, the creator
 *  (the tool installer in Moss, the group creator standalone) and the agents
 *  named in the `stewards` DNA property may. */
export function isStructureSteward(
  props: Pick<ThreadsProperties, "stewarded" | "stewards"> | undefined,
  myKeyB64: string,
  isCreator: boolean,
): boolean {
  if (!isStewarded(props)) {
    return true;
  }
  return isCreator || (props!.stewards ?? []).includes(myKeyB64);
}
