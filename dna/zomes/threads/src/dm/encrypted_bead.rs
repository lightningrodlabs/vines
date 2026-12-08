use hdk::prelude::*;
use time_indexing::convert_timepath_to_timestamp;
use zome_utils::*;
use threads_integrity::*;
use crate::beads::{fetch_typed_bead, index_bead};
use crate::dm::decrypt_my_bead;
use zome_core::get_input_types::*;

#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddEncBeadInput {
  pub enc_bead: EncryptedBead,
  pub other_agent: AgentPubKey,
  pub creation_time: Timestamp,
}

/// Return bead ah, type, Global Time Anchor, bucket time
#[hdk_extern]
#[feature(zits_blocking)]
pub fn publish_enc_bead(input: AddEncBeadInput) -> ExternResult<(ActionHash, String, Timestamp)> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  debug!("publish_enc_bead() {:?}", input);
  let typed = decrypt_my_bead(input.enc_bead.clone())?;
  let bead = typed.bead();
  /// Commit
  let ah = create_entry(ThreadsEntry::EncryptedBead(input.enc_bead.clone()))?;
  //let bead_type = format!("__any::{}", input.type_info);
  let tp_pair = index_bead(bead.clone(), ah.clone(), "EncryptedBead"/*&bead_type*/, input.creation_time, vec![])?;
  let bucket_time = convert_timepath_to_timestamp(tp_pair.1.path.clone())?;
  /// Done
  Ok((ah, zome_path::path2anchor(&tp_pair.1.path).unwrap(), bucket_time))
}


///
#[hdk_extern]
pub fn fetch_enc_bead(input: GetAhInput) -> ExternResult<Option<(Timestamp, AgentPubKey, EncryptedBead)>> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  Ok(fetch_typed_bead::<EncryptedBead>(input.ah, input.strategy).ok())
}


///
#[hdk_extern]
pub fn fetch_many_enc_beads(input: GetManyAhInput) -> ExternResult<Vec<(Timestamp, AgentPubKey, EncryptedBead)>> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  return input.ahs.into_iter().map(|ah| fetch_typed_bead::<EncryptedBead>(ah, input.strategy)).collect();
}


