import AccountForm from '../account-form';
import {requireAccountUser} from '../account-auth';
export const dynamic='force-dynamic';
export default async function ResetPassword(){await requireAccountUser('/reset-password');return <AccountForm mode="reset"/>;}
