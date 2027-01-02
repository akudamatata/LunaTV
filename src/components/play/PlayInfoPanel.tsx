/* eslint-disable @typescript-eslint/no-explicit-any */
'use client';

import { useState, useRef, useLayoutEffect, useEffect, useCallback } from 'react';
import { Heart, Star } from 'lucide-react';
import VideoCard from '@/components/VideoCard';
import CommentSection from '@/components/play/CommentSection';
import { processImageUrl } from '@/lib/utils';

type Tab = 'overview' | 'cast' | 'recommendations' | 'comments';

interface PlayInfoPanelProps {
  title: string;
  year?: string;
  cover?: string;
  sourceName?: string;
  totalEpisodes: number;
  currentEpisodeIndex: number;
  episodeName?: string;
  backdropUrl?: string | null;
  tmdbPoster?: string | null;
  tmdbOverview?: string | null;
  tmdbRating?: number | null;
  tmdbLogo?: string | null;
  tmdbNumberOfSeasons?: number | null;
  favorited: boolean;
  onToggleFavorite: () => void;
  detail?: any;
  movieDetails?: any;
  bangumiDetails?: any;
  shortdramaDetails?: any;
  movieComments: any[];
  commentsError?: string | null;
  loadingMovieDetails: boolean;
  loadingBangumiDetails: boolean;
  loadingComments: boolean;
  loadingCelebrityWorks: boolean;
  selectedCelebrityName: string | null;
  celebrityWorks: any[];
  onCelebrityClick: (name: string) => void;
  onClearCelebrity: () => void;
  videoDoubanId: number;
  currentSource: string;
}

export default function PlayInfoPanel(props: PlayInfoPanelProps) {
  const {
    title, year, cover, sourceName, totalEpisodes, currentEpisodeIndex,
    episodeName, backdropUrl, tmdbPoster, tmdbOverview, tmdbRating, tmdbLogo, tmdbNumberOfSeasons,
    favorited, onToggleFavorite,
    detail, movieDetails, bangumiDetails, shortdramaDetails,
    movieComments, commentsError, loadingMovieDetails, loadingBangumiDetails,
    loadingComments, loadingCelebrityWorks, selectedCelebrityName,
    celebrityWorks, onCelebrityClick, onClearCelebrity, videoDoubanId, currentSource,
  } = props;

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const tabListRef = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ x: 0, width: 0, ready: false });

  const bgUrl = backdropUrl || (cover ? processImageUrl(cover) : null);
  // TMDB poster 优先，没有则用封面
  const posterUrl = tmdbPoster || (cover ? processImageUrl(cover) : null);
  // 简介：TMDB 优先
  const overview = tmdbOverview || movieDetails?.plot_summary || bangumiDetails?.summary || shortdramaDetails?.desc || detail?.desc;
  // 分别保留豆瓣 / TMDB / Bangumi 评分，顶部清晰标注来源避免混淆与重复
  const doubanRating = movieDetails?.rate ? parseFloat(movieDetails.rate) : null;
  const bangumiRating = bangumiDetails?.rating?.score ? parseFloat(bangumiDetails.rating.score) : null;
  const validDoubanRating = doubanRating && doubanRating > 0 ? doubanRating : null;
  const validTmdbRating = tmdbRating && tmdbRating > 0 ? tmdbRating : null;
  const validBangumiRating = bangumiRating && bangumiRating > 0 ? bangumiRating : null;

  const hasCast = (movieDetails?.celebrities?.length ?? 0) > 0 &&
    movieDetails.celebrities.some((c: any) => c.avatar);
  const hasRecommendations = (movieDetails?.recommendations?.length ?? 0) > 0;

  const tabs: Array<{ key: Tab; label: string; show: boolean }> = [
    { key: 'overview', label: '概览', show: true },
    { key: 'cast', label: '演员', show: hasCast },
    { key: 'recommendations', label: '推荐', show: hasRecommendations },
    { key: 'comments', label: '短评', show: videoDoubanId !== 0 },
  ];
  const visibleTabs = tabs.filter(t => t.show);

  const updateIndicator = useCallback(() => {
    const list = tabListRef.current;
    if (!list) return;
    const active = list.querySelector<HTMLButtonElement>(`button[data-tab="${activeTab}"]`);
    if (!active) return;
    const listRect = list.getBoundingClientRect();
    const activeRect = active.getBoundingClientRect();
    setIndicator({ x: activeRect.left - listRect.left, width: activeRect.width, ready: true });
  }, [activeTab]);

  useLayoutEffect(() => {
    const id = requestAnimationFrame(updateIndicator);
    return () => cancelAnimationFrame(id);
  }, [updateIndicator]);

  useEffect(() => {
    window.addEventListener('resize', updateIndicator);
    return () => window.removeEventListener('resize', updateIndicator);
  }, [updateIndicator]);

  const episodeText = totalEpisodes > 1 ? (episodeName || `第 ${currentEpisodeIndex + 1} 集`) : null;

  return (
    <div className="pt-1 space-y-4">
      {/* ── 无框影院详情头（左竖版海报 + 右 Logo/单行元数据/唯一简介/收藏，彻底去重去割裂） ── */}
      <section className="flex flex-col sm:flex-row items-start gap-5 sm:gap-6">
        {posterUrl && (
          <div className="hidden sm:block w-28 md:w-32 shrink-0 overflow-hidden rounded-xl border border-black/[0.08] dark:border-white/[0.1] shadow-lg">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={posterUrl} alt={title} className="w-full aspect-[2/3] object-cover" />
          </div>
        )}

        <div className="flex-1 min-w-0 space-y-3">
          {/* 标题 / TMDB Logo（浅色模式加柔和暗色投影确保纯白 PNG Logo 清晰锐利） */}
          {tmdbLogo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={tmdbLogo}
              alt={title}
              className="max-h-12 sm:max-h-16 w-auto max-w-[70%] object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.55)] drop-shadow-[0_2px_8px_rgba(0,0,0,0.28)] dark:drop-shadow-none"
            />
          ) : (
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-gray-900 dark:text-white leading-tight">
              {title}
            </h2>
          )}

          {/* 单行精简元数据（清晰标注各平台评分来源） */}
          <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500 dark:text-white/55">
            {validDoubanRating && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-400 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>豆瓣 {validDoubanRating.toFixed(1)}</span>
              </span>
            )}
            {validTmdbRating && (
              <span className="inline-flex items-center gap-1 font-medium text-sky-500 dark:text-sky-400 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-sky-400 text-sky-400" />
                <span>TMDB {validTmdbRating.toFixed(1)}</span>
              </span>
            )}
            {!validDoubanRating && !validTmdbRating && validBangumiRating && (
              <span className="inline-flex items-center gap-1 font-semibold text-amber-400 tabular-nums">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                <span>Bangumi {validBangumiRating.toFixed(1)}</span>
              </span>
            )}
            {(detail?.year || year) && (
              <span className="tabular-nums">{detail?.year || year}</span>
            )}
            {detail?.class && String(detail.class) !== '0' && (
              <span>{detail.class}</span>
            )}
            {tmdbNumberOfSeasons && tmdbNumberOfSeasons > 1 && (
              <span className="tabular-nums">共 {tmdbNumberOfSeasons} 季</span>
            )}
            {episodeText && (
              <span className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07] text-gray-700 dark:text-white/75">
                {episodeText}
              </span>
            )}
            {sourceName && (
              <span className="px-2 py-0.5 rounded-full bg-black/[0.05] dark:bg-white/[0.07] text-gray-700 dark:text-white/75">
                {String(sourceName).replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?\s*/gu, '')}
              </span>
            )}
          </div>

          {/* 唯一一段精选简介 */}
          {overview && (
            <p className="text-sm text-gray-600 dark:text-white/65 leading-relaxed line-clamp-3 max-w-3xl">
              {overview}
            </p>
          )}

          {/* 收藏操作 */}
          <div className="pt-0.5">
            <button
              onClick={onToggleFavorite}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-black/[0.05] hover:bg-black/[0.09] dark:bg-white/[0.08] dark:hover:bg-white/[0.14] border border-black/[0.06] dark:border-white/[0.1] text-gray-800 dark:text-white/90 font-medium text-xs transition-colors"
              aria-label={favorited ? '取消收藏' : '加入收藏'}
            >
              <Heart className={`w-3.5 h-3.5 transition-colors ${favorited ? 'fill-rose-500 text-rose-500' : ''}`} />
              {favorited ? '已收藏' : '加入收藏'}
            </button>
          </div>
        </div>
      </section>

      {/* ── Tab 导航（无框分割线） ── */}
      {visibleTabs.length > 1 && (
        <div className="border-b border-black/[0.06] dark:border-white/[0.08]">
          <div ref={tabListRef} className="relative flex gap-1">
            {visibleTabs.map(tab => (
              <button
                key={tab.key}
                data-tab={tab.key}
                onClick={() => setActiveTab(tab.key)}
                className={`px-3.5 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  activeTab === tab.key
                    ? 'text-gray-900 dark:text-white'
                    : 'text-gray-500 dark:text-white/45 hover:text-gray-900 dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
            {indicator.ready && (
              <div
                className="absolute bottom-0 h-0.5 bg-sky-400 rounded-full transition-all duration-300 ease-out"
                style={{ left: indicator.x, width: indicator.width }}
              />
            )}
          </div>
        </div>
      )}

      {/* ── Tab 内容 ── */}
      <div>
        {activeTab === 'overview' && (
          <OverviewTab
            detail={detail} year={year} movieDetails={movieDetails}
            bangumiDetails={bangumiDetails} shortdramaDetails={shortdramaDetails}
            loadingMovieDetails={loadingMovieDetails} loadingBangumiDetails={loadingBangumiDetails}
            currentSource={currentSource} videoDoubanId={videoDoubanId}
          />
        )}
        {activeTab === 'cast' && (
          <CastTab
            movieDetails={movieDetails} loadingCelebrityWorks={loadingCelebrityWorks}
            selectedCelebrityName={selectedCelebrityName} celebrityWorks={celebrityWorks}
            onCelebrityClick={onCelebrityClick} onClearCelebrity={onClearCelebrity}
          />
        )}
        {activeTab === 'recommendations' && (
          <RecommendationsTab movieDetails={movieDetails} />
        )}
        {activeTab === 'comments' && (
          <CommentSection
            comments={movieComments} loading={loadingComments}
            error={commentsError ?? null} videoDoubanId={videoDoubanId}
          />
        )}
      </div>
    </div>
  );
}

// ─── Overview Tab ─────────────────────────────────────────────────────────────

function OverviewTab({ detail, year, movieDetails, bangumiDetails, shortdramaDetails,
  loadingMovieDetails, loadingBangumiDetails, currentSource, videoDoubanId, hasBg }: any) {

  const showDetails = currentSource !== 'shortdrama' && videoDoubanId !== 0
    && detail && detail.source !== 'shortdrama';

  return (
    <div className="space-y-3 text-sm">
      {/* 加载中 */}
      {showDetails && (loadingMovieDetails || loadingBangumiDetails) && !movieDetails && !bangumiDetails && (
        <div className="animate-pulse space-y-2">
          <div className="h-4 bg-black/[0.06] dark:bg-white/[0.08] rounded w-48" />
          <div className="h-4 bg-black/[0.06] dark:bg-white/[0.08] rounded w-32" />
        </div>
      )}

      {/* Bangumi 详情 */}
      {bangumiDetails && (
        <div className="space-y-2">
          {bangumiDetails.infobox?.map((info: any, i: number) => {
            if ((info.key === '导演' || info.key === '制作') && info.value) {
              const v = Array.isArray(info.value) ? info.value.map((x: any) => x.v || x).join('、') : info.value;
              return <div key={i}><span className="font-semibold text-gray-700 dark:text-gray-300">{info.key}: </span><span className="text-gray-600 dark:text-gray-400">{v}</span></div>;
            }
            return null;
          })}
          {bangumiDetails.date && (
            <div><span className="font-semibold text-gray-700 dark:text-gray-300">播出日期: </span><span className="text-gray-600 dark:text-gray-400">{bangumiDetails.date}</span></div>
          )}
          <div className="flex flex-wrap gap-2 pt-1">
            {bangumiDetails.tags?.slice(0, 6).map((tag: any, i: number) => (
              <span key={i} className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs">{tag.name}</span>
            ))}
            {bangumiDetails.total_episodes && (
              <span className="bg-sky-500/10 text-sky-500 dark:text-sky-400 px-2.5 py-0.5 rounded-full text-xs tabular-nums">共 {bangumiDetails.total_episodes} 话</span>
            )}
          </div>
        </div>
      )}

      {/* 豆瓣详情 */}
      {movieDetails && (
        <div className="space-y-2">
          {movieDetails.directors?.length > 0 && (
            <div><span className="font-semibold text-gray-700 dark:text-gray-300">导演: </span><span className="text-gray-600 dark:text-gray-400">{movieDetails.directors.join('、')}</span></div>
          )}
          {movieDetails.screenwriters?.length > 0 && (
            <div><span className="font-semibold text-gray-700 dark:text-gray-300">编剧: </span><span className="text-gray-600 dark:text-gray-400">{movieDetails.screenwriters.join('、')}</span></div>
          )}
          {movieDetails.cast?.length > 0 && (
            <div><span className="font-semibold text-gray-700 dark:text-gray-300">主演: </span><span className="text-gray-600 dark:text-gray-400">{movieDetails.cast.slice(0, 5).join('、')}</span></div>
          )}
          {movieDetails.first_aired && (
            <div><span className="font-semibold text-gray-700 dark:text-gray-300">{movieDetails.episodes ? '首播' : '上映'}: </span><span className="text-gray-600 dark:text-gray-400">{movieDetails.first_aired}</span></div>
          )}
          <div className="flex flex-wrap gap-1.5 pt-1">
            {movieDetails.countries?.slice(0, 2).map((c: string, i: number) => (
              <span key={i} className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs">{c}</span>
            ))}
            {movieDetails.languages?.slice(0, 2).map((l: string, i: number) => (
              <span key={i} className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs">{l}</span>
            ))}
            {movieDetails.episodes && <span className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs tabular-nums">共 {movieDetails.episodes} 集</span>}
            {movieDetails.episode_length && <span className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs tabular-nums">单集 {movieDetails.episode_length} 分钟</span>}
            {movieDetails.movie_duration && <span className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs tabular-nums">{movieDetails.movie_duration} 分钟</span>}
          </div>
        </div>
      )}

      {/* 短剧 */}
      {(detail?.source === 'shortdrama' || shortdramaDetails) && (
        <div className="flex flex-wrap gap-1.5">
          {(shortdramaDetails?.episodes || detail?.episodes)?.length && (
            <span className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs tabular-nums">共 {(shortdramaDetails?.episodes || detail?.episodes)?.length} 集</span>
          )}
          <span className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs">短剧</span>
          {(shortdramaDetails?.year || detail?.year) && (
            <span className="bg-black/[0.05] dark:bg-white/[0.07] border border-black/[0.06] dark:border-white/[0.08] text-gray-700 dark:text-white/75 px-2.5 py-0.5 rounded-full text-xs tabular-nums">{shortdramaDetails?.year || detail?.year} 年</span>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Cast Tab ─────────────────────────────────────────────────────────────────

function CastTab({ movieDetails, loadingCelebrityWorks, selectedCelebrityName,
  celebrityWorks, onCelebrityClick, onClearCelebrity }: any) {

  const celebrities = movieDetails?.celebrities?.filter((c: any) => c.avatar) || [];

  return (
    <div className="space-y-6">
      <div className="flex gap-4 overflow-x-auto py-2 px-1 scrollbar-hide">
        {celebrities.slice(0, 20).map((c: any) => (
          <div key={c.id} onClick={() => onCelebrityClick(c.name)}
            className="shrink-0 text-center group cursor-pointer">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full overflow-hidden bg-black/[0.06] dark:bg-white/[0.08] mb-2 ring-2 ring-transparent group-hover:ring-sky-400/75 transition-all duration-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={processImageUrl(c.avatar)} alt={c.name}
                className="w-full h-full object-cover" loading="lazy"
                onError={(e) => { e.currentTarget.style.display = 'none'; }} />
            </div>
            <p className="text-xs font-medium text-gray-700 dark:text-white/80 w-16 sm:w-20 truncate group-hover:text-sky-400 transition-colors">{c.name}</p>
            {c.role && <p className="text-[10px] text-gray-500 dark:text-white/45 w-16 sm:w-20 truncate mt-0.5">{c.role}</p>}
          </div>
        ))}
      </div>

      {selectedCelebrityName && (
        <div>
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-semibold text-gray-900 dark:text-white">{selectedCelebrityName} 的作品</h3>
            <button onClick={onClearCelebrity} className="text-xs px-3 py-1 rounded-full bg-black/[0.05] dark:bg-white/[0.07] text-gray-600 dark:text-white/70 hover:text-gray-900 dark:hover:text-white transition-colors">收起</button>
          </div>
          {loadingCelebrityWorks ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-white/15 border-t-sky-400" />
            </div>
          ) : celebrityWorks.length > 0 ? (
            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
              {celebrityWorks.map((work: any) => {
                const url = work.source === 'tmdb'
                  ? `/play?title=${encodeURIComponent(work.title)}&prefer=true`
                  : `/play?title=${encodeURIComponent(work.title)}&douban_id=${work.id}&prefer=true`;
                return (
                  <a key={work.id} href={url}>
                    <VideoCard id={work.id} title={work.title} poster={work.poster}
                      rate={work.rate} year={work.year} from="douban" douban_id={parseInt(work.id)} />
                  </a>
                );
              })}
            </div>
          ) : (
            <p className="text-center text-gray-500 dark:text-gray-400 py-8">暂无相关作品</p>
          )}
        </div>
      )}
    </div>
  );
}

// ─── Recommendations Tab ──────────────────────────────────────────────────────

function RecommendationsTab({ movieDetails }: any) {
  const items = movieDetails?.recommendations || [];
  if (!items.length) return <p className="text-center text-gray-500 dark:text-gray-400 py-8">暂无推荐</p>;

  return (
    <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-8 gap-3">
      {items.map((item: any) => (
        <a key={item.id} href={`/play?title=${encodeURIComponent(item.title)}&douban_id=${item.id}&prefer=true`}>
          <VideoCard id={item.id} title={item.title} poster={item.poster}
            rate={item.rate} douban_id={parseInt(item.id)} from="douban" isAggregate />
        </a>
      ))}
    </div>
  );
}
