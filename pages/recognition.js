(() => {
  const samples = [
    { name: '西红柿', category: '蔬菜', freshness: '新鲜', storageMethod: '冷藏' },
    { name: '苹果', category: '水果', freshness: '较新鲜', storageMethod: '冷藏' },
    { name: '西兰花', category: '蔬菜', freshness: '一般', storageMethod: '冷藏' }
  ];
  let sampleIndex = 0;

  function loadStylesheet() {
    if (document.querySelector('[data-recognition-styles]')) return;
    const script = document.currentScript;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = script && script.src
      ? new URL('recognition.css', script.src).href
      : 'pages/recognition.css';
    link.dataset.recognitionStyles = 'true';
    document.head.appendChild(link);
  }

  function showMessage(element, message, isError) {
    element.textContent = message;
    element.classList.toggle('is-error', Boolean(isError));
  }

  function showPreview(container, imageDataUrl) {
    const preview = container.querySelector('#recognition-preview');
    preview.replaceChildren();
    if (!imageDataUrl) {
      preview.textContent = '选择图片后将在这里显示预览';
      preview.classList.add('is-empty');
      return;
    }

    const image = document.createElement('img');
    image.src = imageDataUrl;
    image.alt = '待识别食材图片预览';
    preview.classList.remove('is-empty');
    preview.appendChild(image);
  }

  function renderResult(container, food) {
    const result = container.querySelector('#recognition-result');
    result.replaceChildren();
    result.classList.remove('hidden');

    const title = document.createElement('h2');
    title.textContent = '演示识别结果';
    const image = document.createElement('img');
    image.className = 'sg-recognition-result-image';
    image.src = food.image;
    image.alt = food.name + '图片';

    const details = document.createElement('dl');
    [
      ['食材名称', food.name],
      ['类别', food.category],
      ['新鲜度参考', food.freshness],
      ['储存方式参考', food.storageMethod]
    ].forEach(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      details.appendChild(row);
    });

    const note = document.createElement('p');
    note.className = 'muted';
    note.textContent = '这是预设的演示结果，并非真实图像分析；新鲜度仅供参考。';
    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn primary';
    next.textContent = '查看储存建议';
    next.addEventListener('click', () => window.SG.showPage('recommendation'));

    result.append(title, image, details, note, next);
  }

  window.renderRecognition = function (container) {
    loadStylesheet();
    container.innerHTML = `
      <header class="page-header">
        <h1>食材识别</h1>
        <p class="muted">上传食材图片，查看预设的演示识别结果</p>
      </header>
      <section class="card sg-recognition-card">
        <h2>选择食材图片</h2>
        <input id="recognition-file" type="file" accept="image/*" capture="environment">
        <div id="recognition-preview" class="sg-recognition-preview is-empty" aria-live="polite"></div>
        <p id="recognition-message" class="muted sg-recognition-message" role="status" aria-live="polite"></p>
        <button id="recognition-submit" class="btn primary" type="button">开始演示识别</button>
      </section>
      <section id="recognition-result" class="card sg-recognition-result hidden" aria-live="polite"></section>
    `;

    const fileInput = container.querySelector('#recognition-file');
    const preview = container.querySelector('#recognition-preview');
    const message = container.querySelector('#recognition-message');
    const submit = container.querySelector('#recognition-submit');
    const initialImage = window.SG.pendingImageDataUrl || '';
    let selectionRevision = 0;
    showPreview(container, initialImage);
    if (initialImage) showMessage(message, '已载入首页选择的图片，可重新选择替换。');

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      const revision = ++selectionRevision;
      container.querySelector('#recognition-result').classList.add('hidden');
      window.SG.pendingImageDataUrl = '';
      showPreview(container, '');

      if (!file.type || !file.type.startsWith('image/')) {
        showMessage(message, '文件格式不受支持，请选择图片文件。', true);
        return;
      }

      showMessage(message, '正在读取图片…');
      const reader = new FileReader();
      reader.onerror = () => {
        if (revision !== selectionRevision) return;
        window.SG.pendingImageDataUrl = '';
        showPreview(container, '');
        showMessage(message, '图片读取失败，请重新选择。', true);
      };
      reader.onload = () => {
        if (revision !== selectionRevision) return;
        if (typeof reader.result !== 'string') {
          window.SG.pendingImageDataUrl = '';
          showPreview(container, '');
          showMessage(message, '图片读取失败，请重新选择。', true);
          return;
        }

        const image = new Image();
        image.onload = () => {
          if (revision !== selectionRevision) return;
          window.SG.pendingImageDataUrl = reader.result;
          showPreview(container, reader.result);
          showMessage(message, '图片已载入，可以开始演示识别。');
        };
        image.onerror = () => {
          if (revision !== selectionRevision) return;
          window.SG.pendingImageDataUrl = '';
          showPreview(container, '');
          showMessage(message, '无法预览该图片，请换一张常见格式的图片。', true);
        };
        image.src = reader.result;
      };
      reader.readAsDataURL(file);
    });

    submit.addEventListener('click', () => {
      const imageDataUrl = window.SG.pendingImageDataUrl;
      if (!imageDataUrl) {
        showMessage(message, '请先选择或拍摄一张图片。', true);
        return;
      }
      if (submit.disabled) return;

      submit.disabled = true;
      fileInput.disabled = true;
      showMessage(message, '正在生成演示结果…');
      window.setTimeout(() => {
        const sample = samples[sampleIndex % samples.length];
        sampleIndex += 1;
        const today = window.SG.today();
        const food = {
          id: 'food_' + Date.now(),
          name: sample.name,
          image: imageDataUrl,
          category: sample.category,
          weight: 500,
          freshness: sample.freshness,
          storageMethod: sample.storageMethod,
          addDate: today,
          expireDate: window.SG.addDays(today, 5),
          status: '未食用'
        };
        window.SG.selectedFood = food;
        renderResult(container, food);
        showMessage(message, '演示识别完成。结果为预设样例，不代表图片实际内容。');
        submit.disabled = false;
        fileInput.disabled = false;
      }, 350);
    });
  };
})();