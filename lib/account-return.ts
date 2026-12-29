export function accountReturnPath(value:unknown){
 if(typeof value!=='string'||!value.startsWith('/')||value.startsWith('//')||/[\\\r\n\0]/.test(value))return '/account';
 try{const url=new URL(value,'https://takeachefhome.invalid');if(url.origin!=='https://takeachefhome.invalid')return '/account';if(['/signin-with-chatgpt','/signout-with-chatgpt','/callback'].includes(url.pathname))return '/account';return url.pathname+url.search;}catch{return '/account';}
}
