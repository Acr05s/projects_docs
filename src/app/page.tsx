import { redirect } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';

export default function Home() {
  const { user } = useAuth();

  // 如果用户已登录，重定向到项目列表
  // 如果未登录，重定向到登录页
  redirect(user ? '/dashboard/projects' : '/auth/login');

  return null;
}