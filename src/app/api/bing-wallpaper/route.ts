import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { applyCorsProxy } from '@/lib/tmdb.client';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

// 进程内缓存 10 分钟，避免每次访问登录页都请求 TMDB，同时确保在运行时读取 TMDB_API_KEY（而非构建期静态预渲染）
let cachedPool: Array<{ url: string; title: string }> | null = null;
let cachedAt = 0;
let cachedApiKey = '';
const POOL_TTL_MS = 10 * 60 * 1000;

export async function GET() {
  // 1. 优先使用 TMDB 本周热门电影原图 (original) 剧照，与影院首页风格统一
  try {
    const now = Date.now();
    const config = await getConfig();
    const apiKey = (config.SiteConfig?.TMDBApiKey || process.env.TMDB_API_KEY || '').trim();
    const keyChanged = apiKey !== cachedApiKey;

    if (apiKey && (keyChanged || !cachedPool || cachedPool.length === 0 || now - cachedAt > POOL_TTL_MS)) {
      if (keyChanged) {
        cachedPool = null;
        cachedApiKey = apiKey;
      }
      const res = await fetch(
        applyCorsProxy(
          `https://api.themoviedb.org/3/trending/movie/week?api_key=${apiKey}&language=zh-CN`,
          config
        ),
        { cache: 'no-store', signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = await res.json();
        const candidates = (data.results || [])
          .filter(
            (m: { backdrop_path?: string; vote_average?: number }) =>
              Boolean(m.backdrop_path) && (m.vote_average || 0) >= 6.5
          )
          .slice(0, 12)
          .map((m: { backdrop_path: string; title?: string; original_title?: string }) => ({
            url: applyCorsProxy(
              `https://image.tmdb.org/t/p/original${m.backdrop_path}`,
              config
            ),
            title: m.title || m.original_title || 'Featured Cinema',
          }));
        if (candidates.length > 0) {
          cachedPool = candidates;
          cachedAt = now;
          cachedApiKey = apiKey;
        }
      }
    } else if (!apiKey) {
      cachedPool = null;
      cachedApiKey = '';
    }

    if (cachedPool && cachedPool.length > 0) {
      const picked = cachedPool[Math.floor(Math.random() * cachedPool.length)];
      return NextResponse.json(
        {
          url: picked.url,
          title: picked.title,
          source: 'tmdb',
        },
        {
          headers: {
            'Cache-Control': 'no-store',
          },
        }
      );
    }
  } catch (error) {
    console.warn('TMDB login wallpaper fallback to Bing UHD:', error);
  }

  // 2. 兜底：微软 Bing 4K UHD 原图（移除低清 Picsum）
  try {
    const randomIdx = Math.floor(Math.random() * 8);
    const response = await fetch(
      `https://www.bing.com/HPImageArchive.aspx?format=js&idx=${randomIdx}&n=1&mkt=zh-CN`,
      { cache: 'no-store', signal: AbortSignal.timeout(5000) }
    );
    if (response.ok) {
      const data = await response.json();
      if (data.images && data.images[0]) {
        const rawUrl: string = data.images[0].url;
        const uhdUrl = rawUrl.replace('_1920x1080.jpg', '_UHD.jpg');
        return NextResponse.json(
          {
            url: `https://www.bing.com${uhdUrl}`,
            copyright: data.images[0].copyright,
            title: data.images[0].title,
            source: 'bing-uhd',
          },
          {
            headers: {
              'Cache-Control': 'public, max-age=600, s-maxage=600',
            },
          }
        );
      }
    }
  } catch (error) {
    console.error('Error fetching Bing UHD wallpaper:', error);
  }

  return NextResponse.json({ url: '', source: 'none' });
}
