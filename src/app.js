let current = 'rooms';
let openedMenuId = null;

const tabs = document.getElementById('tabs');
const summary = document.getElementById('summary');
const sectionTitle = document.getElementById('sectionTitle');
const sectionDescription = document.getElementById('sectionDescription');
const catalogActions = document.getElementById('catalogActions');
const searchInput = document.getElementById('searchInput');
const statusFilter = document.getElementById('statusFilter');
const typeFilter = document.getElementById('typeFilter');
const resetBtn = document.getElementById('resetBtn');
const cardsGrid = document.getElementById('cardsGrid');
const drawerBackdrop = document.getElementById('drawerBackdrop');
const closeDrawer = document.getElementById('closeDrawer');
const drawerTitle = document.getElementById('drawerTitle');
const drawerSubtitle = document.getElementById('drawerSubtitle');
const drawerBadge = document.getElementById('drawerBadge');
const drawerDetails = document.getElementById('drawerDetails');
const drawerContracts = document.getElementById('drawerContracts');
const quickBox = document.getElementById('quickBox');
const toast = document.getElementById('toast');

function init() {
  renderSummary();
  renderTabs();
  renderSection();
  searchInput.addEventListener('input', renderCards);
  statusFilter.addEventListener('change', renderCards);
  typeFilter.addEventListener('change', renderCards);
  resetBtn.addEventListener('click', resetFilters);
  closeDrawer.addEventListener('click', closeDetails);
  drawerBackdrop.addEventListener('click', event => {
    if (event.target === drawerBackdrop) closeDetails();
  });
  document.addEventListener('click', event => {
    if (!event.target.closest('.action-menu-wrap')) closeAllActionMenus();
  });
}

function renderSummary() {
  const freeRooms = data.rooms.filter(item => item.status === 'Свободно').length;
  const occupiedRooms = data.rooms.filter(item => item.status === 'Занято').length;
  const debts = data.contracts.filter(item => item.status === 'Есть задолженность').length;
  const openRequests = data.requests.filter(item => item.status !== 'Завершена').length;

  const cards = [
    ['Свободно', freeRooms, 'помещения готовы к сдаче'],
    ['Занято', occupiedRooms, 'помещения уже в аренде'],
    ['Долги', debts, 'договоры требуют внимания'],
    ['Заявки', openRequests, 'нужно обработать']
  ];

  summary.innerHTML = cards.map(item => `
    <article class="summary-card">
      <span>${item[0]}</span>
      <strong>${item[1]}</strong>
      <small>${item[2]}</small>
    </article>
  `).join('');
}

function renderTabs() {
  tabs.innerHTML = Object.entries(sections).map(([key, section]) => `
    <button class="tab ${key === current ? 'active' : ''}" onclick="changeSection('${key}')">
      ${section.tab}
      <span class="tab-count">${data[key].length}</span>
    </button>
  `).join('');
}

function changeSection(key) {
  current = key;
  closeDetails();
  resetFilters(false);
  renderTabs();
  renderSection();
}

function renderSection() {
  const section = sections[current];
  sectionTitle.textContent = section.title;
  sectionDescription.textContent = section.description;
  catalogActions.innerHTML = `
    <button class="btn btn-primary" onclick="runSectionAction('primary')">${section.action}</button>
    <button class="btn btn-secondary" onclick="runSectionAction('secondary')">${section.secondAction}</button>
  `;

  fillSelect(statusFilter, section.statuses);
  fillSelect(typeFilter, section.types);
  renderCards();
}

function fillSelect(select, values) {
  select.innerHTML = values.map(value => `<option value="${value}">${value}</option>`).join('');
}

function renderCards() {
  const section = sections[current];
  const query = searchInput.value.trim().toLowerCase();
  const status = statusFilter.value;
  const type = typeFilter.value;

  const items = data[current].filter(item => {
    const fullText = Object.values(item).join(' ').toLowerCase();
    const found = !query || fullText.includes(query);
    const statusOk = status.startsWith('Все') || item.status === status;
    const typeOk = type.startsWith('Все') || item.type === type;
    return found && statusOk && typeOk;
  });

  if (!items.length) {
    cardsGrid.innerHTML = '<div class="empty">Ничего не найдено. Попробуйте изменить поиск или фильтры.</div>';
    return;
  }

  cardsGrid.innerHTML = items.map(item => renderCard(item, section)).join('');
}

function renderCard(item, section) {
  return `
    <article class="item-card">
      <div class="card-visual">
        <div class="visual-icon ${statusIconClass(item)}">${statusIcon(item)}</div>
        <div class="visual-note">${item.note}</div>
      </div>
      <div class="card-content">
        <div class="card-title-row">
          <div>
            <h3 class="card-title">${item.title}</h3>
            <p class="card-subtitle">${item.subtitle}</p>
          </div>
          ${badge(item.status)}
        </div>

        <div class="meta-list">
          ${section.meta(item).map(row => `
            <div class="meta-row">
              <span>${row[0]}</span>
              <strong>${row[1]}</strong>
            </div>
          `).join('')}
        </div>

        <div class="card-footer">
          <button class="btn btn-primary" onclick="openDetails('${item.id}')">Подробнее</button>
          ${renderActionsMenu(item)}
        </div>
      </div>
    </article>
  `;
}

function renderActionsMenu(item) {
  const menuId = makeMenuId(current, item.id);
  const actions = getActions(current, item);
  return `
    <div class="action-menu-wrap">
      <button class="btn btn-secondary" onclick="toggleActionsMenu(event, '${menuId}')">Действия ▾</button>
      <div class="actions-menu" id="${menuId}">
        ${actions.map(action => `
          <button class="menu-item ${action.danger ? 'danger' : ''}" onclick="handleAction('${action.code}', '${item.id}')">${action.label}</button>
        `).join('')}
      </div>
    </div>
  `;
}

function getActions(sectionKey, item) {
  const common = [
    { code: 'open', label: 'Открыть карточку' },
    { code: 'documents', label: 'Открыть документы' }
  ];

  const bySection = {
    rooms: [
      { code: 'new-contract', label: 'Заключить новый договор' },
      { code: 'show-contracts', label: 'Посмотреть договоры арендатора' },
      { code: 'reserve-room', label: 'Поставить в резерв' },
      { code: 'new-request', label: 'Создать заявку на ремонт' }
    ],
    contracts: [
      { code: 'extend-contract', label: 'Продлить договор' },
      { code: 'payment-check', label: 'Проверить оплату' },
      { code: 'debt-notice', label: 'Сформировать уведомление' },
      { code: 'close-contract', label: 'Расторгнуть договор', danger: true }
    ],
    tenants: [
      { code: 'new-contract', label: 'Заключить новый договор' },
      { code: 'profile-check', label: 'Проверить профиль' },
      { code: 'show-contracts', label: 'Показать договоры' },
      { code: 'contact-tenant', label: 'Связаться с арендатором' }
    ],
    requests: [
      { code: 'assign-worker', label: 'Назначить ответственного' },
      { code: 'change-status', label: 'Изменить статус' },
      { code: 'create-payment', label: 'Создать платеж по заявке' },
      { code: 'cancel-request', label: 'Отменить заявку', danger: true }
    ],
    payments: [
      { code: 'mark-paid', label: 'Отметить как оплачено' },
      { code: 'invoice', label: 'Сформировать счет' },
      { code: 'receipt', label: 'Печать квитанции' },
      { code: 'cancel-payment', label: 'Отменить платеж', danger: true }
    ]
  };

  return [...common, ...(bySection[sectionKey] || [])];
}

function makeMenuId(sectionKey, itemId) {
  return 'menu-' + sectionKey + '-' + String(itemId).replace(/[^a-zA-Zа-яА-Я0-9]/g, '-');
}

function toggleActionsMenu(event, menuId) {
  event.stopPropagation();
  document.querySelectorAll('.actions-menu').forEach(menu => {
    if (menu.id !== menuId) menu.classList.remove('open');
  });
  const menu = document.getElementById(menuId);
  menu.classList.toggle('open');
  openedMenuId = menu.classList.contains('open') ? menuId : null;
}

function closeAllActionMenus() {
  document.querySelectorAll('.actions-menu').forEach(menu => menu.classList.remove('open'));
  openedMenuId = null;
}

function handleAction(code, itemId) {
  closeAllActionMenus();
  const item = data[current].find(row => row.id === itemId);
  if (!item) return;

  if (code === 'open') {
    openDetails(itemId);
    return;
  }

  if (code === 'show-contracts') {
    if (current === 'rooms') {
      openDetails(itemId);
      showToast(`${item.title}: договоры показаны в карточке помещения`);
      return;
    }
    if (current === 'tenants') {
      showTenantContracts(item.title);
      return;
    }
  }

  if (code === 'new-contract') {
    showToast(`${item.title}: открыта форма заключения нового договора`);
    return;
  }

  if (code === 'new-request') {
    showToast(`${item.title}: открыта форма новой заявки на ремонт`);
    return;
  }

  if (code === 'extend-contract') {
    showToast(`${item.title}: открыта форма продления договора`);
    return;
  }

  if (code === 'debt-notice') {
    showToast(`${item.title}: уведомление о задолженности подготовлено`);
    return;
  }

  const messages = {
    documents: 'открыт раздел документов',
    'reserve-room': 'помещение поставлено в резерв',
    'payment-check': 'платежи проверены',
    'close-contract': 'запрошено расторжение договора',
    'profile-check': 'профиль проверен',
    'contact-tenant': 'открыты контакты арендатора',
    'assign-worker': 'открыт выбор ответственного',
    'change-status': 'открыта смена статуса',
    'create-payment': 'создан платеж по заявке',
    'cancel-request': 'заявка отмечена к отмене',
    'mark-paid': 'платеж отмечен как оплаченный',
    invoice: 'счет сформирован',
    receipt: 'квитанция подготовлена',
    'cancel-payment': 'платеж отмечен к отмене'
  };

  showToast(`${item.title}: ${messages[code] || 'действие выполнено'}`);
}

function runSectionAction(kind) {
  const section = sections[current];
  if (kind === 'primary') {
    showToast(`${section.action.replace('+ ', '')}: открыта форма`);
    return;
  }

  if (current === 'rooms') {
    searchInput.value = '';
    statusFilter.value = 'Свободно';
    typeFilter.selectedIndex = 0;
    renderCards();
    showToast('Показаны свободные помещения');
    return;
  }

  showToast(`${section.secondAction}: действие выполнено`);
}

function showTenantContracts(tenantName) {
  current = 'contracts';
  renderTabs();
  renderSection();
  searchInput.value = tenantName;
  renderCards();
  showToast(`Показаны договоры: ${tenantName}`);
}

function renderRoomContracts(room) {
  const contracts = getRelatedContractsForRoom(room);
  const hasTenant = room.tenant && room.tenant !== '—';

  if (!contracts.length) {
    return `
      <section class="linked-contracts">
        <h4>Договоры по помещению</h4>
        <p>${hasTenant ? 'У арендатора пока нет оформленного договора по этому помещению.' : 'Помещение свободно, договоры не найдены.'}</p>
        <div class="contract-mini-actions">
          <button class="btn btn-primary" onclick="showToast('${room.title}: открыта форма заключения нового договора')">Заключить новый договор</button>
          <button class="btn btn-secondary" onclick="showToast('${room.title}: открыт пакет документов')">Пакет документов</button>
        </div>
      </section>
    `;
  }

  return `
    <section class="linked-contracts">
      <h4>Договоры арендатора и помещения</h4>
      <p>Здесь видны договоры, связанные с этим помещением или текущим арендатором.</p>
      <div class="contract-mini-list">
        ${contracts.map(contract => `
          <article class="contract-mini">
            <div class="contract-mini-head">
              <div>
                <strong>${contract.title}</strong>
                <small>${contract.tenant} · помещение №${contract.room}<br>Срок: ${contract.start} — ${contract.end}</small>
              </div>
              ${badge(contract.status)}
            </div>
            <div class="contract-mini-actions">
              <button class="btn btn-primary" onclick="openContractFromRoom('${contract.id}')">Открыть договор</button>
              <button class="btn btn-secondary" onclick="showToast('${contract.title}: документы открыты')">Документы</button>
            </div>
          </article>
        `).join('')}
      </div>
      <div class="contract-mini-actions" style="margin-top: 12px;">
        <button class="btn btn-primary" onclick="showToast('${room.title}: открыта форма заключения нового договора')">Заключить новый договор</button>
        <button class="btn btn-secondary" onclick="showToast('${room.title}: открыт акт приема-передачи')">Акт приема-передачи</button>
      </div>
    </section>
  `;
}

function getRelatedContractsForRoom(room) {
  return data.contracts.filter(contract => {
    const sameRoom = String(contract.room) === String(room.id);
    const sameTenant = room.tenant && room.tenant !== '—' && contract.tenant === room.tenant;
    const mentionedContract = room.contract && room.contract !== '—' && contract.id === room.contract;
    return sameRoom || sameTenant || mentionedContract;
  });
}

function openContractFromRoom(contractId) {
  current = 'contracts';
  resetFilters(false);
  renderTabs();
  renderSection();
  openDetails(contractId);
}

function statusIcon(item) {
  const urgent = item.priority === 'Срочно';
  if (urgent) return '!';

  const map = {
    'Свободно': '✓',
    'Занято': '●',
    'В ремонте': '!',
    'Резерв': '⌛',
    'Действует': '✓',
    'Есть задолженность': '!',
    'Истекает срок': '⌛',
    'Проект': '✎',
    'Активный': '✓',
    'Новый клиент': '+',
    'Создана': '+',
    'Выполняется': '…',
    'Завершена': '✓',
    'Оплачен': '✓',
    'Ожидает оплаты': '⌛',
    'Требует расчета': '!'
  };

  return map[item.status] || 'i';
}

function statusIconClass(item) {
  if (item.priority === 'Срочно') return 'icon-urgent';

  const map = {
    'Свободно': 'icon-good',
    'Занято': 'icon-warning',
    'В ремонте': 'icon-bad',
    'Резерв': 'icon-purple',
    'Действует': 'icon-good',
    'Есть задолженность': 'icon-bad',
    'Истекает срок': 'icon-warning',
    'Проект': 'icon-purple',
    'Активный': 'icon-good',
    'Новый клиент': 'icon-purple',
    'Создана': 'icon-purple',
    'Выполняется': 'icon-warning',
    'Завершена': 'icon-good',
    'Оплачен': 'icon-good',
    'Ожидает оплаты': 'icon-warning',
    'Требует расчета': 'icon-bad'
  };

  return map[item.status] || 'icon-info';
}

function badge(value) {
  const map = {
    'Свободно': 'free',
    'Занято': 'busy',
    'В ремонте': 'repair',
    'Резерв': 'reserve',
    'Действует': 'active',
    'Есть задолженность': 'debt',
    'Истекает срок': 'expired',
    'Проект': 'new',
    'Активный': 'active',
    'Новый клиент': 'new',
    'Создана': 'new',
    'Выполняется': 'work',
    'Завершена': 'done',
    'Оплачен': 'paid',
    'Ожидает оплаты': 'pending',
    'Требует расчета': 'debt'
  };
  return `<span class="badge ${map[value] || ''}">${value}</span>`;
}

function openDetails(id) {
  const item = data[current].find(row => row.id === id);
  const section = sections[current];
  if (!item) return;

  const labels = {
    id: 'Идентификатор', title: 'Название', subtitle: 'Кратко', status: 'Статус', type: 'Категория', area: 'Площадь', floor: 'Этаж',
    tenant: 'Арендатор', contract: 'Договор', price: 'Стоимость', condition: 'Состояние', meters: 'Показания приборов', documents: 'Документы',
    room: 'Помещение', start: 'Дата начала', end: 'Дата окончания', rent: 'Арендная плата', paymentPeriod: 'График платежей',
    lastPayment: 'Последний платеж', debt: 'Задолженность', inn: 'ИНН', phone: 'Телефон', email: 'Электронная почта',
    signer: 'Подписант', contracts: 'Договоры', notes: 'Примечание', priority: 'Приоритет', date: 'Дата', problem: 'Описание проблемы',
    responsible: 'Ответственный', cost: 'Стоимость работ', request: 'Заявка', amount: 'Сумма', method: 'Способ оплаты', comment: 'Комментарий'
  };

  drawerTitle.textContent = item.title;
  drawerSubtitle.textContent = section.title;
  drawerBadge.innerHTML = badge(item.status);

  drawerDetails.innerHTML = Object.entries(item)
    .filter(([key]) => !['icon', 'note'].includes(key))
    .map(([key, value]) => `
      <div class="detail-row">
        <span>${labels[key] || key}</span>
        <span>${value}</span>
      </div>
    `).join('');

  drawerContracts.innerHTML = current === 'rooms' ? renderRoomContracts(item) : '';

  const quick = section.quick(item);
  quickBox.innerHTML = `
    <h4>${quick.title}</h4>
    <p>${quick.text}</p>
    <div class="quick-actions">
      <button class="btn btn-primary" onclick="handleQuickAction('${item.id}', 'primary')">${quick.primary}</button>
      <button class="btn btn-secondary" onclick="handleQuickAction('${item.id}', 'secondary')">${quick.secondary}</button>
    </div>
  `;

  drawerBackdrop.classList.add('open');
}

function handleQuickAction(itemId, kind) {
  const item = data[current].find(row => row.id === itemId);
  if (!item) return;

  if (current === 'rooms' && kind === 'primary') {
    showToast(`${item.title}: открыта форма заключения нового договора`);
    return;
  }

  if (current === 'rooms' && kind === 'secondary') {
    showToast(`${item.title}: открыта форма новой заявки на ремонт`);
    return;
  }

  if (current === 'tenants' && kind === 'secondary') {
    showToast(`${item.title}: открыта форма нового договора`);
    return;
  }

  if (current === 'contracts' && kind === 'secondary') {
    showToast(`${item.title}: открыта форма продления договора`);
    return;
  }

  showToast(`${item.title}: действие выполнено`);
}

function closeDetails() {
  drawerBackdrop.classList.remove('open');
}

function resetFilters(render = true) {
  searchInput.value = '';
  if (statusFilter.options.length) statusFilter.selectedIndex = 0;
  if (typeFilter.options.length) typeFilter.selectedIndex = 0;
  if (render) renderCards();
}

function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  setTimeout(() => toast.classList.remove('show'), 2600);
}

init();
