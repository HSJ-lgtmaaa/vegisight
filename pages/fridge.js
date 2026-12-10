
(function () {
    window.renderFridge = function (container) {
      const SG = window.SG;
      let foods = SG.getFoods().filter(food => food.status !== '已吃完');
  
      function escapeHtml(value) {
        return String(value ?? '').replace(/[&<>"']/g, char => ({
          '&': '&amp;',
          '<': '&lt;',
          '>': '&gt;',
          '"': '&quot;',
          "'": '&#39;'
        }[char]));
      }
  
      function getDays(date) {
        if (!date) return 999;
        const target = new Date(date + 'T00:00:00');
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        return Math.ceil((target - today) / 86400000);
      }
  
      function getStatus(food) {
        const days = getDays(food.expireDate);
        if (days < 0) return { text: '已过期', className: 'danger' };
        if (days <= 3) return { text: '即将过期', className: 'warning' };
        return { text: '新鲜', className: 'success' };
      }
  
      function render() {
        foods = SG.getFoods().filter(food => food.status !== '已吃完');
  
        const keyword = container.querySelector('#fridge-search')?.value || '';
        const category = container.querySelector('#fridge-category')?.value || '全部';
  
        const filtered = foods.filter(food => {
          return food.name.toLowerCase().includes(keyword.trim().toLowerCase())
            && (category === '全部' || food.category === category);
        });
  
        const expired = foods.filter(food => getDays(food.expireDate) < 0).length;
        const warning = foods.filter(food => {
          const days = getDays(food.expireDate);
          return days >= 0 && days <= 3;
        }).length;
  
        const categories = ['全部', ...new Set(foods.map(food => food.category || '其他'))];
  
        container.innerHTML = `
          <div class="page-header">
            <h1>我的冰箱</h1>
            <p class="muted">管理食材，减少浪费，让每一份新鲜都不被辜负。</p>
          </div>
  
          <div class="card">
            <div class="row-between">
              <div>
                <p class="muted">当前食材</p>
                <h2>${foods.length} 种</h2>
              </div>
              <div>
                <p class="muted">即将过期</p>
                <h2 style="color:var(--warning)">${warning} 种</h2>
              </div>
              <div>
                <p class="muted">已经过期</p>
                <h2 style="color:var(--danger)">${expired} 种</h2>
              </div>
            </div>
          </div>
  
          <div class="card">
            <h2>食材管理</h2>
            <input
              id="fridge-search"
              type="text"
              placeholder="搜索食材名称..."
              style="width:100%;padding:12px;border:1px solid #ddd;border-radius:12px;"
              value="${escapeHtml(keyword)}"
            />
            <select id="fridge-category">
              ${categories.map(item => `
                <option value="${escapeHtml(item)}" ${category === item ? 'selected' : ''}>
                  ${escapeHtml(item)}
                </option>
              `).join('')}
            </select>
          </div>
  
          <div class="card">
            <div class="row-between">
              <h2>冰箱里的食材</h2>
              <span class="muted">${filtered.length} 项</span>
            </div>
  
            ${filtered.length ? filtered.map(food => {
              const status = getStatus(food);
              const days = getDays(food.expireDate);
  
              return `
                <div class="food-card">
                  ${food.image ? `
                    <img src="${escapeHtml(food.image)}"
                      alt="${escapeHtml(food.name)}"
                      style="width:64px;height:64px;object-fit:cover;border-radius:10px;">
                  ` : `
                    <div style="width:64px;height:64px;border-radius:10px;background:#f3f3ed;display:flex;align-items:center;justify-content:center;font-size:26px;">🥬</div>
                  `}
  
                  <div class="food-info">
                    <strong>${escapeHtml(food.name)}</strong>
                    <p class="muted">
                      ${escapeHtml(food.category || '其他')}
                      · ${escapeHtml(food.weight || 0)} 克
                    </p>
                    <p class="muted">
                      到期日期：${escapeHtml(food.expireDate || '未设置')}
                    </p>
                    <span class="tag ${status.className}">${status.text}</span>
                    <p class="muted">
                      ${days < 0 ? `已过期 ${Math.abs(days)} 天` : `剩余 ${days} 天`}
                    </p>
                  </div>
  
                  <div style="display:flex;flex-direction:column;gap:6px;">
                    <button class="link" data-action="eat" data-id="${escapeHtml(food.id)}">吃完</button>
                    <button class="link" style="color:var(--danger)" data-action="delete" data-id="${escapeHtml(food.id)}">删除</button>
                  </div>
                </div>
              `;
            }).join('') : `
              <div style="text-align:center;padding:30px 10px;">
                <div style="font-size:42px;">🧊</div>
                <p>暂时没有找到食材</p>
                <p class="muted">可以去首页添加食材，开始管理你的冰箱。</p>
                <button class="btn primary" id="go-home">去添加食材</button>
              </div>
            `}
          </div>
        `;
  
        bindEvents();
      }
  
      function bindEvents() {
        const search = container.querySelector('#fridge-search');
        const category = container.querySelector('#fridge-category');
  
        search?.addEventListener('input', render);
        category?.addEventListener('change', render);
  
        container.querySelectorAll('[data-action]').forEach(button => {
          button.addEventListener('click', () => {
            const id = button.dataset.id;
            const action = button.dataset.action;
            const allFoods = SG.getFoods();
            const index = allFoods.findIndex(food => String(food.id) === String(id));
  
            if (index === -1) return;
  
            if (action === 'eat') {
              allFoods[index].status = '已吃完';
            } else if (action === 'delete') {
              if (!confirm('确定要删除这份食材吗？')) return;
              allFoods.splice(index, 1);
            }
  
            SG.saveFoods(allFoods);
            render();
          });
        });
  
        container.querySelector('#go-home')?.addEventListener('click', () => {
          SG.showPage('home');
        });
      }
  
      render();
    };
  })();
  