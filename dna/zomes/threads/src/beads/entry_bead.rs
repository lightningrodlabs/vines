use hdk::prelude::*;
use time_indexing::convert_timepath_to_timestamp;
use zome_utils::*;
use threads_integrity::*;
use crate::beads::{fetch_typed_bead, index_bead};
use zome_core::get_input_types::*;

///
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddEntryBeadInput {
    pub entry_bead: EntryBead,
    pub creation_time: Timestamp,
    pub original_author: Option<AgentPubKey>, // TODO
}

#[hdk_extern]
#[feature(zits_blocking)]
pub fn publish_entry_bead(input: AddEntryBeadInput) -> ExternResult<(ActionHash, EntryBead, String, Timestamp)> {
    std::panic::set_hook(Box::new(zome_panic_hook));
    let ah = create_entry(ThreadsEntry::EntryBead(input.entry_bead.clone()))?;
    let tp_pair = index_bead(input.entry_bead.bead.clone(), ah.clone(), "EntryBead"/*&bead_type*/, input.creation_time, vec![])?;
    let bucket_time = convert_timepath_to_timestamp(tp_pair.1.path.clone())?;
    ///
    Ok((ah, input.entry_bead, zome_path::path2anchor(&tp_pair.1.path).unwrap(), bucket_time))
}


///
#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AddEntryAsBeadInput {
    pub eh: EntryHash,
    pub bead: Bead,
    pub role_name: String,
    pub zome_name: String,
    pub original_creation_time: Option<Timestamp>,
    pub original_author: Option<AgentPubKey>,
    // Hack for validating file size and type ; should actually grab values from the record
    pub sub_type: String,
    pub size: u32,
}


/// Other cells must implement a zome function with interface:
///     get_any_record(eh: EntryHash) -> ExternResult<Option<Record>>;
/// Return bead type, Global Time Anchor, bucket time
#[hdk_extern]
#[feature(zits_blocking)]
pub fn publish_entry_as_bead(input: AddEntryAsBeadInput) -> ExternResult<(ActionHash, EntryBead, String, Timestamp)> {
    std::panic::set_hook(Box::new(zome_panic_hook));
    debug!("publish_entry_as_bead() {:?}", input);
    let (entry_bead, creation_time) = create_entry_bead(input.clone())?;
    let ah = create_entry(ThreadsEntry::EntryBead(entry_bead.clone()))?;
    let tp_pair = index_bead(entry_bead.bead.clone(), ah.clone(), "EntryBead"/*&bead_type*/, creation_time, vec![])?;
    let bucket_time = convert_timepath_to_timestamp(tp_pair.1.path.clone())?;
    ///
    Ok((ah, entry_bead, zome_path::path2anchor(&tp_pair.1.path).unwrap(), bucket_time))
}


///
#[hdk_extern]
pub fn create_entry_bead(input: AddEntryAsBeadInput) -> ExternResult<(EntryBead, Timestamp)> {
    let response = call(
       CallTargetCell::OtherRole(input.role_name.clone()),
       ZomeName::from(input.zome_name.clone()),
       "get_record_from_local".into(),
       None,
       input.eh.clone())?;
    let maybeRecord: Option<Record> = decode_response(response)?;
    //let maybeRecord = get(input.ah.clone(), GetOptions::default())?;
    let Some(record) = maybeRecord
        else { return error("No record found at given EntryHash")};
    let creation_time = input.original_creation_time.unwrap_or(record.action().timestamp()); //   ah_time
    let Some(entry_type) = record.action().entry_type()
        else { return error("No entry found at given EntryHash")};
    let EntryType::App(entry_def) = entry_type
        else { return error("No AppEntryDef found at given EntryHash")};
    let bead_type = format!("{}::{}", entry_def.zome_index, entry_def.entry_index.0);

    /// Done
    let entry_bead = EntryBead {
    bead: input.bead.clone(),
    source_role: input.role_name,
    source_zome: input.zome_name,
    source_eh: input.eh,
    source_type: bead_type.clone(),
    source_sub_type: input.sub_type,
    source_size: input.size,
    };
    Ok((entry_bead, creation_time))
}


///
#[hdk_extern]
pub fn fetch_entry_bead(input: GetAhInput) -> ExternResult<Option<(Timestamp, AgentPubKey, EntryBead)>> {
    std::panic::set_hook(Box::new(zome_panic_hook));
    Ok(fetch_typed_bead::<EntryBead>(input.ah, input.strategy).ok())
}


///
#[hdk_extern]
pub fn fetch_many_entry_beads(input: GetManyAhInput) -> ExternResult<Vec<(Timestamp, AgentPubKey, EntryBead)>> {
    std::panic::set_hook(Box::new(zome_panic_hook));
    return input.ahs.into_iter().map(|ah| fetch_typed_bead::<EntryBead>(ah, input.strategy)).collect();
}



