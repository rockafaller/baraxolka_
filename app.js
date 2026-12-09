const tg = window.Telegram?.WebApp;
let items = [];
let filteredItems = [];
let selectedItemIndex = null; 

const $ = (id) => document.getElementById(id);

setInterval(() => {
  const now = new Date();
  $('clock').textContent = now.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
}, 1000);

async function loadData() {
  const list = $('list');
  list.innerHTML = '<div style="font-size: 12px; padding: 10px;">Загрузка...</div>';

  try {
    const sheetName = encodeURIComponent(CONFIG.SHEET_NAME);
    const url = `https://docs.google.com/spreadsheets/d/${CONFIG.SHEET_ID}/gviz/tq?tqx=out:json&sheet=${sheetName}&t=${Date.now()}&r=${Math.random()}`;
    
    const res = await fetch(url, { cache: 'no-store' });
    const text = await res.text();
    const json = JSON.parse(text.match(/setResponse\(([\s\S]*)\)/)[1]);
    
    const rows = json.table.rows;
    
    items = rows.map((r) => {
      const rawDate = r.c?.[0]?.f || r.c?.[0]?.v; // A - Время
      const n = String(r.c?.[1]?.v ?? '').trim(); // B - Название
      
      if (!n || n === 'undefined' || n === '' || n === 'Название' || n.includes('Название')) return null;

      const d = String(r.c?.[2]?.v ?? '').trim(); // C - Описание
      const rawP = r.c?.[3]?.v;                   // D - Цена
      const c = Number(r.c?.[4]?.v ?? 0);         // E - Категория
      const s = Number(r.c?.[5]?.v ?? 0);         // F - Состояние
      let rawUn = String(r.c?.[6]?.v ?? '').trim(); // G - Юзер
      
      const un = rawUn.replace(/[@\s"']/g, '');
      const p = (rawP !== undefined && rawP !== null && rawP !== '') ? Number(rawP) : null;

      // НОВЫЙ ПАРСИНГ ВРЕМЕНИ (ЧЧ:ММ)
      let timeText = '';
      if (rawDate) {
        // Если это объект даты, который отдает гугл
        if (typeof rawDate === 'string' && rawDate.startsWith('Date(')) {
          const match = rawDate.match(/Date\((\d+),(\d+),(\d+),(\d+),(\d+)/);
          if (match) {
            const hours = String(match[4]).padStart(2, '0');
            const minutes = String(match[5]).padStart(2, '0');
            timeText = `${hours}:${minutes}`;
          }
        } else {
          // Если это обычная строка типа "09.12.2026 17:40:00"
          const match = String(rawDate).match(/(\d{1,2}):(\d{2})/);
          if (match) {
            const hours = String(match[1]).padStart(2, '0');
            const minutes = match[2];
            timeText = `${hours}:${minutes}`;
          }
        }
      }

      return { n, d, p, c, s, un, timeText };
    }).filter(item => item !== null);

    $('statusText').textContent = `Объектов: ${items.length}`;
    filterData();

  } catch (e) {
    console.error("Ошибка:", e);
    $('statusText').textContent = 'Ошибка чтения';
    list.innerHTML = '<div style="font-size: 12px; padding: 10px; color: red;">Ошибка загрузки данных. Проверь доступ к таблице.</div>';
  }
}

function filterData() {
  const cat = $('filterSelect').value;
  if (cat === 'all') {
    filteredItems = items;
  } else {
    filteredItems = items.filter(item => item.c === Number(cat));
  }
  selectedItemIndex = null;
  renderItems();
}

function renderItems() {
  const list = $('list');
  
  if (!filteredItems || !filteredItems.length) {
    list.innerHTML = `
      <div style="display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100%; min-height: 200px; padding: 20px; text-align: center; font-family: 'Tahoma', sans-serif;">
        <div style="font-size: 32px; margin-bottom: 10px;">📁</div>
        <div style="font-size: 14px; font-weight: bold;">Файлы не найдены</div>
        <div style="font-size: 12px; margin-top: 5px;">Пока что ничего нет, возвращайся завтра</div>
      </div>
    `;
    return;
  }

  let html = filteredItems.map((item, index) => {
    const selectedClass = (selectedItemIndex === index) ? ' selected' : '';
    
    let catName = 'Другое';
    if (item.c === 1) catName = 'Подик';
    else if (item.c === 2) catName = 'Одноразка';
    else if (item.c === 3) catName = 'Жижа';
    else if (item.c === 4) catName = 'Другое';

    let stateText = '';
    let stateClass = '';
    let cardHoverClass = '';
    if (item.s === 1) { stateText = 'FN'; stateClass = 'fn'; cardHoverClass = 'fn'; }
    else if (item.s === 2) { stateText = 'MW'; stateClass = 'mw'; cardHoverClass = 'mw'; }
    else if (item.s === 3) { stateText = 'FT'; stateClass = 'ft'; cardHoverClass = 'ft'; }
    else if (item.s === 4) { stateText = 'WW'; stateClass = 'ww'; cardHoverClass = 'ww'; }
    else if (item.s === 5) { stateText = 'BS'; stateClass = 'bs'; cardHoverClass = 'bs'; }

    const descText = (item.d === '0' || item.d === '') ? 'Нет описания' : item.d;
    const priceText = (item.p === null || item.p === 0) ? 'Не указана' : new Intl.NumberFormat('ru-RU').format(item.p) + ' ₽';

    return `
    <div class="card ${cardHoverClass}${selectedClass}" onclick="handleCardClick(${index})">
      <div class="card-icon">📦</div>
      <div class="card-left">
        <div class="card-title">${item.n}</div>
        <div class="card-desc">${descText}</div>
        <div class="badges">
          <span class="badge">${catName}</span>
          ${stateText ? `<span class="badge ${stateClass}">${stateText}</span>` : ''}
        </div>
      </div>
      <div class="card-right">
        <div class="card-price">${priceText}</div>
        <div class="card-time">@${item.un}</div>
        <div class="card-time">${item.timeText}</div>
      </div>
    </div>
  `}).join('');

  html += `<div class="delete-notice">Все объявления удаляются каждые 1-6 часов</div>`;
  
  list.innerHTML = html;
}

function handleCardClick(index) {
  if (selectedItemIndex === index) {
    openSeller(filteredItems[index].un);
    selectedItemIndex = null;
    renderItems();
  } else {
    selectedItemIndex = index;
    renderItems();
    $('statusText').textContent = `Выбран: ${filteredItems[index].n}`;
  }
}

function openSeller(username) {
  if (!username) return;
  const url = `https://t.me/${username}`;
  if (tg) tg.openTelegramLink(url);
  else window.open(url, '_blank');
}

tg?.ready();
tg?.expand();

document.getElementById('ageYes').onclick = () => {
  document.getElementById('ageGate').style.display = 'none';
  document.getElementById('app').style.display = 'flex';
  loadData();
};

document.getElementById('ageNo').onclick = () => {
  document.getElementById('ageGate').style.display = 'none';
  document.getElementById('ageBlocked').style.display = 'flex';
};

document.getElementById('publishBtn').onclick = () => {
  if (tg) tg.openLink(CONFIG.FORM_URL); 
  else window.open(CONFIG.FORM_URL, '_blank');
};

document.getElementById('filterSelect').onchange = filterData;

const faqModal = document.getElementById('faqModal');
document.getElementById('faqBtn').onclick = () => faqModal.classList.add('open');
document.getElementById('faqClose').onclick = () => faqModal.classList.remove('open');
faqModal.onclick = (e) => {
  if (e.target === faqModal) faqModal.classList.remove('open');
};
