import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { LoginForm } from '@/components/LoginForm';
import { verifyAuthToken } from '@/lib/auth';
import { AUTH_COOKIE } from '@/lib/constants';

export const dynamic = 'force-dynamic';

export default async function LoginPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(AUTH_COOKIE)?.value;
  if (await verifyAuthToken(token)) {
    redirect('/');
  }

  return <LoginForm />;
}
