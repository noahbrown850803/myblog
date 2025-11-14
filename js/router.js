/**
 * 设置导航高亮状态
 * @returns {void}
 */
export function setActiveNav() {
  const path = window.location.pathname;
  const file = path.substring(path.lastIndexOf('/') + 1) || 'index.html';
  const pageMap = new Map([
    ['index.html', 'home'],
    ['about.html', 'about'],
    ['travel.html', 'travel'],
    ['gallery.html', 'gallery'],
    ['books.html', 'books'],
    ['hobbies.html', 'hobbies'],
    ['pets.html', 'pets'],
  ]);

  const pageKey = pageMap.get(file);
  if (!pageKey) return;

  const links = document.querySelectorAll('.site-nav a');
  links.forEach((a) => {
    a.classList.toggle('active', a.getAttribute('data-page') === pageKey);
  });
}

// 页面加载后设置导航状态
setActiveNav();