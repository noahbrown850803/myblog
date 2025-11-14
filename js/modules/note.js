import { fetchJson } from '../services/dataService.js';

/**
 * 初始化笔记详情页面：解析参数并渲染内容
 * @returns {Promise<void>} 初始化完成
 * @throws {Error} 当数据加载失败或找不到笔记时抛出异常
 */
export async function initNotePage() {
  const bookId = getQueryParam('book');
  const noteId = getQueryParam('note');
  const titleEl = document.getElementById('note-title');
  const timeEl = document.getElementById('note-time');
  const contentEl = document.getElementById('note-content');
  const backEl = document.getElementById('back-link');
  if (!titleEl || !timeEl || !contentEl) return;
  try {
    const books = await fetchJson('../assets/data/books.json');
    const book = books.find(b => b.id === bookId);
    const note = book?.notes?.find(n => n.id === noteId);
    if (!book || !note) throw new Error('未找到笔记');
    titleEl.textContent = book.title;
    timeEl.textContent = formatChinaDate(note.updatedAt || note.createdAt);
    contentEl.textContent = String(note.content || '');
    if (backEl) backEl.href = `./books.html?book=${book.id}`;
  } catch (e) {
    titleEl.textContent = '笔记详情';
    timeEl.textContent = '';
    contentEl.textContent = '加载失败或未找到对应笔记。';
  }
}

/**
 * 读取查询参数
 * @param {string} key 参数名
 * @returns {string} 参数值；不存在时返回空字符串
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
 * 按中国时区格式化时间（YYYY-MM-DD HH:mm:SS）
 * @param {string|number|Date} input 时间输入（ISO 字符串、时间戳或 Date）
 * @returns {string} 格式化后的字符串
 * @throws {Error} 当输入无法被解析为合法时间时抛出异常
 */
export function formatChinaDate(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (isNaN(d.getTime())) throw new Error('非法时间输入');
  const parts = new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
    hour12: false
  }).formatToParts(d);
  const get = (type) => parts.find(p => p.type === type)?.value || '';
  const yyyy = get('year');
  const mm = get('month');
  const dd = get('day');
  const hh = get('hour');
  const min = get('minute');
  const ss = get('second');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss}`;
}

// 自动初始化
initNotePage();