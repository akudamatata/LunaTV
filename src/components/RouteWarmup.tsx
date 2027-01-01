'use client';

/**
 * 禁用首页挂载时的并发路由预热，避免抢占首屏连接池与阻塞导航切换。
 */
export default function RouteWarmup() {
  return null;
}
