// Owner-only moderation is reversible. Do not erase records or downgrade the founder.
export const REMOVED_TALENT_STATUS = 'REMOVED';
export const PROTECTED_TALENT_ID = 'TCH-DECC810D';
export function canModerateTalent(record:{talent_id:string;account_id:string|null},ownerId:string) {
  return record.talent_id !== PROTECTED_TALENT_ID && record.account_id !== ownerId;
}
export function moderationStatus(action:unknown,status:string) {
  if(action==='remove' && status!==REMOVED_TALENT_STATUS && !['MATCHED','BOOKED'].includes(status))return REMOVED_TALENT_STATUS;
  if(action==='restore' && status===REMOVED_TALENT_STATUS)return 'REVIEWING';
  return null;
}
