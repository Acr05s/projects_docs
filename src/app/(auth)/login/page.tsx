import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { LoginForm } from '@/components/auth/LoginForm';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);

  const handleLoginSuccess = () => {
    router.push('/dashboard/projects');
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="w-full max-w-md p-8 space-y-8 bg-white rounded-lg shadow-card">
        <div className="text-center">
          <h2 className="text-3xl font-bold text-gray-900">项目文档管理中心</h2>
          <p className="mt-2 text-sm text-gray-600">登录您的账户</p>
        </div>

        {error && (
          <div className="p-4 text-sm text-red-800 bg-red-100 rounded-md">
            {error}
          </div>
        )}

        <LoginForm onSuccess={handleLoginSuccess} onError={setError} />

        <div className="text-center text-sm text-gray-600">
          还没有账户？{' '}
          <a href="/auth/register" className="font-medium text-primary-600 hover:text-primary-500">
            立即注册
          </a>
        </div>
      </div>
    </div>
  );
}