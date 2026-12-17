import { isAuthenticated } from '@/lib/auth';
import { LoginForm } from '@/components/LoginForm';
import { OutreachDashboard } from '@/components/OutreachDashboard';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const authed = await isAuthenticated();
  if (!authed) {
    return <LoginForm />;
  }

  return <OutreachDashboard />;
}
