window.renderHome = function (container) {
  const foods = window.SG.getFoods().filter(f => f.status !== '已吃完');
  const expiring = foods
    .slice()
    .sort((a, b) => String(a.expireDate).localeCompare(String(b.expireDate)))
    .slice(0, 3);

  const cards = expiring.length ? expiring.map(f => {
    const expire = new Date(f.expireDate + 'T00:00:00');
    const today = new Date(new Date().toDateString());
    const days = Math.ceil((expire - today) / 86400000);
    const cls = days <= 1 ? 'danger' : days <= 3 ? 'warning' : 'success';
    return `
      <div class="food-card">
        <div><strong>${f.name}</strong><p class="muted">剩余 ${days} 天 · ${f.expireDate}</p></div>
        <span class="tag ${cls}">${days <= 1 ? '临期' : '正常'}</span>
      </div>`;
  }).join('') : '<p class="muted">暂无临期食材，先识别一份吧。</p>';

  container.innerHTML = `
    <header class="page-header">
      <h1>蔬谷鲜察</h1>
      <p class="muted">让每一份食材都新鲜可见</p>
    </header>

    <div class="card">
      <h2>拍照/上传识别</h2>
      <input id="home-file" type="file" accept="image/*" capture="environment">
      <div id="home-preview" class="muted">尚未选择图片</div>
      <button id="btn-recognize" class="btn primary">立即识别</button>
      <button id="btn-manual" class="btn">手动选择食材</button>
      <select id="manual-select" class="hidden">
        <option value="">请选择食材</option>
        <option>西红柿</option><option>生菜</option><option>西兰花</option>
        <option>黄瓜</option><option>苹果</option>
      </select>
    </div>

    <div class="card">
      <div class="row-between"><h2>临期食材提醒</h2><button id="btn-fridge" class="link">我的冰箱</button></div>
      ${cards}
    </div>

    <div class="card">
      <h2>功能说明</h2>
      <p class="muted">拍照识别 → 新鲜度参考 → 储存建议 → 存入冰箱日历。</p>
    </div>
  `;

  const fileInput = container.querySelector('#home-file');
  fileInput.addEventListener('change', () => {
    const file = fileInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      window.SG.pendingImageDataUrl = reader.result;
      container.querySelector('#home-preview').textContent = '已选择：' + file.name;
    };
    reader.readAsDataURL(file);
  });

  container.querySelector('#btn-recognize').addEventListener('click', () => {
    if (!window.SG.pendingImageDataUrl) {
      alert('请先拍照或上传图片；也可以手动选择食材。');
      return;
    }
    window.SG.showPage('recognition');
  });

  const manualSelect = container.querySelector('#manual-select');
  container.querySelector('#btn-manual').addEventListener('click', () => {
    manualSelect.classList.toggle('hidden');
  });
  manualSelect.addEventListener('change', () => {
    const name = manualSelect.value;
    if (!name) return;
    window.SG.selectedFood = {
      name, category: '蔬菜', weight: 500,
      freshness: '待评估', storageMethod: '冷藏', image: ''
    };
    window.SG.showPage('recommendation');
  });

  container.querySelector('#btn-fridge').addEventListener('click', () => {
    window.SG.showPage('fridge');
  });
};