export function matchesDirectoryQuery(provider:any,query=''){
 const words=query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
 const text=[provider.name,provider.business,provider.role,provider.bio,provider.cuisines,provider.style,...(provider.categories||[])].filter(Boolean).join(' ').toLocaleLowerCase();
 return words.every(word=>text.includes(word));
}
