// Public read model must never leak internal identifiers or show removed Talent.
type LinkedRow={account_id:string|null;talent_profile_id:string|null};
type RemovedTalent={id:string;account_id:string|null};
export function visiblePublicRows<T extends LinkedRow>(rows:T[],removed:RemovedTalent[]):Omit<T,keyof LinkedRow>[]{
 const blockedAccounts=new Set(removed.map(t=>t.account_id).filter(Boolean));
 const blockedPassports=new Set(removed.map(t=>t.id));
 return rows.filter(p=>!blockedAccounts.has(p.account_id)&&!(p.talent_profile_id&&blockedPassports.has(p.talent_profile_id))).map(({account_id,talent_profile_id,...publicRow})=>publicRow);
}
