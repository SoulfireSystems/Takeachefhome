export const TALENT_CATEGORIES = [
  { id: 'kitchen', title: 'Kitchen', line: 'Restaurant, hotel, banquet and production kitchens.', roles: ['Chef','Executive Chef','Sous Chef','Line Cook','Prep Cook','Grill Cook','Fry Cook','Breakfast Cook','Pastry Cook','Baker','Butcher','Garde Manger','Kitchen Manager','Dish / Utility','Dishwasher','Kitchen Porter','Steward'] },
  { id: 'private-chefs', title: 'Private + Personal Chefs', line: 'In-home, travel, villa, family and residency work.', roles: ['Private Chef','Personal Chef','Vacation Chef','Villa Chef','Travel Chef','Meal Prep Chef','Family Chef','Chef Residency','Yacht Chef','Specialty Diet Chef'] },
  { id: 'catering-events', title: 'Catering + Events', line: 'Weddings, corporate, celebrations, festivals and event crews.', roles: ['Catering Chef','Event Cook','Banquet Cook','Catering Assistant','Event Captain','Server','Banquet Server','Bartender','Barback','Runner','Busser','Setup / Breakdown Crew','Dish / Utility','Event Lead','Banquet Captain','Buffet Attendant','Event Coordinator','Event Manager','Catering Manager','Banquet Manager'] },
  { id: 'prep-production', title: 'Prep + Production', line: 'Outsourced prep and production connected to Prep Your Shift™.', roles: ['Prep Partner','Production Cook','Batch Cook','Sauce Production','Produce Prep','Protein Prep','Seafood Prep','Butchery','Pastry Production','Meal Component Production','Packaging + Labeling'] },
  { id: 'food-businesses', title: 'Food Businesses', line: 'Independent operators building a bookable culinary business.', roles: ['Caterer','Food Truck','Mobile Food Vendor','Pop-Up Operator','Meal Prep Company','Bakery','Dessert Business','Personal Chef Company','Private Chef Company','Specialty Food Producer'] },
  { id: 'foh', title: 'Front of House + Hospitality', line: 'Servers, beverage staff, event leaders and guest services.', roles: ['Server','Banquet Server','Fine Dining Server','Food Runner','Runner','Busser','Buffet Attendant','Bartender','Barback','Bar Lead','Mixologist','Barista','Sommelier','Event Captain','Banquet Captain','Host','Hospitality Lead','Guest Experience','Banquet Staff','Event Staff','Coat Check Attendant','Butler','Hospitality Attendant','Banquet Manager','Restaurant Manager','Event Coordinator','Event Manager','Setup / Breakdown Crew'] },
  { id: 'specialty', title: 'Specialty Talent', line: 'Distinct culinary crafts, beverage, live fire and dietary skill.', roles: ['Cake Artist','Pastry Chef','Pitmaster','Sushi Chef','Raw Bar / Oyster Professional','Mixologist','Sommelier','Coffee / Barista Professional','Carver','Live-Fire Cook','Seafood Specialist','Vegan / Plant-Based Chef','Dietary / Allergy-Sensitive Specialist'] },
  { id: 'education', title: 'Culinary Education & Training', line: 'Cooking classes, culinary workshops and professional training.', roles: ['Culinary Instructor','Cooking Instructor','Culinary Educator','Baking & Pastry Instructor','Culinary Workshop Facilitator','Professional Kitchen Trainer','Food Safety Instructor','Online Cooking Instructor'] },
  { id: 'support', title: 'Culinary Support', line: 'Operations, instruction, development, logistics and content.', roles: ['Purchasing','Kitchen Manager','Food Production Manager','Event Logistics','Catering Operations','Culinary Instructor','Menu Development','Recipe Development','Food Stylist','Culinary Content Creator','Food Photographer','Stewarding Supervisor','Restaurant Consultant'] },
  { id: 'other', title: 'Other / Tell Us What You Do', line: 'Your lane does not have to fit a box.', roles: ['Other'] },
] as const;

export const OPPORTUNITY_TYPES = [
  ['Pick-Up Work','One-time or short-duration opportunities.'],
  ['Event Work','Weddings, parties, corporate events, festivals and catering.'],
  ['Private Clients','Private dining, vacation homes and recurring household clients.'],
  ['Prep + Production','Outsourced prep and production through Prep Your Shift™.'],
  ['Full-Time','Longer-term employment opportunities.'],
  ['Part-Time','Recurring part-time work.'],
  ['Travel','Destination events, resorts, villas and chef travel.'],
  ['Build My Business','Marketplace exposure for independent culinary businesses.'],
] as const;

export const US_MARKETS: Record<string, string[]> = {
  AL:['Birmingham','Huntsville','Mobile','Montgomery'], AK:['Anchorage','Fairbanks','Juneau','Wasilla'], AZ:['Phoenix','Scottsdale','Tucson','Mesa'], AR:['Little Rock','Fayetteville','Bentonville','Fort Smith'],
  CA:['Los Angeles','San Diego','San Francisco','Palm Springs'], CO:['Denver','Colorado Springs','Boulder','Aspen'], CT:['Hartford','New Haven','Stamford','Greenwich'], DE:['Wilmington','Dover','Newark','Rehoboth Beach'],
  FL:['Miami','Orlando','Tampa','Naples'], GA:['Atlanta','Savannah','Augusta','Athens'], HI:['Honolulu','Maui','Kailua-Kona','Kauai'], ID:['Boise','Coeur d’Alene','Idaho Falls','Sun Valley'],
  IL:['Chicago','Springfield','Naperville','Peoria'], IN:['Indianapolis','Fort Wayne','South Bend','Bloomington'], IA:['Des Moines','Cedar Rapids','Iowa City','Davenport'], KS:['Wichita','Kansas City','Overland Park','Topeka'],
  KY:['Louisville','Lexington','Bowling Green','Covington'], LA:['New Orleans','Baton Rouge','Lafayette','Shreveport'], ME:['Portland','Bangor','Augusta','Bar Harbor'], MD:['Baltimore','Annapolis','Bethesda','Frederick'],
  MA:['Boston','Cambridge','Worcester','Cape Cod'], MI:['Detroit','Grand Rapids','Ann Arbor','Traverse City'], MN:['Minneapolis','St. Paul','Rochester','Duluth'], MS:['Jackson','Gulfport','Oxford','Biloxi'],
  MO:['St. Louis','Kansas City','Springfield','Columbia'], MT:['Bozeman','Missoula','Billings','Whitefish'], NE:['Omaha','Lincoln','Grand Island','Kearney'], NV:['Las Vegas','Reno','Henderson','Lake Tahoe'],
  NH:['Manchester','Portsmouth','Nashua','Concord'], NJ:['Newark','Jersey City','Atlantic City','Princeton'], NM:['Albuquerque','Santa Fe','Las Cruces','Taos'], NY:['New York City','Buffalo','Rochester','Albany'],
  NC:['Raleigh','Durham','Chapel Hill','Cary'], ND:['Fargo','Bismarck','Grand Forks','Minot'], OH:['Columbus','Cleveland','Cincinnati','Dayton'], OK:['Oklahoma City','Tulsa','Norman','Broken Arrow'],
  OR:['Portland','Eugene','Bend','Salem'], PA:['Philadelphia','Pittsburgh','Harrisburg','Poconos'], RI:['Providence','Newport','Warwick','Cranston'], SC:['Charleston','Columbia','Greenville','Myrtle Beach'],
  SD:['Sioux Falls','Rapid City','Brookings','Aberdeen'], TN:['Nashville','Memphis','Knoxville','Chattanooga'], TX:['Dallas','Houston','Austin','San Antonio'], UT:['Salt Lake City','Park City','Provo','St. George'],
  VT:['Burlington','Stowe','Montpelier','Manchester'], VA:['Richmond','Virginia Beach','Arlington','Charlottesville'], WA:['Seattle','Tacoma','Spokane','Bellevue'], WV:['Charleston','Morgantown','Huntington','Wheeling'],
  WI:['Milwaukee','Madison','Green Bay','Lake Geneva'], WY:['Jackson','Cheyenne','Casper','Laramie']
};

export const STATE_NAMES: Record<string,string> = {
  AL:'Alabama',AK:'Alaska',AZ:'Arizona',AR:'Arkansas',CA:'California',CO:'Colorado',CT:'Connecticut',DE:'Delaware',FL:'Florida',GA:'Georgia',HI:'Hawaii',ID:'Idaho',IL:'Illinois',IN:'Indiana',IA:'Iowa',KS:'Kansas',KY:'Kentucky',LA:'Louisiana',ME:'Maine',MD:'Maryland',MA:'Massachusetts',MI:'Michigan',MN:'Minnesota',MS:'Mississippi',MO:'Missouri',MT:'Montana',NE:'Nebraska',NV:'Nevada',NH:'New Hampshire',NJ:'New Jersey',NM:'New Mexico',NY:'New York',NC:'North Carolina',ND:'North Dakota',OH:'Ohio',OK:'Oklahoma',OR:'Oregon',PA:'Pennsylvania',RI:'Rhode Island',SC:'South Carolina',SD:'South Dakota',TN:'Tennessee',TX:'Texas',UT:'Utah',VT:'Vermont',VA:'Virginia',WA:'Washington',WV:'West Virginia',WI:'Wisconsin',WY:'Wyoming'
};

export const CUISINE_TAGS = ['Southern','Global','Caribbean','Latin','Italian','French','Asian','Mediterranean','African','BBQ','Seafood','Pastry','Vegan','Plant-Based','Gluten-Free','Fine Dining','Comfort Food','High-Volume','Banquet','Live Fire'];
export const WORK_BACKGROUNDS = ['Restaurant','Hotel / Resort','Catering','Private Chef','Personal Chef','Banquets','Institutional Food Service','Food Truck','Bakery','Meal Prep','Events','Production Kitchen','Corporate Dining','Military / Government Food Service','Other'];

export const AVAILABILITY_CHOICES = ['Full-time','Part-time','Weekday mornings','Weekday afternoons','Weekday evenings','Friday','Saturday','Sunday','Weekends','Overnight','On-call / Last-minute','Flexible'] as const;

export function professionalRoleUpdate(categories:unknown,roles:unknown,previousCategories:readonly string[]=[],previousRoles:readonly string[]=[]){
 if(!Array.isArray(categories)||!Array.isArray(roles)||categories.length<1||categories.length>15||roles.length<1||roles.length>120||!categories.every(x=>typeof x==='string')||!roles.every(x=>typeof x==='string'))return null;
 const cats=Array.from(new Set<string>(categories)),selected=Array.from(new Set<string>(roles));
 const canonical=new Set<string>(TALENT_CATEGORIES.map(c=>c.id));
 if(!cats.every(c=>canonical.has(c)||previousCategories.includes(c)))return null;
 const allowed=new Set<string>(TALENT_CATEGORIES.filter(c=>cats.includes(c.id)).flatMap(c=>[...c.roles]));
 if(!selected.every(r=>allowed.has(r)||previousRoles.includes(r)&&!TALENT_CATEGORIES.some(c=>(c.roles as readonly string[]).includes(r))))return null;
 return {talent_categories:cats,primary_role:selected[0],secondary_roles:selected.slice(1)};
}

// Display taxonomy only. Keep persisted category IDs and role strings compatible with existing Passports.
export type RoleDisplayGroup={title:string;roles:readonly string[]};
export const TALENT_ROLE_GROUPS:Record<string,readonly RoleDisplayGroup[]>={
 kitchen:[
  {title:'Kitchen leadership',roles:['Chef','Executive Chef','Sous Chef','Kitchen Manager']},
  {title:'Cooking stations & prep',roles:['Line Cook','Prep Cook','Grill Cook','Fry Cook','Breakfast Cook','Garde Manger','Butcher']},
  {title:'Baking & pastry',roles:['Pastry Cook','Baker']},
  {title:'Stewarding & utility',roles:['Dish / Utility','Dishwasher','Kitchen Porter','Steward']}
 ],
 'private-chefs':[
  {title:'Home & recurring service',roles:['Private Chef','Personal Chef','Meal Prep Chef','Family Chef','Specialty Diet Chef']},
  {title:'Travel & destination service',roles:['Vacation Chef','Villa Chef','Travel Chef','Chef Residency','Yacht Chef']}
 ],
 'catering-events':[
  {title:'Event kitchen & production',roles:['Catering Chef','Event Cook','Banquet Cook','Catering Assistant']},
  {title:'Event service',roles:['Server','Banquet Server','Runner','Busser','Buffet Attendant']},
  {title:'Bar service',roles:['Bartender','Barback']},
  {title:'Leadership & management',roles:['Event Captain','Banquet Captain','Event Lead','Event Coordinator','Event Manager','Catering Manager','Banquet Manager']},
  {title:'Setup, breakdown & utility',roles:['Setup / Breakdown Crew','Dish / Utility']}
 ],
 'prep-production':[
  {title:'Production & batch cooking',roles:['Prep Partner','Production Cook','Batch Cook','Sauce Production','Meal Component Production']},
  {title:'Ingredient preparation',roles:['Produce Prep','Protein Prep','Seafood Prep','Butchery']},
  {title:'Pastry, packaging & labeling',roles:['Pastry Production','Packaging + Labeling']}
 ],
 'food-businesses':[
  {title:'Catering & chef businesses',roles:['Caterer','Personal Chef Company','Private Chef Company','Meal Prep Company']},
  {title:'Mobile & pop-up businesses',roles:['Food Truck','Mobile Food Vendor','Pop-Up Operator']},
  {title:'Specialty food businesses',roles:['Bakery','Dessert Business','Specialty Food Producer']}
 ],
 foh:[
  {title:'Servers & dining room',roles:['Server','Banquet Server','Fine Dining Server','Food Runner','Runner','Busser','Buffet Attendant']},
  {title:'Bar, beverage & coffee',roles:['Bartender','Barback','Bar Lead','Mixologist','Barista','Sommelier']},
  {title:'Event leadership',roles:['Event Captain','Banquet Captain','Event Coordinator','Event Manager','Banquet Manager','Restaurant Manager']},
  {title:'Guest & personal hospitality',roles:['Host','Hospitality Lead','Guest Experience','Coat Check Attendant','Butler','Hospitality Attendant']},
  {title:'Event crews & support',roles:['Banquet Staff','Event Staff','Setup / Breakdown Crew']}
 ],
 specialty:[
  {title:'Culinary specialties',roles:['Pitmaster','Sushi Chef','Raw Bar / Oyster Professional','Carver','Live-Fire Cook','Seafood Specialist','Vegan / Plant-Based Chef','Dietary / Allergy-Sensitive Specialist']},
  {title:'Pastry & cake',roles:['Cake Artist','Pastry Chef']},
  {title:'Beverage specialties',roles:['Mixologist','Sommelier','Coffee / Barista Professional']}
 ],
 education:[
  {title:'Classes & culinary instruction',roles:['Culinary Instructor','Cooking Instructor','Culinary Educator','Baking & Pastry Instructor','Culinary Workshop Facilitator','Online Cooking Instructor']},
  {title:'Professional training',roles:['Professional Kitchen Trainer','Food Safety Instructor']}
 ],
 support:[
  {title:'Operations & management',roles:['Purchasing','Kitchen Manager','Food Production Manager','Event Logistics','Catering Operations','Stewarding Supervisor','Restaurant Consultant']},
  {title:'Education & development',roles:['Culinary Instructor','Menu Development','Recipe Development']},
  {title:'Food media & creative',roles:['Food Stylist','Culinary Content Creator','Food Photographer']}
 ],
 other:[{title:'Other professional roles',roles:['Other']}]
};
export function selectedRoleSections(categoryIds:readonly string[]){
 const seen=new Set<string>();
 return Array.from(new Set(categoryIds)).flatMap(id=>{
  const category=TALENT_CATEGORIES.find(c=>c.id===id);
  if(!category)return [];
  const groups=(TALENT_ROLE_GROUPS[id]||[]).flatMap(group=>{
   const roles=group.roles.filter(r=>!seen.has(r)&&(category.roles as readonly string[]).includes(r));
   roles.forEach(r=>seen.add(r));
   return roles.length?[{title:group.title,roles}]:[];
  });
  const ungrouped=(category.roles as readonly string[]).filter(r=>!seen.has(r));
  ungrouped.forEach(r=>seen.add(r));
  if(ungrouped.length)groups.push({title:'Additional roles',roles:ungrouped});
  return [{id,title:category.title,groups}];
 });
}
export function retainRolesForCategories(categoryIds:readonly string[],roles:readonly string[],preserveLegacy=false){
 const allowed=new Set<string>(TALENT_CATEGORIES.filter(c=>categoryIds.includes(c.id)).flatMap(c=>[...c.roles]));
 const canonical=new Set<string>(TALENT_CATEGORIES.flatMap(c=>[...c.roles]));
 return roles.filter(r=>allowed.has(r)||(preserveLegacy&&!canonical.has(r)));
}
export function chooseMainProfessionalRole(roles:readonly string[],role:string){
 return roles.includes(role)?[role,...roles.filter(r=>r!==role)]:[...roles];
}


// Main category is the first entry in the existing ordered talent_categories array.
// Promoting a category never drops the former main category or any selected roles.
export function chooseMainTalentCategory(categories:readonly string[],id:string){
 if(!TALENT_CATEGORIES.some(c=>c.id===id)&&!categories.includes(id))return [...categories];
 return [id,...Array.from(new Set(categories)).filter(c=>c!==id)];
}
export function talentCategoryLabel(id:string){
 return TALENT_CATEGORIES.find(c=>c.id===id)?.title||id;
}

