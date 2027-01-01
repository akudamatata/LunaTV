/* eslint-disable @typescript-eslint/no-explicit-any, no-console */
'use client';

import { type ChangeEventHandler, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bookmark,
  ChevronRight,
  Clock,
  Crosshair,
  Download,
  FastForward,
  Film,
  GripHorizontal,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
  X,
} from 'lucide-react';

import {
  deleteSkipConfig,
  EpisodeSkipConfig,
  getSkipConfig,
  getVideoSkipConfigKey,
  saveSkipConfig,
  SkipSegment,
} from '@/lib/db.client';


// 跳过预设（片头片尾模板）
interface SkipPreset {
  id: string;
  name: string;
  openingEnd: number;   // 片头结束时间（秒），0 表示不跳片头
  endingStart: number;  // 片尾提前时间（秒，剩余模式），0 表示不跳片尾
}

const SKIP_PRESETS_KEY = 'moontv_skip_presets';
const MAX_PRESET_COUNT = 20;

function sanitizePresetList(input: unknown[]): SkipPreset[] {
  return input
    .map((item): SkipPreset | null => {
      if (!item || typeof item !== 'object') return null;
      const p = item as Record<string, unknown>;
      const name = typeof p.name === 'string' ? p.name.trim().slice(0, 30) : '';
      if (!name) return null;
      const openingEnd = Math.max(0, Number(p.openingEnd) || 0);
      const endingStart = Math.max(0, Number(p.endingStart) || 0);
      // 至少要有一个有效值
      if (openingEnd <= 0 && endingStart <= 0) return null;
      return {
        id: typeof p.id === 'string' && p.id ? p.id : Date.now().toString(),
        name,
        openingEnd,
        endingStart,
      };
    })
    .filter((item): item is SkipPreset => item !== null)
    .slice(0, MAX_PRESET_COUNT);
}

function loadSkipPresets(): SkipPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SKIP_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? sanitizePresetList(parsed) : [];
  } catch {
    return [];
  }
}

function saveSkipPresetsToStorage(presets: SkipPreset[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(SKIP_PRESETS_KEY, JSON.stringify(presets.slice(0, MAX_PRESET_COUNT)));
}

interface SkipControllerProps {
  source: string;
  id: string;
  title: string;
  doubanId?: number;
  year?: string;
  episodeIndex?: number;
  artPlayerRef: React.MutableRefObject<any>;
  currentTime?: number;
  duration?: number;
  isSettingMode?: boolean;
  onSettingModeChange?: (isOpen: boolean) => void;
  onNextEpisode?: () => void;
}

export default function SkipController({
  source,
  id,
  title,
  doubanId,
  year,
  episodeIndex = 0,
  artPlayerRef,
  currentTime = 0,
  duration = 0,
  isSettingMode = false,
  onSettingModeChange,
  onNextEpisode,
}: SkipControllerProps) {
  const [skipConfig, setSkipConfig] = useState<EpisodeSkipConfig | null>(null);
  const [showSkipButton, setShowSkipButton] = useState(false);
  const [currentSkipSegment, setCurrentSkipSegment] = useState<SkipSegment | null>(null);
  const [newSegment, setNewSegment] = useState<Partial<SkipSegment>>({});

  // 跳过预设状态
  const [skipPresets, setSkipPresets] = useState<SkipPreset[]>(loadSkipPresets);
  const [newPresetName, setNewPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('');

  // 导入/导出相关状态
  const [isImportDialogOpen, setIsImportDialogOpen] = useState(false);
  const [pendingImportedPresets, setPendingImportedPresets] = useState<SkipPreset[]>([]);
  const [presetFeedback, setPresetFeedback] = useState('');
  const importInputRef = useRef<HTMLInputElement | null>(null);

  // 反馈信息自动清除
  useEffect(() => {
    if (!presetFeedback) return;
    const timer = setTimeout(() => setPresetFeedback(''), 3000);
    return () => clearTimeout(timer);
  }, [presetFeedback]);

  // 新增状态：批量设置模式 - 支持分:秒格式
  // 🔑 初始化时直接从 localStorage 读取用户设置，避免重新挂载时重置为默认值
  const [batchSettings, setBatchSettings] = useState(() => {
    const savedEnableAutoSkip = typeof window !== 'undefined' ? localStorage.getItem('enableAutoSkip') : null;
    const savedEnableAutoNextEpisode = typeof window !== 'undefined' ? localStorage.getItem('enableAutoNextEpisode') : null;
    const userAutoSkip = savedEnableAutoSkip !== null ? JSON.parse(savedEnableAutoSkip) : false;
    const userAutoNextEpisode = savedEnableAutoNextEpisode !== null ? JSON.parse(savedEnableAutoNextEpisode) : false;

    return {
      openingStart: '0:00',   // 片头开始时间（分:秒格式）
      openingEnd: '1:30',     // 片头结束时间（分:秒格式，90秒=1分30秒）
      endingMode: 'remaining', // 片尾模式：'remaining'(剩余时间) 或 'absolute'(绝对时间)
      endingStart: '2:00',    // 片尾开始时间（剩余时间模式：还剩多少时间开始倒计时；绝对时间模式：从视频开始多长时间）
      endingEnd: '',          // 片尾结束时间（可选，空表示直接跳转下一集）
      autoSkip: userAutoSkip,         // 🔑 从 localStorage 读取
      autoNextEpisode: userAutoNextEpisode,  // 🔑 从 localStorage 读取
    };
  });

  // 🔑 从 localStorage 读取用户全局设置，并监听变化
  useEffect(() => {
    if (typeof window === 'undefined') return;

    // 读取 localStorage 的函数
    const loadUserSettings = () => {
      const savedEnableAutoSkip = localStorage.getItem('enableAutoSkip');
      const savedEnableAutoNextEpisode = localStorage.getItem('enableAutoNextEpisode');
      const userAutoSkip = savedEnableAutoSkip !== null ? JSON.parse(savedEnableAutoSkip) : false;
      const userAutoNextEpisode = savedEnableAutoNextEpisode !== null ? JSON.parse(savedEnableAutoNextEpisode) : false;

      setBatchSettings(prev => ({
        ...prev,
        autoSkip: userAutoSkip,
        autoNextEpisode: userAutoNextEpisode,
      }));
    };

    // 初始化时读取一次
    loadUserSettings();

    // 🔑 监听 storage 事件（其他标签页或窗口的变化）
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === 'enableAutoSkip' || e.key === 'enableAutoNextEpisode') {
        loadUserSettings();
      }
    };

    // 🔑 监听自定义事件（同一页面内UserMenu的变化）
    const handleLocalSettingsChange = () => {
      loadUserSettings();
    };

    window.addEventListener('storage', handleStorageChange);
    window.addEventListener('localStorageChanged', handleLocalSettingsChange);

    return () => {
      window.removeEventListener('storage', handleStorageChange);
      window.removeEventListener('localStorageChanged', handleLocalSettingsChange);
    };
  }, []);

  const lastSkipTimeRef = useRef<number>(0);
  const skipTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const autoSkipTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // 🔥 关键修复：记录已处理的片段，防止重复触发
  const lastProcessedSegmentRef = useRef<{ type: string; episodeId: string } | null>(null);

  // 🔥 新增：防止集数切换后立即触发的冷却时间
  const episodeSwitchCooldownRef = useRef<number>(0);

  // 🔑 使用 ref 来存储 batchSettings，避免触发不必要的重新渲染
  const batchSettingsRef = useRef(batchSettings);

  // 🔑 同步 batchSettings 到 ref
  useEffect(() => {
    batchSettingsRef.current = batchSettings;
  }, [batchSettings]);

  // 拖动相关状态
  const [isDragging, setIsDragging] = useState(false);
  const [position, setPosition] = useState(() => {
    // 从 localStorage 读取保存的位置
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('skipControllerPosition');
      if (saved) {
        try {
          return JSON.parse(saved);
        } catch (e) {
          console.error('解析保存的位置失败:', e);
        }
      }
    }
    // 默认左下角
    return { x: 16, y: window.innerHeight - 200 };
  });
  const dragStartPos = useRef({ x: 0, y: 0 });
  const panelRef = useRef<HTMLDivElement>(null);

  // 拖动处理函数
  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    // 只在点击顶部标题栏时触发拖动
    if ((e.target as HTMLElement).closest('.drag-handle')) {
      setIsDragging(true);
      dragStartPos.current = {
        x: e.clientX - position.x,
        y: e.clientY - position.y,
      };
    }
  }, [position]);

  // 触摸开始
  const handleTouchStart = useCallback((e: React.TouchEvent) => {
    if ((e.target as HTMLElement).closest('.drag-handle')) {
      setIsDragging(true);
      const touch = e.touches[0];
      dragStartPos.current = {
        x: touch.clientX - position.x,
        y: touch.clientY - position.y,
      };
    }
  }, [position]);

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isDragging) return;

    const newX = e.clientX - dragStartPos.current.x;
    const newY = e.clientY - dragStartPos.current.y;

    const maxX = window.innerWidth - (panelRef.current?.offsetWidth || 200);
    const maxY = window.innerHeight - (panelRef.current?.offsetHeight || 200);

    setPosition({
      x: Math.max(0, Math.min(newX, maxX)),
      y: Math.max(0, Math.min(newY, maxY)),
    });
  }, [isDragging]);

  // 触摸移动
  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isDragging) return;

    const touch = e.touches[0];
    const newX = touch.clientX - dragStartPos.current.x;
    const newY = touch.clientY - dragStartPos.current.y;

    const maxX = window.innerWidth - (panelRef.current?.offsetWidth || 200);
    const maxY = window.innerHeight - (panelRef.current?.offsetHeight || 200);

    setPosition({
      x: Math.max(0, Math.min(newX, maxX)),
      y: Math.max(0, Math.min(newY, maxY)),
    });
  }, [isDragging]);

  const handleMouseUp = useCallback(() => {
    setIsDragging(false);
    if (typeof window !== 'undefined') {
      localStorage.setItem('skipControllerPosition', JSON.stringify(position));
    }
  }, [position]);

  // 添加全局事件监听
  useEffect(() => {
    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchmove', handleTouchMove);
      window.addEventListener('touchend', handleMouseUp);
      return () => {
        window.removeEventListener('mousemove', handleMouseMove);
        window.removeEventListener('mouseup', handleMouseUp);
        window.removeEventListener('touchmove', handleTouchMove);
        window.removeEventListener('touchend', handleMouseUp);
      };
    }
  }, [isDragging, handleMouseMove, handleMouseUp, handleTouchMove]);

  // 时间格式转换函数
  const timeToSeconds = useCallback((timeStr: string): number => {
    if (!timeStr || timeStr.trim() === '') return 0;

    // 支持多种格式: "2:10", "2:10.5", "130", "130.5"
    if (timeStr.includes(':')) {
      const parts = timeStr.split(':');
      const minutes = parseInt(parts[0]) || 0;
      const seconds = parseFloat(parts[1]) || 0;
      return minutes * 60 + seconds;
    } else {
      return parseFloat(timeStr) || 0;
    }
  }, []);

  const secondsToTime = useCallback((seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    const decimal = seconds % 1;
    if (decimal > 0) {
      return `${mins}:${secs.toString().padStart(2, '0')}.${Math.floor(decimal * 10)}`;
    }
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  }, []);

  // 快速标记当前时间为片头结束
  const markCurrentAsOpeningEnd = useCallback(() => {
    if (!artPlayerRef.current) return;
    const currentTime = artPlayerRef.current.currentTime || 0;
    if (currentTime > 0) {
      setBatchSettings(prev => ({
        ...prev,
        openingEnd: secondsToTime(currentTime)
      }));
      // 显示提示
      if (artPlayerRef.current.notice) {
        artPlayerRef.current.notice.show = `已标记片头结束: ${secondsToTime(currentTime)}`;
      }
    }
  }, [artPlayerRef, secondsToTime]);

  // 快速标记当前时间为片尾开始
  const markCurrentAsEndingStart = useCallback(() => {
    if (!artPlayerRef.current || !duration) return;
    const currentTime = artPlayerRef.current.currentTime || 0;

    if (batchSettings.endingMode === 'remaining') {
      // 剩余时间模式
      const remainingTime = duration - currentTime;
      if (remainingTime > 0) {
        setBatchSettings(prev => ({
          ...prev,
          endingStart: secondsToTime(remainingTime),
        }));
        // 显示提示
        if (artPlayerRef.current.notice) {
          artPlayerRef.current.notice.show = `已标记片尾开始: 剩余${secondsToTime(remainingTime)}`;
        }
      }
    } else {
      // 绝对时间模式
      if (currentTime > 0) {
        setBatchSettings(prev => ({
          ...prev,
          endingStart: secondsToTime(currentTime),
        }));
        // 显示提示
        if (artPlayerRef.current.notice) {
          artPlayerRef.current.notice.show = `已标记片尾开始: ${secondsToTime(currentTime)}`;
        }
      }
    }
  }, [artPlayerRef, duration, secondsToTime, batchSettings.endingMode]);

  // 加载跳过配置
  const loadSkipConfig = useCallback(async () => {
    try {
      const identityKey = getVideoSkipConfigKey({ title, doubanId, year });
      const config = await getSkipConfig(source, id, identityKey);
      setSkipConfig(config);
    } catch (err) {
      console.error('❌ 加载跳过配置失败:', err);
    }
  }, [source, id]);

  // 自动跳过逻辑
  const handleAutoSkip = useCallback((segment: SkipSegment) => {
    if (!artPlayerRef.current) return;

    // 如果是片尾且开启了自动下一集，直接跳转下一集
    if (segment.type === 'ending' && segment.autoNextEpisode && onNextEpisode) {
      // 🔑 先暂停视频，防止 video:ended 事件再次触发
      if (artPlayerRef.current) {
        if (!artPlayerRef.current.paused) {
          artPlayerRef.current.pause();
        }
        // 显示跳过提示
        if (artPlayerRef.current.notice) {
          artPlayerRef.current.notice.show = '自动跳转下一集';
        }
      }
      // 🔥 设置冷却时间，防止新集数立即触发
      episodeSwitchCooldownRef.current = Date.now();
      console.log(`🚫 [SkipController] 设置集数切换冷却时间: ${episodeSwitchCooldownRef.current}`);

      // 🔥 关键修复：立即调用 onNextEpisode，不使用延迟
      onNextEpisode();
    } else {
      // 否则跳到片段结束位置
      const targetTime = segment.end + 1;
      artPlayerRef.current.currentTime = targetTime;
      lastSkipTimeRef.current = Date.now();

      // 显示跳过提示
      if (artPlayerRef.current.notice) {
        const segmentName = segment.type === 'opening' ? '片头' : '片尾';
        artPlayerRef.current.notice.show = `自动跳过${segmentName}`;
      }
    }

    setCurrentSkipSegment(null);
  }, [artPlayerRef, onNextEpisode]);

  // 检查当前播放时间是否在跳过区间内
  const checkSkipSegment = useCallback(
    (time: number) => {
      // 🔥 检查冷却时间：如果刚切换集数不到3秒，不处理任何跳过逻辑
      const cooldownTime = 3000; // 3秒冷却时间
      const timeSinceSwitch = Date.now() - episodeSwitchCooldownRef.current;
      if (episodeSwitchCooldownRef.current > 0 && timeSinceSwitch < cooldownTime) {
        // console.log(`⏳ [SkipController] 冷却中，已过${timeSinceSwitch}ms，还需${cooldownTime - timeSinceSwitch}ms`);
        return;
      }

      // 🔑 使用 ref 中的 batchSettings，避免闭包问题
      const currentBatchSettings = batchSettingsRef.current;

      // 🔑 核心修复：未给当前影片主动保存过跳过配置时，绝不凭空生成默认片段偷跳
      if (!skipConfig?.segments || skipConfig.segments.length === 0) {
        return;
      }

      // 处理 remaining 模式
      const segments = skipConfig.segments.map(seg => {
        if (seg.type === 'ending' && seg.mode === 'remaining' && seg.remainingTime && duration > 0) {
          return {
            ...seg,
            start: duration - seg.remainingTime,
            end: duration,
          };
        }
        return seg;
      });

      const currentSegment = segments.find(
        (segment) => time >= segment.start && time <= segment.end
      );

      // 🔥 关键修复：使用 source + id + episodeIndex 作为集数标识，确保不同集数有不同的ID
      const currentEpisodeId = `${source}_${id}_${episodeIndex}`;
      const lastProcessed = lastProcessedSegmentRef.current;

      // 比较片段类型而不是对象引用（避免临时对象导致的重复触发）
      if (currentSegment && currentSegment.type !== currentSkipSegment?.type) {
        // 🔥 关键修复：检查是否已经处理过这个片段（同一集同一片段类型）
        if (lastProcessed && lastProcessed.type === currentSegment.type && lastProcessed.episodeId === currentEpisodeId) {
          return;
        }

        setCurrentSkipSegment(currentSegment);

        // 🔑 全局开关作为总闸：必须全局开启自动跳过 且 片段允许自动跳过，才会执行自动跳
        const shouldAutoSkip = Boolean(currentBatchSettings.autoSkip) && currentSegment.autoSkip !== false;

        if (shouldAutoSkip) {
          lastProcessedSegmentRef.current = { type: currentSegment.type, episodeId: currentEpisodeId };
          handleAutoSkip({
            ...currentSegment,
            autoNextEpisode: Boolean(currentBatchSettings.autoNextEpisode) && currentSegment.autoNextEpisode !== false,
          });
          setShowSkipButton(false);
        } else {
          // 手动模式：仅显示跳过按钮，不自动跳
          setShowSkipButton(true);

          if (skipTimeoutRef.current) {
            clearTimeout(skipTimeoutRef.current);
          }
          skipTimeoutRef.current = setTimeout(() => {
            setShowSkipButton(false);
            setCurrentSkipSegment(null);
          }, 8000);
        }
      } else if (!currentSegment && currentSkipSegment?.type) {
        setCurrentSkipSegment(null);
        setShowSkipButton(false);
        if (skipTimeoutRef.current) {
          clearTimeout(skipTimeoutRef.current);
        }
        if (autoSkipTimeoutRef.current) {
          clearTimeout(autoSkipTimeoutRef.current);
        }
      }
    },
    [skipConfig, currentSkipSegment, handleAutoSkip, duration, timeToSeconds, source, id, episodeIndex] // 🔥 添加 episodeIndex 依赖，用于防重复检查
  );

  // 执行跳过
  const handleSkip = useCallback(() => {
    if (!currentSkipSegment || !artPlayerRef.current) return;

    // 如果是片尾且有下一集回调，则播放下一集
    if (currentSkipSegment.type === 'ending' && onNextEpisode) {
      setShowSkipButton(false);
      setCurrentSkipSegment(null);

      if (skipTimeoutRef.current) {
        clearTimeout(skipTimeoutRef.current);
      }

      // 🔑 先暂停视频并显示提示，防止 video:ended 事件再次触发
      if (artPlayerRef.current) {
        if (!artPlayerRef.current.paused) {
          artPlayerRef.current.pause();
        }
        // 显示提示
        if (artPlayerRef.current.notice) {
          artPlayerRef.current.notice.show = '正在播放下一集...';
        }
      }

      // 🔥 关键修复：立即调用 onNextEpisode，不使用延迟
      // onNextEpisode 内部会设置 isSkipControllerTriggeredRef 标志，必须在 video:ended 事件之前设置
      onNextEpisode();
      return;
    }

    // 片头或没有下一集回调时，执行普通跳过
    const targetTime = currentSkipSegment.end + 1; // 跳到片段结束后1秒
    artPlayerRef.current.currentTime = targetTime;
    lastSkipTimeRef.current = Date.now();

    setShowSkipButton(false);
    setCurrentSkipSegment(null);

    if (skipTimeoutRef.current) {
      clearTimeout(skipTimeoutRef.current);
    }

    // 显示跳过提示
    if (artPlayerRef.current.notice) {
      const segmentName = currentSkipSegment.type === 'opening' ? '片头' : '片尾';
      artPlayerRef.current.notice.show = `已跳过${segmentName}`;
    }
  }, [currentSkipSegment, artPlayerRef, onNextEpisode]);

  // 保存新的跳过片段（单个片段模式）
  const handleSaveSegment = useCallback(async () => {
    if (!newSegment.start || !newSegment.end || !newSegment.type) {
      alert('请填写完整的跳过片段信息');
      return;
    }

    if (newSegment.start >= newSegment.end) {
      alert('开始时间必须小于结束时间');
      return;
    }

    try {
      const segment: SkipSegment = {
        start: newSegment.start,
        end: newSegment.end,
        type: newSegment.type as 'opening' | 'ending',
        title: newSegment.title || (newSegment.type === 'opening' ? '片头' : '片尾'),
        autoSkip: true, // 默认开启自动跳过
        autoNextEpisode: newSegment.type === 'ending', // 片尾默认开启自动下一集
      };

      const updatedConfig: EpisodeSkipConfig = {
        source,
        id,
        title,
        segments: skipConfig?.segments ? [...skipConfig.segments, segment] : [segment],
        updated_time: Date.now(),
      };

      await saveSkipConfig(source, id, updatedConfig, getVideoSkipConfigKey({ title, doubanId, year }));
      setSkipConfig(updatedConfig);
      onSettingModeChange?.(false);
      setNewSegment({});

      alert('跳过片段已保存');
    } catch (err) {
      console.error('保存跳过片段失败:', err);
      alert('保存失败，请重试');
    }
  }, [newSegment, skipConfig, source, id, title, onSettingModeChange]);

  // 保存批量设置的跳过配置
  const handleSaveBatchSettings = useCallback(async () => {
    const segments: SkipSegment[] = [];

    // 添加片头设置
    if (batchSettings.openingStart && batchSettings.openingEnd) {
      const start = timeToSeconds(batchSettings.openingStart);
      const end = timeToSeconds(batchSettings.openingEnd);

      if (start >= end) {
        alert('片头开始时间必须小于结束时间');
        return;
      }

      segments.push({
        start,
        end,
        type: 'opening',
        title: '片头',
        autoSkip: batchSettings.autoSkip,
      });
    }

    // 添加片尾设置
    if (batchSettings.endingStart) {
      const endingStartSeconds = timeToSeconds(batchSettings.endingStart);

      if (batchSettings.endingMode === 'remaining') {
        // 剩余时间模式：保存剩余时间信息
        let actualStartSeconds = duration - endingStartSeconds;

        if (actualStartSeconds < 0) {
          actualStartSeconds = 0;
        }

        segments.push({
          start: actualStartSeconds,
          end: batchSettings.endingEnd ? duration - timeToSeconds(batchSettings.endingEnd) : duration,
          type: 'ending',
          title: `剩余${batchSettings.endingStart}时跳转下一集`,
          autoSkip: batchSettings.autoSkip,
          autoNextEpisode: batchSettings.autoNextEpisode,
          mode: 'remaining',
          remainingTime: endingStartSeconds, // 保存剩余时间
        });
      } else {
        // 绝对时间模式
        const actualStartSeconds = endingStartSeconds;
        const actualEndSeconds = batchSettings.endingEnd ? timeToSeconds(batchSettings.endingEnd) : duration;

        if (actualStartSeconds >= actualEndSeconds) {
          alert('片尾开始时间必须小于结束时间');
          return;
        }

        segments.push({
          start: actualStartSeconds,
          end: actualEndSeconds,
          type: 'ending',
          title: '片尾',
          autoSkip: batchSettings.autoSkip,
          autoNextEpisode: batchSettings.autoNextEpisode,
          mode: 'absolute',
        });
      }
    }

    if (segments.length === 0) {
      alert('请至少设置片头或片尾时间');
      return;
    }

    try {
      const updatedConfig: EpisodeSkipConfig = {
        source,
        id,
        title,
        segments,
        updated_time: Date.now(),
      };

      await saveSkipConfig(source, id, updatedConfig, getVideoSkipConfigKey({ title, doubanId, year }));
      setSkipConfig(updatedConfig);
      // batchSettings 会通过 useEffect 自动从 skipConfig 同步，不需要手动重置
      onSettingModeChange?.(false);

      alert('跳过配置已保存');
    } catch (err) {
      console.error('保存跳过配置失败:', err);
      alert('保存失败，请重试');
    }
  }, [batchSettings, duration, source, id, title, onSettingModeChange, timeToSeconds, secondsToTime]);

  // 删除跳过片段
  const handleDeleteSegment = useCallback(
    async (index: number) => {
      if (!skipConfig?.segments) return;

      try {
        const updatedSegments = skipConfig.segments.filter((_, i) => i !== index);

        if (updatedSegments.length === 0) {
          // 如果没有片段了，删除整个配置
          await deleteSkipConfig(source, id, getVideoSkipConfigKey({ title, doubanId, year }));
          setSkipConfig(null);
        } else {
          // 更新配置
          const updatedConfig: EpisodeSkipConfig = {
            ...skipConfig,
            segments: updatedSegments,
            updated_time: Date.now(),
          };
          await saveSkipConfig(source, id, updatedConfig, getVideoSkipConfigKey({ title, doubanId, year }));
          setSkipConfig(updatedConfig);
        }

        alert('跳过片段已删除');
      } catch (err) {
        console.error('删除跳过片段失败:', err);
        alert('删除失败，请重试');
      }
    },
    [skipConfig, source, id]
  );

  // 格式化时间显示
  const formatTime = (seconds: number): string => {
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  // 计算实际的 segments（处理 remaining 模式）
  const actualSegments = useMemo(() => {
    if (!skipConfig?.segments) return [];

    return skipConfig.segments.map(seg => {
      if (seg.type === 'ending' && seg.mode === 'remaining' && seg.remainingTime && duration > 0) {
        // 基于当前 duration 重新计算片尾时间
        return {
          ...seg,
          start: duration - seg.remainingTime,
          end: duration,
        };
      }
      return seg;
    });
  }, [skipConfig, duration]);

  // 初始化加载配置
  useEffect(() => {
    loadSkipConfig();
  }, [loadSkipConfig]);

  // 🔑 确保每次 source/id 变化时，都从 localStorage 读取用户全局设置
  useEffect(() => {
    const savedEnableAutoSkip = localStorage.getItem('enableAutoSkip');
    const savedEnableAutoNextEpisode = localStorage.getItem('enableAutoNextEpisode');
    const userAutoSkip = savedEnableAutoSkip !== null ? JSON.parse(savedEnableAutoSkip) : false;
    const userAutoNextEpisode = savedEnableAutoNextEpisode !== null ? JSON.parse(savedEnableAutoNextEpisode) : false;

    console.log(`📖 [SkipController] 读取用户设置: autoSkip=${userAutoSkip}, autoNextEpisode=${userAutoNextEpisode}`);

    setBatchSettings(prev => ({
      ...prev,
      autoSkip: userAutoSkip,
      autoNextEpisode: userAutoNextEpisode,
    }));
  }, [source, id]); // 切换集数时重新读取用户设置

  // 当 skipConfig 改变时，同步到 batchSettings（但保留用户全局设置）
  // 🔑 注意：这个 useEffect 只在 skipConfig 改变时触发，不受 duration 影响
  useEffect(() => {
    if (skipConfig && skipConfig.segments && skipConfig.segments.length > 0) {
      // 找到片头和片尾片段
      const openingSegment = skipConfig.segments.find(s => s.type === 'opening');
      const endingSegment = skipConfig.segments.find(s => s.type === 'ending');

      // 🔑 只更新时间相关的字段，不更新 autoSkip 和 autoNextEpisode
      setBatchSettings(prev => {
        return {
          ...prev,
          openingStart: openingSegment ? secondsToTime(openingSegment.start) : prev.openingStart,
          openingEnd: openingSegment ? secondsToTime(openingSegment.end) : prev.openingEnd,
          endingStart: endingSegment
            ? (endingSegment.mode === 'remaining' && endingSegment.remainingTime
                ? secondsToTime(endingSegment.remainingTime)
                : (duration > 0 ? secondsToTime(duration - endingSegment.start) : prev.endingStart))
            : prev.endingStart,
          endingEnd: endingSegment
            ? (endingSegment.mode === 'remaining' && endingSegment.end < duration && duration > 0
                ? secondsToTime(duration - endingSegment.end)
                : '')
            : prev.endingEnd,
          endingMode: endingSegment?.mode === 'absolute' ? 'absolute' : 'remaining',
          // 🔑 保持当前的 autoSkip 和 autoNextEpisode 不变（已经通过其他 useEffect 从 localStorage 读取）
        };
      });
    }
  }, [skipConfig, duration]); // 🔑 移除 secondsToTime 依赖，避免不必要的触发

  // 监听播放时间变化
  useEffect(() => {
    if (currentTime > 0) {
      checkSkipSegment(currentTime);
    }
  }, [currentTime, checkSkipSegment]);

  // 当 source 或 id 或 episodeIndex 变化时，清理所有状态（换集时）
  useEffect(() => {
    console.log(`🔄 [SkipController] 集数变化: source=${source}, id=${id}, episodeIndex=${episodeIndex}, 清理状态`);
    console.log(`🧹 [SkipController] 清理前 lastProcessedSegmentRef:`, lastProcessedSegmentRef.current);
    setShowSkipButton(false);
    setCurrentSkipSegment(null);
    // 🔥 清除已处理标记，允许新集数重新处理
    lastProcessedSegmentRef.current = null;
    // 🔥 设置冷却时间，防止新集数立即触发自动跳过
    episodeSwitchCooldownRef.current = Date.now();
    console.log(`✅ [SkipController] 已清除 lastProcessedSegmentRef，设置冷却时间，允许新集数处理`);

    if (skipTimeoutRef.current) {
      clearTimeout(skipTimeoutRef.current);
    }
    if (autoSkipTimeoutRef.current) {
      clearTimeout(autoSkipTimeoutRef.current);
    }
  }, [source, id, episodeIndex]);

  // 组件卸载时清理定时器
  useEffect(() => {
    return () => {
      if (skipTimeoutRef.current) {
        clearTimeout(skipTimeoutRef.current);
      }
      if (autoSkipTimeoutRef.current) {
        clearTimeout(autoSkipTimeoutRef.current);
      }
    };
  }, []);

  // 🔑 关闭弹窗的统一处理函数
  // 🔑 关闭弹窗：仅关闭弹窗，不修改任何配置（只有保存按钮才应更新配置）
  const handleCloseDialog = useCallback(() => {
    onSettingModeChange?.(false);
  }, [onSettingModeChange]);

  // 🔑 监听 ESC 键关闭弹窗
  useEffect(() => {
    if (!isSettingMode) return;

    const handleEscKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        handleCloseDialog();
      }
    };

    window.addEventListener('keydown', handleEscKey);
    return () => {
      window.removeEventListener('keydown', handleEscKey);
    };
  }, [isSettingMode, handleCloseDialog]);

  // 跳过预设 - 从当前配置新建预设
  const handleCreatePreset = useCallback(() => {
    const name = newPresetName.trim().slice(0, 30);
    if (!name) {
      setPresetFeedback('请输入预设名称');
      return;
    }
    if (skipPresets.length >= MAX_PRESET_COUNT) {
      setPresetFeedback(`最多只能添加 ${MAX_PRESET_COUNT} 个预设`);
      return;
    }
    if (skipPresets.some(p => p.name.toLowerCase() === name.toLowerCase())) {
      setPresetFeedback('预设名称已存在');
      return;
    }
    const openingEnd = timeToSeconds(batchSettings.openingEnd);
    const endingStart = batchSettings.endingMode === 'remaining'
      ? timeToSeconds(batchSettings.endingStart)
      : 0; // 绝对模式暂不存入预设
    if (openingEnd <= 0 && endingStart <= 0) {
      setPresetFeedback('当前片头片尾都为 0，无法创建预设');
      return;
    }
    const preset: SkipPreset = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      name,
      openingEnd,
      endingStart,
    };
    const updated = [...skipPresets, preset];
    setSkipPresets(updated);
    saveSkipPresetsToStorage(updated);
    setNewPresetName('');
    setSelectedPresetId(preset.id);
    setPresetFeedback(`已创建预设「${name}」`);
  }, [newPresetName, skipPresets, batchSettings, timeToSeconds]);

  // 跳过预设 - 套用到当前 batchSettings
  const handleApplyPreset = useCallback(() => {
    const preset = skipPresets.find(p => p.id === selectedPresetId);
    if (!preset) {
      setPresetFeedback('请先选择一个预设');
      return;
    }
    setBatchSettings(prev => ({
      ...prev,
      openingStart: '0:00',
      openingEnd: secondsToTime(preset.openingEnd),
      endingMode: 'remaining',
      endingStart: preset.endingStart > 0 ? secondsToTime(preset.endingStart) : prev.endingStart,
      endingEnd: '',
    }));
    setPresetFeedback(`已套用预设「${preset.name}」`);
  }, [skipPresets, selectedPresetId, secondsToTime]);

  // 跳过预设 - 删除选中预设
  const handleDeletePreset = useCallback(() => {
    if (!selectedPresetId) {
      setPresetFeedback('请先选择一个预设');
      return;
    }
    const preset = skipPresets.find(p => p.id === selectedPresetId);
    const updated = skipPresets.filter(p => p.id !== selectedPresetId);
    setSkipPresets(updated);
    saveSkipPresetsToStorage(updated);
    setSelectedPresetId(updated[0]?.id || '');
    if (preset) setPresetFeedback(`已删除预设「${preset.name}」`);
  }, [skipPresets, selectedPresetId]);

  // 跳过预设 - 用当前配置覆盖选中预设
  const handleUpdatePreset = useCallback(() => {
    const preset = skipPresets.find(p => p.id === selectedPresetId);
    if (!preset) {
      setPresetFeedback('请先选择一个预设');
      return;
    }
    const openingEnd = timeToSeconds(batchSettings.openingEnd);
    const endingStart = batchSettings.endingMode === 'remaining'
      ? timeToSeconds(batchSettings.endingStart)
      : 0;
    const updated = skipPresets.map(p =>
      p.id === selectedPresetId ? { ...p, openingEnd, endingStart } : p
    );
    setSkipPresets(updated);
    saveSkipPresetsToStorage(updated);
    setPresetFeedback(`已更新预设「${preset.name}」`);
  }, [skipPresets, selectedPresetId, batchSettings, timeToSeconds]);

  // 跳过预设 - 导出
  const handleExportPresets = useCallback(() => {
    if (skipPresets.length === 0) {
      setPresetFeedback('没有预设可导出');
      return;
    }
    const payload = JSON.stringify(skipPresets, null, 2);
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const date = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `lunatv-skip-presets-${date}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setPresetFeedback('预设已导出');
  }, [skipPresets]);

  // 跳过预设 - 导入（选择文件后触发）
  const handleImportPresets: ChangeEventHandler<HTMLInputElement> = useCallback((event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    file.text().then(text => {
      try {
        const parsed = JSON.parse(text);
        if (!Array.isArray(parsed)) {
          setPresetFeedback('导入失败：文件格式无效');
          return;
        }
        const imported = sanitizePresetList(parsed);
        if (imported.length === 0) {
          setPresetFeedback('导入失败：未识别到有效预设');
          return;
        }
        setPendingImportedPresets(imported);
        setIsImportDialogOpen(true);
      } catch {
        setPresetFeedback('导入失败：文件内容无法解析');
      }
    });
    event.target.value = '';
  }, []);

  // 跳过预设 - 确认导入
  const handleConfirmImport = useCallback((mode: 'merge' | 'overwrite') => {
    const byName = (name: string) => name.trim().toLowerCase();

    const finalPresets = mode === 'overwrite'
      ? sanitizePresetList(pendingImportedPresets)
      : sanitizePresetList([
          ...pendingImportedPresets,
          ...skipPresets.filter(local =>
            !pendingImportedPresets.some(
              imp => imp.id === local.id || byName(imp.name) === byName(local.name),
            ),
          ),
        ]);

    setSkipPresets(finalPresets);
    saveSkipPresetsToStorage(finalPresets);
    setSelectedPresetId(finalPresets[0]?.id || '');
    setPresetFeedback(`已导入 ${pendingImportedPresets.length} 条预设`);
    setPendingImportedPresets([]);
    setIsImportDialogOpen(false);
  }, [pendingImportedPresets, skipPresets]);

  return (
    <div className="skip-controller">
      {/* 手动跳过浮条 - 播放器内左上角（影院毛玻璃胶囊） */}
      {showSkipButton && currentSkipSegment && (
        <div className="absolute top-4 left-4 z-30 flex items-center gap-2.5 pl-3.5 pr-1.5 py-1.5 rounded-full bg-black/75 backdrop-blur-md border border-white/[0.14] shadow-xl animate-fade-in">
          <span className="text-xs text-white/80">
            {currentSkipSegment.type === 'opening' ? '片头区间' : '片尾区间'}
          </span>
          <button
            onClick={handleSkip}
            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white text-gray-950 hover:bg-white/90 text-xs font-semibold transition-colors"
          >
            {currentSkipSegment.type === 'ending' && onNextEpisode ? (
              <>
                <span>下一集</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </>
            ) : (
              <>
                <FastForward className="w-3 h-3" />
                <span>跳过</span>
              </>
            )}
          </button>
        </div>
      )}

      {/* 智能跳过设置弹窗 - Apple macOS 影院玻璃风格 */}
      {isSettingMode && (
        <div
          className="fixed inset-0 bg-black/65 backdrop-blur-sm flex items-center justify-center z-9999 p-4 animate-fade-in"
          onClick={handleCloseDialog}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl bg-white dark:bg-[#111216] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl shadow-black/50 animate-scale-in"
            onClick={(e) => e.stopPropagation()}
          >
            {/* 顶部标题栏 */}
            <div className="sticky top-0 z-10 flex items-center justify-between gap-3 px-5 py-4 bg-white/95 dark:bg-[#111216]/95 backdrop-blur-md border-b border-black/[0.06] dark:border-white/[0.08]">
              <div className="flex items-center gap-2.5 min-w-0">
                <SlidersHorizontal className="w-4 h-4 text-sky-400 shrink-0" />
                <h3 className="text-base font-semibold tracking-tight text-gray-900 dark:text-white truncate">
                  智能跳过设置
                </h3>
                <div className="hidden sm:inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-black/[0.04] dark:bg-white/[0.06] text-[11px] text-gray-500 dark:text-white/55 tabular-nums">
                  <Clock className="w-3 h-3 text-gray-400 dark:text-white/40" />
                  <span>当前 {secondsToTime(currentTime)}</span>
                  {duration > 0 && (
                    <>
                      <span className="opacity-40">/</span>
                      <span>总 {secondsToTime(duration)}</span>
                    </>
                  )}
                </div>
              </div>
              <button
                onClick={handleCloseDialog}
                className="flex items-center justify-center w-8 h-8 rounded-full bg-black/[0.05] hover:bg-black/[0.1] dark:bg-white/[0.07] dark:hover:bg-white/[0.14] text-gray-500 dark:text-white/60 hover:text-gray-900 dark:hover:text-white transition-colors shrink-0"
                title="关闭 (ESC)"
                aria-label="关闭"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-5">
              {/* 全局开关组（Apple iOS Switch） */}
              <div className="rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] divide-y divide-black/[0.05] dark:divide-white/[0.06]">
                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      启用自动跳过
                    </div>
                    <div className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                      仅对已保存跳过配置的影片生效，关闭后不自动跳转
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={batchSettings.autoSkip}
                    onClick={() => {
                      const newValue = !batchSettings.autoSkip;
                      setBatchSettings({ ...batchSettings, autoSkip: newValue });
                      localStorage.setItem('enableAutoSkip', JSON.stringify(newValue));
                      window.dispatchEvent(new Event('localStorageChanged'));
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      batchSettings.autoSkip ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        batchSettings.autoSkip ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 px-4 py-3">
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-gray-900 dark:text-white">
                      片尾自动播放下一集
                    </div>
                    <div className="text-xs text-gray-500 dark:text-white/45 mt-0.5">
                      到达已设定的片尾时间时自动切换至下一集
                    </div>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={batchSettings.autoNextEpisode}
                    onClick={() => {
                      const newValue = !batchSettings.autoNextEpisode;
                      setBatchSettings({ ...batchSettings, autoNextEpisode: newValue });
                      localStorage.setItem('enableAutoNextEpisode', JSON.stringify(newValue));
                      window.dispatchEvent(new Event('localStorageChanged'));
                    }}
                    className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
                      batchSettings.autoNextEpisode ? 'bg-sky-500' : 'bg-black/15 dark:bg-white/15'
                    }`}
                  >
                    <span
                      className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform ${
                        batchSettings.autoNextEpisode ? 'translate-x-5' : 'translate-x-0.5'
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* 双栏：片头设置 | 片尾设置 */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 片头设置 */}
                <div className="space-y-3.5 p-4 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]">
                  <div className="flex items-center gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.07]">
                    <Film className="w-4 h-4 text-sky-400" />
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                      片头区间
                    </h4>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-600 dark:text-white/65">
                      开始时间（分:秒）
                    </label>
                    <input
                      type="text"
                      value={batchSettings.openingStart}
                      onChange={(e) => setBatchSettings({ ...batchSettings, openingStart: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-sky-400/70 transition-colors tabular-nums"
                      placeholder="0:00"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-600 dark:text-white/65">
                      结束时间（分:秒）
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={batchSettings.openingEnd}
                        onChange={(e) => setBatchSettings({ ...batchSettings, openingEnd: e.target.value })}
                        className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-sky-400/70 transition-colors tabular-nums"
                        placeholder="1:30"
                      />
                      <button
                        type="button"
                        onClick={markCurrentAsOpeningEnd}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-black/[0.06] dark:border-white/[0.1] text-xs font-medium text-gray-800 dark:text-white/90 transition-colors shrink-0"
                        title="标记当前播放时间为片头结束时间"
                      >
                        <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                        <span>当前时间</span>
                      </button>
                    </div>
                    <p className="text-[11px] text-gray-400 dark:text-white/40 mt-1.5">
                      支持 1:30 或 90（秒）
                    </p>
                  </div>
                </div>

                {/* 片尾设置 */}
                <div className="space-y-3.5 p-4 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08]">
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/[0.05] dark:border-white/[0.07]">
                    <div className="flex items-center gap-2">
                      <FastForward className="w-4 h-4 text-sky-400" />
                      <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                        片尾区间
                      </h4>
                    </div>
                    <div className="inline-flex p-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.06] border border-black/[0.05] dark:border-white/[0.08]">
                      {[
                        { id: 'remaining', label: '剩余' },
                        { id: 'absolute', label: '绝对' },
                      ].map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setBatchSettings({ ...batchSettings, endingMode: m.id })}
                          className={`px-2.5 py-0.5 rounded-full text-[11px] font-medium transition-colors ${
                            batchSettings.endingMode === m.id
                              ? 'bg-white dark:bg-white/15 text-gray-900 dark:text-white shadow-sm'
                              : 'text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-600 dark:text-white/65">
                      {batchSettings.endingMode === 'remaining' ? '剩余时间（分:秒）' : '开始时间（分:秒）'}
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={batchSettings.endingStart}
                        onChange={(e) => setBatchSettings({ ...batchSettings, endingStart: e.target.value })}
                        className="flex-1 min-w-0 px-3 py-2 text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-sky-400/70 transition-colors tabular-nums"
                        placeholder={batchSettings.endingMode === 'remaining' ? '2:00' : '20:00'}
                      />
                      <button
                        type="button"
                        onClick={markCurrentAsEndingStart}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-black/[0.06] dark:border-white/[0.1] text-xs font-medium text-gray-800 dark:text-white/90 transition-colors shrink-0"
                        title="标记当前播放时间为片尾开始时间"
                      >
                        <Crosshair className="w-3.5 h-3.5 text-sky-400" />
                        <span>当前时间</span>
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-medium mb-1.5 text-gray-600 dark:text-white/65">
                      结束时间（可选，留空直接跳下一集）
                    </label>
                    <input
                      type="text"
                      value={batchSettings.endingEnd}
                      onChange={(e) => setBatchSettings({ ...batchSettings, endingEnd: e.target.value })}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 focus:outline-none focus:border-sky-400/70 transition-colors tabular-nums"
                      placeholder="留空直接跳下一集"
                    />
                  </div>
                </div>
              </div>

              {/* 主操作栏 */}
              <div className="flex items-center justify-end gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleCloseDialog}
                  className="px-4 py-2 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] text-xs font-medium text-gray-700 dark:text-white/80 transition-colors"
                >
                  取消
                </button>
                <button
                  type="button"
                  onClick={handleSaveBatchSettings}
                  className="px-5 py-2 rounded-full bg-gray-900 hover:bg-gray-800 dark:bg-white dark:hover:bg-white/90 text-white dark:text-gray-950 text-xs font-semibold transition-colors"
                >
                  保存配置到当前影片
                </button>
              </div>

              {/* 跳过预设组 */}
              <div className="p-4 rounded-xl bg-black/[0.025] dark:bg-white/[0.03] border border-black/[0.06] dark:border-white/[0.08] space-y-3">
                <input
                  ref={importInputRef}
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportPresets}
                />

                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Bookmark className="w-4 h-4 text-sky-400" />
                    <h4 className="text-sm font-semibold text-gray-900 dark:text-white">
                      跳过预设组
                    </h4>
                  </div>
                  <span className="text-[11px] text-gray-400 dark:text-white/40 tabular-nums">
                    {skipPresets.length}/{MAX_PRESET_COUNT}
                  </span>
                </div>

                {/* 下拉选择 + 套用 */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <select
                    value={selectedPresetId}
                    onChange={(e) => setSelectedPresetId(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#181a20] text-gray-900 dark:text-white text-xs focus:outline-none focus:border-sky-400/70 transition-colors"
                  >
                    <option value="">选择一个预设模板</option>
                    {skipPresets.map(preset => (
                      <option key={preset.id} value={preset.id}>
                        {preset.name} · 片头 {secondsToTime(preset.openingEnd)}
                        {preset.endingStart > 0 ? ` / 片尾提前 ${secondsToTime(preset.endingStart)}` : ''}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={handleApplyPreset}
                    disabled={!selectedPresetId}
                    className="sm:w-28 inline-flex items-center justify-center px-3 py-2 rounded-xl bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] text-gray-900 dark:text-white disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-xs font-medium shrink-0"
                  >
                    套用到当前
                  </button>
                </div>

                {/* 从当前配置新建预设 */}
                <div className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    value={newPresetName}
                    onChange={(e) => setNewPresetName(e.target.value)}
                    maxLength={30}
                    className="flex-1 px-3 py-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white placeholder:text-gray-400 dark:placeholder:text-white/30 text-xs focus:outline-none focus:border-sky-400/70 transition-colors"
                    placeholder="新建预设名，例如：国产剧通用 90s/120s"
                  />
                  <button
                    type="button"
                    onClick={handleCreatePreset}
                    className="sm:w-28 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] text-gray-900 dark:text-white text-xs font-medium transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>存为预设</span>
                  </button>
                </div>

                {/* 辅助操作行 */}
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={handleUpdatePreset}
                    disabled={!selectedPresetId}
                    className="px-2.5 py-1 rounded-lg border border-black/[0.08] dark:border-white/[0.1] text-gray-600 dark:text-white/70 hover:text-gray-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[11px]"
                  >
                    覆盖已选
                  </button>
                  <button
                    type="button"
                    onClick={handleDeletePreset}
                    disabled={!selectedPresetId}
                    className="px-2.5 py-1 rounded-lg border border-rose-500/25 text-rose-500 dark:text-rose-400 hover:bg-rose-500/10 disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[11px]"
                  >
                    删除已选
                  </button>
                  <button
                    type="button"
                    onClick={handleExportPresets}
                    disabled={skipPresets.length === 0}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/[0.08] dark:border-white/[0.1] text-gray-600 dark:text-white/70 hover:text-gray-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] disabled:opacity-40 disabled:cursor-not-allowed transition-colors text-[11px]"
                  >
                    <Download className="w-3 h-3" />
                    <span>导出</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => importInputRef.current?.click()}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-black/[0.08] dark:border-white/[0.1] text-gray-600 dark:text-white/70 hover:text-gray-900 dark:hover:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.06] transition-colors text-[11px]"
                  >
                    <Upload className="w-3 h-3" />
                    <span>导入</span>
                  </button>
                  {presetFeedback && (
                    <span className="text-[11px] text-sky-400 ml-auto">
                      {presetFeedback}
                    </span>
                  )}
                </div>

                {/* 导入确认对话框 */}
                {isImportDialogOpen && (
                  <div className="mt-2 rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-black/[0.03] dark:bg-black/30 p-3 space-y-2.5">
                    {(() => {
                      const byName = (name: string) => name.trim().toLowerCase();
                      const overwriteCount = pendingImportedPresets.filter(imp =>
                        skipPresets.some(
                          local => local.id === imp.id || byName(local.name) === byName(imp.name),
                        ),
                      ).length;
                      const addCount = pendingImportedPresets.length - overwriteCount;
                      const conflictNames = Array.from(new Set(
                        skipPresets
                          .filter(local => pendingImportedPresets.some(
                            imp => imp.id === local.id || byName(imp.name) === byName(imp.name),
                          ))
                          .map(item => item.name),
                      ));
                      const conflictPreview = conflictNames.slice(0, 10);
                      const hiddenCount = Math.max(conflictNames.length - conflictPreview.length, 0);

                      return (
                        <>
                          <div className="text-xs font-medium text-gray-900 dark:text-white">
                            检测到 {pendingImportedPresets.length} 条可导入预设（覆盖 {overwriteCount} 条，新增 {addCount} 条）
                          </div>
                          {conflictPreview.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {conflictPreview.map(name => (
                                <span
                                  key={name}
                                  className="rounded-full border border-white/[0.1] bg-white/[0.06] px-2 py-0.5 text-[11px] text-gray-700 dark:text-white/75"
                                >
                                  {name}
                                </span>
                              ))}
                              {hiddenCount > 0 && (
                                <span className="rounded-full border border-white/[0.1] bg-white/[0.06] px-2 py-0.5 text-[11px] text-gray-500 dark:text-white/50">
                                  +{hiddenCount}
                                </span>
                              )}
                            </div>
                          )}
                        </>
                      );
                    })()}
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => handleConfirmImport('merge')}
                        className="px-3 py-1.5 rounded-full bg-white text-gray-950 hover:bg-white/90 text-[11px] font-semibold transition-colors"
                      >
                        合并导入
                      </button>
                      <button
                        type="button"
                        onClick={() => handleConfirmImport('overwrite')}
                        className="px-3 py-1.5 rounded-full bg-rose-500/15 text-rose-400 hover:bg-rose-500/25 text-[11px] font-medium transition-colors"
                      >
                        覆盖现有
                      </button>
                      <button
                        type="button"
                        onClick={() => { setPendingImportedPresets([]); setIsImportDialogOpen(false); }}
                        className="px-3 py-1.5 rounded-full bg-white/[0.07] text-white/75 hover:bg-white/[0.12] text-[11px] transition-colors"
                      >
                        取消
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* 传统单个设置模式 */}
              <details className="group">
                <summary className="cursor-pointer text-xs font-medium text-gray-500 dark:text-white/50 hover:text-gray-900 dark:hover:text-white/80 select-none">
                  高级设置：手动添加单个片段
                </summary>
                <div className="mt-3 p-4 rounded-xl bg-black/[0.02] dark:bg-white/[0.02] border border-black/[0.06] dark:border-white/[0.07] space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-medium mb-1 text-gray-600 dark:text-white/65">
                        类型
                      </label>
                      <select
                        value={newSegment.type || ''}
                        onChange={(e) => setNewSegment({ ...newSegment, type: e.target.value as 'opening' | 'ending' })}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#181a20] text-gray-900 dark:text-white"
                      >
                        <option value="">选择类型</option>
                        <option value="opening">片头</option>
                        <option value="ending">片尾</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1 text-gray-600 dark:text-white/65">
                        开始（秒）
                      </label>
                      <input
                        type="number"
                        value={newSegment.start || ''}
                        onChange={(e) => setNewSegment({ ...newSegment, start: parseFloat(e.target.value) })}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium mb-1 text-gray-600 dark:text-white/65">
                        结束（秒）
                      </label>
                      <input
                        type="number"
                        value={newSegment.end || ''}
                        onChange={(e) => setNewSegment({ ...newSegment, end: parseFloat(e.target.value) })}
                        className="w-full px-3 py-2 text-xs rounded-xl border border-black/[0.08] dark:border-white/[0.1] bg-white dark:bg-white/[0.04] text-gray-900 dark:text-white tabular-nums"
                      />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveSegment}
                    className="px-4 py-1.5 rounded-full bg-black/[0.06] hover:bg-black/[0.1] dark:bg-white/[0.1] dark:hover:bg-white/[0.16] text-gray-900 dark:text-white text-xs font-medium transition-colors"
                  >
                    添加片段
                  </button>
                </div>
              </details>
            </div>
          </div>
        </div>
      )}

      {/* 管理已有片段 - 极简可拖动毛玻璃小卡 */}
      {actualSegments.length > 0 && !isSettingMode && (
        <div
          ref={panelRef}
          onMouseDown={handleMouseDown}
          onTouchStart={handleTouchStart}
          style={{
            position: 'fixed',
            left: `${position.x}px`,
            top: `${position.y}px`,
            cursor: isDragging ? 'grabbing' : 'default',
            userSelect: isDragging ? 'none' : 'auto',
          }}
          className="z-9998 w-56 rounded-2xl bg-white/90 dark:bg-[#111216]/90 backdrop-blur-xl shadow-2xl shadow-black/40 border border-black/[0.08] dark:border-white/[0.1] animate-fade-in"
        >
          <div className="p-3 space-y-2">
            <div className="drag-handle flex items-center justify-between text-xs font-medium text-gray-700 dark:text-white/80 cursor-move select-none">
              <span className="inline-flex items-center gap-1.5">
                <FastForward className="w-3.5 h-3.5 text-sky-400" />
                跳过配置
              </span>
              <GripHorizontal className="w-3.5 h-3.5 text-gray-400 dark:text-white/35" />
            </div>
            <div className="space-y-1.5">
              {actualSegments.map((segment, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-black/[0.03] dark:bg-white/[0.05] text-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-medium text-gray-900 dark:text-white/90">
                        {segment.type === 'opening' ? '片头' : '片尾'}
                      </span>
                      {batchSettings.autoSkip && segment.autoSkip !== false && (
                        <span className="px-1.5 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[10px]">
                          自动
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-gray-500 dark:text-white/45 tabular-nums">
                      {formatTime(segment.start)} – {formatTime(segment.end)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteSegment(index)}
                    className="p-1 rounded-lg text-gray-400 hover:text-rose-400 hover:bg-rose-500/10 transition-colors shrink-0"
                    title="删除"
                    aria-label="删除片段"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => onSettingModeChange?.(true)}
              className="w-full py-1.5 rounded-xl bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-gray-700 dark:text-white/80 text-xs font-medium transition-colors"
            >
              修改配置
            </button>
          </div>
        </div>
      )}

      <style jsx>{`
        @keyframes fade-in {
          from {
            opacity: 0;
            transform: translateY(-6px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        @keyframes scale-in {
          from {
            opacity: 0;
            transform: scale(0.97);
          }
          to {
            opacity: 1;
            transform: scale(1);
          }
        }
        .animate-fade-in {
          animation: fade-in 0.2s ease-out;
        }
        .animate-scale-in {
          animation: scale-in 0.2s ease-out;
        }
      `}</style>
    </div>
  );
}

// 导出跳过控制器的设置按钮组件（与顶部收起选集按钮完全统一的影院微胶囊）
export function SkipSettingsButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.07] dark:hover:bg-white/[0.13] border border-black/[0.06] dark:border-white/[0.1] text-xs font-medium text-gray-700 dark:text-white/80 hover:text-gray-900 dark:hover:text-white transition-colors"
      title="智能跳过设置"
    >
      <SlidersHorizontal className="w-3.5 h-3.5" />
      <span className="hidden sm:inline">跳过设置</span>
    </button>
  );
}
