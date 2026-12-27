/** The same person in several groups: Moss gives them one key, and each group can hold another profile. */

/** What is needed of a profile to tell whether two of them look the same */
export interface Face {
  nickname: string;
  fields: Record<string, string>;
}

const pictureOf = (face: Face): string => face.fields['avatar'] ?? face.fields['avatarUrl'] ?? "";

/** The different names, in the given order */
export function distinctNames(faces: Face[]): string[] {
  return [...new Set(faces.map((f) => f.nickname))];
}

/** The profiles whose avatar looks different, in the given order. Without a picture, an avatar shows the name's initials. */
export function distinctFaces<T extends Face>(faces: T[]): T[] {
  const seen = new Set<string>();
  return faces.filter((f) => {
    const look = pictureOf(f) || `${f.nickname}|${f.fields['color'] ?? ""}`;
    if (seen.has(look)) return false;
    seen.add(look);
    return true;
  });
}

/** Under which names a message to one group is exchanged. Empty when the names are the same in all groups. */
export function namesDiffer(theirs: Face[], mine: Face[]): {theirs: boolean, mine: boolean} {
  return {theirs: distinctNames(theirs).length > 1, mine: distinctNames(mine).length > 1};
}

/** A steady hue for a group, from its id */
export function groupHue(id: string): number {
  let sum = 0;
  for (const c of id) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
  return (sum % 24) * 15;
}
