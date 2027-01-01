/* eslint-disable @typescript-eslint/no-explicit-any */

'use client';

import { AlertCircle, CheckCircle, User, Lock, Sparkles, UserPlus } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useState } from 'react';

import { CURRENT_VERSION } from '@/lib/version';
import { checkForUpdates, UpdateStatus } from '@/lib/version_check';

import { useSite } from '@/components/SiteProvider';
import { ThemeToggle } from '@/components/ThemeToggle';
import { OIDCProviderLogo, detectProvider, getProviderButtonStyle, getProviderButtonText } from '@/components/OIDCProviderLogos';

// 版本显示组件
function VersionDisplay() {
  const [updateStatus, setUpdateStatus] = useState<UpdateStatus | null>(null);
  const [isChecking, setIsChecking] = useState(true);

  useEffect(() => {
    const checkUpdate = async () => {
      try {
        const status = await checkForUpdates();
        setUpdateStatus(status);
      } catch (_) {
        // do nothing
      } finally {
        setIsChecking(false);
      }
    };

    checkUpdate();
  }, []);

  return (
    <div
      className='absolute bottom-4 left-1/2 transform -translate-x-1/2 flex items-center gap-2 text-xs text-gray-500 dark:text-gray-400'
    >
      <span className='font-mono'>v{CURRENT_VERSION}</span>
      {!isChecking && updateStatus !== UpdateStatus.FETCH_FAILED && (
        <div
          className={`flex items-center gap-1.5 ${updateStatus === UpdateStatus.HAS_UPDATE
            ? 'text-yellow-600 dark:text-yellow-400'
            : updateStatus === UpdateStatus.NO_UPDATE
              ? 'text-green-600 dark:text-green-400'
              : ''
            }`}
        >
          {updateStatus === UpdateStatus.HAS_UPDATE && (
            <>
              <AlertCircle className='w-3.5 h-3.5' />
              <span className='font-semibold text-xs'>有新版本</span>
            </>
          )}
          {updateStatus === UpdateStatus.NO_UPDATE && (
            <>
              <CheckCircle className='w-3.5 h-3.5' />
              <span className='font-semibold text-xs'>已是最新</span>
            </>
          )}
        </div>
      )}
    </div>
  );
}

// 仅允许跳回站内地址，避免 ?redirect= 被用作开放重定向
function sanitizeRedirect(target: string | null): string {
  if (!target) return '/';
  // 必须是以单个 / 开头的站内路径（排除 //evil.com 与 /\\evil.com 这类协议相对地址）
  if (!target.startsWith('/') || target.startsWith('//') || target.startsWith('/\\')) {
    return '/';
  }
  return target;
}

function LoginPageClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [password, setPassword] = useState('');
  const [username, setUsername] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const shouldAskUsername = process.env.NEXT_PUBLIC_STORAGE_TYPE !== 'localstorage';
  const [bingWallpaper, setBingWallpaper] = useState<string>('');

  // OIDC 登录状态
  const [oidcProviders, setOidcProviders] = useState<Array<{
    id: string;
    name: string;
    buttonText: string;
    issuer: string;
  }>>([]);
  const [oidcEnabled, setOidcEnabled] = useState(false);
  const [oidcButtonText, setOidcButtonText] = useState('使用OIDC登录');
  const [oidcIssuer, setOidcIssuer] = useState<string>('');

  const { siteName } = useSite();

  // 获取 Bing 每日壁纸（通过代理 API）
  useEffect(() => {
    const fetchBingWallpaper = async () => {
      try {
        const response = await fetch('/api/bing-wallpaper');
        const data = await response.json();
        if (data.url) {
          setBingWallpaper(data.url);
        }
      } catch (error) {
        console.log('Failed to fetch Bing wallpaper:', error);
      }
    };

    fetchBingWallpaper();
  }, []);

  // 获取服务器配置（OIDC）
  useEffect(() => {
    const fetchServerConfig = async () => {
      try {
        console.log('[Login] Fetching server config...');
        const response = await fetch('/api/server-config');
        const data = await response.json();
        console.log('[Login] Server config received:', data);

        // 检查 OIDC 配置
        console.log('[Login] OIDCConfig:', data.OIDCConfig);
        console.log('[Login] OIDCProviders:', data.OIDCProviders);

        // 优先使用新的多 Provider 配置
        if (data.OIDCProviders && data.OIDCProviders.length > 0) {
          console.log('[Login] Multiple OIDC providers enabled!');
          setOidcProviders(data.OIDCProviders);
          setOidcEnabled(true);
        } else if (data.OIDCConfig?.enabled) {
          // 向后兼容：旧的单 Provider 配置
          console.log('[Login] OIDC is enabled!');
          setOidcEnabled(true);
          setOidcButtonText(data.OIDCConfig.buttonText || '使用OIDC登录');
          setOidcIssuer(data.OIDCConfig.issuer || '');
        } else {
          console.log('[Login] OIDC is NOT enabled');
        }
      } catch (error) {
        console.log('Failed to fetch server config:', error);
      }
    };

    fetchServerConfig();
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!password || (shouldAskUsername && !username)) return;

    try {
      setLoading(true);
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          password,
          ...(shouldAskUsername ? { username } : {}),
        }),
      });

      if (res.ok) {
        // 记录登入时间
        const loginTime = Date.now();
        try {
          await fetch('/api/user/my-stats', {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ loginTime })
          });
          // 更新 localStorage 记录
          localStorage.setItem('lastRecordedLogin', loginTime.toString());
        } catch (error) {
          console.log('记录登入时间失败:', error);
          // 登入时间记录失败不影响正常登录流程
        }

        const redirect = sanitizeRedirect(searchParams.get('redirect'));
        router.replace(redirect);
      } else {
        const data = await res.json().catch(() => ({}));
        setError(data.error ?? (res.status === 401 ? '密码错误' : '服务器错误'));
      }
    } catch (error) {
      setError('网络错误，请稍后重试');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div translate="no" className='fixed inset-0 z-50 flex items-center justify-center px-4 py-8 overflow-hidden bg-[#09090b]'>
      {/* TMDB 4K 影院剧照 / Bing UHD 高清背景（无紫雾模糊遮罩） */}
      {bingWallpaper && (
        <div
          className='absolute inset-0 bg-cover bg-[center_22%] bg-no-repeat transition-opacity duration-1000 contrast-[1.04] saturate-[1.06]'
          style={{ backgroundImage: `url(${bingWallpaper})` }}
        />
      )}

      {/* 克制影院暗角 */}
      <div className='absolute inset-0 bg-black/45' />
      <div className='absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-black/40' />

      <div className='absolute top-4 right-4 z-20'>
        <ThemeToggle />
      </div>

      {/* Apple 极简深色毛玻璃登录卡 */}
      <div className='relative z-10 w-full max-w-sm rounded-3xl bg-white/90 dark:bg-[#111216]/75 backdrop-blur-2xl shadow-2xl shadow-black/50 p-7 sm:p-8 border border-black/[0.08] dark:border-white/[0.12]'>
        {/* 标题区域 */}
        <div className='text-center mb-7'>
          <h1 className='text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-white'>
            {siteName}
          </h1>
          <p className='mt-1.5 text-xs sm:text-sm text-gray-500 dark:text-white/50'>
            欢迎回来，请登录您的账户
          </p>
        </div>

        <form onSubmit={handleSubmit} className='space-y-4'>
          {shouldAskUsername && (
            <div className='group'>
              <label htmlFor='username' className='block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5'>
                用户名
              </label>
              <div className='relative'>
                <div className='absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none'>
                  <User className='h-4 w-4 text-gray-400 dark:text-white/40 group-focus-within:text-sky-400 transition-colors' strokeWidth={1.75} />
                </div>
                <input
                  id='username'
                  type='text'
                  autoComplete='username'
                  className='block w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/50 focus:outline-none text-sm bg-black/[0.03] dark:bg-white/[0.06] transition-colors'
                  placeholder='请输入用户名'
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                />
              </div>
            </div>
          )}

          <div className='group'>
            <label htmlFor='password' className='block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5'>
              密码
            </label>
            <div className='relative'>
              <div className='absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none'>
                <Lock className='h-4 w-4 text-gray-400 dark:text-white/40 group-focus-within:text-sky-400 transition-colors' strokeWidth={1.75} />
              </div>
              <input
                id='password'
                type='password'
                autoComplete='current-password'
                className='block w-full pl-10 pr-3.5 py-2.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500/50 focus:outline-none text-sm bg-black/[0.03] dark:bg-white/[0.06] transition-colors'
                placeholder='请输入访问密码'
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
          </div>

          {error && (
            <div role='alert' className='flex items-center gap-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/25'>
              <AlertCircle className='h-4 w-4 text-rose-400 shrink-0' />
              <p className='text-xs text-rose-400'>{error}</p>
            </div>
          )}

          {/* 主登录按钮（Apple 纯白反色胶囊） */}
          <button
            type='submit'
            disabled={!password || loading || (shouldAskUsername && !username)}
            className='mt-2 inline-flex w-full justify-center items-center gap-2 rounded-full bg-gray-900 text-white dark:bg-white dark:text-gray-950 hover:opacity-90 py-2.5 text-sm font-medium transition-opacity disabled:cursor-not-allowed disabled:opacity-40 active:scale-[0.98]'
          >
            {loading ? '登录中...' : '登录'}
          </button>

          {/* 次要注册入口 */}
          {shouldAskUsername && (
            <div className='pt-3 text-center'>
              <Link
                href='/register'
                prefetch={true}
                className='inline-flex items-center gap-1 text-xs text-gray-500 dark:text-white/45 hover:text-gray-900 dark:hover:text-white transition-colors'
              >
                <span>还没有账户？立即注册</span>
              </Link>
            </div>
          )}
        </form>

        {/* OIDC 登录 */}
        {oidcEnabled && shouldAskUsername && (
          <div className='mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-gray-200 dark:border-gray-700'>
            <div className='relative'>
              <div className='absolute inset-0 flex items-center'>
                <div className='w-full border-t border-gray-300 dark:border-gray-600'></div>
              </div>
              <div className='relative flex justify-center text-xs sm:text-sm'>
                <span className='px-2 bg-white/60 dark:bg-zinc-900/60 text-gray-500 dark:text-gray-400'>
                  或
                </span>
              </div>
            </div>

            {/* 多 Provider 按钮 */}
            {oidcProviders.length > 0 ? (
              <div className='mt-3 sm:mt-4 space-y-2.5 sm:space-y-3'>
                {oidcProviders.map((provider) => {
                  // 优先使用 provider.id，如果是自定义provider则从issuer推断
                  const providerId = provider.id.toLowerCase();
                  const detectedProvider = ['google', 'github', 'microsoft', 'facebook', 'wechat', 'apple', 'linuxdo'].includes(providerId)
                    ? (providerId as 'google' | 'github' | 'microsoft' | 'facebook' | 'wechat' | 'apple' | 'linuxdo')
                    : detectProvider(provider.issuer || provider.buttonText);
                  const buttonStyle = getProviderButtonStyle(detectedProvider);
                  const customText = provider.buttonText && provider.buttonText !== '使用OIDC登录' ? provider.buttonText : undefined;
                  const buttonText = getProviderButtonText(detectedProvider, customText);

                  return (
                    <button
                      key={provider.id}
                      type='button'
                      onClick={() => window.location.href = `/api/auth/oidc/login?provider=${provider.id}`}
                      className={`w-full inline-flex justify-center items-center rounded-lg py-2.5 sm:py-3 text-sm sm:text-base font-semibold shadow-sm transition-all duration-200 active:scale-95 ${buttonStyle}`}
                    >
                      <OIDCProviderLogo provider={detectedProvider} />
                      <span className='ml-2'>{buttonText}</span>
                    </button>
                  );
                })}
              </div>
            ) : (
              /* 单 Provider 按钮（向后兼容） */
              (() => {
                const provider = detectProvider(oidcIssuer || oidcButtonText);
                const buttonStyle = getProviderButtonStyle(provider);
                const customText = oidcButtonText && oidcButtonText !== '使用OIDC登录' ? oidcButtonText : undefined;
                const buttonText = getProviderButtonText(provider, customText);

                return (
                  <button
                    type='button'
                    onClick={() => window.location.href = '/api/auth/oidc/login'}
                    className={`mt-3 sm:mt-4 w-full inline-flex justify-center items-center rounded-lg py-2.5 sm:py-3 text-sm sm:text-base font-semibold shadow-sm transition-all duration-200 active:scale-95 ${buttonStyle}`}
                  >
                    <OIDCProviderLogo provider={provider} />
                    <span className='ml-2'>{buttonText}</span>
                  </button>
                );
              })()
            )}
          </div>
        )}
      </div>

      {/* 版本信息显示 */}
      <VersionDisplay />
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={null}>
      <LoginPageClient />
    </Suspense>
  );
}
