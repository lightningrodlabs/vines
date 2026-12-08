use hdk::prelude::*;
use threads_integrity::*;
use time_indexing::*;
use zome_utils::*;
use zome_path::*;
use crate::beads::{BeadLink, BeadIndexData};


#[derive(Clone, Debug, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProbeAllOutput {
  pub searched_interval: SweepInterval,
  pub new_threads_by_subject: Vec<(String, ActionHash)>, // SubjectHashB64
  pub new_beads_by_thread: Vec<(ActionHash, BeadLink)>,
  /// Flags of new beads that have any, as (BeadAh, flags)
  pub new_bead_flags: Vec<(ActionHash, Vec<String>)>,
}


/// Get latest links from the global time index
#[hdk_extern]
pub fn probe_all_latest(begin: Timestamp) -> ExternResult<ProbeAllOutput> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  /// From beginning of time to now (begin_time is expected to be last global search log time)
  return probe_all_between(SweepInterval {begin, end: sys_time()?});
}


/// Get links from the global time index
/// Returns:
///  - searched interval
///  - all new threads (as pp_ah & subject hash)
///  - all new beads (as bead links && pp_ah)
#[hdk_extern]
pub fn probe_all_between(searched_interval: SweepInterval) -> ExternResult<ProbeAllOutput> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  /// Query DHT
  let root_tp = Path::from(GLOBAL_TIME_INDEX).typed(ThreadsLinkType::GlobalTimePath)?;
  let responses = get_latest_time_indexed_links(
     root_tp, searched_interval.clone(),
     usize::MAX,
     None,
     ThreadsLinkType::TimeItem,
     GetStrategy::Local, // FIXME
  )?.1;
  debug!("links.len = {}", responses.len());
  /// Convert links to BeadLinks
  //let me = agent_info()?.agent_initial_pubkey;
  let mut bls: Vec<(ActionHash, BeadLink)> = Vec::new();
  let mut pps: Vec<(String, ActionHash)> = Vec::new();
  let mut flags: Vec<(ActionHash, Vec<String>)> = Vec::new();
  for (_index_time, link) in responses {
      // /// Dont count my things as 'new'
      // if link.author == me {
      //   continue;
      // }
      let item_tag: TimedItemTag = SerializedBytes::from(UnsafeBytes::from(link.tag.0)).try_into().unwrap();
      if item_tag.item_type == PP_ITEM_TYPE {
        let pp_ah: ActionHash = ActionHash::try_from(link.target).unwrap();
        let subject_hash_b64 = String::from_utf8_lossy(&item_tag.custom_data);
        debug!("subject_hash_b64: {}", subject_hash_b64);
        //let subject_hash: AnyLinkableHash = AnyLinkableHash::from_raw_39(item_tag.custom_data).unwrap();
        /// Add only if after begin_time since we may have older items from the same time bucket
        if item_tag.ts_us > searched_interval.begin {
          pps.push((subject_hash_b64.to_string(), pp_ah.clone()));
          //debug!("Thread found: {} (for subject: {:?})", pp_ah, topic_hash);
          debug!("new Thread found: {} > {}", item_tag.ts_us, searched_interval.begin);
        }
      } else {
        let Ok(index_data) = BeadIndexData::from_bytes(item_tag.custom_data) else {
          debug!("Skipping time item with undecodable BeadIndexData: {:?}", link.target);
          continue;
        };
        let pp_ah = index_data.pp_ah;
        let bl = BeadLink {
          creation_time: item_tag.ts_us, //creation_time: link.timestamp,
          bead_ah: ActionHash::try_from(link.target).unwrap(),
          bead_type: item_tag.item_type,
          author: link.author,
        };
        /// Add only if after begin_time since we may have older items from the same time bucket
        if bl.creation_time > searched_interval.begin {
          if !index_data.flags.is_empty() {
            flags.push((bl.bead_ah.clone(), index_data.flags));
          }
          bls.push((pp_ah, bl));
          //debug!("Bead found: {} (for thread: {:?})", bl.bead_ah, pp_ah);
        }
      }
    }
  /// Done
  debug!("new_threads_by_subject.len = {}", pps.len());
  debug!("   new_beads_by_thread.len = {}", bls.len());
  Ok(ProbeAllOutput {
    searched_interval,
    new_threads_by_subject: pps,
    new_beads_by_thread: bls,
    new_bead_flags: flags,
  })
}


/// Get the latest 20 items from the global time-index
#[hdk_extern]
pub fn probe_latest_items(strategy: GetStrategy) -> ExternResult<SweepResponse> {
  std::panic::set_hook(Box::new(zome_panic_hook));
  let root_tp = Path::from(GLOBAL_TIME_INDEX).typed(ThreadsLinkType::GlobalTimePath)?;
  let search_res = get_latest_time_indexed_links(root_tp, SweepInterval::now(), 20, None, ThreadsLinkType::TimeItem, strategy)?;
  debug!("links.len = {}\n\n", search_res.1.len());
  let item_links = search_res.1.into_iter()
    .map(|(ts, link)| (ts, ItemLink::from(link)))
    .collect();
  Ok(SweepResponse::new(search_res.0, item_links))
}
