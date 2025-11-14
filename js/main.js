/**
 * 节流函数
 * @param {Function} fn 待节流的函数
 * @param {number} wait 间隔毫秒，默认 200ms
 * @returns {Function} 包装后的函数
 */
export function throttle(fn, wait = 200) {
  let last = 0;
  return function throttled(...args) {
    const now = Date.now();
    if (now - last >= wait) {
      last = now;
      return fn.apply(this, args);
    }
  };
}

/**
 * 防抖函数
 * @param {Function} fn 待防抖的函数
 * @param {number} delay 延迟毫秒，默认 200ms
 * @returns {Function} 包装后的函数
 */
export function debounce(fn, delay = 200) {
  let timer = null;
  return function debounced(...args) {
    clearTimeout(timer);
    timer = setTimeout(() => fn.apply(this, args), delay);
  };
}

/**
 * 初始化基础交互（首页进入按钮）
 * @returns {void}
 */
export function initBaseInteractions() {
  const enterBtn = document.getElementById('enter-btn');
  if (enterBtn) {
    enterBtn.addEventListener('click', () => {
      window.location.href = './pages/about.html';
    });
  }
}

// 立即初始化基础交互
initBaseInteractions();