const cache = new Map();

/**
 * 加载并缓存静态 JSON 数据
 * @param {string} path 相对路径，如 'assets/data/photos.json'
 * @returns {Promise<any>} 返回解析后的 JSON 对象
 * @throws {Error} 网络错误或解析失败时抛出异常
 */
export async function fetchJson(path) {
  if (!path || typeof path !== 'string') {
    throw new Error('无效的路径参数');
  }
  if (cache.has(path)) return cache.get(path);

  const p = (async () => {
    const res = await fetch(path, { headers: { 'accept': 'application/json' } });
    if (!res.ok) {
      throw new Error(`网络错误：${res.status}`);
    }
    try {
      const data = await res.json();
      return data;
    } catch (e) {
      throw new Error('JSON 解析失败');
    }
  })();

  cache.set(path, p);
  return p;
}

/**
 * 分页获取数据
 * @param {Array} list 原始数据数组
 * @param {number} page 当前页码，从 1 开始
 * @param {number} pageSize 每页数量
 * @returns {{items:Array, hasMore:boolean}} 当前页数据与是否有更多
 */
export function paginate(list, page, pageSize) {
  const safeList = Array.isArray(list) ? list : [];
  const p = Math.max(1, Number(page) || 1);
  const size = Math.max(1, Number(pageSize) || 1);
  const start = (p - 1) * size;
  const end = start + size;
  const items = safeList.slice(start, end);
  const hasMore = end < safeList.length;
  return { items, hasMore };
}