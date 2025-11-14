const NAMESPACE = 'pbw';

/**
 * 生成命名空间键
 * @param {string} key 业务键名
 * @returns {string} 带命名空间的完整键名
 */
function nsKey(key) {
  return `${NAMESPACE}:${key}`;
}

/**
 * 读取本地存储中的值
 * @param {string} key 键名（不含命名空间）
 * @returns {any} 返回解析后的值；不存在时返回 null
 */
export function getItem(key) {
  try {
    const raw = localStorage.getItem(nsKey(key));
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

/**
 * 写入本地存储
 * @param {string} key 键名（不含命名空间）
 * @param {any} value 将被 JSON 序列化的值
 * @returns {void}
 */
export function setItem(key, value) {
  try {
    localStorage.setItem(nsKey(key), JSON.stringify(value));
  } catch (e) {
    // 忽略写入异常（如 Safari 隐私模式）
  }
}

/**
 * 删除本地存储中的值
 * @param {string} key 键名（不含命名空间）
 * @returns {void}
 */
export function removeItem(key) {
  try {
    localStorage.removeItem(nsKey(key));
  } catch (e) {
    // 忽略
  }
}

/**
 * 判断键是否存在
 * @param {string} key 键名（不含命名空间）
 * @returns {boolean} 是否存在
 */
export function hasItem(key) {
  try {
    return localStorage.getItem(nsKey(key)) !== null;
  } catch (e) {
    return false;
  }
}