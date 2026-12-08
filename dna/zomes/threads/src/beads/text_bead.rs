use hdk::prelude::*;
use crate::beads::*;
use threads_integrity::*;
use time_indexing::convert_timepath_to_timestamp;
use zome_core::get_input_types::*;

/// Return ActionHash, Global Time Anchor, bucket time
#[hdk_extern]
#[feature(zits_blocking)]
pub fn publish_text_bead(texto: TextBead) -> ExternResult<(ActionHash, String, Timestamp)> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  let ah = create_entry(ThreadsEntry::TextBead(texto.clone()))?;
  let ah_time = get(ah.clone(), GetOptions::local())?.unwrap().action().timestamp();
  let tp_pair = index_bead(texto.bead, ah.clone(), "TextBead", ah_time, vec![])?;
  let bucket_time = convert_timepath_to_timestamp(tp_pair.1.path.clone())?;
  Ok((ah, zome_path::path2anchor(&tp_pair.1.path).unwrap(), bucket_time))
}


///
#[hdk_extern]
pub fn fetch_text_bead(input: GetAhInput) -> ExternResult<Option<(Timestamp, AgentPubKey, TextBead)>> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  Ok(fetch_typed_bead::<TextBead>(input.ah, input.strategy).ok())
}


///
#[hdk_extern]
pub fn fetch_many_text_bead(input: GetManyAhInput) -> ExternResult<Vec<(Timestamp, AgentPubKey, TextBead)>> {
  std::panic::set_hook(Box::new(zome_panic_hook));
   input.ahs.into_iter().map(|ah| fetch_typed_bead::<TextBead>(ah, input.strategy)).collect()
}


#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddTextBeadAtInput {
  pub text_bead: TextBead,
  pub creation_time: Timestamp,
  /// Flags for the bead's global index entry (see BeadIndexData)
  #[serde(default)]
  pub index_flags: Vec<String>,
}

#[hdk_extern]
#[feature(zits_blocking)]
pub fn publish_text_bead_at(input: AddTextBeadAtInput) -> ExternResult<(ActionHash, String)> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  //let fn_start = sys_time()?;
  let ah = create_entry(ThreadsEntry::TextBead(input.text_bead.clone()))?;
  let tp_pair = index_bead(input.text_bead.bead, ah.clone(), "TextBead", input.creation_time, input.index_flags.clone())?;
  let _bucket_time = convert_timepath_to_timestamp(tp_pair.1.path.clone())?;
  //let fn_end = sys_time()?;
  //debug!("               ADD TIME: {:?} ms", (fn_end.0 - fn_start.0) / 1000);
  Ok((ah, zome_path::path2anchor(&tp_pair.1.path).unwrap()))
}


#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddManyTextBeadAtInput {
  text_bead: TextBead,
  interval_us: u32,
  count: usize,
}

#[hdk_extern]
#[feature(zits_blocking)]
pub fn publish_many_text_bead_at(input: AddManyTextBeadAtInput) -> ExternResult<Vec<(ActionHash, String, Timestamp)>> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  let mut start = sys_time()?.0;
  let mut res = Vec::new();
  for i in 0..input.count {
    let text = format!("{}-{}", input.text_bead.value, i);
    let texto = TextBead {
      value: text,
      bead: input.text_bead.bead.clone(),
    };
    let ah = create_entry(ThreadsEntry::TextBead(texto))?;
    let tp_pair = index_bead(input.text_bead.bead.clone(), ah.clone(), "TextBead", Timestamp::from_micros(start.clone()), vec![])?;
    let bucket_time = convert_timepath_to_timestamp(tp_pair.1.path.clone())?;
    res.push((ah, zome_path::path2anchor(&tp_pair.1.path).unwrap(), bucket_time));
    start += i64::from(input.interval_us);
  }
  Ok(res)
}
