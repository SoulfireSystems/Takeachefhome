import {redirect} from 'next/navigation';
import {verifiedAccountUser,accountReturnPath} from '../lib/native-account';
export const getAccountUser=verifiedAccountUser;
export async function requireAccountUser(returnTo:string){
 const user=await getAccountUser();if(user)return user;
 redirect('/sign-in?return_to='+encodeURIComponent(accountReturnPath(returnTo)));
}
