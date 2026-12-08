(function () {
  const PAGE_IDS = {
    home: 'page-home',
    recognition: 'page-recognition',
    recommendation: 'page-recommendation',
    fridge: 'page-fridge',
    settings: 'page-settings'
  };
  const FOOD_KEY = 'foods';
  const SG = window.SG = {};

  function formatDate(d) {
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }
  function today() { return formatDate(new Date()); }
  function addDays(dateStr, days) {
    const d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return formatDate(d);
  }
  function getFoods() {
    try { return JSON.parse(localStorage.getItem(FOOD_KEY) || '[]'); }
    catch (e) { return []; }
  }
  function saveFoods(foods) {
    localStorage.setItem(FOOD_KEY, JSON.stringify(foods));
  }
  function addFood(food) {
    const foods = getFoods();
    const item = {
      id: food.id || 'food_' + Date.now(),
      name: food.name || '未命名',
      image: food.image || '',
      category: food.category || '蔬菜',
      weight: Number(food.weight) || 0,
      freshness: food.freshness || '未知',
      storageMethod: food.storageMethod || '冷藏',
      addDate: food.addDate || today(),
      expireDate: food.expireDate || addDays(today(), 3),
      status: food.status || '未食用'
    };
    foods.push(item);
    saveFoods(foods);
    return item;
  }

  function showPage(page) {
    Object.values(PAGE_IDS).forEach(id => {
      document.getElementById(id).classList.add('hidden');
    });
    const target = document.getElementById(PAGE_IDS[page] || PAGE_IDS.home);
    target.classList.remove('hidden');
    document.querySelectorAll('.bottom-nav button').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.page === page);
    });
    mount(page, target);
  }

  function mount(page, container) {
    try {
      if (page === 'home' && window.renderHome) return window.renderHome(container);
      if (page === 'recognition' && window.renderRecognition) return window.renderRecognition(container);
      if (page === 'recommendation' && window.renderRecommendation) return window.renderRecommendation(container, SG.selectedFood);
      if (page === 'fridge' && window.renderFridge) return window.renderFridge(container);
      if (page === 'settings' && window.renderSettings) return window.renderSettings(container);
      container.innerHTML = '<div class="card"><h2>模块开发中</h2><p class="muted">该页面由对应成员接入。</p></div>';
    } catch (err) {
      console.error(err);
      container.innerHTML = '<div class="card"><h2>模块加载失败</h2><p class="muted">请查看控制台。</p></div>';
    }
  }

  SG.getFoods = getFoods;
  SG.saveFoods = saveFoods;
  SG.addFood = addFood;
  SG.showPage = showPage;
  SG.today = today;
  SG.addDays = addDays;
  SG.selectedFood = null;
  SG.pendingImageDataUrl = '';

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('.bottom-nav button').forEach(btn => {
      btn.addEventListener('click', () => showPage(btn.dataset.page));
    });
    showPage('home');
  });
})();