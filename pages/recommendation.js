(() => {
  const UNKNOWN_DAYS = 3;

  window.renderRecommendation = function (container, selectedFood) {
    if (!selectedFood || typeof selectedFood !== 'object') {
      container.innerHTML = `
        <header class="page-header">
          <h1>储存推荐</h1>
          <p class="muted">还没有待处理的食材，请先选择或识别食材。</p>
        </header>
        <button class="btn primary" type="button" data-action="home">返回首页</button>
      `;
      container.querySelector('[data-action="home"]').addEventListener('click', () => window.SG.showPage('home'));
      return;
    }

    container.innerHTML = `
      <header class="page-header">
        <h1>储存推荐</h1>
        <p class="muted">根据食材提供日常储存参考，可修改名称查看其他建议。</p>
      </header>
      <section class="card recommendation-food">
        <div class="recommendation-image-wrap">
          <img class="recommendation-image hidden" alt="待储存食材">
          <span class="recommendation-image-placeholder">🥬</span>
        </div>
        <div class="recommendation-food-details">
          <label for="recommendation-name">食材名称</label>
          <input id="recommendation-name" type="text" maxlength="40" autocomplete="off" required>
          <p class="muted recognition-freshness"></p>
        </div>
      </section>
      <section class="card">
        <h2>储存建议</h2>
        <dl class="recommendation-details">
          <div><dt>类别</dt><dd data-value="category"></dd></div>
          <div><dt>储存方式</dt><dd data-value="method"></dd></div>
          <div><dt>建议位置</dt><dd data-value="location"></dd></div>
          <div><dt>处理建议</dt><dd data-value="handling"></dd></div>
          <div><dt>参考食用周期</dt><dd data-value="period"></dd></div>
        </dl>
        <p class="muted recommendation-caveat">以上期限为便于管理的估算提醒，不是食品安全保证。实际情况受成熟度、完整程度和冰箱温度影响；请优先遵循包装标签及可靠食品储存指导，食用前检查状态。</p>
      </section>
      <section class="card">
        <h2>份量与计划</h2>
        <div class="recommendation-input-row">
          <label for="recommendation-weight">重量（克）</label>
          <input id="recommendation-weight" type="number" min="1" max="100000" step="1" inputmode="numeric" required>
        </div>
        <div class="recommendation-input-row">
          <label for="recommendation-diners">用餐人数（选填）</label>
          <input id="recommendation-diners" type="number" min="1" max="20" step="1" inputmode="numeric" placeholder="例如：2">
        </div>
        <p class="muted recommendation-plan" aria-live="polite"></p>
        <button class="btn primary" type="button" data-action="save">存入冰箱</button>
        <button class="btn" type="button" data-action="fridge">返回我的冰箱</button>
        <p class="recommendation-message" role="status" aria-live="polite"></p>
      </section>
    `;

    const nameInput = container.querySelector('#recommendation-name');
    const weightInput = container.querySelector('#recommendation-weight');
    const dinersInput = container.querySelector('#recommendation-diners');
    const freshness = container.querySelector('.recognition-freshness');
    const image = container.querySelector('.recommendation-image');
    const imagePlaceholder = container.querySelector('.recommendation-image-placeholder');
    const plan = container.querySelector('.recommendation-plan');
    const message = container.querySelector('.recommendation-message');
    const saveButton = container.querySelector('[data-action="save"]');

    nameInput.value = String(selectedFood.name || '');
    weightInput.value = validInitialWeight(selectedFood.weight);
    freshness.textContent = selectedFood.freshness
      ? `新鲜度参考：${selectedFood.freshness}${selectedFood.freshnessNote ? `。${selectedFood.freshnessNote}` : ''}`
      : '新鲜度：未评估（请根据实际外观判断）';
    if (selectedFood.image) {
      image.src = selectedFood.image;
      image.classList.remove('hidden');
      imagePlaceholder.classList.add('hidden');
      image.addEventListener('error', () => {
        image.classList.add('hidden');
        imagePlaceholder.classList.remove('hidden');
      }, { once: true });
    }

    function currentInfo() {
      return window.SG.findFoodInfo(nameInput.value);
    }

    function updateRecommendation() {
      const info = currentInfo();
      const values = {
        category: info ? info.category : (selectedFood.category || '未分类'),
        method: info ? info.storageMethod : '通用建议：保持食材完整、干燥并尽快使用',
        location: info ? info.storageLocation : '请根据食材特性及包装说明选择合适位置',
        handling: info ? info.handling : '暂未收录该食材。可修改名称重新匹配；储存前检查外观并遵循包装说明。',
        period: info ? `约 ${info.storageDays} 天（管理提醒）` : `约 ${UNKNOWN_DAYS} 天（通用提醒）`
      };
      Object.keys(values).forEach(key => {
        container.querySelector(`[data-value="${key}"]`).textContent = values[key];
      });
      plan.textContent = updateMealPlan(weightInput.value, dinersInput.value);
    }

    nameInput.addEventListener('input', updateRecommendation);
    weightInput.addEventListener('input', updateRecommendation);
    dinersInput.addEventListener('input', updateRecommendation);
    updateRecommendation();

    saveButton.addEventListener('click', () => {
      const name = nameInput.value.trim();
      const weight = Number(weightInput.value);
      const diners = dinersInput.value === '' ? null : Number(dinersInput.value);
      if (!name) {
        setMessage(message, '请填写食材名称。', true);
        nameInput.focus();
        return;
      }
      if (!Number.isInteger(weight) || weight < 1 || weight > 100000) {
        setMessage(message, '重量需填写 1 至 100000 克的整数。', true);
        weightInput.focus();
        return;
      }
      if (diners !== null && (!Number.isInteger(diners) || diners < 1 || diners > 20)) {
        setMessage(message, '用餐人数需填写 1 至 20 的整数，或留空。', true);
        dinersInput.focus();
        return;
      }

      const info = currentInfo();
      const today = window.SG.today();
      const storageDays = info ? info.storageDays : UNKNOWN_DAYS;
      saveButton.disabled = true;
      try {
        window.SG.addFood({
          id: 'food_' + Date.now(),
          name,
          image: typeof selectedFood.image === 'string' ? selectedFood.image : '',
          category: info ? info.category : (selectedFood.category || '蔬菜'),
          weight,
          freshness: selectedFood.freshness || '未知',
          storageMethod: info ? info.storageMethod : '通用建议',
          addDate: today,
          expireDate: window.SG.addDays(today, storageDays),
          status: '未食用'
        });
        setMessage(message, '已存入冰箱！可前往“我的冰箱”查看。', false);
        saveButton.textContent = '已存入冰箱';
        saveButton.disabled = true;
      } catch (error) {
        console.error('保存食材失败：', error);
        setMessage(message, '存入失败，请检查浏览器存储空间后重试。', true);
        saveButton.disabled = false;
      }
    });

    container.querySelector('[data-action="fridge"]').addEventListener('click', () => window.SG.showPage('fridge'));
  };

  function validInitialWeight(weight) {
    const value = Number(weight);
    return Number.isInteger(value) && value >= 1 && value <= 100000 ? value : 500;
  }

  function updateMealPlan(weight, diners) {
    const grams = Number(weight);
    const people = Number(diners);
    if (!Number.isInteger(grams) || grams < 1 || !Number.isInteger(people) || people < 1) {
      return '填写用餐人数后，可查看按重量平均分配的简单份量提示。';
    }
    return `按重量平均分配，约每人 ${Math.round(grams / people)} 克；实际份量请按食谱和用餐情况调整。`;
  }

  function setMessage(element, text, isError) {
    element.textContent = text;
    element.classList.toggle('is-error', isError);
  }
})();
