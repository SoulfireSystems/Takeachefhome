// Already-published HoneyPott Events gallery assets, used with founder permission.
export const FOUNDER_PASSPORT_ID='TCH-DECC810D';
export const FOUNDER_GALLERY:Record<string,string>={
  "/brand/founder-portfolio/archive-braised-beef.jpg": "Braised beef presentation",
  "/brand/founder-portfolio/archive-brunch-buffet.jpg": "Buffet service",
  "/brand/founder-portfolio/archive-plated-bites.jpg": "Small plates",
  "/brand/founder-portfolio/archive-wedding-reception.jpg": "Wedding reception setup",
  "/brand/founder-portfolio/svc-chef-plating-stove.jpg": "Onsite culinary service",
  "/brand/founder-portfolio/hpe-private-dinner.webp": "Private dining table"
};
export function founderGallery(talentId:unknown):string[]{return talentId===FOUNDER_PASSPORT_ID?Object.keys(FOUNDER_GALLERY):[];}
export function founderGalleryLabel(talentId:unknown,path:string):string|undefined{return talentId===FOUNDER_PASSPORT_ID&&Object.prototype.hasOwnProperty.call(FOUNDER_GALLERY,path)?FOUNDER_GALLERY[path]:undefined;}
