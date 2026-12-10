
(function () {
    window.renderSettings = function (container) {
      const SG = window.SG;
      const foods = SG.getFoods();
      const KEY = 'sg_reminder_enabled';
  
      const reminderOn = localStorage.getItem(KEY) !== 'false';
  
      container.innerHTML = `
        <div class="page-header">
          <h1>设置</h1>
          <p class="muted">管理应用偏好与本地数据</p>
        </div>
  
        <div class="card">
          <h2>冰箱数据</h2>
          <div class="row-between">
            <span>已保存食材</span>
            <strong>${foods.length} 种</strong>
          </div>
          <button class="btn" id="export-foods">导出食材数据</button>
        </div>
  
        <div class="card">
          <h2>提醒设置</h2>
          <div class="row-between">
            <span>临期食材提醒</span>
            <label>
              <input type="checkbox" id="reminder-toggle"
                ${reminderOn ? 'checked' : ''}>
              开启
            </label>
          </div>
          <p class="muted">开启后可在首页查看临期食材提示。</p>
        </div>
  
        <div class="card">
          <h2>数据管理</h2>
          <p class="muted">食材数据保存在当前设备浏览器本地。</p>
          <button class="btn" id="clear-foods"
            style="color:var(--danger)">清空全部食材数据</button>
        </div>
  
        <div class="card">
          <h2>关于蔬谷鲜察</h2>
          <p class="muted">蔬谷鲜察：让每一份食材都新鲜可见。</p>
          <p class="muted">版本：1.0.0</p>
          <p class="muted">本项目为课程设计演示网页。</p>
        </div>
      `;
  
      container.querySelector('#reminder-toggle').addEventListener('change', e => {
        localStorage.setItem(KEY, String(e.target.checked));
      });
  
      container.querySelector('#export-foods').addEventListener('click', () => {
        const data = JSON.stringify(SG.getFoods(), null, 2);
        const blob = new Blob([data], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = '蔬谷鲜察食材数据.json';
        a.click();
        URL.revokeObjectURL(url);
      });
  
      container.querySelector('#clear-foods').addEventListener('click', () => {
        if (!confirm('确定清空全部食材数据吗？此操作不可恢复。')) return;
        SG.saveFoods([]);
        SG.showPage('settings');
      });
    };
  })();
  