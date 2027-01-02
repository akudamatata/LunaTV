/* eslint-disable no-console, @typescript-eslint/no-explicit-any */
'use client';

import { Plus, Trash2, Copy, Check, RefreshCw, X, Ban, CheckCircle } from 'lucide-react';
import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';

interface InviteCode {
  code: string;
  createdBy: string;
  createdAt: string;
  maxUses: number;
  currentUses: number;
  remainingUses: number;
  expiresAt: string;
  expired: boolean;
  disabled: boolean;
  status: 'active' | 'used_up' | 'expired' | 'disabled';
  users: string[];
}

const pillBtnClass =
  'px-3.5 py-1.5 text-xs font-medium rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/80 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap';

const primaryBtnClass =
  'px-4 py-1.5 text-xs font-semibold rounded-full bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap';

const inputClass =
  'w-full px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors tabular-nums';

export default function InviteCodeManager() {
  const [codes, setCodes] = useState<InviteCode[]>([]);
  const [loading, setLoading] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [maxUses, setMaxUses] = useState(10);
  const [expiresIn, setExpiresIn] = useState(7);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const fetchCodes = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/invites');
      const data = await res.json();
      if (data.ok) {
        setCodes(data.codes);
      }
    } catch (error) {
      console.error('加载邀请码失败:', error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCodes();
  }, []);

  const handleCreate = async () => {
    try {
      setLoading(true);
      const res = await fetch('/api/admin/invites', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          maxUses,
          expiresIn: expiresIn * 86400,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        setShowCreateModal(false);
        await fetchCodes();
        try {
          await navigator.clipboard.writeText(data.code);
          setCopiedCode(data.code);
          setTimeout(() => setCopiedCode(null), 2000);
        } catch {
          // ignore clipboard denial
        }
      } else {
        alert(data.error || '生成邀请码失败');
      }
    } catch (error) {
      console.error('生成邀请码失败:', error);
      alert('生成邀请码失败');
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (code: string) => {
    if (!confirm(`确定要删除邀请码 ${code} 吗？`)) {
      return;
    }

    try {
      setLoading(true);
      const res = await fetch(`/api/admin/invites?code=${code}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.ok) {
        await fetchCodes();
      } else {
        alert(data.error || '删除邀请码失败');
      }
    } catch (error) {
      console.error('删除邀请码失败:', error);
      alert('删除邀请码失败');
    } finally {
      setLoading(false);
    }
  };

  const handleToggle = async (code: string, disabled: boolean) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/admin/invites?code=${code}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ disabled }),
      });
      const data = await res.json();
      if (data.ok) {
        await fetchCodes();
      } else {
        alert(data.error || '操作失败');
      }
    } catch (error) {
      console.error('切换邀请码状态失败:', error);
      alert('操作失败');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode(null), 2000);
    } catch (error) {
      console.error('复制失败:', error);
    }
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const renderStatusPill = (status: InviteCode['status']) => {
    const map = {
      active: { dot: 'bg-emerald-500', label: '可用' },
      used_up: { dot: 'bg-amber-500', label: '已用完' },
      expired: { dot: 'bg-rose-500', label: '已过期' },
      disabled: { dot: 'bg-gray-400 dark:bg-white/30', label: '已禁用' },
    }[status];

    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 text-xs rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-700 dark:text-white/75 whitespace-nowrap">
        <span className={`h-1.5 w-1.5 rounded-full ${map.dot}`} />
        {map.label}
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* 单行轻量工具栏（无重复大标题） */}
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs px-2.5 py-1 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/60 tabular-nums">
          共 {codes.length} 个邀请码
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchCodes}
            disabled={loading}
            className={pillBtnClass}
            title="刷新"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
            刷新
          </button>
          <button
            type="button"
            onClick={() => setShowCreateModal(true)}
            className={primaryBtnClass}
          >
            <Plus size={14} />
            生成邀请码
          </button>
        </div>
      </div>

      {/* 扁平玻璃表格容器 */}
      <div className="rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-black/[0.06] dark:border-white/[0.07] bg-black/[0.02] dark:bg-white/[0.02]">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  邀请码
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  创建者
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  使用进度
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  创建时间
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  过期时间
                </th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  状态
                </th>
                <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 dark:text-white/50 whitespace-nowrap">
                  操作
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/[0.05] dark:divide-white/[0.06]">
              {codes.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-4 py-10 text-center text-xs sm:text-sm text-gray-400 dark:text-white/40"
                  >
                    暂无邀请码，点击右上角「生成邀请码」创建
                  </td>
                </tr>
              ) : (
                codes.map((code) => (
                  <tr
                    key={code.code}
                    className="hover:bg-black/[0.02] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <code className="px-2 py-0.5 rounded-lg bg-black/[0.04] dark:bg-white/[0.06] font-mono text-xs text-gray-900 dark:text-white">
                          {code.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => handleCopy(code.code)}
                          className="p-1 rounded-full text-gray-400 hover:text-gray-900 dark:text-white/45 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
                          title="复制"
                        >
                          {copiedCode === code.code ? (
                            <Check size={14} className="text-emerald-500" />
                          ) : (
                            <Copy size={14} />
                          )}
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700 dark:text-white/75 whitespace-nowrap">
                      {code.createdBy}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-gray-700 dark:text-white/75 tabular-nums">
                          {code.currentUses} / {code.maxUses}
                        </span>
                        <div className="w-16 h-1.5 bg-black/[0.08] dark:bg-white/[0.08] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-sky-500 transition-all"
                            style={{
                              width: `${Math.min(100, (code.currentUses / code.maxUses) * 100)}%`,
                            }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-white/50 whitespace-nowrap tabular-nums">
                      {formatDate(code.createdAt)}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-500 dark:text-white/50 whitespace-nowrap tabular-nums">
                      {formatDate(code.expiresAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {renderStatusPill(code.status)}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="flex items-center justify-end gap-1.5">
                        {code.status !== 'expired' && code.status !== 'used_up' && (
                          <button
                            type="button"
                            onClick={() => handleToggle(code.code, !code.disabled)}
                            disabled={loading}
                            className="p-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-gray-700 dark:text-white/80 disabled:opacity-40 transition-colors"
                            title={code.disabled ? '启用' : '禁用'}
                          >
                            {code.disabled ? <CheckCircle size={14} /> : <Ban size={14} />}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleDelete(code.code)}
                          disabled={loading}
                          className="p-1.5 rounded-full bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-600 dark:text-rose-400 disabled:opacity-40 transition-colors"
                          title="删除"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 生成邀请码模态框 */}
      {showCreateModal &&
        createPortal(
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4"
            onClick={() => setShowCreateModal(false)}
          >
            <div
              className="bg-white dark:bg-[#111216] border border-black/[0.08] dark:border-white/[0.1] rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between px-5 py-4 border-b border-black/[0.06] dark:border-white/[0.07]">
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                  生成新邀请码
                </h3>
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="w-8 h-8 rounded-full flex items-center justify-center text-gray-500 hover:text-gray-900 dark:text-white/50 dark:hover:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.08] transition-colors"
                >
                  <X size={16} />
                </button>
              </div>

              <div className="p-5 space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                    最大使用次数
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="1000"
                    value={maxUses}
                    onChange={(e) => setMaxUses(Number(e.target.value))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-400 dark:text-white/40">
                    每个邀请码可被使用的次数（1–1000）
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-white/60 mb-1.5">
                    有效期（天）
                  </label>
                  <input
                    type="number"
                    min="1"
                    max="365"
                    value={expiresIn}
                    onChange={(e) => setExpiresIn(Number(e.target.value))}
                    className={inputClass}
                  />
                  <p className="mt-1 text-xs text-gray-400 dark:text-white/40">
                    邀请码的有效期限（1–365 天）
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 px-5 py-4 border-t border-black/[0.06] dark:border-white/[0.07]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  disabled={loading}
                  className={pillBtnClass}
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleCreate}
                  disabled={loading}
                  className={primaryBtnClass}
                >
                  {loading ? '生成中...' : '生成邀请码'}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
