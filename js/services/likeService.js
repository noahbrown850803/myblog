import { getItem, setItem } from './storageService.js';

const LIKE_KEY_PREFIX = 'like:photo:';

/**
 * 读取某图片是否已点赞
 * @param {string|number} photoId 图片唯一标识
 * @returns {boolean} 是否点赞
 */
export function isLiked(photoId) {
  const key = `${LIKE_KEY_PREFIX}${photoId}`;
  return Boolean(getItem(key));
}

/**
 * 切换点赞状态
 * @param {string|number} photoId 图片唯一标识
 * @returns {boolean} 切换后的状态（true 为已点赞）
 */
export function toggleLike(photoId) {
  const key = `${LIKE_KEY_PREFIX}${photoId}`;
  const next = !isLiked(photoId);
  setItem(key, next ? 1 : 0);
  return next;
}

/**
 * 计算展示的点赞数（与初始值合并）
 * @param {number} initial 初始展示计数（静态数据）
 * @param {string|number} photoId 图片唯一标识
 * @returns {number} 展示用计数（不保证全站真实）
 */
export function getDisplayCount(initial, photoId) {
  const base = Math.max(0, Number(initial) || 0);
  return base + (isLiked(photoId) ? 1 : 0);
}