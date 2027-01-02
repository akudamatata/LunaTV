'use client';

import { useState } from 'react';

import {
  useTrustedNetworkQuery,
  useSaveTrustedNetworkMutation,
} from '@/hooks/useTrustedNetworkQueries';

const appleSwitchClass = (checked: boolean, disabled = false) =>
  `relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-200 focus:outline-none ${
    disabled ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'
  } ${checked ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'}`;

const appleSwitchKnobClass = (checked: boolean) =>
  `pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
    checked ? 'translate-x-5' : 'translate-x-0.5'
  }`;

const pillBtnClass =
  'px-3.5 py-1.5 text-xs font-medium rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors whitespace-nowrap';

const TrustedNetworkConfig = () => {
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [newIP, setNewIP] = useState('');

  const { data, isLoading: isQueryLoading, error: queryError } = useTrustedNetworkQuery();
  const saveMutation = useSaveTrustedNetworkMutation();

  const settings = data?.data?.config || { enabled: false, trustedIPs: [] };
  const envConfig = data?.data?.envConfig || null;

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  function isValidIPOrCIDR(ip: string): boolean {
    const trimmed = ip.trim();
    if (trimmed === '*') return true;

    const [ipPart, maskPart] = trimmed.split('/');
    const ipv4Regex = /^(\d{1,3}\.){3}\d{1,3}$/;
    const ipv6Regex =
      /^([0-9a-fA-F]{0,4}:){2,7}[0-9a-fA-F]{0,4}$|^::([0-9a-fA-F]{1,4}:){0,5}[0-9a-fA-F]{0,4}$|^([0-9a-fA-F]{1,4}:){1,6}:$|^::$/;

    const isIPv4 = ipv4Regex.test(ipPart);
    const isIPv6 = ipv6Regex.test(ipPart);

    if (!isIPv4 && !isIPv6) return false;

    if (isIPv4) {
      const parts = ipPart.split('.');
      for (const part of parts) {
        const num = parseInt(part, 10);
        if (isNaN(num) || num < 0 || num > 255) return false;
      }
    }

    if (maskPart) {
      const mask = parseInt(maskPart, 10);
      if (isNaN(mask) || mask < 0) return false;
      if (isIPv4 && mask > 32) return false;
      if (isIPv6 && mask > 128) return false;
    }

    return true;
  }

  const addIP = () => {
    if (!newIP.trim()) return;

    if (!isValidIPOrCIDR(newIP.trim())) {
      showMessage(
        'error',
        '请输入有效的 IP 地址或 CIDR 格式（例如 192.168.0.0/16、10.0.0.0/8、2001:db8::/32）'
      );
      return;
    }

    if (settings.trustedIPs.includes(newIP.trim())) {
      showMessage('error', 'IP 地址已存在');
      return;
    }

    saveMutation.mutate(
      {
        ...settings,
        trustedIPs: [...settings.trustedIPs, newIP.trim()],
      },
      {
        onSuccess: () => {
          setNewIP('');
          showMessage('success', 'IP 地址添加成功');
        },
        onError: (error) => {
          showMessage('error', error.message);
        },
      }
    );
  };

  const removeIP = (index: number) => {
    saveMutation.mutate(
      {
        ...settings,
        trustedIPs: settings.trustedIPs.filter((_, i) => i !== index),
      },
      {
        onSuccess: () => {
          showMessage('success', 'IP 地址删除成功');
        },
        onError: (error) => {
          showMessage('error', error.message);
        },
      }
    );
  };

  const addCommonPrivateRange = (cidr: string) => {
    if (settings.trustedIPs.includes(cidr)) {
      showMessage('error', '该网段已存在');
      return;
    }

    saveMutation.mutate(
      {
        ...settings,
        trustedIPs: [...settings.trustedIPs, cidr],
      },
      {
        onSuccess: () => {
          showMessage('success', `网段 ${cidr} 添加成功`);
        },
        onError: (error) => {
          showMessage('error', error.message);
        },
      }
    );
  };

  const toggleEnabled = (enabled: boolean) => {
    saveMutation.mutate(
      {
        ...settings,
        enabled,
      },
      {
        onSuccess: () => {
          showMessage('success', `信任网络已${enabled ? '启用' : '禁用'}`);
        },
        onError: (error) => {
          showMessage('error', error.message);
        },
      }
    );
  };

  const toggleBlockAdmin = (blockAdminAccess: boolean) => {
    saveMutation.mutate(
      {
        ...settings,
        blockAdminAccess,
      },
      {
        onSuccess: () => {
          showMessage(
            'success',
            `信任网络访客访问后台已${blockAdminAccess ? '禁止' : '允许'}`
          );
        },
        onError: (error) => {
          showMessage('error', error.message);
        },
      }
    );
  };

  if (isQueryLoading) {
    return (
      <div className="py-10 text-center text-sm text-gray-500 dark:text-white/45">
        加载中...
      </div>
    );
  }

  if (queryError) {
    return (
      <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] text-sm text-rose-600 dark:text-rose-400">
        <span className="h-1.5 w-1.5 rounded-full bg-rose-500 shrink-0" />
        <span>加载失败：{queryError.message}</span>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {message && (
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] text-xs sm:text-sm text-gray-800 dark:text-white/85">
          <span
            className={`h-1.5 w-1.5 rounded-full shrink-0 ${
              message.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'
            }`}
          />
          <span>{message.text}</span>
        </div>
      )}

      {/* 环境变量配置提示（扁平单行条） */}
      {envConfig?.hasEnvConfig && (
        <div className="px-4 py-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] space-y-2">
          <div className="flex items-center gap-2 text-xs font-medium text-gray-800 dark:text-white/85">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-500 shrink-0" />
            <span>
              已检测到环境变量 <code className="font-mono">TRUSTED_NETWORK_IPS</code>（优先级高于下方配置）
            </span>
          </div>
          <div className="flex flex-wrap gap-1.5 pl-3.5">
            {envConfig.trustedIPs.map((ip: string, index: number) => (
              <span
                key={index}
                className="px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-xs font-mono text-gray-700 dark:text-white/75"
              >
                {ip}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 单一扁平分组列表：零套娃 */}
      <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
        {/* 1. 启用信任网络模式 */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                启用信任网络模式
              </div>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                来自信任 IP 段的访问将自动跳过登录认证，适用于内网部署场景
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.enabled}
              disabled={saveMutation.isPending}
              onClick={() => toggleEnabled(!settings.enabled)}
              className={appleSwitchClass(settings.enabled, saveMutation.isPending)}
            >
              <span className={appleSwitchKnobClass(settings.enabled)} />
            </button>
          </div>

          {settings.enabled && (
            <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.05] space-y-4">
              {/* 精简行内安全提示 */}
              <div className="flex items-start gap-2 text-xs text-gray-500 dark:text-white/55 leading-relaxed">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <span>
                  来自信任 IP 段的请求将自动获得站长权限，请仅添加受信任的内网段，切勿加入公网 IP。
                </span>
              </div>

              {/* 快捷添加常见内网段 */}
              <div>
                <div className="text-xs font-medium text-gray-600 dark:text-white/60 mb-2">
                  快捷添加常见内网段
                </div>
                <div className="flex flex-wrap gap-2">
                  {[
                    { label: '10.0.0.0/8', desc: 'A类私网' },
                    { label: '172.16.0.0/12', desc: 'B类私网' },
                    { label: '192.168.0.0/16', desc: 'C类私网' },
                    { label: '127.0.0.1', desc: '本机' },
                  ].map(({ label, desc }) => (
                    <button
                      key={label}
                      type="button"
                      onClick={() => addCommonPrivateRange(label)}
                      disabled={settings.trustedIPs.includes(label)}
                      className={pillBtnClass}
                    >
                      <span className="font-mono">{label}</span>
                      <span className="ml-1 text-gray-400 dark:text-white/40">{desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* IP 输入 */}
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  信任的 IP / CIDR 列表
                </label>
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newIP}
                    onChange={(e) => setNewIP(e.target.value)}
                    placeholder="192.168.0.0/16 或 2001:db8::/32"
                    className="flex-1 px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors"
                    onKeyDown={(e) => e.key === 'Enter' && addIP()}
                  />
                  <button
                    type="button"
                    onClick={addIP}
                    className="px-4 py-2 rounded-full text-xs font-semibold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 transition-colors whitespace-nowrap"
                  >
                    添加
                  </button>
                </div>
              </div>

              {/* 已添加 IP 胶囊列表 */}
              {settings.trustedIPs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {settings.trustedIPs.map((ip: string, index: number) => (
                    <div
                      key={index}
                      className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] border border-black/[0.06] dark:border-white/[0.07] text-xs font-mono text-gray-800 dark:text-white/85"
                    >
                      <span>{ip}</span>
                      <button
                        type="button"
                        onClick={() => removeIP(index)}
                        className="text-rose-500 hover:text-rose-600 dark:text-rose-400 font-sans"
                      >
                        删除
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <p className="text-xs text-gray-400 dark:text-white/40 leading-relaxed">
                支持 IPv4、IPv6 与 CIDR 格式；也可通过环境变量{' '}
                <code className="font-mono text-gray-600 dark:text-white/60">
                  TRUSTED_NETWORK_IPS
                </code>{' '}
                配置（优先级更高）。
              </p>
            </div>
          )}
        </div>

        {/* 2. 禁止访客访问管理后台 */}
        <div className={`p-4 sm:p-5 ${!settings.enabled ? 'opacity-50' : ''}`}>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                禁止访客访问管理后台
              </div>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                {settings.enabled
                  ? '开启后，信任网络自动登录的访客无法进入 /admin；使用密码登录的站长不受影响'
                  : '请先启用信任网络模式'}
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={settings.blockAdminAccess === true}
              disabled={!settings.enabled || saveMutation.isPending}
              onClick={() => toggleBlockAdmin(!settings.blockAdminAccess)}
              className={appleSwitchClass(
                settings.blockAdminAccess === true,
                !settings.enabled || saveMutation.isPending
              )}
            >
              <span className={appleSwitchKnobClass(settings.blockAdminAccess === true)} />
            </button>
          </div>
        </div>
      </div>

      {saveMutation.isPending && (
        <div className="flex justify-end">
          <div className="text-xs text-gray-500 dark:text-white/50 flex items-center gap-2">
            <span className="h-3.5 w-3.5 border-2 border-current border-t-transparent rounded-full animate-spin" />
            <span>正在保存...</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default TrustedNetworkConfig;
