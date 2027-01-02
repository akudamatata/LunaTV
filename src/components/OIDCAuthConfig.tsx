'use client';

import { Save, Globe, Plus, Trash2, Edit2, X, Copy } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

interface OIDCProvider {
  id: string;
  name: string;
  enabled: boolean;
  enableRegistration: boolean;
  issuer: string;
  authorizationEndpoint: string;
  tokenEndpoint: string;
  userInfoEndpoint: string;
  jwksUri?: string;
  clientId: string;
  clientSecret: string;
  buttonText: string;
  minTrustLevel: number;
}

interface OIDCAuthConfigProps {
  config: {
    enabled: boolean;
    enableRegistration: boolean;
    issuer: string;
    authorizationEndpoint: string;
    tokenEndpoint: string;
    userInfoEndpoint: string;
    clientId: string;
    clientSecret: string;
    buttonText: string;
    minTrustLevel: number;
  };
  providers?: OIDCProvider[];
  onSave: (config: OIDCAuthConfigProps['config']) => Promise<void>;
  onSaveProviders?: (providers: OIDCProvider[]) => Promise<void>;
}

const inputClass =
  'w-full px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors';

const pillBtnClass =
  'px-3.5 py-1.5 text-xs font-medium rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap';

const appleSwitchClass = (checked: boolean) =>
  `relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors duration-200 focus:outline-none ${
    checked ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
  }`;

const appleSwitchKnobClass = (checked: boolean) =>
  `pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
    checked ? 'translate-x-5' : 'translate-x-0.5'
  }`;

export function OIDCAuthConfig({
  config,
  providers = [],
  onSave,
  onSaveProviders,
}: OIDCAuthConfigProps) {
  const [mode, setMode] = useState<'legacy' | 'multi'>(providers.length > 0 ? 'multi' : 'legacy');
  const [localConfig, setLocalConfig] = useState(config);
  const [localProviders, setLocalProviders] = useState<OIDCProvider[]>(providers);
  const [editingProvider, setEditingProvider] = useState<OIDCProvider | null>(null);
  const [saving, setSaving] = useState(false);
  const [discovering, setDiscovering] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [hasChanges, setHasChanges] = useState(false);

  useEffect(() => {
    setLocalConfig(config);
    setLocalProviders(providers);
    setMode(providers.length > 0 ? 'multi' : 'legacy');
  }, [config, providers]);

  useEffect(() => {
    if (mode === 'multi') {
      const changed = JSON.stringify(localProviders) !== JSON.stringify(providers);
      setHasChanges(changed);
    } else {
      const changed = JSON.stringify(localConfig) !== JSON.stringify(config);
      setHasChanges(changed);
    }
  }, [localConfig, config, localProviders, providers, mode]);

  const handleDiscover = async () => {
    if (!localConfig.issuer) {
      setMessage({ type: 'error', text: '请先输入 Issuer URL' });
      return;
    }

    setDiscovering(true);
    setMessage(null);

    try {
      const response = await fetch('/api/admin/oidc-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issuerUrl: localConfig.issuer }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || '自动发现失败');
      }

      const data = await response.json();
      setLocalConfig({
        ...localConfig,
        authorizationEndpoint: data.authorization_endpoint || '',
        tokenEndpoint: data.token_endpoint || '',
        userInfoEndpoint: data.userinfo_endpoint || '',
      });
      setMessage({ type: 'success', text: '自动发现成功' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({
        type: 'error',
        text: `自动发现失败: ${(error as Error).message}`,
      });
    } finally {
      setDiscovering(false);
    }
  };

  const handleSave = async () => {
    setSaving(true);
    setMessage(null);
    try {
      if (mode === 'multi' && onSaveProviders) {
        await onSaveProviders(localProviders);
      } else {
        await onSave(localConfig);
      }
      setMessage({ type: 'success', text: '保存成功' });
      setHasChanges(false);
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({
        type: 'error',
        text: `保存失败: ${(error as Error).message}`,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddProvider = () => {
    const newProvider: OIDCProvider = {
      id: `provider-${Date.now()}`,
      name: '新 Provider',
      enabled: false,
      enableRegistration: false,
      issuer: '',
      authorizationEndpoint: '',
      tokenEndpoint: '',
      userInfoEndpoint: '',
      clientId: '',
      clientSecret: '',
      buttonText: '',
      minTrustLevel: 0,
    };
    setEditingProvider(newProvider);
  };

  const handleSaveProvider = (provider: OIDCProvider) => {
    const existingIndex = localProviders.findIndex((p) => p.id === provider.id);
    if (existingIndex >= 0) {
      const updated = [...localProviders];
      updated[existingIndex] = provider;
      setLocalProviders(updated);
    } else {
      setLocalProviders([...localProviders, provider]);
    }
    setEditingProvider(null);
    setHasChanges(true);
  };

  const handleDeleteProvider = (id: string) => {
    if (confirm('确定要删除这个 Provider 吗？')) {
      setLocalProviders(localProviders.filter((p) => p.id !== id));
      setHasChanges(true);
    }
  };

  const detectProviderId = (issuer: string): string => {
    const lowerIssuer = issuer.toLowerCase();
    if (lowerIssuer.includes('google') || lowerIssuer.includes('accounts.google.com')) return 'google';
    if (lowerIssuer.includes('github')) return 'github';
    if (lowerIssuer.includes('microsoft') || lowerIssuer.includes('login.microsoftonline.com'))
      return 'microsoft';
    if (lowerIssuer.includes('linux.do') || lowerIssuer.includes('connect.linux.do')) return 'linuxdo';
    return 'custom';
  };

  const handleMigrateToMulti = () => {
    if (
      confirm(
        '确定要迁移到多 Provider 模式吗？这将使用当前单 Provider 配置创建第一个 Provider。'
      )
    ) {
      const providerId = detectProviderId(localConfig.issuer);
      const newProvider: OIDCProvider = {
        id: providerId,
        name: localConfig.buttonText || providerId.toUpperCase(),
        enabled: localConfig.enabled,
        enableRegistration: localConfig.enableRegistration,
        issuer: localConfig.issuer,
        authorizationEndpoint: localConfig.authorizationEndpoint,
        tokenEndpoint: localConfig.tokenEndpoint,
        userInfoEndpoint: localConfig.userInfoEndpoint,
        clientId: localConfig.clientId,
        clientSecret: localConfig.clientSecret,
        buttonText: localConfig.buttonText,
        minTrustLevel: localConfig.minTrustLevel,
      };
      setLocalProviders([newProvider]);
      setMode('multi');
      setHasChanges(true);
    }
  };

  return (
    <div className="space-y-5">
      {/* 顶栏说明 + Apple 胶囊分段切换器 */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <p className="text-xs sm:text-sm text-gray-500 dark:text-white/50">
          支持 Google、Microsoft、GitHub、Apple、微信、LinuxDo 及自建 Keycloak 等 OpenID Connect 登录
        </p>
        <div className="inline-flex p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.06] shrink-0 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setMode('multi')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
              mode === 'multi'
                ? 'bg-white dark:bg-white/[0.14] text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-white/55 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            多 Provider（推荐）
          </button>
          <button
            type="button"
            onClick={() => setMode('legacy')}
            className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all ${
              mode === 'legacy'
                ? 'bg-white dark:bg-white/[0.14] text-gray-900 dark:text-white shadow-sm'
                : 'text-gray-600 dark:text-white/55 hover:text-gray-900 dark:hover:text-white'
            }`}
          >
            单 Provider（旧版）
          </button>
        </div>
      </div>

      {/* 多 Provider 模式 */}
      {mode === 'multi' ? (
        <div className="space-y-4">
          {/* 迁移提示 */}
          {localProviders.length === 0 && localConfig.enabled && (
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5 rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07]">
              <div className="flex items-start gap-2.5">
                <span className="h-1.5 w-1.5 rounded-full bg-amber-500 mt-1.5 shrink-0" />
                <div className="text-xs sm:text-sm text-gray-700 dark:text-white/75">
                  检测到旧版单 Provider 配置，可一键迁移至多 Provider 模式。
                </div>
              </div>
              <button type="button" onClick={handleMigrateToMulti} className={pillBtnClass}>
                立即迁移
              </button>
            </div>
          )}

          {/* Provider 扁平分组列表 */}
          <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            {localProviders.length === 0 ? (
              <div className="px-4 py-8 text-center text-xs sm:text-sm text-gray-400 dark:text-white/40">
                暂未配置 OIDC Provider，点击下方按钮添加
              </div>
            ) : (
              localProviders.map((provider) => (
                <div
                  key={provider.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3.5"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-medium text-gray-900 dark:text-white">
                        {provider.name}
                      </span>
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 text-[11px] rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/65">
                        <span
                          className={`h-1.5 w-1.5 rounded-full ${
                            provider.enabled ? 'bg-emerald-500' : 'bg-gray-400 dark:bg-white/30'
                          }`}
                        />
                        {provider.enabled ? '已启用' : '已禁用'}
                      </span>
                    </div>
                    <p className="text-xs text-gray-500 dark:text-white/45 mt-1 truncate font-mono">
                      {provider.id} · {provider.issuer || '未配置 Issuer'}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0 self-end sm:self-auto">
                    <button
                      type="button"
                      onClick={() => setEditingProvider(provider)}
                      className={pillBtnClass}
                      title="编辑"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                      编辑
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteProvider(provider.id)}
                      className="px-3 py-1.5 text-xs font-medium rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-600 dark:text-rose-400 transition-colors inline-flex items-center gap-1"
                      title="删除"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      删除
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <button
            type="button"
            onClick={handleAddProvider}
            className="w-full py-2.5 rounded-full border border-dashed border-black/15 dark:border-white/15 hover:border-black/30 dark:hover:border-white/30 text-xs sm:text-sm font-medium text-gray-600 dark:text-white/65 hover:text-gray-900 dark:hover:text-white transition-colors flex items-center justify-center gap-1.5"
          >
            <Plus className="w-4 h-4" />
            添加新 Provider
          </button>
        </div>
      ) : (
        /* 单 Provider 模式 */
        <div className="space-y-4">
          {/* 常见提供商精简说明（可折叠，零彩框） */}
          <details className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] px-4 py-3 text-xs text-gray-600 dark:text-white/60">
            <summary className="cursor-pointer font-medium text-gray-800 dark:text-white/80 select-none">
              常见 OIDC 提供商 Issuer 参考（点击展开）
            </summary>
            <ul className="mt-2.5 space-y-1.5 pl-1 font-mono text-[11px] sm:text-xs">
              <li>Google: https://accounts.google.com</li>
              <li>Microsoft: https://login.microsoftonline.com/common/v2.0</li>
              <li>LinuxDo: https://connect.linux.do</li>
              <li>Keycloak: https://your-domain/realms/your-realm</li>
              <li className="font-sans text-gray-500 dark:text-white/45">
                填写 Issuer URL 后点击「自动发现」可自动填充各端点。
              </li>
            </ul>
          </details>

          {/* 开关分组 */}
          <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  启用 OIDC 登录
                </div>
                <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                  开启后，登录页面将显示 OIDC 登录按钮
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={localConfig.enabled}
                onClick={() => setLocalConfig({ ...localConfig, enabled: !localConfig.enabled })}
                className={appleSwitchClass(localConfig.enabled)}
              >
                <span className={appleSwitchKnobClass(localConfig.enabled)} />
              </button>
            </div>

            <div className="flex items-center justify-between gap-4 p-4">
              <div>
                <div className="text-sm font-medium text-gray-900 dark:text-white">
                  启用 OIDC 注册
                </div>
                <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                  允许通过 OIDC 登录时自动注册新用户
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={localConfig.enableRegistration}
                onClick={() =>
                  setLocalConfig({
                    ...localConfig,
                    enableRegistration: !localConfig.enableRegistration,
                  })
                }
                className={appleSwitchClass(localConfig.enableRegistration)}
              >
                <span className={appleSwitchKnobClass(localConfig.enableRegistration)} />
              </button>
            </div>
          </div>

          {/* 表单字段分组 */}
          <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] p-4 sm:p-5 space-y-4">
            <div>
              <label
                htmlFor="oidcIssuer"
                className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
              >
                OIDC Issuer URL（可选）
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="oidcIssuer"
                  type="text"
                  placeholder="https://accounts.google.com"
                  value={localConfig.issuer || ''}
                  onChange={(e) => setLocalConfig({ ...localConfig, issuer: e.target.value })}
                  className={`${inputClass} sm:flex-1`}
                />
                <button
                  type="button"
                  onClick={handleDiscover}
                  disabled={discovering || !localConfig.issuer}
                  className={pillBtnClass}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {discovering ? '发现中...' : '自动发现'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="authEndpoint"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  Authorization Endpoint *
                </label>
                <input
                  id="authEndpoint"
                  type="text"
                  placeholder="https://accounts.google.com/o/oauth2/v2/auth"
                  value={localConfig.authorizationEndpoint || ''}
                  onChange={(e) =>
                    setLocalConfig({ ...localConfig, authorizationEndpoint: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="tokenEndpoint"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  Token Endpoint *
                </label>
                <input
                  id="tokenEndpoint"
                  type="text"
                  placeholder="https://oauth2.googleapis.com/token"
                  value={localConfig.tokenEndpoint || ''}
                  onChange={(e) =>
                    setLocalConfig({ ...localConfig, tokenEndpoint: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="userinfoEndpoint"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  UserInfo Endpoint *
                </label>
                <input
                  id="userinfoEndpoint"
                  type="text"
                  placeholder="https://openidconnect.googleapis.com/v1/userinfo"
                  value={localConfig.userInfoEndpoint || ''}
                  onChange={(e) =>
                    setLocalConfig({ ...localConfig, userInfoEndpoint: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="redirectUri"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  Redirect URI（回调地址）
                </label>
                <div className="flex gap-2">
                  <input
                    id="redirectUri"
                    type="text"
                    readOnly
                    value={
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/api/auth/oidc/callback`
                        : ''
                    }
                    className={`${inputClass} flex-1 font-mono text-xs opacity-80`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        navigator.clipboard.writeText(
                          `${window.location.origin}/api/auth/oidc/callback`
                        );
                        setMessage({ type: 'success', text: '回调地址已复制' });
                        setTimeout(() => setMessage(null), 2000);
                      }
                    }}
                    className={pillBtnClass}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    复制
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="clientId"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  Client ID *
                </label>
                <input
                  id="clientId"
                  type="text"
                  placeholder="your-client-id"
                  value={localConfig.clientId || ''}
                  onChange={(e) => setLocalConfig({ ...localConfig, clientId: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="clientSecret"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  Client Secret *
                </label>
                <input
                  id="clientSecret"
                  type="password"
                  placeholder="••••••••••••"
                  value={localConfig.clientSecret || ''}
                  onChange={(e) =>
                    setLocalConfig({ ...localConfig, clientSecret: e.target.value })
                  }
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="buttonText"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  登录按钮文字
                </label>
                <input
                  id="buttonText"
                  type="text"
                  placeholder="留空自动识别提供商名称"
                  value={localConfig.buttonText || ''}
                  onChange={(e) => setLocalConfig({ ...localConfig, buttonText: e.target.value })}
                  className={inputClass}
                />
              </div>

              <div>
                <label
                  htmlFor="minTrustLevel"
                  className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5"
                >
                  最低信任等级（LinuxDo 专用）
                </label>
                <input
                  id="minTrustLevel"
                  type="number"
                  min="0"
                  placeholder="0"
                  value={localConfig.minTrustLevel || 0}
                  onChange={(e) =>
                    setLocalConfig({
                      ...localConfig,
                      minTrustLevel: parseInt(e.target.value) || 0,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>
          </div>
        </div>
      )}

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

      {/* 唯一主按钮 */}
      <div className="flex justify-end pt-2">
        <button
          type="button"
          onClick={handleSave}
          disabled={saving || !hasChanges}
          className="px-6 py-2 rounded-full text-sm font-semibold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center gap-2"
        >
          <Save className="w-4 h-4" />
          {saving ? '保存中...' : '保存配置'}
        </button>
      </div>

      {editingProvider &&
        createPortal(
          <ProviderEditModal
            provider={editingProvider}
            onSave={handleSaveProvider}
            onCancel={() => setEditingProvider(null)}
          />,
          document.body
        )}
    </div>
  );
}

function ProviderEditModal({
  provider,
  onSave,
  onCancel,
}: {
  provider: OIDCProvider;
  onSave: (provider: OIDCProvider) => void;
  onCancel: () => void;
}) {
  const [localProvider, setLocalProvider] = useState(provider);
  const [discovering, setDiscovering] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const handleDiscover = async () => {
    if (!localProvider.issuer) {
      setMessage({ type: 'error', text: '请先输入 Issuer URL' });
      return;
    }

    setDiscovering(true);
    setMessage(null);

    try {
      const response = await fetch('/api/admin/oidc-discover', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ issuerUrl: localProvider.issuer }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || '自动发现失败');
      }

      const data = await response.json();
      setLocalProvider({
        ...localProvider,
        authorizationEndpoint: data.authorization_endpoint || '',
        tokenEndpoint: data.token_endpoint || '',
        userInfoEndpoint: data.userinfo_endpoint || '',
        jwksUri: data.jwks_uri || '',
      });
      setMessage({ type: 'success', text: '自动发现成功' });
      setTimeout(() => setMessage(null), 3000);
    } catch (error) {
      setMessage({
        type: 'error',
        text: `自动发现失败: ${(error as Error).message}`,
      });
    } finally {
      setDiscovering(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-y-auto">
      <div className="flex items-end md:items-center justify-center min-h-screen p-0 md:p-4">
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-sm transition-opacity"
          onClick={onCancel}
        />

        <div className="relative bg-white dark:bg-[#111216] border border-black/[0.08] dark:border-white/[0.1] rounded-t-2xl md:rounded-2xl shadow-2xl w-full md:max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
          <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.07] shrink-0">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">
              {provider.name === '新 Provider' ? '添加 Provider' : '编辑 Provider'}
            </h3>
            <button
              type="button"
              onClick={onCancel}
              className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="overflow-y-auto flex-1 p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  Provider ID *
                </label>
                <input
                  type="text"
                  value={localProvider.id}
                  onChange={(e) => setLocalProvider({ ...localProvider, id: e.target.value })}
                  className={inputClass}
                  placeholder="google, github, linuxdo..."
                />
                <p className="mt-1 text-[11px] text-gray-400 dark:text-white/40">
                  已知品牌固定 ID：google / github / microsoft / facebook / wechat / apple / linuxdo
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  显示名称 *
                </label>
                <input
                  type="text"
                  value={localProvider.name}
                  onChange={(e) => setLocalProvider({ ...localProvider, name: e.target.value })}
                  className={inputClass}
                  placeholder="Google"
                />
              </div>
            </div>

            {/* 开关分组 */}
            <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] divide-y divide-black/[0.06] dark:divide-white/[0.06]">
              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    启用此 Provider
                  </div>
                  <p className="text-xs text-gray-500 dark:text-white/45">
                    开启后，登录页面将显示此登录入口
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={localProvider.enabled}
                  onClick={() =>
                    setLocalProvider({ ...localProvider, enabled: !localProvider.enabled })
                  }
                  className={appleSwitchClass(localProvider.enabled)}
                >
                  <span className={appleSwitchKnobClass(localProvider.enabled)} />
                </button>
              </div>

              <div className="flex items-center justify-between gap-4 px-4 py-3">
                <div>
                  <div className="text-sm font-medium text-gray-900 dark:text-white">
                    允许自动注册
                  </div>
                  <p className="text-xs text-gray-500 dark:text-white/45">
                    允许通过此 Provider 首次登录时自动创建账号
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={localProvider.enableRegistration}
                  onClick={() =>
                    setLocalProvider({
                      ...localProvider,
                      enableRegistration: !localProvider.enableRegistration,
                    })
                  }
                  className={appleSwitchClass(localProvider.enableRegistration)}
                >
                  <span className={appleSwitchKnobClass(localProvider.enableRegistration)} />
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                Issuer URL（可选）
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  value={localProvider.issuer}
                  onChange={(e) => setLocalProvider({ ...localProvider, issuer: e.target.value })}
                  className={`${inputClass} sm:flex-1`}
                  placeholder="https://accounts.google.com"
                />
                <button
                  type="button"
                  onClick={handleDiscover}
                  disabled={discovering || !localProvider.issuer}
                  className={pillBtnClass}
                >
                  <Globe className="w-3.5 h-3.5" />
                  {discovering ? '发现中...' : '自动发现'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  Authorization Endpoint *
                </label>
                <input
                  type="text"
                  value={localProvider.authorizationEndpoint}
                  onChange={(e) =>
                    setLocalProvider({ ...localProvider, authorizationEndpoint: e.target.value })
                  }
                  className={inputClass}
                  placeholder="https://accounts.google.com/o/oauth2/v2/auth"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  Token Endpoint *
                </label>
                <input
                  type="text"
                  value={localProvider.tokenEndpoint}
                  onChange={(e) =>
                    setLocalProvider({ ...localProvider, tokenEndpoint: e.target.value })
                  }
                  className={inputClass}
                  placeholder="https://oauth2.googleapis.com/token"
                />
              </div>

              {localProvider.id.toLowerCase() !== 'apple' ? (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                    UserInfo Endpoint *
                  </label>
                  <input
                    type="text"
                    value={localProvider.userInfoEndpoint}
                    onChange={(e) =>
                      setLocalProvider({ ...localProvider, userInfoEndpoint: e.target.value })
                    }
                    className={inputClass}
                    placeholder="https://openidconnect.googleapis.com/v1/userinfo"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                    JWKS URI *
                  </label>
                  <input
                    type="text"
                    value={localProvider.jwksUri || ''}
                    onChange={(e) =>
                      setLocalProvider({ ...localProvider, jwksUri: e.target.value })
                    }
                    className={inputClass}
                    placeholder="https://appleid.apple.com/auth/keys"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  Redirect URI（回调地址）
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={
                      typeof window !== 'undefined'
                        ? `${window.location.origin}/api/auth/oidc/callback`
                        : ''
                    }
                    className={`${inputClass} flex-1 font-mono text-xs opacity-80`}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== 'undefined') {
                        navigator.clipboard.writeText(
                          `${window.location.origin}/api/auth/oidc/callback`
                        );
                        setMessage({ type: 'success', text: '已复制到剪贴板' });
                        setTimeout(() => setMessage(null), 2000);
                      }
                    }}
                    className={pillBtnClass}
                  >
                    <Copy className="w-3.5 h-3.5" />
                    复制
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  Client ID *
                </label>
                <input
                  type="text"
                  value={localProvider.clientId}
                  onChange={(e) =>
                    setLocalProvider({ ...localProvider, clientId: e.target.value })
                  }
                  className={inputClass}
                  placeholder="your-client-id"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  Client Secret *
                </label>
                <input
                  type="password"
                  value={localProvider.clientSecret}
                  onChange={(e) =>
                    setLocalProvider({ ...localProvider, clientSecret: e.target.value })
                  }
                  className={inputClass}
                  placeholder="••••••••••••"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  登录按钮文字
                </label>
                <input
                  type="text"
                  value={localProvider.buttonText}
                  onChange={(e) =>
                    setLocalProvider({ ...localProvider, buttonText: e.target.value })
                  }
                  className={inputClass}
                  placeholder="留空自动识别"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                  最低信任等级（LinuxDo 专用）
                </label>
                <input
                  type="number"
                  min="0"
                  value={localProvider.minTrustLevel}
                  onChange={(e) =>
                    setLocalProvider({
                      ...localProvider,
                      minTrustLevel: parseInt(e.target.value) || 0,
                    })
                  }
                  className={inputClass}
                  placeholder="0"
                />
              </div>
            </div>

            {message && (
              <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/[0.06] dark:border-white/[0.08] text-xs text-gray-800 dark:text-white/85">
                <span
                  className={`h-1.5 w-1.5 rounded-full shrink-0 ${
                    message.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'
                  }`}
                />
                <span>{message.text}</span>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 px-5 py-4 border-t border-black/[0.06] dark:border-white/[0.07] shrink-0">
            <button type="button" onClick={onCancel} className={pillBtnClass}>
              取消
            </button>
            <button
              type="button"
              onClick={() => onSave(localProvider)}
              className="px-5 py-1.5 rounded-full text-xs font-semibold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 transition-colors inline-flex items-center gap-1.5"
            >
              <Save className="w-3.5 h-3.5" />
              保存
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
