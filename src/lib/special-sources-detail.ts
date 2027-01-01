/* eslint-disable @typescript-eslint/no-explicit-any */

import { getConfig } from '@/lib/config';
import { SearchResult } from '@/lib/types';

export async function getSpecialSourceDetail(
  _source: string,
  _id: string
): Promise<SearchResult | null> {
  return null;
}

/**
 * 检查是否是特殊源
 */
export function isSpecialSource(_source: string): boolean {
  return false;
}
