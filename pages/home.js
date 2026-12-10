window.renderHome = function (container) {
  const foods = window.SG.getFoods().filter(f => f.status !== '已吃完');
  const expiring = foods
    .filter(f => calcDays(f.expireDate) <= 3)
    .slice()
    .sort((a, b) => String(a.expireDate).localeCompare(String(b.expireDate)))
    .slice(0, 3);

  const cardsHtml = expiring.length ? expiring.map(f => {
    const days = calcDays(f.expireDate);
    const cls = days <= 1 ? 'danger' : days <= 3 ? 'warning' : 'success';
    const text = days < 0 ? '已过期' : days === 0 ? '今天到期' : `剩余 ${days} 天`;
    const tag = days <= 1 ? '临期' : '正常';
    return `
      <div class="food-card">
        <div class="food-info">
          <strong>${escapeHtml(f.name)}</strong>
          <p class="muted">${text} · ${f.expireDate}</p>
        </div>
        <span class="tag ${cls}">${tag}</span>
      </div>`;
  }).join('') : '<p class="muted">暂无临期食材，先识别一份吧。</p>';

  container.innerHTML = `
    <header class="page-header">
      <h1>蔬谷鲜察</h1>
      <p class="muted">让每一份食材都新鲜可见</p>
    </header>

    <div class="card">
      <h2>拍照 / 上传识别</h2>
      <input id="home-file" class="file-input" type="file" accept="image/*" capture="environment">
      <div id="home-preview" class="preview-box muted">尚未选择图片</div>
      <button id="btn-recognize" class="btn primary">立即识别</button>
      <button id="btn-manual" class="btn">手动选择食材</button>
      <select id="manual-select" class="hidden">
        <option value="">请选择食材</option>
        <option>西红柿</option>
        <option>生菜</option>
        <option>西兰花</option>
        <option>黄瓜</option>
        <option>苹果</option>
      </select>
    </div>

    <div class="card">
      <div class="row-between">
        <h2>临期食材提醒</h2>
        <button id="btn-fridge" class="link">我的冰箱 &gt;</button>
      </div>
      ${cardsHtml}
    </div>

    <div class="card">
      <h2>功能说明</h2>
      <p class="muted">拍照识别 → 新鲜度参考 → 储存建议 → 存入冰箱日历。</p>
    </div>
  `;

  const fileInput = container.querySelector('#home-file');
  const preview = container.querySelector('#home-preview');
  const btnRecognize = container.querySelector('#btn-recognize');
  const btnManual = container.querySelector('#btn-manual');
  const manualSelect = container.querySelector('#manual-select');
  const btnFridge = container.querySelector('#btn-fridge');

  // 1. 上传：缩略图 + 文件名
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showTip(container, '请选择图片文件');
      fileInput.value = '';
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      window.SG.pendingImageDataUrl = reader.result;
      preview.classList.remove('muted');
      preview.innerHTML = `
        <img class="preview-img" src="${reader.result}" alt="食材预览">
        <p class="file-name">${escapeHtml(file.name)}</p>
      `;
    };
    reader.onerror = () => showTip(container, '图片读取失败，请重试');
    reader.readAsDataURL(file);
  });

  // 2. 立即识别：没图给页面内提示
  btnRecognize.addEventListener('click', () => {
    if (!window.SG.pendingImageDataUrl) {
      showTip(container, '请先拍照或上传图片；也可以手动选择食材。');
      return;
    }
    window.SG.showPage('recognition');
  });

  // 3. 手动选择：选完跳推荐页
  btnManual.addEventListener('click', () => {
    manualSelect.classList.toggle('hidden');
  });
  manualSelect.addEventListener('change', () => {
    const name = manualSelect.value;
    if (!name) return;
    window.SG.selectedFood = {
      name,
      category: '蔬菜',
      weight: 500,
      freshness: '待评估',
      storageMethod: '冷藏',
      image: ''
    };
    window.SG.showPage('recommendation');
  });

  btnFridge.addEventListener('click', () => window.SG.showPage('fridge'));
};

// 4. 剩余天数计算
function calcDays(expireDate) {
  if (!expireDate) return 0;
  const expire = new Date(expireDate + 'T00:00:00');
  const today = new Date(new Date().toDateString());
  return Math.ceil((expire - today) / 86400000);
}

// 防止名称里的特殊字符破坏 HTML
function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, s => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[s]));
}

// 页面内轻提示，替代 alert
function showTip(container, msg) {
  let tip = document.querySelector('.home-tip');
  if (!tip) {
    tip = document.createElement('div');
    tip.className = 'home-tip';
    document.body.appendChild(tip);
  }
  tip.textContent = msg;
  tip.classList.add('show');
  clearTimeout(tip._timer);
  tip._timer = setTimeout(() => tip.classList.remove('show'), 2500);
}