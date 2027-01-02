/* eslint-disable @typescript-eslint/no-explicit-any */

'use client';

import { Copy, ExternalLink, RefreshCw, Activity } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AdminConfig } from '@/lib/admin.types';

interface TVBoxSecurityConfigProps {
  config: AdminConfig | null;
  refreshConfig: () => Promise<void>;
}

const appleSwitchClass = (checked: boolean) =>
  `relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none ${
    checked ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
  }`;

const appleSwitchKnobClass = (checked: boolean) =>
  `pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
    checked ? 'translate-x-5' : 'translate-x-0.5'
  }`;

const inputClass =
  'w-full px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors';

const pillBtnClass =
  'px-3.5 py-1.5 text-xs font-medium rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap';

const TVBoxSecurityConfig = ({ config, refreshConfig }: TVBoxSecurityConfigProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [securitySettings, setSecuritySettings] = useState({
    enableAuth: false,
    token: '',
    enableIpWhitelist: false,
    allowedIPs: [] as string[],
    enableRateLimit: false,
    rateLimit: 60,
  });

  const [proxySettings, setProxySettings] = useState({
    enabled: false,
    proxyUrl: 'https://corsapi.smone.workers.dev',
  });

  const [customJarUrl, setCustomJarUrl] = useState('');
  const [isTestingJar, setIsTestingJar] = useState(false);
  const [jarTestResult, setJarTestResult] = useState<any>(null);

  const [newIP, setNewIP] = useState('');
  const [showToken, setShowToken] = useState(false);
  const [isDiagnosing, setIsDiagnosing] = useState(false);
  const [diagnoseResult, setDiagnoseResult] = useState<any>(null);

  useEffect(() => {
    if (config?.TVBoxSecurityConfig) {
      setSecuritySettings({
        enableAuth: config.TVBoxSecurityConfig.enableAuth ?? false,
        token: config.TVBoxSecurityConfig.token || generateToken(),
        enableIpWhitelist: config.TVBoxSecurityConfig.enableIpWhitelist ?? false,
        allowedIPs: config.TVBoxSecurityConfig.allowedIPs || [],
        enableRateLimit: config.TVBoxSecurityConfig.enableRateLimit ?? false,
        rateLimit: config.TVBoxSecurityConfig.rateLimit ?? 60,
      });
    } else {
      setSecuritySettings((prev) => ({
        ...prev,
        token: prev.token || generateToken(),
      }));
    }

    if (config?.TVBoxProxyConfig) {
      setProxySettings({
        enabled: config.TVBoxProxyConfig.enabled ?? false,
        proxyUrl: config.TVBoxProxyConfig.proxyUrl || 'https://corsapi.smone.workers.dev',
      });
    }

    if (config?.CustomSpiderJar) {
      setCustomJarUrl(config.CustomSpiderJar);
    }
  }, [config]);

  function generateToken() {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let result = '';
    for (let i = 0; i < 32; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  const handleSave = async () => {
    setIsLoading(true);

    try {
      for (const ip of securitySettings.allowedIPs) {
        if (ip && !isValidIPOrCIDR(ip)) {
          showMessage('error', `无效的IP地址或CIDR格式: ${ip}`);
          return;
        }
      }

      if (securitySettings.rateLimit < 1 || securitySettings.rateLimit > 1000) {
        showMessage('error', '频率限制应在1-1000之间');
        return;
      }

      if (proxySettings.enabled && proxySettings.proxyUrl) {
        try {
          new URL(proxySettings.proxyUrl);
        } catch {
          showMessage('error', '代理URL格式不正确');
          return;
        }
      }

      if (customJarUrl) {
        try {
          new URL(customJarUrl);
        } catch {
          showMessage('error', '自定义 JAR URL 格式不正确');
          return;
        }
      }

      const securityResponse = await fetch('/api/admin/tvbox-security', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(securitySettings),
      });

      if (!securityResponse.ok) {
        const errorData = await securityResponse.json();
        throw new Error(errorData.error || '保存安全配置失败');
      }

      const proxyResponse = await fetch('/api/admin/tvbox-proxy', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(proxySettings),
      });

      if (!proxyResponse.ok) {
        const errorData = await proxyResponse.json();
        throw new Error(errorData.error || '保存代理配置失败');
      }

      const jarResponse = await fetch('/api/tvbox/custom-jar', {
        method: customJarUrl ? 'POST' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: customJarUrl ? JSON.stringify({ jarUrl: customJarUrl }) : undefined,
      });

      if (!jarResponse.ok) {
        const errorData = await jarResponse.json();
        throw new Error(errorData.error || '保存自定义 JAR 配置失败');
      }

      showMessage('success', 'TVBox 配置保存成功');
      await refreshConfig();
    } catch (error) {
      showMessage('error', error instanceof Error ? error.message : '保存失败');
    } finally {
      setIsLoading(false);
    }
  };

  const handleTestJar = async () => {
    if (!customJarUrl.trim()) {
      showMessage('error', '请输入 JAR URL');
      return;
    }

    setIsTestingJar(true);
    setJarTestResult(null);

    try {
      const startTime = Date.now();
      const proxyUrl = `/api/proxy/spider.jar?url=${encodeURIComponent(customJarUrl)}&refresh=1`;
      const response = await fetch(proxyUrl, { method: 'HEAD' });
      const responseTime = Date.now() - startTime;

      const result = {
        success: response.ok,
        url: customJarUrl,
        statusCode: response.status,
        responseTime,
        size: response.headers.get('content-length'),
        source: response.headers.get('x-spider-source'),
        cached: response.headers.get('x-spider-cached'),
        spiderSuccess: response.headers.get('x-spider-success'),
        error: response.ok ? null : `HTTP ${response.status}: ${response.statusText}`,
      };

      setJarTestResult(result);

      if (result.success) {
        showMessage('success', '自定义 JAR 测试成功');
      } else {
        showMessage('error', '自定义 JAR 测试失败');
      }
    } catch (error) {
      const result = {
        success: false,
        url: customJarUrl,
        error: error instanceof Error ? error.message : '未知错误',
      };
      setJarTestResult(result);
      showMessage('error', '测试失败：' + result.error);
    } finally {
      setIsTestingJar(false);
    }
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
        '请输入有效的 IP 地址或 CIDR 格式（例如 192.168.1.100、192.168.1.0/24）'
      );
      return;
    }

    if (securitySettings.allowedIPs.includes(newIP.trim())) {
      showMessage('error', 'IP 地址已存在');
      return;
    }

    setSecuritySettings((prev) => ({
      ...prev,
      allowedIPs: [...prev.allowedIPs, newIP.trim()],
    }));
    setNewIP('');
  };

  const removeIP = (index: number) => {
    setSecuritySettings((prev) => ({
      ...prev,
      allowedIPs: prev.allowedIPs.filter((_, i) => i !== index),
    }));
  };

  const copyToken = () => {
    navigator.clipboard.writeText(securitySettings.token);
    showMessage('success', 'Token 已复制到剪贴板');
  };

  const generateExampleURL = () => {
    if (typeof window === 'undefined') return '';
    const baseUrl = window.location.origin;
    let url = `${baseUrl}/api/tvbox`;
    if (securitySettings.enableAuth) {
      url += `?token=${securitySettings.token}`;
    }
    return url;
  };

  const handleDiagnose = async () => {
    setIsDiagnosing(true);
    setDiagnoseResult(null);

    try {
      let diagnoseUrl = '/api/tvbox/diagnose';
      if (securitySettings.token) {
        diagnoseUrl += `?token=${encodeURIComponent(securitySettings.token)}`;
      }

      const response = await fetch(diagnoseUrl);
      const result = await response.json();

      setDiagnoseResult(result);

      if (result.pass) {
        showMessage('success', '配置诊断通过，所有检查项正常');
      } else {
        showMessage('error', `发现 ${result.issues?.length || 0} 个问题`);
      }
    } catch (error) {
      showMessage('error', '诊断失败：' + (error instanceof Error ? error.message : '未知错误'));
    } finally {
      setIsDiagnosing(false);
    }
  };

  return (
    <div className="space-y-5 overflow-hidden">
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

      {/* 单一扁平分组列表：4 项开关零套娃 */}
      <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
        {/* 1. Token 验证 */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                Token 验证
              </div>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                要求 TVBox 在 URL 中携带 token 参数才能访问
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={securitySettings.enableAuth}
              onClick={() =>
                setSecuritySettings((prev) => ({ ...prev, enableAuth: !prev.enableAuth }))
              }
              className={appleSwitchClass(securitySettings.enableAuth)}
            >
              <span className={appleSwitchKnobClass(securitySettings.enableAuth)} />
            </button>
          </div>

          {securitySettings.enableAuth && (
            <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.05] space-y-2.5">
              <label className="block text-xs font-medium text-gray-600 dark:text-white/60">
                访问 Token
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type={showToken ? 'text' : 'password'}
                  value={securitySettings.token}
                  onChange={(e) =>
                    setSecuritySettings((prev) => ({ ...prev, token: e.target.value }))
                  }
                  className={`${inputClass} sm:flex-1 font-mono`}
                />
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowToken(!showToken)}
                    className={pillBtnClass}
                  >
                    {showToken ? '隐藏' : '显示'}
                  </button>
                  <button type="button" onClick={copyToken} className={pillBtnClass}>
                    <Copy className="w-3.5 h-3.5" />
                    复制
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setSecuritySettings((prev) => ({ ...prev, token: generateToken() }))
                    }
                    className={pillBtnClass}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    重新生成
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* 2. IP 白名单 */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                IP 白名单
              </div>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                只允许指定 IP 地址或网段访问 TVBox 接口
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={securitySettings.enableIpWhitelist}
              onClick={() =>
                setSecuritySettings((prev) => ({
                  ...prev,
                  enableIpWhitelist: !prev.enableIpWhitelist,
                }))
              }
              className={appleSwitchClass(securitySettings.enableIpWhitelist)}
            >
              <span className={appleSwitchKnobClass(securitySettings.enableIpWhitelist)} />
            </button>
          </div>

          {securitySettings.enableIpWhitelist && (
            <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.05] space-y-3">
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={newIP}
                  onChange={(e) => setNewIP(e.target.value)}
                  placeholder="192.168.1.100 或 192.168.1.0/24"
                  className={`${inputClass} sm:flex-1`}
                  onKeyDown={(e) => e.key === 'Enter' && addIP()}
                />
                <button type="button" onClick={addIP} className={pillBtnClass}>
                  添加
                </button>
              </div>

              {securitySettings.allowedIPs.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {securitySettings.allowedIPs.map((ip, index) => (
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

              <p className="text-xs text-gray-400 dark:text-white/40">
                支持 IPv4、IPv6 与 CIDR 格式（如 192.168.1.0/24、2001:db8::/32）
              </p>
            </div>
          )}
        </div>

        {/* 3. 访问频率限制 */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                访问频率限制
              </div>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                限制每个 IP 每分钟的访问次数，防止接口滥用
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={securitySettings.enableRateLimit}
              onClick={() =>
                setSecuritySettings((prev) => ({
                  ...prev,
                  enableRateLimit: !prev.enableRateLimit,
                }))
              }
              className={appleSwitchClass(securitySettings.enableRateLimit)}
            >
              <span className={appleSwitchKnobClass(securitySettings.enableRateLimit)} />
            </button>
          </div>

          {securitySettings.enableRateLimit && (
            <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.05] flex flex-col sm:flex-row sm:items-center gap-3">
              <label className="text-xs font-medium text-gray-600 dark:text-white/60 shrink-0">
                每分钟请求上限
              </label>
              <input
                type="number"
                min="1"
                max="1000"
                value={securitySettings.rateLimit}
                onChange={(e) =>
                  setSecuritySettings((prev) => ({
                    ...prev,
                    rateLimit: parseInt(e.target.value) || 60,
                  }))
                }
                className="w-28 px-3 py-1.5 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white focus:outline-none focus:border-sky-400/70 tabular-nums"
              />
              <span className="text-xs text-gray-400 dark:text-white/40">
                建议 30–60 次/分钟
              </span>
            </div>
          )}
        </div>

        {/* 4. Cloudflare Worker 代理 */}
        <div className="p-4 sm:p-5">
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0 flex-1">
              <div className="text-sm font-medium text-gray-900 dark:text-white">
                Cloudflare Worker 代理
              </div>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                为 TVBox 配置启用全球 CDN 加速并自动转发 API 参数
              </p>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={proxySettings.enabled}
              onClick={() =>
                setProxySettings((prev) => ({ ...prev, enabled: !prev.enabled }))
              }
              className={appleSwitchClass(proxySettings.enabled)}
            >
              <span className={appleSwitchKnobClass(proxySettings.enabled)} />
            </button>
          </div>

          {proxySettings.enabled && (
            <div className="mt-4 pt-4 border-t border-black/[0.05] dark:border-white/[0.05] space-y-2.5">
              <label className="block text-xs font-medium text-gray-600 dark:text-white/60">
                Cloudflare Worker 地址
              </label>
              <input
                type="text"
                value={proxySettings.proxyUrl}
                onChange={(e) =>
                  setProxySettings((prev) => ({ ...prev, proxyUrl: e.target.value }))
                }
                placeholder="https://your-worker.workers.dev"
                className={inputClass}
              />
              <p className="text-xs text-gray-400 dark:text-white/40 leading-relaxed">
                默认地址：https://corsapi.smone.workers.dev · 如需自建请参考{' '}
                <a
                  href="https://github.com/SzeMeng76/CORSAPI"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-600 dark:text-sky-400 hover:underline"
                >
                  CORSAPI 项目
                </a>
              </p>
            </div>
          )}
        </div>
      </div>

      {/* TVBox 配置 URL 与 自定义 Spider JAR（中性扁平玻璃分组） */}
      <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
        {/* 配置 URL */}
        <div className="p-4 sm:p-5 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-medium text-gray-900 dark:text-white">
                TVBox 配置 URL
              </h3>
              <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                在 TVBox 中导入此地址即可使用，Base64 格式请在末尾追加 &amp;format=base64
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(generateExampleURL());
                  showMessage('success', 'URL 已复制到剪贴板');
                }}
                className={pillBtnClass}
              >
                <Copy className="w-3.5 h-3.5" />
                复制
              </button>
              <a
                href={generateExampleURL()}
                target="_blank"
                rel="noopener noreferrer"
                className={pillBtnClass}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                测试
              </a>
              <button
                type="button"
                onClick={handleDiagnose}
                disabled={isDiagnosing}
                className={pillBtnClass}
              >
                <Activity className="w-3.5 h-3.5" />
                {isDiagnosing ? '诊断中...' : '诊断'}
              </button>
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] overflow-x-auto">
            <code className="block text-xs sm:text-sm text-gray-800 dark:text-white/85 break-all font-mono">
              {generateExampleURL()}
            </code>
          </div>

          {/* 诊断结果 */}
          {diagnoseResult && (
            <div className="pt-3 border-t border-black/[0.05] dark:border-white/[0.05] space-y-3 text-xs">
              <div className="flex items-center gap-2">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    diagnoseResult.pass ? 'bg-emerald-500' : 'bg-amber-500'
                  }`}
                />
                <span className="font-medium text-gray-900 dark:text-white">
                  诊断结果：{diagnoseResult.pass ? '通过' : '发现问题'}
                </span>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2 text-gray-600 dark:text-white/60">
                <div>
                  状态码：
                  <span className="text-gray-900 dark:text-white font-medium tabular-nums">
                    {diagnoseResult.status}
                  </span>
                </div>
                <div>
                  JSON 解析：
                  <span
                    className={
                      diagnoseResult.hasJson
                        ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                        : 'text-rose-600 dark:text-rose-400 font-medium'
                    }
                  >
                    {diagnoseResult.hasJson ? '成功' : '失败'}
                  </span>
                </div>
                <div>
                  配置大小：
                  <span className="text-gray-900 dark:text-white font-medium tabular-nums">
                    {diagnoseResult.size} 字节
                  </span>
                </div>
                <div>
                  影视源：
                  <span className="text-gray-900 dark:text-white font-medium tabular-nums">
                    {diagnoseResult.sitesCount}
                  </span>
                </div>
                <div>
                  直播源：
                  <span className="text-gray-900 dark:text-white font-medium tabular-nums">
                    {diagnoseResult.livesCount}
                  </span>
                </div>
                <div>
                  解析源：
                  <span className="text-gray-900 dark:text-white font-medium tabular-nums">
                    {diagnoseResult.parsesCount}
                  </span>
                </div>
                {diagnoseResult.privateApis !== undefined && (
                  <div>
                    私网 API：
                    <span className="text-gray-900 dark:text-white font-medium tabular-nums">
                      {diagnoseResult.privateApis}
                    </span>
                  </div>
                )}
                <div className="col-span-2 truncate">
                  Token：
                  <span className="text-gray-900 dark:text-white font-mono">
                    {diagnoseResult.receivedToken || 'none'}
                  </span>
                </div>
              </div>

              {diagnoseResult.spider && (
                <div className="space-y-1 text-gray-500 dark:text-white/55">
                  <div className="font-mono break-all text-gray-800 dark:text-white/80">
                    Spider：{diagnoseResult.spider}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1">
                    {diagnoseResult.spiderReachable !== undefined && (
                      <span
                        className={
                          diagnoseResult.spiderReachable
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }
                      >
                        {diagnoseResult.spiderReachable ? '可访问' : '不可访问'}
                        {diagnoseResult.spiderStatus ? ` (${diagnoseResult.spiderStatus})` : ''}
                      </span>
                    )}
                    {diagnoseResult.spiderSizeKB !== undefined && (
                      <span>大小：{diagnoseResult.spiderSizeKB} KB</span>
                    )}
                    {(diagnoseResult as any).spider_cached !== undefined && (
                      <span>
                        缓存：{(diagnoseResult as any).spider_cached ? '命中' : '实时下载'}
                      </span>
                    )}
                  </div>
                </div>
              )}

              {diagnoseResult.issues && diagnoseResult.issues.length > 0 && (
                <ul className="list-disc list-inside space-y-1 text-amber-600 dark:text-amber-400">
                  {diagnoseResult.issues.map((issue: string, idx: number) => (
                    <li key={idx}>{issue}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* 自定义 Spider JAR URL */}
        <div className="p-4 sm:p-5 space-y-3">
          <div>
            <h3 className="text-sm font-medium text-gray-900 dark:text-white">
              自定义 Spider JAR URL
            </h3>
            <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
              留空则使用默认 JAR 源；配置后将通过本地代理 /api/proxy/spider.jar 转发
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={customJarUrl}
              onChange={(e) => setCustomJarUrl(e.target.value)}
              placeholder="https://your-cdn.com/custom_spider.jar"
              className={`${inputClass} sm:flex-1`}
            />
            <button
              type="button"
              onClick={handleTestJar}
              disabled={isTestingJar || !customJarUrl.trim()}
              className={pillBtnClass}
            >
              {isTestingJar ? '测试中...' : '测试 JAR'}
            </button>
          </div>

          {jarTestResult && (
            <div className="pt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              <span className="inline-flex items-center gap-1.5 font-medium text-gray-900 dark:text-white">
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    jarTestResult.success ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                {jarTestResult.success ? '测试成功' : '测试失败'}
              </span>
              {jarTestResult.success ? (
                <>
                  <span className="text-gray-500 dark:text-white/55 tabular-nums">
                    响应 {jarTestResult.responseTime}ms
                  </span>
                  {jarTestResult.size && (
                    <span className="text-gray-500 dark:text-white/55 tabular-nums">
                      大小 {Math.round(parseInt(jarTestResult.size) / 1024)} KB
                    </span>
                  )}
                  <span className="text-gray-500 dark:text-white/55">
                    状态：{jarTestResult.spiderSuccess === 'true' ? '成功' : '降级'}
                  </span>
                </>
              ) : (
                jarTestResult.error && (
                  <span className="text-rose-600 dark:text-rose-400">{jarTestResult.error}</span>
                )
              )}
            </div>
          )}
        </div>
      </div>

      {/* 唯一主操作按钮 */}
      <div className="flex justify-end pt-2">
        <button
          onClick={handleSave}
          disabled={isLoading}
          className="px-6 py-2 rounded-full text-sm font-semibold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? '保存中...' : '保存配置'}
        </button>
      </div>
    </div>
  );
};

export default TVBoxSecurityConfig;
