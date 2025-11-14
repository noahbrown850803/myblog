import { fetchJson } from '../services/dataService.js';
import { getItem, setItem } from '../services/storageService.js';

const BOOK_OVERRIDES_KEY = 'books:overrides';

/**
 * 初始化书单编辑页面：加载书籍信息并绑定保存
 * @returns {Promise<void>} 初始化完成
 * @throws {Error} 当加载失败或找不到书籍时抛出异常
 */
export async function initBookEditPage() {
  const bookId = getQueryParam('book');
  const titleEl = document.getElementById('title');
  const authorEl = document.getElementById('author');
  const categoryEl = document.getElementById('category');
  const coverEl = document.getElementById('cover');
  const saveBtn = document.getElementById('save-btn');
  const backEl = document.getElementById('back-link');
  if (!titleEl || !saveBtn) return;
  try {
    const base = await safeFetchBooks();
    const dict = getBookOverrides();
    const seed = base.find(b => b.id === bookId) || null;
    const merged = mergeBook(seed, dict[bookId]);
    if (!merged) throw new Error('未找到书籍');
    titleEl.value = merged.title || '';
    authorEl.value = merged.author || '';
    categoryEl.value = merged.category || '';
    coverEl.value = merged.cover || '';
    if (backEl) backEl.href = `./book.html?book=${bookId}`;
  } catch (e) {
    // 保持空态，提示用户返回
  }

  saveBtn.addEventListener('click', () => {
    const partial = {
      title: String(titleEl.value || ''),
      author: String(authorEl.value || ''),
      category: String(categoryEl.value || ''),
      cover: String(coverEl.value || '')
    };
    saveBookOverride(bookId, partial);
    window.location.href = `./book.html?book=${bookId}`;
  });
}

/**
 * 安全读取书单种子
 * @returns {Promise<Array>} 书籍列表；失败返回空数组
 */
export async function safeFetchBooks() {
  try {
    const data = await fetchJson('../assets/data/books.json');
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

/**
 * 获取所有书本的覆盖字典
 * @returns {Object} 覆盖字典 { [bookId]: partial }
 */
export function getBookOverrides() {
  return getItem(BOOK_OVERRIDES_KEY) || {};
}

/**
 * 保存某书本覆盖
 * @param {string} bookId 书籍 ID
 * @param {Object} partial 覆盖的字段
 * @returns {void}
 */
export function saveBookOverride(bookId, partial) {
  const dict = getBookOverrides();
  dict[bookId] = { ...(dict[bookId] || {}), ...(partial || {}) };
  setItem(BOOK_OVERRIDES_KEY, dict);
}

/**
 * 读取查询参数
 * @param {string} key 参数名
 * @returns {string} 参数值或空串
 */
export function getQueryParam(key) {
  try {
    const url = new URL(window.location.href);
    return url.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

/**
 * 合并书籍对象
 * @param {Object|null} base 基础对象
 * @param {Object|undefined} override 覆盖对象
 * @returns {Object|null} 合并结果
 */
export function mergeBook(base, override) {
  if (!base && !override) return null;
  return { ...(base || {}), ...(override || {}) };
}

// 自动初始化
initBookEditPage();