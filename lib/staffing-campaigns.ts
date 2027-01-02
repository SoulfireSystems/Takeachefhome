// Public campaign identifiers are attribution only; never authorization or credential proof.
export const STAFFING_CAMPAIGNS=[
 {id:'staffing-general',label:'Hospitality talent — all markets'},
 {id:'staffing-atlanta',label:'Atlanta hospitality talent'},
 {id:'staffing-north-carolina',label:'North Carolina hospitality talent'}
] as const;
export function staffingCampaign(value:unknown){return STAFFING_CAMPAIGNS.find(x=>x.id===value)?.id||null;}
export function staffingJoinLink(id:typeof STAFFING_CAMPAIGNS[number]['id']='staffing-general'){return '/talent/join?category=foh&ref='+id;}
export const STAFFING_GROUPS=[
 {title:'Front of house',roles:'Servers, banquet servers, food runners, bussers, buffet attendants and hosts'},
 {title:'Beverage service',roles:'Bartenders, barbacks, mixologists, baristas and sommeliers'},
 {title:'Event leadership',roles:'Event captains, banquet captains, event coordinators and managers'},
 {title:'Kitchen support',roles:'Prep cooks, line cooks, grill cooks and pastry cooks'},
 {title:'Stewarding & event support',roles:'Dishwashers, kitchen porters, stewards and setup / breakdown crews'},
 {title:'Guest & venue hospitality',roles:'Butlers, hospitality attendants, guest experience and restaurant or catering managers'}
] as const;
