import {decode, encode} from "@msgpack/msgpack";
import {HappJoinInfo, decodeHappJoinInfo} from "@ddd-qc/cell-proxy";

/** A standalone share code. The generic HappJoinInfo plus whether the space is stewarded:
 *  DNA properties are part of the DNA hash, so a joiner must install with the same
 *  `stewarded` value as the creator or they land on a different network. */
export type VinesJoinInfo = HappJoinInfo & {
  stewarded?: boolean;
};

/** Same scheme as encodeHappJoinInfo() (base64 of msgpack), so older readers still decode it */
export function encodeVinesJoinInfo(info: VinesJoinInfo): string {
  const data = Array.from(encode(info));
  return btoa(String.fromCharCode.apply(null, data));
}

/** A code made before `stewarded` existed decodes with the field undefined */
export function decodeVinesJoinInfo(shareCode: string): VinesJoinInfo {
  return decodeHappJoinInfo(shareCode) as VinesJoinInfo;
}

/** Whether an installed cell's DNA properties (msgpack bytes from its DnaModifiers) say stewarded.
 *  Standalone only ever installs "everyone" (the default) or "installer". */
export function isStewardedProperties(properties: Uint8Array): boolean {
  const props = decode(properties) as {stewardship?: string} | null;
  return props?.stewardship !== undefined && props.stewardship !== "everyone";
}
