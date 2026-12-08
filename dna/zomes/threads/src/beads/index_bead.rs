use hdk::prelude::*;
use time_indexing::*;
use threads_integrity::*;


/// Flag on a bead's global index entry: the bead mentions everyone (@all).
pub const FLAG_MENTION_ALL: &str = "mention:all";


/// What a bead's link in the global time-index carries in its TimedItemTag.custom_data.
/// Readers scan the global index when they poll, so a flag here reaches every peer
/// without a link per peer. New fields must be `#[serde(default)]` so older tags still decode.
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize, SerializedBytes)]
#[serde(rename_all = "camelCase")]
pub struct BeadIndexData {
  pub pp_ah: ActionHash,
  /// Opaque to the zome: the UI decides what each flag means (see FLAG_MENTION_ALL)
  #[serde(default)]
  pub flags: Vec<String>,
}

impl BeadIndexData {
  pub fn to_bytes(&self) -> ExternResult<Vec<u8>> {
    let sb = SerializedBytes::try_from(self.clone()).map_err(|e| wasm_error!(e))?;
    Ok(sb.bytes().to_owned())
  }

  pub fn from_bytes(bytes: Vec<u8>) -> ExternResult<Self> {
    BeadIndexData::try_from(SerializedBytes::from(UnsafeBytes::from(bytes))).map_err(|e| wasm_error!(e))
  }
}


/// Returns the Thread Time Anchor and the Global Time Anchor
pub fn index_bead(bead: Bead, bead_ah: ActionHash, bead_type: &str, ts_us: Timestamp, flags: Vec<String>) -> ExternResult<(TypedPath, TypedPath)> {
  /// Index in Thread time-Index
  let pp_anchor = zome_path::hash2comp(bead.pp_ah.clone());
  let thread_tp = Path::from(vec![pp_anchor])
    .typed(ThreadsLinkType::ThreadTimePath)?;
  let (thread_leaf_tp, _ah) = index_item(
    thread_tp,
    bead_ah.clone().into(),
    bead_type,
    ThreadsLinkType::TimeItem.try_into().unwrap(),
    ts_us,
    &vec![])?;
  //debug!("Bead indexed at thread:\n  - {} {}", path2anchor(&thread_leaf_tp.path).unwrap(), thread_leaf_tp.path_entry_hash()?);
  /// Index in Global time-Index
  let global_time_tp = Path::from(GLOBAL_TIME_INDEX)
    .typed(ThreadsLinkType::GlobalTimePath)?;
  let index_data = BeadIndexData { pp_ah: bead.pp_ah.clone(), flags };
  let (global_leaf_tp, _ah) = index_item(
    global_time_tp,
    bead_ah.clone().into(),
    bead_type,
    ThreadsLinkType::TimeItem.try_into().unwrap(),
    ts_us,
    &index_data.to_bytes()?)?;
  //debug!("Bead indexed at global:\n  - {}", path2anchor(&leaf_tp.path).unwrap());
  /// Done
  Ok((thread_leaf_tp, global_leaf_tp))
}
