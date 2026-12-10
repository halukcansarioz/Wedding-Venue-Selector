let state = loadState();
let radarChartInstance = null;
let costChartInstance = null;
let pendingConfirmAction = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.venues)) return { ...DEFAULT_STATE, ...parsed };
    }
  } catch (e) {}
  return JSON.parse(JSON.stringify(DEFAULT_STATE));
}

function saveState() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) {}
}

function formatTL(num) {
  return new Intl.NumberFormat('tr-TR').format(Math.round(num)) + ' ₺';
}

function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  const colors = type === 'success' ? 'bg-forest text-white' : type === 'error' ? 'bg-red-600 text-white' : 'bg-stone-900 text-white';
  el.className = `${colors} px-4 py-2.5 rounded-xl shadow-lg text-sm font-medium transition-opacity duration-300`;
  el.textContent = message;
  container.appendChild(el);
  setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 300); }, 2800);
}

function calcVenueMetrics(venue) {
  const menuTotal = venue.perPerson * state.guests;
  const subtotal = menuTotal + venue.fixedFee + venue.extras;
  const serviceFee = subtotal * ((venue.serviceRate || 0) / 100);
  const vatFee = venue.vatIncluded ? 0 : (subtotal + serviceFee) * 0.20;
  const taxAndService = serviceFee + vatFee;
  const totalCost = subtotal + taxAndService;
  const realPerGuest = state.guests > 0 ? totalCost / state.guests : 0;
  const depositAmount = totalCost * ((venue.depositPct ?? 30) / 100);

  const budgetRatio = state.budget > 0 ? totalCost / state.budget : 1;
  let budgetScore = 10;
  let budgetStatus = { label: 'Bütçe İçi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' };
  if (budgetRatio > 1.12) {
    budgetScore = Math.max(1, 10 - (budgetRatio - 1) * 18);
    budgetStatus = { label: 'Bütçe Üstü', cls: 'bg-red-50 text-red-700 border-red-200' };
  } else if (budgetRatio > 1.0) {
    budgetScore = 7;
    budgetStatus = { label: 'Sınırda', cls: 'bg-amber-50 text-amber-800 border-amber-200' };
  }

  const capacityFits = state.guests >= venue.capMin && state.guests <= venue.capMax;
  let weightedSum = budgetScore * (state.weights.budget || 1);
  let weightTotal = state.weights.budget || 1;
  for (const c of CRITERIA) {
    const w = state.weights[c.key] || 1;
    const s = (venue.scores && venue.scores[c.key]) ? venue.scores[c.key] : 5;
    weightedSum += s * w;
    weightTotal += w;
  }

  let finalScore = weightTotal > 0 ? Math.round((weightedSum / (weightTotal * 10)) * 100) : 0;
  if (!capacityFits) finalScore = Math.max(0, finalScore - 15);
  if (venue.status === 'Elendi') finalScore = Math.max(0, finalScore - 25);

  return { menuTotal, taxAndService, totalCost, realPerGuest, depositAmount, budgetStatus, capacityFits, finalScore, budgetFits: budgetRatio <= 1.0 };
}

function renderWeights() {
  const container = document.getElementById('weights-container');
  const allCriteria = [{ key: 'budget', label: 'Bütçe Uyumu' }, ...CRITERIA];
  container.innerHTML = allCriteria.map((c) => `
    <div>
      <div class="flex justify-between text-xs mb-1">
        <span class="font-medium text-stone-700">${c.label}</span>
        <span class="font-semibold text-forest">${state.weights[c.key]} / 5</span>
      </div>
      <input type="range" min="1" max="5" step="1" value="${state.weights[c.key]}" data-weight-key="${c.key}" class="weight-slider w-full" />
    </div>
  `).join('');

  container.querySelectorAll('.weight-slider').forEach((slider) => {
    slider.addEventListener('input', (e) => {
      state.weights[e.target.dataset.weightKey] = Number(e.target.value);
      saveState();
      renderAll();
    });
  });
}

function getFilteredSortedVenues() {
  const q = state.filterSearch.trim().toLowerCase();
  return state.venues
    .map((v) => ({ venue: v, metrics: calcVenueMetrics(v) }))
    .filter(({ venue, metrics }) => {
      if (state.filterType !== 'all' && venue.type !== state.filterType) return false;
      if (state.filterStatus !== 'all' && (venue.status || 'Görüşülecek') !== state.filterStatus) return false;
      if (state.filterBudgetOnly && (!metrics.budgetFits || !metrics.capacityFits)) return false;
      if (state.filterShortlistOnly && !venue.shortlisted) return false;
      if (q) {
        const hay = `${venue.name} ${venue.location} ${venue.type} ${venue.notes} ${venue.contact || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (state.sortBy === 'cost-asc') return a.metrics.totalCost - b.metrics.totalCost;
      if (state.sortBy === 'cost-desc') return b.metrics.totalCost - a.metrics.totalCost;
      if (state.sortBy === 'capacity') return b.venue.capMax - a.venue.capMax;
      return b.metrics.finalScore - a.metrics.finalScore;
    });
}

function renderKPIs() {
  const computed = state.venues.map((v) => ({ venue: v, metrics: calcVenueMetrics(v) }));
  const shortlistedCount = state.venues.filter((v) => v.shortlisted).length;
  const budgetFitCount = computed.filter((x) => x.metrics.budgetFits).length;
  const sorted = [...computed].sort((a, b) => b.metrics.finalScore - a.metrics.finalScore);

  document.getElementById('kpi-total-venues').textContent = state.venues.length;
  document.getElementById('kpi-shortlisted').textContent = `${shortlistedCount} kısa listede`;
  document.getElementById('kpi-guests').textContent = `${state.guests} kişi`;
  document.getElementById('kpi-budget').textContent = formatTL(state.budget);
  document.getElementById('kpi-budget-fit').textContent = `${budgetFitCount} mekan bütçe içi`;

  if (sorted.length > 0) {
    document.getElementById('kpi-top-venue').textContent = sorted[0].venue.name;
    document.getElementById('kpi-top-score').textContent = `Uyum Puanı: %${sorted[0].metrics.finalScore}`;
  } else {
    document.getElementById('kpi-top-venue').textContent = '—';
    document.getElementById('kpi-top-score').textContent = 'Puan: —';
  }

  document.getElementById('compare-count').textContent = state.compareIds.filter((id) => state.venues.some((v) => v.id === id)).length;

  const winnerBanner = document.getElementById('winner-banner');
  const winner = state.venues.find((v) => v.id === state.winnerId);
  if (winner) {
    winnerBanner.classList.remove('hidden');
    winnerBanner.classList.add('inline-flex');
    document.getElementById('winner-name').textContent = winner.name;
  } else {
    winnerBanner.classList.add('hidden');
    winnerBanner.classList.remove('inline-flex');
  }
}

function renderVenues() {
  const list = getFilteredSortedVenues();
  document.getElementById('results-count').textContent = list.length;
  const grid = document.getElementById('venues-grid');

  if (list.length === 0) {
    grid.innerHTML = `<div class="col-span-full bg-white rounded-2xl p-10 text-center border border-stone-200"><p class="text-stone-600 font-medium">Seçili filtrelere uyan mekan bulunamadı.</p></div>`;
    return;
  }

  grid.innerHTML = list.map(({ venue, metrics }, idx) => {
    const imgSrc = TYPE_IMAGES[venue.type] || TYPE_IMAGES['Kır Düğünü'];
    const isCompared = state.compareIds.includes(venue.id);
    const isWinner = state.winnerId === venue.id;
    const st = venue.status || 'Görüşülecek';
    const stCls = STATUS_BADGES[st] || STATUS_BADGES['Görüşülecek'];

    return `
      <article class="bg-white rounded-2xl border ${isWinner ? 'border-gold ring-2 ring-amber-200' : 'border-stone-200/80'} shadow-sm overflow-hidden flex flex-col ${st === 'Elendi' ? 'opacity-70' : ''}">
        <div class="relative aspect-[4/3] bg-stone-100 overflow-hidden">
          <img src="${imgSrc}" alt="${venue.name}" class="w-full h-full object-cover" />
          <div class="absolute top-3 left-3 flex flex-wrap gap-1.5">
            <span class="px-2.5 py-1 rounded-full bg-white/95 text-stone-800 text-xs font-semibold shadow-sm">${venue.type}</span>
            ${idx === 0 && state.sortBy === 'score' && st !== 'Elendi' ? '<span class="px-2.5 py-1 rounded-full bg-forest text-white text-xs font-semibold shadow-sm">En İyi Eşleşme</span>' : ''}
            ${isWinner ? '<span class="px-2.5 py-1 rounded-full bg-gold text-white text-xs font-semibold shadow-sm">Seçilen Mekan</span>' : ''}
          </div>
          <button type="button" data-action="shortlist" data-id="${venue.id}" class="no-print absolute top-3 right-3 w-8 h-8 rounded-full bg-white/95 flex items-center justify-center shadow-sm hover:scale-105 transition" title="Kısa listeye ekle/çıkar">
            <i data-lucide="star" class="w-4 h-4 ${venue.shortlisted ? 'fill-amber-400 text-amber-500' : 'text-stone-400'}"></i>
          </button>
          <div class="absolute bottom-3 right-3 px-2.5 py-1 rounded-lg bg-stone-900/85 text-white text-xs font-bold">%${metrics.finalScore} Uyum</div>
        </div>

        <div class="p-4 flex-1 flex flex-col justify-between space-y-3">
          <div>
            <div class="flex items-start justify-between gap-2">
              <div>
                <h3 class="font-bold text-stone-900 text-base leading-snug">${venue.name}</h3>
                <p class="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                  <i data-lucide="map-pin" class="w-3.5 h-3.5"></i>${venue.location}
                </p>
              </div>
              <div class="flex flex-col items-end gap-1 shrink-0">
                <span class="px-2 py-0.5 rounded-md border text-[11px] font-semibold ${metrics.budgetStatus.cls}">${metrics.budgetStatus.label}</span>
                <select data-action="quick-status" data-id="${venue.id}" class="no-print px-1.5 py-0.5 rounded-md border text-[10px] font-medium cursor-pointer ${stCls}">
                  ${['Görüşülecek', 'Gezildi', 'Teklif Alındı', 'Opsiyonlu', 'Elendi'].map((opt) => `<option value="${opt}" ${st === opt ? 'selected' : ''}>${opt}</option>`).join('')}
                </select>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 mt-3 p-2.5 rounded-xl bg-stone-50 text-xs">
              <div>
                <span class="text-stone-500 block">Gerçek Toplam</span>
                <span class="font-bold text-stone-900 text-sm">${formatTL(metrics.totalCost)}</span>
                <span class="block text-[10px] text-stone-400">${venue.vatIncluded ? 'KDV dahil' : '+%20 KDV eklendi'}${venue.serviceRate > 0 ? ` · +%${venue.serviceRate} servis` : ''}</span>
              </div>
              <div>
                <span class="text-stone-500 block">Gerçek Kişi Başı</span>
                <span class="font-semibold text-stone-900">${formatTL(metrics.realPerGuest)}</span>
                <span class="block text-[10px] text-stone-400">Kapora (%${venue.depositPct ?? 30}): ${formatTL(metrics.depositAmount)}</span>
              </div>
              <div>
                <span class="text-stone-500 block">Kapasite</span>
                <span class="font-semibold ${metrics.capacityFits ? 'text-stone-900' : 'text-red-600'}">${venue.capMin}–${venue.capMax} kişi ${metrics.capacityFits ? '' : '(Uymuyor)'}</span>
              </div>
              <div>
                <span class="text-stone-500 block">B Planı / Müzik</span>
                <span class="font-medium text-stone-800">${venue.rainPlan === 'Kapalı Salon Mevcut' ? 'Kapalı Alan' : venue.rainPlan === 'Çadır / Tente Opsiyonu' ? 'Çadır Ops.' : 'Açık'} · ${venue.curfew}</span>
              </div>
            </div>

            ${venue.visitDate ? `<p class="text-[11px] text-forest font-medium mt-2 flex items-center gap-1"><i data-lucide="calendar" class="w-3 h-3"></i>Randevu / Opsiyon: ${venue.visitDate}</p>` : ''}
            ${venue.notes ? `<p class="text-xs text-stone-600 mt-2 line-clamp-2">${venue.notes}</p>` : ''}
          </div>

          <div class="pt-3 border-t border-stone-100 flex flex-wrap items-center justify-between gap-2 no-print">
            <div class="flex items-center gap-1.5">
              <button type="button" data-action="compare" data-id="${venue.id}" class="px-2.5 py-1.5 rounded-lg text-xs font-medium border transition ${isCompared ? 'bg-forest text-white border-forest' : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-50'}">
                ${isCompared ? 'Karşılaştırmada' : '+ Karşılaştır'}
              </button>
              <button type="button" data-action="choose" data-id="${venue.id}" class="px-2.5 py-1.5 rounded-lg text-xs font-medium border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 transition">
                ${isWinner ? 'Seçildi' : 'Bunu Seç'}
              </button>
            </div>
            <div class="flex items-center gap-1">
              <button type="button" data-action="duplicate" data-id="${venue.id}" class="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100" title="Paketi Çoğalt"><i data-lucide="copy-plus" class="w-4 h-4"></i></button>
              <button type="button" data-action="edit" data-id="${venue.id}" class="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100" title="Düzenle"><i data-lucide="pencil" class="w-4 h-4"></i></button>
              <button type="button" data-action="delete" data-id="${venue.id}" class="p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50" title="Sil"><i data-lucide="trash-2" class="w-4 h-4"></i></button>
            </div>
          </div>
        </div>
      </article>
    `;
  }).join('');

  grid.querySelectorAll('button[data-action]').forEach((btn) => {
    btn.addEventListener('click', () => handleCardAction(btn.dataset.action, btn.dataset.id));
  });
  grid.querySelectorAll('select[data-action="quick-status"]').forEach((sel) => {
    sel.addEventListener('change', (e) => {
      const v = state.venues.find((x) => x.id === e.target.dataset.id);
      if (v) {
        v.status = e.target.value;
        saveState();
        renderAll();
        showToast(`${v.name} durumu "${v.status}" olarak güncellendi.`);
      }
    });
  });
}

function handleCardAction(action, id) {
  const venue = state.venues.find((v) => v.id === id);
  if (!venue) return;

  if (action === 'shortlist') {
    venue.shortlisted = !venue.shortlisted;
    saveState();
    renderAll();
  } else if (action === 'compare') {
    if (state.compareIds.includes(id)) {
      state.compareIds = state.compareIds.filter((x) => x !== id);
    } else {
      if (state.compareIds.length >= 3) { showToast('En fazla 3 mekan karşılaştırabilirsiniz.', 'error'); return; }
      state.compareIds.push(id);
    }
    saveState();
    renderAll();
  } else if (action === 'choose') {
    state.winnerId = state.winnerId === id ? null : id;
    saveState();
    renderAll();
    if (state.winnerId) {
      showToast(`${venue.name} düğün mekanınız olarak işaretlendi!`, 'success');
      if (typeof confetti === 'function') confetti({ particleCount: 70, spread: 60, origin: { y: 0.7 } });
    }
  } else if (action === 'duplicate') {
    const copy = JSON.parse(JSON.stringify(venue));
    copy.id = 'v_' + Date.now();
    copy.name = `${venue.name} (Paket 2)`;
    copy.shortlisted = false;
    state.venues.push(copy);
    saveState();
    renderAll();
    showToast(`"${copy.name}" oluşturuldu.`, 'success');
  } else if (action === 'edit') {
    openVenueModal(venue);
  } else if (action === 'delete') {
    openConfirmModal('Mekanı Sil', `"${venue.name}" aday listeden kalıcı olarak silinsin mi?`, () => {
      state.venues = state.venues.filter((v) => v.id !== id);
      state.compareIds = state.compareIds.filter((x) => x !== id);
      if (state.winnerId === id) state.winnerId = null;
      saveState();
      renderAll();
      showToast('Mekan silindi.');
    });
  }
}

function renderCompare() {
  let selected = state.venues.filter((v) => state.compareIds.includes(v.id));
  if (selected.length === 0) selected = getFilteredSortedVenues().slice(0, 3).map((x) => x.venue);

  const emptyEl = document.getElementById('compare-empty');
  const chartsWrapper = document.getElementById('compare-charts-wrapper');
  const tableEl = document.getElementById('compare-table');
  document.getElementById('chart-guests-label').textContent = state.guests;

  if (selected.length < 2) {
    emptyEl.classList.remove('hidden');
    chartsWrapper.classList.add('hidden');
    tableEl.innerHTML = '';
    return;
  }

  emptyEl.classList.add('hidden');
  chartsWrapper.classList.remove('hidden');

  const palette = [
    { bg: 'rgba(36, 62, 50, 0.2)', border: '#243E32' },
    { bg: 'rgba(182, 141, 64, 0.2)', border: '#B68D40' },
    { bg: 'rgba(79, 111, 94, 0.2)', border: '#4F6F5E' },
  ];

  if (radarChartInstance) radarChartInstance.destroy();
  radarChartInstance = new Chart(document.getElementById('radar-chart').getContext('2d'), {
    type: 'radar',
    data: {
      labels: CRITERIA.map((c) => c.label),
      datasets: selected.map((v, i) => ({
        label: v.name,
        data: CRITERIA.map((c) => v.scores[c.key] || 5),
        backgroundColor: palette[i % 3].bg,
        borderColor: palette[i % 3].border,
        borderWidth: 2,
      })),
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { r: { min: 0, max: 10, ticks: { stepSize: 2 } } } },
  });

  const computed = selected.map((v) => ({ v, m: calcVenueMetrics(v) }));
  if (costChartInstance) costChartInstance.destroy();
  costChartInstance = new Chart(document.getElementById('cost-chart').getContext('2d'), {
    type: 'bar',
    data: {
      labels: selected.map((v) => v.name),
      datasets: [
        { label: 'Menü Toplamı', data: computed.map((x) => x.m.menuTotal), backgroundColor: '#243E32' },
        { label: 'Mekan Kirası', data: selected.map((v) => v.fixedFee), backgroundColor: '#4F6F5E' },
        { label: 'Ekstralar', data: selected.map((v) => v.extras), backgroundColor: '#B68D40' },
        { label: 'KDV & Servis', data: computed.map((x) => x.m.taxAndService), backgroundColor: '#DC2626' },
      ],
    },
    options: { responsive: true, maintainAspectRatio: false, scales: { x: { stacked: true }, y: { stacked: true } } },
  });

  const rows = [
    { label: 'Konsept & Durum', fn: ({ v }) => `${v.type} · ${v.status || 'Görüşülecek'}` },
    { label: 'Genel Uyum Puanı', fn: ({ m }) => `<strong class="text-forest">%${m.finalScore}</strong>` },
    { label: 'Kapasite', fn: ({ v, m }) => `<span class="${m.capacityFits ? '' : 'text-red-600 font-semibold'}">${v.capMin}–${v.capMax} kişi</span>` },
    { label: 'Kişi Başı (Liste / Gerçek)', fn: ({ v, m }) => `${formatTL(v.perPerson)} / <strong>${formatTL(m.realPerGuest)}</strong>` },
    { label: 'KDV & Servis Ek Yükü', fn: ({ m }) => m.taxAndService > 0 ? `<span class="text-red-700 font-medium">+${formatTL(m.taxAndService)}</span>` : 'Dahil' },
    { label: `Gerçek Toplam (${state.guests} kişi)`, fn: ({ m }) => `<strong class="text-stone-900">${formatTL(m.totalCost)}</strong>` },
    { label: 'Gereken Kapora', fn: ({ v, m }) => `${formatTL(m.depositAmount)} (%${v.depositPct ?? 30})` },
    { label: 'Yağmur B Planı', fn: ({ v }) => v.rainPlan },
    { label: 'Müzik Bitiş Saati', fn: ({ v }) => v.curfew },
    ...CRITERIA.map((c) => ({ label: c.label, fn: ({ v }) => `${v.scores[c.key] || 5} / 10` })),
  ];

  tableEl.innerHTML = `
    <thead>
      <tr class="border-b border-stone-200 bg-stone-50">
        <th class="p-3 font-semibold text-stone-700">Özellik</th>
        ${computed.map(({ v }) => `<th class="p-3 font-semibold text-stone-900">${v.name}</th>`).join('')}
      </tr>
    </thead>
    <tbody class="divide-y divide-stone-100">
      ${rows.map((r) => `<tr class="hover:bg-stone-50/70"><td class="p-3 font-medium text-stone-600">${r.label}</td>${computed.map((item) => `<td class="p-3 text-stone-800">${r.fn(item)}</td>`).join('')}</tr>`).join('')}
    </tbody>
  `;
}

function renderChecklist() {
  const container = document.getElementById('checklist-items');
  const total = state.checklist.length;
  const done = state.checklist.filter((c) => c.done).length;
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;

  document.getElementById('checklist-progress-text').textContent = `${done} / ${total} tamamlandı`;
  document.getElementById('checklist-progress-bar').style.width = `${pct}%`;

  container.innerHTML = state.checklist.map((item) => `
    <div class="flex items-center justify-between gap-3 p-3 rounded-xl border ${item.done ? 'bg-stone-50 border-stone-200' : 'bg-white border-stone-200'}">
      <label class="flex items-start gap-3 cursor-pointer flex-1">
        <input type="checkbox" data-check-id="${item.id}" ${item.done ? 'checked' : ''} class="mt-0.5 rounded border-stone-300 text-forest focus:ring-forest" />
        <div>
          <span class="text-sm ${item.done ? 'line-through text-stone-400' : 'text-stone-800 font-medium'}">${item.text}</span>
          <span class="block text-[11px] text-stone-400 mt-0.5">${item.cat}</span>
        </div>
      </label>
      <button type="button" data-del-check="${item.id}" class="no-print p-1.5 rounded-lg text-stone-400 hover:text-red-600 hover:bg-red-50" title="Maddeyi sil"><i data-lucide="x" class="w-4 h-4"></i></button>
    </div>
  `).join('');

  container.querySelectorAll('input[data-check-id]').forEach((cb) => {
    cb.addEventListener('change', (e) => {
      const item = state.checklist.find((x) => x.id === e.target.dataset.checkId);
      if (item) { item.done = e.target.checked; saveState(); renderChecklist(); }
    });
  });

  container.querySelectorAll('button[data-del-check]').forEach((btn) => {
    btn.addEventListener('click', (e) => {
      const id = e.currentTarget.dataset.delCheck;
      state.checklist = state.checklist.filter((x) => x.id !== id);
      saveState();
      renderChecklist();
      lucide.createIcons();
    });
  });
}

function renderBudgetPlan() {
  const sel = document.getElementById('budget-venue-select');
  const emptyEl = document.getElementById('budget-empty');
  const contentEl = document.getElementById('budget-content');

  if (!state.venues.length) {
    emptyEl.classList.remove('hidden');
    contentEl.classList.add('hidden');
    sel.innerHTML = '';
    return;
  }

  emptyEl.classList.add('hidden');
  contentEl.classList.remove('hidden');

  const sorted = getFilteredSortedVenues();
  const fallbackId = state.winnerId || (sorted[0] ? sorted[0].venue.id : state.venues[0].id);
  if (!state.budgetVenueId || !state.venues.some((v) => v.id === state.budgetVenueId)) {
    state.budgetVenueId = fallbackId;
  }

  sel.innerHTML = state.venues.map((v) => `<option value="${v.id}" ${v.id === state.budgetVenueId ? 'selected' : ''}>${v.name}</option>`).join('');
  const venue = state.venues.find((v) => v.id === state.budgetVenueId) || state.venues[0];
  const m = calcVenueMetrics(venue);

  const depPct = venue.depositPct ?? 30;
  let midPct = state.midPayPct ?? 30;
  if (depPct + midPct > 100) midPct = Math.max(0, 100 - depPct);
  const finalPct = Math.max(0, 100 - depPct - midPct);

  const depAmt = (m.totalCost * depPct) / 100;
  const midAmt = (m.totalCost * midPct) / 100;
  const finalAmt = Math.max(0, m.totalCost - depAmt - midAmt);

  document.getElementById('pay-deposit-amount').textContent = formatTL(depAmt);
  document.getElementById('pay-deposit-pct').textContent = `%${depPct} peşinat`;
  document.getElementById('input-mid-pct').value = midPct;
  document.getElementById('pay-mid-pct-label').textContent = `%${midPct}`;
  document.getElementById('pay-mid-amount').textContent = formatTL(midAmt);
  document.getElementById('pay-final-amount').textContent = formatTL(finalAmt);
  document.getElementById('pay-final-pct').textContent = `%${finalPct} kalan`;

  const gift = state.giftPerGuest ?? 0;
  const giftTotal = gift * state.guests;
  const netCost = Math.max(0, m.totalCost - giftTotal);
  document.getElementById('input-gift-per-guest').value = gift;
  document.getElementById('label-gift-per-guest').textContent = `${formatTL(gift)} / kişi`;
  document.getElementById('sim-gross-cost').textContent = formatTL(m.totalCost);
  document.getElementById('sim-gift-total').textContent = `-${formatTL(giftTotal)}`;
  document.getElementById('sim-net-cost').textContent = formatTL(netCost);

  const guestSteps = Array.from(new Set([100, 150, 200, 250, 300, 400, state.guests])).sort((a, b) => a - b);
  const tbl = document.getElementById('sensitivity-table');
  tbl.innerHTML = `
    <thead>
      <tr class="border-b border-stone-200 bg-stone-50">
        <th class="p-2.5 font-semibold text-stone-700">Davetli</th>
        <th class="p-2.5 font-semibold text-stone-700">Gerçek Toplam</th>
        <th class="p-2.5 font-semibold text-stone-700">Kişi Başı</th>
        <th class="p-2.5 font-semibold text-stone-700">Bütçe Farkı</th>
        <th class="p-2.5 font-semibold text-stone-700">Kapasite</th>
      </tr>
    </thead>
    <tbody class="divide-y divide-stone-100">
      ${guestSteps.map((g) => {
        const sub = venue.perPerson * g + venue.fixedFee + venue.extras;
        const srv = (sub * (venue.serviceRate || 0)) / 100;
        const vat = venue.vatIncluded ? 0 : (sub + srv) * 0.20;
        const tot = sub + srv + vat;
        const diff = state.budget - tot;
        const capOk = g >= venue.capMin && g <= venue.capMax;
        const isCur = g === state.guests;
        return `
          <tr class="${isCur ? 'bg-emerald-50/70 font-semibold' : 'hover:bg-stone-50'}">
            <td class="p-2.5">${g} kişi ${isCur ? '(Mevcut)' : ''}</td>
            <td class="p-2.5">${formatTL(tot)}</td>
            <td class="p-2.5">${formatTL(tot / g)}</td>
            <td class="p-2.5 ${diff >= 0 ? 'text-emerald-700' : 'text-red-600'}">${diff >= 0 ? '+' : ''}${formatTL(diff)}</td>
            <td class="p-2.5 ${capOk ? 'text-stone-700' : 'text-red-600'}">${capOk ? 'Uygun' : 'Dışı'}</td>
          </tr>
        `;
      }).join('')}
    </tbody>
  `;
}

function switchTab(tabName) {
  state.activeTab = tabName;
  saveState();
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('tab-active', btn.dataset.tab === tabName);
    btn.classList.toggle('text-stone-600', btn.dataset.tab !== tabName);
  });
  document.getElementById('view-venues').classList.toggle('hidden', tabName !== 'venues');
  document.getElementById('view-compare').classList.toggle('hidden', tabName !== 'compare');
  document.getElementById('view-budget').classList.toggle('hidden', tabName !== 'budget');
  document.getElementById('view-checklist').classList.toggle('hidden', tabName !== 'checklist');
  if (tabName === 'compare') renderCompare();
  if (tabName === 'budget') renderBudgetPlan();
  if (tabName === 'checklist') renderChecklist();
  lucide.createIcons();
}

function openVenueModal(venue = null) {
  const modal = document.getElementById('modal-venue');
  document.getElementById('modal-venue-title').textContent = venue ? 'Mekanı Düzenle' : 'Yeni Mekan Ekle';
  document.getElementById('field-id').value = venue ? venue.id : '';
  document.getElementById('field-name').value = venue ? venue.name : '';
  document.getElementById('field-location').value = venue ? venue.location : '';
  document.getElementById('field-type').value = venue ? venue.type : 'Kır Düğünü';
  document.getElementById('field-status').value = venue ? (venue.status || 'Görüşülecek') : 'Görüşülecek';
  document.getElementById('field-rain').value = venue ? venue.rainPlan : 'Kapalı Salon Mevcut';
  document.getElementById('field-cap-min').value = venue ? venue.capMin : 80;
  document.getElementById('field-cap-max').value = venue ? venue.capMax : 350;
  document.getElementById('field-per-person').value = venue ? venue.perPerson : 1600;
  document.getElementById('field-fixed-fee').value = venue ? venue.fixedFee : 50000;
  document.getElementById('field-extras').value = venue ? venue.extras : 40000;
  document.getElementById('field-deposit').value = venue ? (venue.depositPct ?? 30) : 30;
  document.getElementById('field-service-rate').value = venue ? (venue.serviceRate ?? 0) : 0;
  document.getElementById('field-vat-included').checked = venue ? (venue.vatIncluded !== false) : true;
  document.getElementById('field-curfew').value = venue ? venue.curfew : '00:00';
  document.getElementById('field-contact').value = venue ? (venue.contact || '') : '';
  document.getElementById('field-visit-date').value = venue ? (venue.visitDate || '') : '';
  document.getElementById('field-notes').value = venue ? venue.notes : '';

  const scoresGrid = document.getElementById('modal-scores-grid');
  scoresGrid.innerHTML = CRITERIA.map((c) => {
    const val = venue && venue.scores ? (venue.scores[c.key] || 7) : 7;
    return `
      <div>
        <div class="flex justify-between text-xs mb-1">
          <label class="text-stone-700 font-medium">${c.label}</label>
          <span id="score-val-${c.key}" class="font-semibold text-forest">${val}</span>
        </div>
        <input type="range" min="1" max="10" step="1" value="${val}" data-score-key="${c.key}" class="modal-score-slider w-full" />
      </div>
    `;
  }).join('');

  scoresGrid.querySelectorAll('.modal-score-slider').forEach((s) => {
    s.addEventListener('input', (e) => {
      document.getElementById(`score-val-${e.target.dataset.scoreKey}`).textContent = e.target.value;
    });
  });

  modal.classList.remove('hidden');
  modal.classList.add('flex');
}

function closeVenueModal() {
  document.getElementById('modal-venue').classList.add('hidden');
  document.getElementById('modal-venue').classList.remove('flex');
}

function openConfirmModal(title, message, onOk) {
  document.getElementById('confirm-title').textContent = title;
  document.getElementById('confirm-message').textContent = message;
  pendingConfirmAction = onOk;
  document.getElementById('modal-confirm').classList.remove('hidden');
  document.getElementById('modal-confirm').classList.add('flex');
}

function closeConfirmModal() {
  pendingConfirmAction = null;
  document.getElementById('modal-confirm').classList.add('hidden');
  document.getElementById('modal-confirm').classList.remove('flex');
}

function copyTextFallback(text) {
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try { document.execCommand('copy'); } catch (e) {}
  document.body.removeChild(ta);
}

function renderAll() {
  document.getElementById('input-guests').value = state.guests;
  document.getElementById('label-guests').textContent = `${state.guests} kişi`;
  document.getElementById('input-budget').value = state.budget;
  document.getElementById('label-budget').textContent = formatTL(state.budget);
  const wdInput = document.getElementById('input-wedding-date');
  const wdLabel = document.getElementById('label-countdown');
  if (wdInput) {
    wdInput.value = state.weddingDate || '';
    if (state.weddingDate) {
      const diffDays = Math.ceil((new Date(state.weddingDate) - new Date()) / 86400000);
      wdLabel.textContent = diffDays > 0 ? `${diffDays} gün kaldı` : diffDays === 0 ? 'Bugün!' : 'Tarih geçti';
    } else {
      wdLabel.textContent = '';
    }
  }
  document.getElementById('filter-type').value = state.filterType;
  document.getElementById('filter-status').value = state.filterStatus || 'all';
  document.getElementById('filter-search').value = state.filterSearch;
  document.getElementById('filter-budget-only').checked = state.filterBudgetOnly;
  document.getElementById('filter-shortlist-only').checked = state.filterShortlistOnly;
  document.getElementById('sort-by').value = state.sortBy;

  renderKPIs();
  renderVenues();
  if (state.activeTab === 'compare') renderCompare();
  if (state.activeTab === 'budget') renderBudgetPlan();
  if (state.activeTab === 'checklist') renderChecklist();
  lucide.createIcons();
}

document.querySelectorAll('.tab-btn').forEach((btn) => btn.addEventListener('click', () => switchTab(btn.dataset.tab)));
document.getElementById('input-guests').addEventListener('input', (e) => { state.guests = Number(e.target.value); saveState(); renderAll(); });
document.getElementById('input-budget').addEventListener('input', (e) => { state.budget = Number(e.target.value); saveState(); renderAll(); });
document.getElementById('input-wedding-date').addEventListener('change', (e) => { state.weddingDate = e.target.value; saveState(); renderAll(); });
document.getElementById('budget-venue-select').addEventListener('change', (e) => { state.budgetVenueId = e.target.value; saveState(); renderBudgetPlan(); });
document.getElementById('input-mid-pct').addEventListener('input', (e) => { state.midPayPct = Number(e.target.value); saveState(); renderBudgetPlan(); });
document.getElementById('input-gift-per-guest').addEventListener('input', (e) => { state.giftPerGuest = Number(e.target.value); saveState(); renderBudgetPlan(); });
document.getElementById('filter-type').addEventListener('change', (e) => { state.filterType = e.target.value; saveState(); renderAll(); });
document.getElementById('filter-status').addEventListener('change', (e) => { state.filterStatus = e.target.value; saveState(); renderAll(); });
document.getElementById('filter-search').addEventListener('input', (e) => { state.filterSearch = e.target.value; renderAll(); });
document.getElementById('filter-budget-only').addEventListener('change', (e) => { state.filterBudgetOnly = e.target.checked; saveState(); renderAll(); });
document.getElementById('filter-shortlist-only').addEventListener('change', (e) => { state.filterShortlistOnly = e.target.checked; saveState(); renderAll(); });
document.getElementById('sort-by').addEventListener('change', (e) => { state.sortBy = e.target.value; saveState(); renderAll(); });
document.getElementById('btn-clear-compare').addEventListener('click', () => { state.compareIds = []; saveState(); renderAll(); showToast('Karşılaştırma seçimi sıfırlandı.'); });
document.getElementById('btn-add-venue').addEventListener('click', () => openVenueModal(null));
document.getElementById('btn-close-modal').addEventListener('click', closeVenueModal);
document.getElementById('btn-cancel-modal').addEventListener('click', closeVenueModal);
document.getElementById('btn-print').addEventListener('click', () => window.print());

document.getElementById('btn-copy-summary').addEventListener('click', async () => {
  const top = getFilteredSortedVenues().slice(0, 3);
  if (!top.length) { showToast('Kopyalanacak mekan bulunamadı.', 'error'); return; }
  const lines = [
    `Düğün Mekanı Özeti (${state.guests} kişi | Hedef: ${formatTL(state.budget)})`,
    '',
    ...top.map(({ venue, metrics }, i) => `${i + 1}. ${venue.name} (${venue.location}) - Uyum: %${metrics.finalScore} | Gerçek Toplam: ${formatTL(metrics.totalCost)} (${formatTL(metrics.realPerGuest)}/kişi) | Durum: ${venue.status || 'Görüşülecek'}`),
  ];
  const text = lines.join('\n');
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) await navigator.clipboard.writeText(text);
    else copyTextFallback(text);
  } catch (e) {
    copyTextFallback(text);
  }
  showToast('İlk 3 mekanın özeti panoya kopyalandı.', 'success');
});

document.getElementById('form-venue').addEventListener('submit', (e) => {
  e.preventDefault();
  const id = document.getElementById('field-id').value;
  const capMin = Number(document.getElementById('field-cap-min').value);
  const capMax = Number(document.getElementById('field-cap-max').value);
  if (capMin > capMax) { showToast('Minimum kapasite maksimum kapasiteden büyük olamaz.', 'error'); return; }

  const scores = {};
  document.querySelectorAll('.modal-score-slider').forEach((s) => { scores[s.dataset.scoreKey] = Number(s.value); });

  const payload = {
    id: id || 'v_' + Date.now(),
    name: document.getElementById('field-name').value.trim(),
    location: document.getElementById('field-location').value.trim(),
    type: document.getElementById('field-type').value,
    status: document.getElementById('field-status').value,
    rainPlan: document.getElementById('field-rain').value,
    capMin, capMax,
    perPerson: Number(document.getElementById('field-per-person').value),
    fixedFee: Number(document.getElementById('field-fixed-fee').value),
    extras: Number(document.getElementById('field-extras').value),
    depositPct: Number(document.getElementById('field-deposit').value),
    serviceRate: Number(document.getElementById('field-service-rate').value),
    vatIncluded: document.getElementById('field-vat-included').checked,
    curfew: document.getElementById('field-curfew').value.trim(),
    contact: document.getElementById('field-contact').value.trim(),
    visitDate: document.getElementById('field-visit-date').value,
    notes: document.getElementById('field-notes').value.trim(),
    shortlisted: false,
    scores,
  };

  if (id) {
    const existing = state.venues.find((v) => v.id === id);
    if (existing) { payload.shortlisted = existing.shortlisted; Object.assign(existing, payload); }
    showToast('Mekan güncellendi.', 'success');
  } else {
    state.venues.push(payload);
    showToast('Yeni mekan eklendi.', 'success');
  }

  saveState();
  closeVenueModal();
  renderAll();
});

document.getElementById('form-add-checklist').addEventListener('submit', (e) => {
  e.preventDefault();
  const input = document.getElementById('input-checklist-item');
  const text = input.value.trim();
  if (!text) return;
  state.checklist.push({ id: 'c_' + Date.now(), cat: document.getElementById('input-checklist-cat').value, text, done: false });
  input.value = '';
  saveState();
  renderChecklist();
  lucide.createIcons();
  showToast('Kontrol maddesi eklendi.', 'success');
});

document.getElementById('btn-export').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'dugun-mekani-secici-veriler.json';
  a.click();
  URL.revokeObjectURL(url);
  showToast('Veriler JSON olarak indirildi.', 'success');
});

document.getElementById('input-import').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (!parsed || !Array.isArray(parsed.venues)) throw new Error('Geçersiz dosya');
      state = { ...DEFAULT_STATE, ...parsed };
      saveState();
      renderWeights();
      renderAll();
      showToast('Veriler başarıyla içe aktarıldı.', 'success');
    } catch (err) {
      showToast('JSON dosyası okunamadı.', 'error');
    }
  };
  reader.readAsText(file);
  e.target.value = '';
});

document.getElementById('btn-reset-demo').addEventListener('click', () => {
  openConfirmModal('Örnek Verilere Dön', 'Tüm mevcut mekanlar ve ayarlar silinip başlangıç örnek verilerine dönülsün mü?', () => {
    state = JSON.parse(JSON.stringify(DEFAULT_STATE));
    saveState();
    renderWeights();
    renderAll();
    showToast('Başlangıç verilerine dönüldü.');
  });
});

document.getElementById('btn-confirm-cancel').addEventListener('click', closeConfirmModal);
document.getElementById('btn-confirm-ok').addEventListener('click', () => {
  if (pendingConfirmAction) pendingConfirmAction();
  closeConfirmModal();
});

renderWeights();
switchTab(state.activeTab || 'venues');
renderAll();
