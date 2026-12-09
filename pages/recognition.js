(() => {
  const MODEL_LABELS = [
    'apple', 'banana', 'orange', 'carrot', 'cucumber', 'tomato', 'broccoli',
    'spinach', 'bell_pepper', 'potato', 'sweet_potato', 'eggplant', 'zucchini',
    'okra', 'peas', 'corn', 'cauliflower', 'cabbage', 'lettuce', 'onion',
    'mango', 'pineapple', 'pomegranate', 'pear', 'kiwi', 'grapes',
    'strawberry', 'watermelon', 'lemon', 'fig'
  ];
  const MODEL_LABEL_NAMES = {
    apple: '苹果',
    banana: '香蕉',
    orange: '橙子',
    carrot: '胡萝卜',
    cucumber: '黄瓜',
    tomato: '西红柿',
    broccoli: '西兰花',
    spinach: '菠菜',
    bell_pepper: '彩椒',
    potato: '土豆',
    sweet_potato: '红薯',
    eggplant: '茄子',
    zucchini: '西葫芦',
    okra: '秋葵',
    peas: '豌豆',
    corn: '玉米',
    cauliflower: '花椰菜',
    cabbage: '卷心菜',
    lettuce: '生菜',
    onion: '洋葱',
    mango: '芒果',
    pineapple: '菠萝',
    pomegranate: '石榴',
    pear: '梨',
    kiwi: '猕猴桃',
    grapes: '葡萄',
    strawberry: '草莓',
    watermelon: '西瓜',
    lemon: '柠檬',
    fig: '无花果'
  };
  const FRUIT_LABELS = new Set([
    'apple', 'banana', 'orange', 'mango', 'pineapple', 'pomegranate',
    'pear', 'kiwi', 'grapes', 'strawberry', 'watermelon', 'lemon', 'fig'
  ]);
  const GREEN_APPLE_CONFUSERS = {
    kiwi: '猕猴桃',
    pear: '梨',
    cucumber: '黄瓜'
  };
  const CONFIDENCE_THRESHOLD = 0.6;
  const script = document.currentScript;
  const moduleUrl = script && script.src
    ? script.src
    : new URL('pages/recognition.js', document.baseURI).href;
  let runtimePromise = null;
  let modelPromise = null;

  function assetUrl(path) {
    return new URL(path, moduleUrl).href;
  }

  function loadStylesheet() {
    if (document.querySelector('[data-recognition-styles]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = assetUrl('recognition.css');
    link.dataset.recognitionStyles = 'true';
    document.head.appendChild(link);
  }

  function loadRuntime() {
    if (window.ort) return Promise.resolve();
    if (runtimePromise) return runtimePromise;

    runtimePromise = new Promise((resolve, reject) => {
      const scriptElement = document.createElement('script');
      scriptElement.src = assetUrl('../vendor/onnxruntime/ort.min.js');
      scriptElement.onload = () => {
        if (window.ort) {
          resolve();
          return;
        }
        runtimePromise = null;
        reject(new Error('本地推理引擎初始化失败，请确认运行库文件完整。'));
      };
      scriptElement.onerror = () => {
        runtimePromise = null;
        reject(new Error('本地推理引擎加载失败，请确认项目文件完整。'));
      };
      document.head.appendChild(scriptElement);
    });
    return runtimePromise;
  }

  function loadModel() {
    if (!modelPromise) {
      modelPromise = (async () => {
        await loadRuntime();
        window.ort.env.wasm.numThreads = 1;
        window.ort.env.wasm.wasmPaths = {
          'ort-wasm-simd.wasm': assetUrl('../vendor/onnxruntime/ort-wasm-simd.wasm')
        };
        return window.ort.InferenceSession.create(
          assetUrl('../assets/produce/produce-classifier.onnx'),
          { executionProviders: ['wasm'] }
        );
      })().catch(error => {
        modelPromise = null;
        throw error;
      });
    }
    return modelPromise;
  }

  function loadImage(src) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(new Error('无法解码该图片，请换一张常见格式的图片。'));
      image.src = src;
    });
  }

  function getGreenRatio(pixels) {
    let greenCount = 0;
    let colorCount = 0;
    for (let y = 16; y < 208; y += 4) {
      for (let x = 16; x < 208; x += 4) {
        const offset = (y * 224 + x) * 4;
        const red = pixels[offset];
        const green = pixels[offset + 1];
        const blue = pixels[offset + 2];
        const max = Math.max(red, green, blue);
        const min = Math.min(red, green, blue);
        const delta = max - min;
        if (max < 30 || delta / max < 0.12) continue;

        let hue = 0;
        if (delta > 0) {
          if (max === red) hue = 60 * (((green - blue) / delta) % 6);
          else if (max === green) hue = 60 * ((blue - red) / delta + 2);
          else hue = 60 * ((red - green) / delta + 4);
          if (hue < 0) hue += 360;
        }
        colorCount++;
        if (hue >= 70 && hue <= 170) greenCount++;
      }
    }
    return colorCount ? greenCount / colorCount : 0;
  }

  function estimateFreshness(pixels, label) {
    let sampleCount = 0;
    let discolorationCount = 0;
    let brightnessTotal = 0;
    let hasProminentTomatoSpot = false;
    const tomatoGridSize = 84;
    const tomatoGridLength = tomatoGridSize * tomatoGridSize;
    const neutralTomatoMask = label === 'tomato' ? new Uint8Array(tomatoGridLength) : null;
    const warmTomatoMask = label === 'tomato' ? new Uint8Array(tomatoGridLength) : null;
    const neutralBrightness = label === 'tomato' ? new Uint8Array(tomatoGridLength) : null;

    function getColor(x, y) {
      const offset = (y * 224 + x) * 4;
      const red = pixels[offset];
      const green = pixels[offset + 1];
      const blue = pixels[offset + 2];
      const max = Math.max(red, green, blue);
      const min = Math.min(red, green, blue);
      const delta = max - min;
      let hue = 0;
      if (delta > 0) {
        if (max === red) hue = 60 * (((green - blue) / delta) % 6);
        else if (max === green) hue = 60 * ((blue - red) / delta + 2);
        else hue = 60 * ((red - green) / delta + 4);
        if (hue < 0) hue += 360;
      }
      return {
        hue,
        saturation: max === 0 ? 0 : delta / max,
        brightness: max / 255
      };
    }

    // This color heuristic is for a classroom demo, not a food-safety assessment.
    for (let y = 28; y < 196; y += 2) {
      for (let x = 28; x < 196; x += 2) {
        const color = getColor(x, y);
        const isBroccoli = label === 'broccoli';
        const isColorSample = color.saturation >= 0.16 && color.brightness >= 0.08;
        const gridX = (x - 28) / 2;
        const gridY = (y - 28) / 2;
        const gridIndex = gridY * tomatoGridSize + gridX;

        if (neutralTomatoMask) {
          const isNeutralPatch = color.saturation < 0.16 && color.brightness > 0.48;
          const isDarkPatch = color.saturation < 0.4 && color.brightness < 0.14;
          neutralTomatoMask[gridIndex] = isNeutralPatch || isDarkPatch ? 1 : 0;
          neutralBrightness[gridIndex] = Math.round(color.brightness * 255);
          warmTomatoMask[gridIndex] =
            color.saturation >= 0.18 && (color.hue <= 60 || color.hue >= 330) ? 1 : 0;
        }

        if (!isColorSample) continue;
        sampleCount++;
        brightnessTotal += color.brightness;

        const hasDiscoloration = isBroccoli
          ? ((color.hue >= 20 && color.hue <= 70 && color.saturation >= 0.2 && color.brightness >= 0.25) ||
            (color.hue >= 10 && color.hue < 35 && color.saturation >= 0.22 && color.brightness < 0.42))
          : ((color.hue >= 12 && color.hue <= 45 && color.saturation >= 0.22 && color.brightness < 0.65) ||
            (color.brightness < 0.18 && color.saturation >= 0.12));
        if (hasDiscoloration) discolorationCount++;
      }
    }

    if (neutralTomatoMask && warmTomatoMask && neutralBrightness) {
      const visited = new Uint8Array(tomatoGridLength);
      for (let start = 0; start < tomatoGridLength; start++) {
        if (!neutralTomatoMask[start] || visited[start]) continue;

        const queue = [start];
        visited[start] = 1;
        let area = 0;
        let brightnessSum = 0;
        let touchesEdge = false;
        let touchesSideEdge = false;
        let warmBorderCount = 0;
        for (let index = 0; index < queue.length; index++) {
          const cell = queue[index];
          const x = cell % tomatoGridSize;
          const y = Math.floor(cell / tomatoGridSize);
          area++;
          brightnessSum += neutralBrightness[cell] / 255;
          if (x === 0 || y === 0 || x === tomatoGridSize - 1 || y === tomatoGridSize - 1) {
            touchesEdge = true;
          }
          if (x === 0 || x === tomatoGridSize - 1) touchesSideEdge = true;

          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nextX = x + dx;
              const nextY = y + dy;
              if (nextX < 0 || nextY < 0 || nextX >= tomatoGridSize || nextY >= tomatoGridSize) continue;
              const nextCell = nextY * tomatoGridSize + nextX;
              if (neutralTomatoMask[nextCell] && !visited[nextCell]) {
                visited[nextCell] = 1;
                queue.push(nextCell);
              } else if (warmTomatoMask[nextCell]) {
                warmBorderCount++;
              }
            }
          }
        }

        const enclosedSpot = !touchesEdge;
        const clippedSpot = touchesEdge && !touchesSideEdge &&
          area < tomatoGridLength * 0.05 && warmBorderCount >= 12;
        if ((enclosedSpot || clippedSpot) && area >= 6 &&
            area < tomatoGridLength * 0.2 && warmBorderCount >= 6) {
          sampleCount += area;
          discolorationCount += area;
          brightnessTotal += brightnessSum;
          if (area >= tomatoGridLength * 0.02 && warmBorderCount >= 20) {
            hasProminentTomatoSpot = true;
          }
        }
      }
    }

    const averageBrightness = sampleCount ? brightnessTotal / sampleCount : 0;
    if (sampleCount < 150 || averageBrightness < 0.2 || averageBrightness > 0.93) {
      return {
        label: '光线或颜色信息不足，请人工查看',
        note: '图片中的有效颜色信息不足或光线过暗/过亮，无法给出外观估算。'
      };
    }

    const ratio = discolorationCount / sampleCount;
    const thresholds = label === 'broccoli'
      ? [0.15, 0.4]
      : label === 'tomato'
        ? [0.07, 0.2]
        : [0.08, 0.2];
    let freshnessLabel;
    if (label === 'tomato' && hasProminentTomatoSpot) {
      freshnessLabel = '疑似灰白/暗色斑块，建议人工检查';
    } else if (ratio < thresholds[0]) freshnessLabel = '外观较新鲜（演示估算）';
    else if (ratio < thresholds[1]) freshnessLabel = '有少量疑似变色，建议尽快使用';
    else freshnessLabel = '疑似变色区域较多，建议仔细检查';

    const cue = label === 'broccoli'
      ? '黄褐/暗色'
      : hasProminentTomatoSpot ? '灰白/暗色集中斑块' : '褐/黑/灰色';
    return {
      label: freshnessLabel,
      note: `中央区域疑似${cue}特征约占有色采样区域的${Math.round(ratio * 100)}%。光线和背景会影响结果；这只是外观演示估算，不代表食品安全判断。`
    };
  }

  async function classifyImage(imageDataUrl) {
    const session = await loadModel();
    const image = await loadImage(imageDataUrl);
    const scale = 256 / Math.min(image.naturalWidth, image.naturalHeight);
    const width = image.naturalWidth * scale;
    const height = image.naturalHeight * scale;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('浏览器无法处理图片，请尝试更新浏览器。');

    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, (256 - width) / 2, (256 - height) / 2, width, height);
    const pixels = context.getImageData(16, 16, 224, 224).data;
    const inputData = new Float32Array(3 * 224 * 224);
    const mean = [0.485, 0.456, 0.406];
    const std = [0.229, 0.224, 0.225];

    for (let i = 0; i < 224 * 224; i++) {
      for (let channel = 0; channel < 3; channel++) {
        inputData[channel * 224 * 224 + i] =
          (pixels[i * 4 + channel] / 255 - mean[channel]) / std[channel];
      }
    }

    const input = new window.ort.Tensor('float32', inputData, [1, 3, 224, 224]);
    const output = await session.run({ input });
    const logits = output.logits.data;
    let bestIndex = 0;
    let maxLogit = -Infinity;
    for (let i = 0; i < logits.length; i++) {
      if (logits[i] > maxLogit) {
        maxLogit = logits[i];
        bestIndex = i;
      }
    }

    let total = 0;
    for (let i = 0; i < logits.length; i++) total += Math.exp(logits[i] - maxLogit);
    const confidence = 1 / total;
    const label = MODEL_LABELS[bestIndex];
    const appleConfidence = Math.exp(logits[MODEL_LABELS.indexOf('apple')] - maxLogit) / total;
    const greenRatio = getGreenRatio(pixels);
    const possibleGreenApple = label !== 'apple' &&
      Object.prototype.hasOwnProperty.call(GREEN_APPLE_CONFUSERS, label) &&
      appleConfidence >= 0.15 &&
      greenRatio >= 0.01;

    return {
      label,
      confidence,
      possibleGreenApple,
      appleConfidence,
      greenRatio,
      pixels
    };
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

  function createFood(label, imageDataUrl, freshness) {
    const info = {
      name: MODEL_LABEL_NAMES[label],
      category: FRUIT_LABELS.has(label) ? '水果' : '蔬菜'
    };
    const today = window.SG.today();
    return {
      id: 'food_' + Date.now(),
      name: info.name,
      image: imageDataUrl,
      category: info.category,
      weight: 500,
      freshness: freshness.label,
      freshnessNote: freshness.note,
      storageMethod: '冷藏',
      addDate: today,
      expireDate: window.SG.addDays(today, 3),
      status: '未食用'
    };
  }

  function renderResult(container, prediction, imageDataUrl) {
    const result = container.querySelector('#recognition-result');
    result.replaceChildren();
    result.classList.remove('hidden');

    const resultLabel = prediction.label;
    const food = {
      name: MODEL_LABEL_NAMES[resultLabel],
      category: FRUIT_LABELS.has(resultLabel) ? '水果' : '蔬菜'
    };
    const needsReview = prediction.confidence < CONFIDENCE_THRESHOLD || prediction.possibleGreenApple;
    const title = document.createElement('h2');
    title.textContent = food.name;

    const image = document.createElement('img');
    image.className = 'sg-recognition-result-image';
    image.src = imageDataUrl;
    image.alt = '上传的食材图片';

    const details = document.createElement('dl');
    const freshnessValue = estimateFreshness(prediction.pixels, resultLabel);
    const detailRows = [
      ['模型识别类别', food.name],
      ['类别', food.category],
      ['模型置信度', Math.round(prediction.confidence * 100) + '%'],
      ['外观新鲜度（演示估算）', freshnessValue.label]
    ];
    detailRows.forEach(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const description = document.createElement('dd');
      term.textContent = label;
      description.textContent = value;
      row.append(term, description);
      details.appendChild(row);
    });

    const freshnessNote = document.createElement('p');
    freshnessNote.className = 'muted sg-recognition-freshness-note';
    freshnessNote.textContent = freshnessValue.note;

    const note = document.createElement('p');
    note.className = 'muted sg-recognition-note';
    note.textContent = prediction.possibleGreenApple
      ? `模型识别为${GREEN_APPLE_CONFUSERS[prediction.label]}；绿色特征也可能来自青苹果，请核对类别。图片只在本机处理。`
      : needsReview
        ? '模型置信度较低，请核对识别类别；也可以从完整类别列表中手动更正。图片只在本机处理。'
        : '本地模型识别完成。请核对结果后继续；外观估算仅供课堂演示参考。';

    const select = document.createElement('select');
    select.id = 'recognition-correction';
    select.setAttribute('aria-label', '核对或更正食材类别');
    const defaultOption = document.createElement('option');
    defaultOption.value = '';
    defaultOption.textContent = '使用模型识别结果';
    select.appendChild(defaultOption);
    MODEL_LABELS.forEach(label => {
      const option = document.createElement('option');
      option.value = label;
      option.textContent = MODEL_LABEL_NAMES[label];
      select.appendChild(option);
    });

    const next = document.createElement('button');
    next.type = 'button';
    next.className = 'btn primary';
    next.textContent = needsReview ? '确认类别并查看储存建议' : '查看储存建议';
    select.addEventListener('change', () => {
      const selectedLabel = select.value || resultLabel;
      const selectedFreshness = estimateFreshness(prediction.pixels, selectedLabel);
      freshnessValueElement.textContent = selectedFreshness.label;
      freshnessNote.textContent = selectedFreshness.note;
    });
    next.addEventListener('click', () => {
      const label = select.value || resultLabel;
      window.SG.selectedFood = createFood(
        label,
        imageDataUrl,
        estimateFreshness(prediction.pixels, label)
      );
      window.SG.showPage('recommendation');
    });

    const freshnessValueElement = details.lastElementChild.querySelector('dd');
    result.append(title, image, details, freshnessNote, note, select, next);
  }

  window.renderRecognition = function (container) {
    loadStylesheet();
    container.innerHTML = `
      <header class="page-header">
        <h1>食材识别</h1>
        <p class="muted">按本地模型的30种食材分类识别；新鲜度仅为外观演示估算</p>
      </header>
      <section class="card sg-recognition-card">
        <h2>选择食材图片</h2>
        <input id="recognition-file" type="file" accept="image/*" capture="environment">
        <div id="recognition-preview" class="sg-recognition-preview is-empty" aria-live="polite"></div>
        <p id="recognition-message" class="muted sg-recognition-message" role="status" aria-live="polite"></p>
        <button id="recognition-submit" class="btn primary" type="button">开始本地识别</button>
      </section>
      <section id="recognition-result" class="card sg-recognition-result hidden" aria-live="polite"></section>
    `;

    const fileInput = container.querySelector('#recognition-file');
    const message = container.querySelector('#recognition-message');
    const submit = container.querySelector('#recognition-submit');
    const initialImage = window.SG.pendingImageDataUrl || '';
    let selectionRevision = 0;
    showPreview(container, initialImage);
    if (initialImage) showMessage(message, '已载入首页选择的图片，可重新选择替换。');

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (!file) return;
      fileInput.value = '';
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
          showMessage(message, '图片读取失败，请重新选择。', true);
          return;
        }

        loadImage(reader.result).then(() => {
          if (revision !== selectionRevision) return;
          window.SG.pendingImageDataUrl = reader.result;
          showPreview(container, reader.result);
          showMessage(message, '图片已载入，可以开始本地识别。');
        }).catch(error => {
          if (revision !== selectionRevision) return;
          window.SG.pendingImageDataUrl = '';
          showPreview(container, '');
          showMessage(message, error.message, true);
        });
      };
      reader.readAsDataURL(file);
    });

    submit.addEventListener('click', async () => {
      const imageDataUrl = window.SG.pendingImageDataUrl;
      if (!imageDataUrl) {
        showMessage(message, '请先选择或拍摄一张图片。', true);
        return;
      }
      if (submit.disabled) return;

      submit.disabled = true;
      fileInput.disabled = true;
      showMessage(message, '正在加载本地模型并识别图片…');
      try {
        const prediction = await classifyImage(imageDataUrl);
        renderResult(container, prediction, imageDataUrl);
        showMessage(message, '识别完成；图片未上传到网络。');
      } catch (error) {
        console.error(error);
        showMessage(message, '本地识别失败：' + error.message, true);
      } finally {
        submit.disabled = false;
        fileInput.disabled = false;
      }
    });
  };
})();
