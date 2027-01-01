'use client';

import { AlertCircle, CheckCircle, MessageSquare, ExternalLink } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AdminConfig } from '@/lib/admin.types';

// 默认弹幕API配置
const DEFAULT_DANMU_API_URL = 'https://smonedanmu.vercel.app';
const DEFAULT_DANMU_API_TOKEN = 'smonetv';

interface DanmuApiConfigProps {
  config: AdminConfig | null;
  refreshConfig: () => Promise<void>;
}

const DanmuApiConfig = ({ config, refreshConfig }: DanmuApiConfigProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string; count?: number } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  const [settings, setSettings] = useState({
    enabled: true,
    useCustomApi: false,
    customApiUrl: '',
    customToken: '',
    timeout: 30,
  });

  // 从 config 加载设置
  useEffect(() => {
    if (config?.DanmuApiConfig) {
      setSettings({
        enabled: config.DanmuApiConfig.enabled ?? true,
        useCustomApi: config.DanmuApiConfig.useCustomApi ?? false,
        customApiUrl: config.DanmuApiConfig.customApiUrl || '',
        customToken: config.DanmuApiConfig.customToken || '',
        timeout: config.DanmuApiConfig.timeout || 30,
      });
    }
  }, [config]);

  // 显示消息
  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  // 获取当前使用的 API 地址和 Token
  const getCurrentApiConfig = () => {
    if (settings.useCustomApi && settings.customApiUrl) {
      return {
        url: settings.customApiUrl.replace(/\/$/, ''),
        token: settings.customToken,
      };
    }
    return {
      url: DEFAULT_DANMU_API_URL,
      token: DEFAULT_DANMU_API_TOKEN,
    };
  };

  // 测试 API 连接
  const testConnection = async () => {
    setIsTesting(true);
    setTestResult(null);

    try {
      const { url, token } = getCurrentApiConfig();
      const testUrl = `${url}/${token}/api/v2/search/anime?keyword=流浪地球`;

      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), settings.timeout * 1000);

      const response = await fetch(testUrl, {
        signal: controller.signal,
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.success && data.animes && data.animes.length > 0) {
        setTestResult({
          success: true,
          message: `连接成功！找到 ${data.animes.length} 个匹配结果`,
          count: data.animes.length,
        });
      } else if (data.errorCode === 0) {
        setTestResult({
          success: true,
          message: '连接成功！API 正常工作',
        });
      } else {
        throw new Error(data.errorMessage || '未知错误');
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setTestResult({
          success: false,
          message: `连接超时 (${settings.timeout}秒)`,
        });
      } else {
        setTestResult({
          success: false,
          message: `连接失败: ${error instanceof Error ? error.message : '未知错误'}`,
        });
      }
    } finally {
      setIsTesting(false);
    }
  };

  // 保存配置
  const handleSave = async () => {
    setIsLoading(true);

    try {
      // 验证自定义 URL 格式
      if (settings.useCustomApi && settings.customApiUrl) {
        try {
          new URL(settings.customApiUrl);
        } catch {
          showMessage('error', '请输入有效的 API 地址');
          return;
        }
      }

      const response = await fetch('/api/admin/danmu-api', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || '保存失败');
      }

      showMessage('success', '弹幕API配置保存成功！');
      await refreshConfig();
    } catch (error) {
      showMessage('error', error instanceof Error ? error.message : '保存失败');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className='space-y-5'>
      {message && (
        <div
          className={`px-4 py-3 rounded-xl text-xs border flex items-center gap-2 ${
            message.type === 'success'
              ? 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20'
              : 'bg-rose-500/10 text-rose-500 dark:text-rose-400 border-rose-500/20'
          }`}
        >
          {message.type === 'success' ? (
            <CheckCircle className='h-4 w-4 shrink-0' />
          ) : (
            <AlertCircle className='h-4 w-4 shrink-0' />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* 功能说明（扁平无套娃） */}
      <div className='rounded-xl px-4 py-3 bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] space-y-1.5'>
        <p className='text-xs text-gray-600 dark:text-white/65 leading-relaxed'>
          弹幕 API 用于从 B 站、腾讯、爱奇艺、优酷等平台获取弹幕数据。默认使用官方弹幕服务，也可自行部署以获得更高稳定性。
        </p>
        <a
          href='https://github.com/huangxd-/danmu_api'
          target='_blank'
          rel='noopener noreferrer'
          className='inline-flex items-center gap-1 text-xs font-medium text-sky-500 dark:text-sky-400 hover:text-sky-400 transition-colors'
        >
          <ExternalLink className='h-3 w-3' />
          弹幕 API 开源项目（支持 Vercel 一键部署）
        </a>
      </div>

      {/* 启用开关组（像素级统一 Apple Sky Blue Switch） */}
      <div className='rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.05] dark:divide-white/[0.06]'>
        <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
          <div className='min-w-0'>
            <div className='text-sm font-medium text-gray-900 dark:text-white'>启用弹幕功能</div>
            <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>启用后播放器可加载外部弹幕数据</p>
          </div>
          <button
            type='button'
            role='switch'
            aria-checked={settings.enabled}
            onClick={() => setSettings((prev) => ({ ...prev, enabled: !prev.enabled }))}
            className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
              settings.enabled ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                settings.enabled ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>

        {settings.enabled && (
          <div className='flex items-center justify-between gap-4 px-4 py-3.5'>
            <div className='min-w-0'>
              <div className='text-sm font-medium text-gray-900 dark:text-white'>使用自定义 API</div>
              <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>关闭则使用默认弹幕服务</p>
            </div>
            <button
              type='button'
              role='switch'
              aria-checked={settings.useCustomApi}
              onClick={() => setSettings((prev) => ({ ...prev, useCustomApi: !prev.useCustomApi }))}
              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                settings.useCustomApi ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                  settings.useCustomApi ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
          </div>
        )}
      </div>

      {settings.enabled && (
        <div className='space-y-4'>
          {/* 当前使用的 API & 默认服务信息 */}
          <div className='rounded-xl p-4 bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] space-y-2.5 text-xs'>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-1'>
              <span className='text-gray-500 dark:text-white/45'>当前生效 API</span>
              <code className='px-2 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.07] text-gray-900 dark:text-white/90 font-mono break-all'>
                {getCurrentApiConfig().url}
              </code>
            </div>
            <div className='flex flex-col sm:flex-row sm:items-center justify-between gap-1 pt-2 border-t border-black/[0.05] dark:border-white/[0.06]'>
              <span className='text-gray-500 dark:text-white/45'>默认服务 / Token</span>
              <div className='flex flex-wrap items-center gap-1.5'>
                <code className='px-2 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.07] text-gray-700 dark:text-white/75 font-mono break-all'>
                  {DEFAULT_DANMU_API_URL}
                </code>
                <code className='px-2 py-0.5 rounded-md bg-black/[0.05] dark:bg-white/[0.07] text-gray-700 dark:text-white/75 font-mono'>
                  {DEFAULT_DANMU_API_TOKEN}
                </code>
              </div>
            </div>
          </div>

          {/* 自定义 API 配置 */}
          {settings.useCustomApi && (
            <div className='grid grid-cols-1 sm:grid-cols-2 gap-4'>
              <div>
                <label className='block text-xs font-medium text-gray-600 dark:text-white/65 mb-1.5'>
                  API 地址
                </label>
                <input
                  type='url'
                  value={settings.customApiUrl}
                  onChange={(e) => setSettings((prev) => ({ ...prev, customApiUrl: e.target.value }))}
                  placeholder='https://your-danmu-api.vercel.app'
                  className='w-full px-3 py-2 text-sm border border-black/[0.08] dark:border-white/[0.1] rounded-xl bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white focus:outline-none focus:border-sky-400/70'
                />
              </div>

              <div>
                <label className='block text-xs font-medium text-gray-600 dark:text-white/65 mb-1.5'>
                  API Token
                </label>
                <input
                  type='text'
                  value={settings.customToken}
                  onChange={(e) => setSettings((prev) => ({ ...prev, customToken: e.target.value }))}
                  placeholder='your-token'
                  className='w-full px-3 py-2 text-sm border border-black/[0.08] dark:border-white/[0.1] rounded-xl bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white focus:outline-none focus:border-sky-400/70'
                />
              </div>
            </div>
          )}

          {/* 超时设置 */}
          <div>
            <label className='block text-xs font-medium text-gray-600 dark:text-white/65 mb-1.5'>
              请求超时时间（秒）
            </label>
            <input
              type='number'
              min={5}
              max={60}
              value={settings.timeout}
              onChange={(e) => {
                const val = e.target.value;
                if (val === '') {
                  setSettings((prev) => ({ ...prev, timeout: '' as unknown as number }));
                  return;
                }
                const num = parseInt(val);
                if (!isNaN(num)) {
                  setSettings((prev) => ({ ...prev, timeout: num }));
                }
              }}
              onBlur={() => {
                const current = settings.timeout;
                const num = typeof current === 'number' && !isNaN(current) ? current : 30;
                setSettings((prev) => ({
                  ...prev,
                  timeout: Math.max(5, Math.min(60, num)),
                }));
              }}
              className='w-28 px-3 py-2 text-sm border border-black/[0.08] dark:border-white/[0.1] rounded-xl bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white tabular-nums focus:outline-none focus:border-sky-400/70'
            />
            <p className='text-[11px] text-gray-400 dark:text-white/40 mt-1'>
              范围 5–60 秒，建议 30 秒
            </p>
          </div>

          {testResult && (
            <div
              className={`px-4 py-3 rounded-xl text-xs border flex items-center gap-2 ${
                testResult.success
                  ? 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-rose-500/10 text-rose-500 dark:text-rose-400 border-rose-500/20'
              }`}
            >
              {testResult.success ? (
                <CheckCircle className='h-4 w-4 shrink-0' />
              ) : (
                <AlertCircle className='h-4 w-4 shrink-0' />
              )}
              <span>{testResult.message}</span>
            </div>
          )}
        </div>
      )}

      {/* 底部操作栏（次按钮中性玻璃胶囊 + 主按钮纯白胶囊） */}
      <div className='flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]'>
        {settings.enabled && (
          <button
            type='button'
            onClick={testConnection}
            disabled={isTesting}
            className='px-4 py-2 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] text-gray-700 dark:text-white/85 text-xs font-medium disabled:opacity-40 transition-colors'
          >
            {isTesting ? '测试中...' : '测试连接'}
          </button>
        )}
        <button
          type='button'
          onClick={handleSave}
          disabled={isLoading}
          className='px-5 py-2 rounded-full bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 text-xs font-semibold disabled:opacity-40 transition-colors'
        >
          {isLoading ? '保存中...' : '保存配置'}
        </button>
      </div>
    </div>
  );
};

export default DanmuApiConfig;
