// 휴지 상태 판단 모델 - 브라우저용 (F-02)
// tissue_model.json 을 불러와, 최근 1시간 거리값으로 상태와 확률을 돌려준다.
// 특징 계산은 haip_model.py 의 window_features() 와 똑같아야 한다.

function median(a) {
  const s = [...a].sort((x, y) => x - y), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function std(a) {
  const mu = a.reduce((p, c) => p + c, 0) / a.length;
  return Math.sqrt(a.reduce((p, c) => p + (c - mu) ** 2, 0) / a.length);
}

// values: 최근 1시간 distance_cm 배열(시간순), fullCm: 지금 새 롤 기준값, prevMed: 지난 1시간 중앙값(-1 이면 없음)
export function features(values, fullCm, prevMed) {
  const n = values.length;
  const bad = values.map(x => x < 0 || x > 30);
  const good = values.filter((x, i) => !bad[i] && x >= 5);
  const fracBad = n ? bad.filter(Boolean).length / n : 1;
  const fracFar = n ? values.filter(x => x > 30).length / n : 0;
  let med = -1, sd = 0, delta = 0;
  if (good.length >= 3) {
    med = median(good); sd = std(good);
    const k = Math.max(1, Math.floor(good.length / 3));
    delta = median(good.slice(-k)) - median(good.slice(0, k));
  }
  return {
    n, frac_bad: fracBad, frac_far: fracFar, med, std: sd, delta,
    rel_level: med > 0 ? med - fullCm : -1,
    prev_med_gap: med > 0 && prevMed > 0 ? med - prevMed : 0,
  };
}

// 결정 트리를 따라 내려가 잎의 확률을 돌려준다
export function predict(model, f) {
  if (model.kind === 'logreg') return predictLogreg(model, f);
  let i = 0;
  while (!model.nodes[i].leaf) {
    const node = model.nodes[i];
    i = f[node.feature] <= node.threshold ? node.left : node.right;
  }
  const probs = model.nodes[i].probs;
  const state = Object.keys(probs).reduce((a, b) => (probs[a] >= probs[b] ? a : b));
  return { state, prob: probs[state], probs };
}

// M3 로지스틱 회귀가 승자일 때: 표준화 → 선형 점수 → softmax
function predictLogreg(model, f) {
  const x = model.features.map((k, j) => (f[k] - model.mean[j]) / model.scale[j]);
  const z = model.coef.map((w, c) => w.reduce((s, wj, j) => s + wj * x[j], model.intercept[c]));
  const mx = Math.max(...z), e = z.map(v => Math.exp(v - mx)), sum = e.reduce((a, b) => a + b, 0);
  const probs = {}; model.classes.forEach((c, i) => { probs[c] = e[i] / sum; });
  const state = Object.keys(probs).reduce((a, b) => (probs[a] >= probs[b] ? a : b));
  return { state, prob: probs[state], probs };
}

// 한 번 판단하고, '방금 교체됨'이면 새 롤 기준값을 바꾼다 (자동 보정)
export function judge(model, values, calib) {
  const f = features(values, calib.fullCm, calib.prevMed);
  const out = predict(model, f);
  if (out.state === 'refilled' && f.med > 0) calib.fullCm = f.med;
  if (f.med > 0) calib.prevMed = f.med;
  const remaining = f.med > 0
    ? Math.max(0, Math.min(100, Math.round((model.empty_cm - f.med) / (model.empty_cm - calib.fullCm) * 10) * 10))
    : null;  // 10% 단위로만 보여 준다
  return { ...out, remaining_pct: remaining, full_cm: calib.fullCm };
}
