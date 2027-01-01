/* eslint-disable @typescript-eslint/no-explicit-any */

'use client';

import { AlertCircle, CheckCircle, Code, Info } from 'lucide-react';
import { useEffect, useState } from 'react';

import { AdminConfig } from '@/lib/admin.types';

interface CustomAdFilterConfigProps {
  config: AdminConfig | null;
  refreshConfig: () => Promise<void>;
}

const CustomAdFilterConfig = ({ config, refreshConfig }: CustomAdFilterConfigProps) => {
  const [isLoading, setIsLoading] = useState(false);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [filterSettings, setFilterSettings] = useState({
    customAdFilterCode: '',
    customAdFilterVersion: 1,
  });

  // 从config加载设置
  useEffect(() => {
    if (config?.SiteConfig) {
      setFilterSettings({
        customAdFilterCode: config.SiteConfig.CustomAdFilterCode || '',
        customAdFilterVersion: config.SiteConfig.CustomAdFilterVersion || 1,
      });
    }
  }, [config]);

  // 显示消息
  const showMessage = (type: 'success' | 'error', text: string) => {
    setMessage({ type, text });
    setTimeout(() => setMessage(null), 3000);
  };

  // 保存配置
  const handleSave = async () => {
    setIsLoading(true);
    try {
      if (!config) {
        throw new Error('配置未加载');
      }

      // 合并完整的 AdminConfig（参考 MoonTVPlus）
      const updatedConfig = {
        ...config,
        SiteConfig: {
          ...config.SiteConfig,
          CustomAdFilterCode: filterSettings.customAdFilterCode,
          CustomAdFilterVersion: filterSettings.customAdFilterVersion,
        }
      };

      const response = await fetch('/api/admin/config', {
        method: 'POST',  // 改为 POST
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedConfig)  // 发送完整配置
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || '保存失败');
      }

      showMessage('success', '自定义去广告配置已保存');
      await refreshConfig();
    } catch (error: any) {
      showMessage('error', error.message || '保存失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 重置输入框（不保存）
  const handleReset = () => {
    setFilterSettings({
      customAdFilterCode: '',
      customAdFilterVersion: 1,
    });
  };

  // 恢复默认并保存到数据库
  const handleRestoreDefault = async () => {
    setIsLoading(true);
    try {
      if (!config) {
        throw new Error('配置未加载');
      }

      // 合并完整的 AdminConfig，重置自定义去广告配置
      const updatedConfig = {
        ...config,
        SiteConfig: {
          ...config.SiteConfig,
          CustomAdFilterCode: '',
          CustomAdFilterVersion: 1,
        }
      };

      const response = await fetch('/api/admin/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(updatedConfig)
      });

      if (!response.ok) {
        const error = await response.json().catch(() => ({}));
        throw new Error(error.error || '恢复默认失败');
      }

      setFilterSettings({
        customAdFilterCode: '',
        customAdFilterVersion: 1,
      });

      showMessage('success', '已恢复为默认配置');
      await refreshConfig();
    } catch (error: any) {
      showMessage('error', error.message || '恢复默认失败');
    } finally {
      setIsLoading(false);
    }
  };

  // 默认示例代码
  const defaultExample = `// 自定义去广告函数
// 参数: type (播放源key), m3u8Content (m3u8文件内容)
// 返回: 过滤后的m3u8内容

function filterAdsFromM3U8(type, m3u8Content) {
  if (!m3u8Content) return '';

  // 广告关键字列表
  const adKeywords = [
    'sponsor',
    '/ad/',
    '/ads/',
    'advert',
    'advertisement',
    '/adjump',
    'redtraffic'
  ];

  // 按行分割M3U8内容
  const lines = m3u8Content.split('\\n');
  const filteredLines = [];

  let i = 0;
  while (i < lines.length) {
    const line = lines[i];

    // 跳过 #EXT-X-DISCONTINUITY 标识
    if (line.includes('#EXT-X-DISCONTINUITY')) {
      i++;
      continue;
    }

    // 如果是 EXTINF 行，检查下一行 URL 是否包含广告关键字
    if (line.includes('#EXTINF:')) {
      // 检查下一行 URL 是否包含广告关键字
      if (i + 1 < lines.length) {
        const nextLine = lines[i + 1];
        const containsAdKeyword = adKeywords.some(keyword =>
          nextLine.toLowerCase().includes(keyword.toLowerCase())
        );

        if (containsAdKeyword) {
          // 跳过 EXTINF 行和 URL 行
          i += 2;
          continue;
        }
      }
    }

    // 保留当前行
    filteredLines.push(line);
    i++;
  }

  return filteredLines.join('\\n');
}`;

  return (
    <div className='space-y-5'>
      {/* 标题和说明 */}
      <div className='flex items-start gap-2.5'>
        <Code className='w-4 h-4 text-sky-400 shrink-0 mt-1' />
        <div className='flex-1'>
          <h3 className='text-sm font-semibold text-gray-900 dark:text-white'>
            自定义去广告代码
          </h3>
          <p className='text-xs text-gray-500 dark:text-white/45 mt-0.5'>
            编写自定义 JavaScript 代码来实现更强力的去广告功能
          </p>
        </div>
      </div>

      {/* 信息提示（中性暗色玻璃） */}
      <div className='rounded-xl p-4 bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07]'>
        <div className='flex items-start gap-2.5'>
          <Info className='w-4 h-4 text-sky-400 shrink-0 mt-0.5' />
          <div className='text-xs text-gray-600 dark:text-white/65 space-y-1.5'>
            <p className='font-medium text-gray-900 dark:text-white/90'>使用说明</p>
            <ul className='space-y-1 list-disc list-inside'>
              <li>函数名必须为 <code className='px-1.5 py-0.5 bg-black/[0.06] dark:bg-white/[0.08] text-gray-900 dark:text-white/90 rounded font-mono'>filterAdsFromM3U8</code></li>
              <li>接收两个参数：<code className='px-1.5 py-0.5 bg-black/[0.06] dark:bg-white/[0.08] text-gray-900 dark:text-white/90 rounded font-mono'>type</code>（播放源 key）和 <code className='px-1.5 py-0.5 bg-black/[0.06] dark:bg-white/[0.08] text-gray-900 dark:text-white/90 rounded font-mono'>m3u8Content</code>（m3u8 内容）</li>
              <li>必须返回过滤后的 m3u8 内容字符串；执行失败时自动降级为默认规则</li>
              <li>修改代码后建议递增版本号以刷新浏览器缓存</li>
            </ul>
          </div>
        </div>
      </div>

      {/* 版本号 */}
      <div>
        <label className='block text-xs font-medium text-gray-600 dark:text-white/65 mb-1.5'>
          代码版本号
        </label>
        <input
          type='number'
          min='1'
          value={filterSettings.customAdFilterVersion}
          onChange={(e) => setFilterSettings({
            ...filterSettings,
            customAdFilterVersion: parseInt(e.target.value) || 1
          })}
          className='w-32 px-3 py-2 text-sm border border-black/[0.08] dark:border-white/[0.1] rounded-xl bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white focus:outline-none focus:border-sky-400/70 tabular-nums'
          placeholder='1'
        />
        <p className='text-[11px] text-gray-400 dark:text-white/40 mt-1'>
          每次修改代码后建议递增版本号
        </p>
      </div>

      {/* 代码编辑器 */}
      <div>
        <div className='flex items-center justify-between mb-1.5'>
          <label className='block text-xs font-medium text-gray-600 dark:text-white/65'>
            自定义代码
          </label>
          <button
            type='button'
            onClick={() => setFilterSettings({ ...filterSettings, customAdFilterCode: defaultExample })}
            className='text-xs font-medium text-sky-500 dark:text-sky-400 hover:text-sky-400 dark:hover:text-sky-300 transition-colors'
          >
            载入示例代码
          </button>
        </div>
        <textarea
          value={filterSettings.customAdFilterCode}
          onChange={(e) => setFilterSettings({ ...filterSettings, customAdFilterCode: e.target.value })}
          className='w-full h-96 px-4 py-3 border border-black/[0.08] dark:border-white/[0.1] rounded-xl bg-white dark:bg-white/[0.03] text-gray-900 dark:text-white/90 font-mono text-xs leading-relaxed focus:outline-none focus:border-sky-400/70 resize-none'
          placeholder={defaultExample}
        />
        <p className='text-[11px] text-gray-400 dark:text-white/40 mt-1'>
          支持纯 JavaScript 代码，不支持 TypeScript 类型注解
        </p>
      </div>

      {/* 消息提示 */}
      {message && (
        <div className={`flex items-center gap-2 px-4 py-3 rounded-xl text-xs border ${
          message.type === 'success'
            ? 'bg-emerald-500/10 text-emerald-500 dark:text-emerald-400 border-emerald-500/20'
            : 'bg-rose-500/10 text-rose-500 dark:text-rose-400 border-rose-500/20'
        }`}>
          {message.type === 'success' ? (
            <CheckCircle className='w-4 h-4 shrink-0' />
          ) : (
            <AlertCircle className='w-4 h-4 shrink-0' />
          )}
          <span>{message.text}</span>
        </div>
      )}

      {/* 操作按钮 */}
      <div className='flex flex-wrap items-center gap-2.5 pt-3 border-t border-black/[0.06] dark:border-white/[0.08]'>
        <button
          type='button'
          onClick={handleSave}
          disabled={isLoading}
          className='px-5 py-2 rounded-full bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 text-xs font-semibold transition-colors disabled:opacity-50'
        >
          {isLoading ? '保存中...' : '保存配置'}
        </button>
        <button
          type='button'
          onClick={handleReset}
          disabled={isLoading}
          className='px-4 py-2 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] text-gray-700 dark:text-white/80 text-xs font-medium transition-colors disabled:opacity-50'
        >
          重置
        </button>
        <button
          type='button'
          onClick={handleRestoreDefault}
          disabled={isLoading}
          className='px-4 py-2 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-500 dark:text-rose-400 text-xs font-medium transition-colors disabled:opacity-50'
        >
          {isLoading ? '恢复中...' : '恢复默认'}
        </button>
      </div>
    </div>
  );
};

export default CustomAdFilterConfig;
