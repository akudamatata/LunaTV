import { NextResponse } from 'next/server';
import { getConfig } from '@/lib/config';
import { applyCorsProxy } from '@/lib/tmdb.client';

export const runtime = 'nodejs';
export const revalidate = 600;

export async function GET() {
  // 1. 优先使用 TMDB 本周热门电影原图 (original) 剧照，与影院首页风格统一
  try {
    const config = await getConfig();
    const apiKey = config.SiteConfig?.TMDBApiKey || process.env.TMDB_API_KEY;
    if (apiKey) {
      const res = await fetch(
        applyCorsProxy(
          `https://api.themoviedb.org/3/trending/movie/week?api_key=${apiKey}&language=zh-CN`,
          config
        ),
        { next: { revalidate: 3600 }, signal: AbortSignal.timeout(5000) }
      );
      if (res.ok) {
        const data = await res.json();
        const candidates = (data.results || []).filter(
          (m: { backdrop_path?: string; vote_average?: number }) =>
            Boolean(m.backdrop_path) && (m.vote_average || 0) >= 6.5
        );
        if (candidates.length > 0) {
          const picked = candidates[Math.floor(Math.random() * Math.min(10, candidates.length))];
          const imageUrl = applyCorsProxy(
            `https://image.tmdb.org/t/p/original${picked.backdrop_path}`,
            config
          );
          return NextResponse.json(
            {
              url: imageUrl,
              title: picked.title || picked.original_title || 'Featured Cinema',
              source: 'tmdb',
            },
            {
              headers: {
                'Cache-Control': 'public, max-age=600, s-maxage=600',
              },
            }
          );
        }
      }
    }
  } catch (error) {
    console.warn('TMDB login wallpaper fallback to Bing UHD:', error);
  }

  // 2. 兜底：微软 Bing 4K UHD 原图（移除低清 Picsum）
  try {
    const randomIdx = Math.floor(Math.random() * 8);
    const response = await fetch(
      `https://www.bing.com/HPImageArchive.aspx?format=js&idx=${randomIdx}&n=1&mkt=zh-CN`,
      { next: { revalidate: 600 }, signal: AbortSignal.timeout(5000) }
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
