/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { AlertCircle, AlertTriangle, CheckCircle2, Download, FileCheck, Lock, Upload } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

interface DataMigrationProps {
  onRefreshConfig?: () => Promise<void>;
}

interface AlertModalProps {
  isOpen: boolean;
  onClose: () => void;
  type: 'success' | 'error' | 'warning';
  title: string;
  message?: string;
  html?: string;
  confirmText?: string;
  onConfirm?: () => void;
  showConfirm?: boolean;
  timer?: number;
}

const AlertModal = ({
  isOpen,
  onClose,
  type,
  title,
  message,
  html,
  confirmText = '确定',
  onConfirm,
  showConfirm = false,
  timer,
}: AlertModalProps) => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsVisible(true);
      if (timer) {
        const id = setTimeout(() => {
          onClose();
        }, timer);
        return () => clearTimeout(id);
      }
    } else {
      setIsVisible(false);
    }
  }, [isOpen, timer, onClose]);

  if (!isOpen) return null;

  const getIcon = () => {
    switch (type) {
      case 'success':
        return (
          <div className="w-11 h-11 rounded-full bg-emerald-500/10 flex items-center justify-center">
            <CheckCircle2 className="w-6 h-6 text-emerald-500" />
          </div>
        );
      case 'error':
        return (
          <div className="w-11 h-11 rounded-full bg-rose-500/10 flex items-center justify-center">
            <AlertCircle className="w-6 h-6 text-rose-500" />
          </div>
        );
      case 'warning':
        return (
          <div className="w-11 h-11 rounded-full bg-amber-500/10 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6 text-amber-500" />
          </div>
        );
      default:
        return null;
    }
  };

  return createPortal(
    <div
      className={`fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4 transition-opacity duration-200 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
      onClick={onClose}
    >
      <div
        className={`bg-white dark:bg-[#111216] rounded-2xl shadow-2xl max-w-md w-full border border-black/[0.08] dark:border-white/[0.1] transition-all duration-200 ${
          isVisible ? 'scale-100' : 'scale-95'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-6 text-center">
          <div className="flex justify-center mb-4">{getIcon()}</div>

          <h3 className="text-base font-semibold text-gray-900 dark:text-white mb-2">
            {title}
          </h3>

          {message && (
            <p className="text-sm text-gray-600 dark:text-white/60 mb-5 leading-relaxed">
              {message}
            </p>
          )}

          {html && (
            <div
              className="text-left text-sm text-gray-600 dark:text-white/70 mb-5 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.07] p-3.5"
              dangerouslySetInnerHTML={{ __html: html }}
            />
          )}

          <div className="flex justify-center gap-2.5">
            {showConfirm && onConfirm ? (
              <>
                <button
                  onClick={onClose}
                  className="px-4 py-2 text-sm font-medium rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/80 transition-colors"
                >
                  取消
                </button>
                <button
                  onClick={() => {
                    onConfirm();
                    onClose();
                  }}
                  className="px-5 py-2 text-sm font-semibold rounded-full bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 transition-colors"
                >
                  {confirmText}
                </button>
              </>
            ) : (
              <button
                onClick={onClose}
                className="px-5 py-2 text-sm font-semibold rounded-full bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 transition-colors"
              >
                确定
              </button>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};

const BACKUP_ITEMS = ['管理配置', '用户数据', '播放记录', '收藏夹'];

const DataMigration = ({ onRefreshConfig }: DataMigrationProps) => {
  const [exportPassword, setExportPassword] = useState('');
  const [importPassword, setImportPassword] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [alertModal, setAlertModal] = useState<{
    isOpen: boolean;
    type: 'success' | 'error' | 'warning';
    title: string;
    message?: string;
    html?: string;
    confirmText?: string;
    onConfirm?: () => void;
    showConfirm?: boolean;
    timer?: number;
  }>({
    isOpen: false,
    type: 'success',
    title: '',
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showAlert = (config: Omit<typeof alertModal, 'isOpen'>) => {
    setAlertModal({ ...config, isOpen: true });
  };

  const hideAlert = () => {
    setAlertModal((prev) => ({ ...prev, isOpen: false }));
  };

  // 导出数据
  const handleExport = async () => {
    if (!exportPassword.trim()) {
      showAlert({
        type: 'error',
        title: '错误',
        message: '请输入加密密码',
      });
      return;
    }

    try {
      setIsExporting(true);

      const response = await fetch('/api/admin/data_migration/export', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          password: exportPassword,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || `导出失败: ${response.status}`);
      }

      const contentDisposition = response.headers.get('content-disposition');
      const filenameMatch = contentDisposition?.match(/filename="(.+)"/);
      const filename = filenameMatch?.[1] || 'moontv-backup.dat';

      const blob = await response.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.style.display = 'none';
      a.style.position = 'fixed';
      a.style.top = '0';
      a.style.left = '0';
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      document.body.removeChild(a);

      showAlert({
        type: 'success',
        title: '导出成功',
        message: '数据已成功导出，请妥善保管备份文件和密码',
        timer: 3000,
      });

      setExportPassword('');
    } catch (error) {
      showAlert({
        type: 'error',
        title: '导出失败',
        message: error instanceof Error ? error.message : '导出过程中发生错误',
      });
    } finally {
      setIsExporting(false);
    }
  };

  // 文件选择处理
  const handleFileSelect = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setSelectedFile(file);
    }
  };

  // 导入数据
  const handleImport = async () => {
    if (!selectedFile) {
      showAlert({
        type: 'error',
        title: '错误',
        message: '请选择备份文件',
      });
      return;
    }

    if (!importPassword.trim()) {
      showAlert({
        type: 'error',
        title: '错误',
        message: '请输入解密密码',
      });
      return;
    }

    try {
      setIsImporting(true);

      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('password', importPassword);

      const response = await fetch('/api/admin/data_migration/import', {
        method: 'POST',
        body: formData,
      });

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.error || `导入失败: ${response.status}`);
      }

      showAlert({
        type: 'success',
        title: '导入成功',
        html: `
          <div class="space-y-1.5 text-left text-xs">
            <p class="font-medium text-gray-900 dark:text-white">导入完成</p>
            <p>导入的用户数量：${result.importedUsers}</p>
            <p>备份时间：${new Date(result.timestamp).toLocaleString('zh-CN')}</p>
            <p>服务器版本：${result.serverVersion || '未知版本'}</p>
            <p class="pt-1 text-amber-600 dark:text-amber-400">请刷新页面以查看最新数据。</p>
          </div>
        `,
        confirmText: '刷新页面',
        showConfirm: true,
        onConfirm: async () => {
          setSelectedFile(null);
          setImportPassword('');
          if (fileInputRef.current) {
            fileInputRef.current.value = '';
          }

          if (onRefreshConfig) {
            await onRefreshConfig();
          }

          window.location.reload();
        },
      });
    } catch (error) {
      showAlert({
        type: 'error',
        title: '导入失败',
        message: error instanceof Error ? error.message : '导入过程中发生错误',
      });
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <>
      <div className="space-y-5">
        {/* 顶部中性玻璃提示条 */}
        <div className="flex items-center gap-2.5 px-4 py-3 rounded-xl bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07]">
          <span className="h-1.5 w-1.5 rounded-full bg-amber-500 shrink-0" />
          <p className="text-xs sm:text-sm text-gray-600 dark:text-white/65">
            数据迁移操作请谨慎，执行导入前建议先导出一份最新加密备份。
          </p>
        </div>

        {/* 双栏扁平玻璃卡片 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* 数据导出 */}
          <div className="rounded-xl p-5 bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] flex flex-col">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center shrink-0">
                <Download className="w-4 h-4 text-sky-500 dark:text-sky-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  数据导出
                </h3>
                <p className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                  创建加密备份文件（.dat）
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-white/65 mb-2">
                    <Lock className="w-3.5 h-3.5 text-gray-400 dark:text-white/40" />
                    加密密码
                  </label>
                  <input
                    type="password"
                    value={exportPassword}
                    onChange={(e) => setExportPassword(e.target.value)}
                    placeholder="设置强密码保护备份文件"
                    className="w-full px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors"
                    disabled={isExporting}
                  />
                  <p className="text-xs text-gray-400 dark:text-white/40 mt-1.5">
                    导入恢复时需要使用相同密码
                  </p>
                </div>

                <div>
                  <p className="text-xs font-medium text-gray-500 dark:text-white/50 mb-2">
                    备份包含内容
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {BACKUP_ITEMS.map((item) => (
                      <span
                        key={item}
                        className="px-2.5 py-1 rounded-full text-xs bg-black/[0.04] dark:bg-white/[0.06] text-gray-600 dark:text-white/65 border border-black/[0.05] dark:border-white/[0.06]"
                      >
                        {item}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={handleExport}
                disabled={isExporting || !exportPassword.trim()}
                className="w-full px-5 py-2.5 rounded-full text-sm font-semibold bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {isExporting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    导出中...
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    导出数据
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 数据导入 */}
          <div className="rounded-xl p-5 bg-black/[0.02] dark:bg-white/[0.025] border border-black/[0.06] dark:border-white/[0.07] flex flex-col">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-9 h-9 rounded-xl bg-black/[0.04] dark:bg-white/[0.06] flex items-center justify-center shrink-0">
                <Upload className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-900 dark:text-white">
                  数据导入
                </h3>
                <p className="text-xs text-rose-600 dark:text-rose-400 mt-0.5">
                  导入将覆盖当前全部数据
                </p>
              </div>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-6">
              <div className="space-y-4">
                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-white/65 mb-2">
                    <FileCheck className="w-3.5 h-3.5 text-gray-400 dark:text-white/40" />
                    备份文件
                    {selectedFile && (
                      <span className="ml-auto text-xs text-emerald-600 dark:text-emerald-400 font-normal truncate max-w-[60%]">
                        {selectedFile.name} ({(selectedFile.size / 1024).toFixed(1)} KB)
                      </span>
                    )}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".dat"
                    onChange={handleFileSelect}
                    className="w-full px-3 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-xs text-gray-700 dark:text-white/75 focus:outline-none focus:border-sky-400/70 file:mr-3 file:py-1 file:px-3 file:rounded-full file:border file:border-black/[0.06] dark:file:border-white/[0.08] file:text-xs file:font-medium file:bg-black/[0.05] dark:file:bg-white/[0.08] file:text-gray-700 dark:file:text-white/80 hover:file:bg-black/[0.09] dark:hover:file:bg-white/[0.14] file:cursor-pointer transition-colors"
                    disabled={isImporting}
                  />
                </div>

                <div>
                  <label className="flex items-center gap-1.5 text-xs font-medium text-gray-600 dark:text-white/65 mb-2">
                    <Lock className="w-3.5 h-3.5 text-gray-400 dark:text-white/40" />
                    解密密码
                  </label>
                  <input
                    type="password"
                    value={importPassword}
                    onChange={(e) => setImportPassword(e.target.value)}
                    placeholder="输入导出时的加密密码"
                    className="w-full px-3.5 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-sm text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/35 focus:outline-none focus:border-sky-400/70 transition-colors"
                    disabled={isImporting}
                  />
                </div>
              </div>

              <button
                onClick={handleImport}
                disabled={isImporting || !selectedFile || !importPassword.trim()}
                className="w-full px-5 py-2.5 rounded-full text-sm font-medium bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 text-rose-600 dark:text-rose-400 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
              >
                {isImporting ? (
                  <>
                    <span className="w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                    导入中...
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    导入数据
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      <AlertModal
        isOpen={alertModal.isOpen}
        onClose={hideAlert}
        type={alertModal.type}
        title={alertModal.title}
        message={alertModal.message}
        html={alertModal.html}
        confirmText={alertModal.confirmText}
        onConfirm={alertModal.onConfirm}
        showConfirm={alertModal.showConfirm}
        timer={alertModal.timer}
      />
    </>
  );
};

export default DataMigration;
