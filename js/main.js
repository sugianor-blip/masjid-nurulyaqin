const STORAGE_KEY = 'masjidNurulYaqinData';
const LEGACY_STORAGE_KEY = 'masjidNurulYaqinData';
const DATA_API_URL = 'api/data.php';
const AUTH_API_URL = 'api/auth.php';
let csrfToken = null;

const defaultData = {
  announcement: 'Info penting: Hari ini praktik kerja bakti setelah Shalat Dzuhur, jamaah diharapkan hadir tepat waktu.',
  bulletin: 'Buletin Jumat Masjid NURUL YAQIN\n\nJadwal khatib dan imam, donasi, serta kegiatan minggu ini akan disampaikan secara lengkap. Jamaah diharapkan hadir tepat waktu dan menjaga kebersihan lingkungan masjid.',
  bulletinImage: 'images/masjid.jpeg',
  lastUpdated: 0,
  prayerTimes: prayerSchedule,
  financeEntries: [
    { id: 'kas-1', date: '2026-08-01', type: 'Pemasukan', category: 'Infak Jumat', amount: 1200000, note: 'Infak Jumat pekan ini' },
    { id: 'kas-2', date: '2026-08-02', type: 'Pengeluaran', category: 'Listrik', amount: 450000, note: 'Tagihan listrik' },
    { id: 'kas-3', date: '2026-08-03', type: 'Pemasukan', category: 'Donasi', amount: 600000, note: 'Donasi warga' },
    { id: 'kas-4', date: '2026-08-04', type: 'Pengeluaran', category: 'Kebersihan', amount: 250000, note: 'Perlengkapan kebersihan' }
  ],
  fridayTeam: [
    { role: 'Imam Jumat', name: 'Ust. Muhammad Arsyad' },
    { role: 'Khatib Jumat', name: 'Ust. Muhammad Arsyad' },
    { role: 'Muadzin Jumat', name: 'Rezky Fadillah' }
  ],
  agendas: [
    { id: 'agenda-1', title: 'Kajian Remaja', datetime: 'Senin 19.00', speaker: 'Ust. Aulia', location: 'Ruang Serbaguna' },
    { id: 'agenda-2', title: 'Majelis Taklim Wanita', datetime: 'Rabu 15.00', speaker: 'Ust. Nurul', location: 'Serambi Masjid' }
  ]
};

function mergeAppData(parsed = {}) {
  return {
    ...defaultData,
    ...parsed,
    prayerTimes: parsed.prayerTimes || defaultData.prayerTimes,
    financeEntries: parsed.financeEntries || defaultData.financeEntries,
    fridayTeam: parsed.fridayTeam || defaultData.fridayTeam,
    agendas: parsed.agendas || defaultData.agendas,
    announcement: parsed.announcement || defaultData.announcement,
    bulletin: parsed.bulletin || defaultData.bulletin,
    bulletinImage: parsed.bulletinImage || defaultData.bulletinImage,
    lastUpdated: parsed.lastUpdated ?? defaultData.lastUpdated
  };
}

function loadLocalData() {
  const raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem(LEGACY_STORAGE_KEY);
  if (!raw) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
    return JSON.parse(JSON.stringify(defaultData));
  }

  try {
    const parsed = JSON.parse(raw);
    if (parsed.lastUpdated === undefined) {
      const hasCustomAnnouncement = parsed.announcement !== undefined && parsed.announcement !== defaultData.announcement;
      const hasCustomEntries = Array.isArray(parsed.financeEntries) && parsed.financeEntries.length !== defaultData.financeEntries.length;
      const hasCustomAgendas = Array.isArray(parsed.agendas) && parsed.agendas.length !== defaultData.agendas.length;
      const hasCustomTeam = Array.isArray(parsed.fridayTeam) && parsed.fridayTeam.length !== defaultData.fridayTeam.length;

      if (hasCustomAnnouncement || hasCustomEntries || hasCustomAgendas || hasCustomTeam) {
        parsed.lastUpdated = Date.now();
      }
    }

    const data = mergeAppData(parsed);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  } catch (err) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultData));
    return JSON.parse(JSON.stringify(defaultData));
  }
}

async function loadAppData() {
  const localData = loadLocalData();
  if (window.location.protocol === 'file:' || !window.location.pathname.includes('/web-masjid/')) {
    // GitHub Pages (and other static hosts) cannot run the PHP data API.
    return localData;
  }

  try {
    const response = await fetch(DATA_API_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('Data server tidak dapat dibaca.');

    const serverData = await response.json();
    if (!serverData) {
      return localData;
    }

    const data = mergeAppData(serverData);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return data;
  } catch (err) {
    console.warn(err);
    return localData;
  }
}

async function saveAppData(data) {
  const normalizedData = mergeAppData(data);
  normalizedData.lastUpdated = Date.now();
  window.appData = normalizedData;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(normalizedData));

  if (window.location.protocol === 'file:' || !window.location.pathname.includes('/web-masjid/')) {
    return { savedToServer: false };
  }

  const response = await fetch(DATA_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrfToken || '' },
    body: JSON.stringify(normalizedData)
  });

  if (!response.ok) {
    throw new Error('Data gagal disimpan ke server.');
  }

  return { savedToServer: true };
}

function getStoredData() {
  if (!window.appData || typeof window.appData.then === 'function') {
    window.appData = loadLocalData();
  }
  return window.appData;
}

function createTextElement(tagName, text, className) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  element.textContent = text;
  return element;
}

function appendCells(row, values) {
  values.forEach((value) => {
    row.appendChild(createTextElement('td', value));
  });
}

function setAnnouncementText() {
  const data = getStoredData();
  const runningText = document.getElementById('runningText');
  if (runningText) {
    runningText.textContent = data.announcement;
  }
}

function normalizeBulletinLine(line) {
  return line
    .replace(/\u00e2\u20ac\u00a2/g, '-')
    .replace(/^\s*[_-]{4,}\s*$/, '')
    .trim();
}

function createBulletinList(items) {
  const list = document.createElement('ul');
  list.className = 'bulletin-list';

  items.forEach((text) => {
    const item = document.createElement('li');
    item.textContent = text;
    list.appendChild(item);
  });

  return list;
}

function appendBulletinParagraph(container, lines) {
  if (!lines.length) return;

  const paragraph = document.createElement('p');
  paragraph.className = 'bulletin-paragraph';
  paragraph.textContent = lines.join(' ');
  container.appendChild(paragraph);
}

function setBulletinTextLegacy() {
  const data = getStoredData();
  const bulletinText = document.getElementById('bulletinText');
  const bulletinImage = document.getElementById('bulletinImage');

  if (bulletinText) {
    const blocks = (data.bulletin || '')
      .split(/\n{2,}/)
      .map((value) => value.trim())
      .filter(Boolean);

    bulletinText.innerHTML = '';

    if (blocks.length > 0) {
      blocks.forEach((block) => {
        const lines = block.split('\n').map((value) => value.trim()).filter(Boolean);
        const container = document.createElement('div');
        container.className = 'bulletin-block';

        if (lines.length === 1 && /^#{1,3}\s+/.test(lines[0])) {
          const headingLevel = lines[0].match(/^#+/)[0].length;
          const heading = document.createElement(`h${Math.min(headingLevel + 1, 3)}`);
          heading.textContent = lines[0].replace(/^#{1,3}\s+/, '');
          container.appendChild(heading);
        } else if (lines.some((line) => /^[-•]\s+/.test(line))) {
          const list = document.createElement('ul');
          lines.forEach((line) => {
            if (/^[-•]\s+/.test(line)) {
              const item = document.createElement('li');
              item.textContent = line.replace(/^[-•]\s+/, '');
              list.appendChild(item);
            }
          });
          container.appendChild(list);
        } else if (lines.some((line) => /^\d+\.\s+/.test(line))) {
          const list = document.createElement('ol');
          lines.forEach((line) => {
            if (/^\d+\.\s+/.test(line)) {
              const item = document.createElement('li');
              item.textContent = line.replace(/^\d+\.\s+/, '');
              list.appendChild(item);
            }
          });
          container.appendChild(list);
        } else {
          const paragraph = document.createElement('p');
          paragraph.className = 'bulletin-paragraph';
          paragraph.textContent = lines.join(' ');
          container.appendChild(paragraph);
        }

        bulletinText.appendChild(container);
      });
    } else {
      const item = document.createElement('p');
      item.className = 'bulletin-paragraph';
      item.textContent = 'Belum ada isi buletin untuk ditampilkan.';
      bulletinText.appendChild(item);
    }
  }

  if (bulletinImage) {
    bulletinImage.src = data.bulletinImage || 'images/masjid.jpeg';
    bulletinImage.alt = 'Foto buletin masjid';
  }
}

function setBulletinText() {
  const data = getStoredData();
  const bulletinText = document.getElementById('bulletinText');
  const bulletinImage = document.getElementById('bulletinImage');

  if (bulletinText) {
    const lines = (data.bulletin || '')
      .split(/\r?\n/)
      .map(normalizeBulletinLine)
      .filter(Boolean);

    bulletinText.innerHTML = '';

    if (lines.length > 0) {
      const title = document.createElement('h2');
      title.className = 'bulletin-title';
      title.textContent = lines[0];
      bulletinText.appendChild(title);

      const body = document.createElement('div');
      body.className = 'bulletin-body';
      const paragraphLines = [];
      let listItems = [];

      const flushList = () => {
        if (!listItems.length) return;
        appendBulletinParagraph(body, paragraphLines.splice(0));
        body.appendChild(createBulletinList(listItems));
        listItems = [];
      };

      lines.slice(1).forEach((line) => {
        const bulletMatch = line.match(/^[-*]\s*(.+)$/);
        if (bulletMatch) {
          listItems.push(bulletMatch[1].trim());
          return;
        }

        flushList();

        if (/^(Edisi|Diterbitkan oleh)\s*:/i.test(line)) {
          appendBulletinParagraph(body, paragraphLines.splice(0));
          const meta = document.createElement('p');
          meta.className = 'bulletin-meta';
          meta.textContent = line;
          body.appendChild(meta);
          return;
        }

        if (/^\d+\.\s+/.test(line) || /^[A-Z\s]+:\s+/.test(line) || /^Kesimpulan\s*:/i.test(line)) {
          appendBulletinParagraph(body, paragraphLines.splice(0));
          const heading = document.createElement('h3');
          heading.textContent = line;
          body.appendChild(heading);
          return;
        }

        paragraphLines.push(line);
      });

      flushList();
      appendBulletinParagraph(body, paragraphLines);
      bulletinText.appendChild(body);
    } else {
      const item = document.createElement('p');
      item.className = 'bulletin-paragraph';
      item.textContent = 'Belum ada isi buletin untuk ditampilkan.';
      bulletinText.appendChild(item);
    }
  }

  if (bulletinImage) {
    bulletinImage.src = data.bulletinImage || 'images/masjid.jpeg';
    bulletinImage.alt = 'Foto buletin masjid';
  }
}

async function saveBulletinFromAdmin() {
  const elements = getAdminElements();
  if (!elements.bulletinInput || !elements.bulletinMessage) {
    setAdminMessage('Gagal menyimpan buletin: elemen form tidak ditemukan.', true);
    return;
  }
  const text = elements.bulletinInput.value.trim();
  if (!text) {
    setInlineMessage(elements.bulletinMessage, 'Buletin Jumat tidak boleh kosong.', true);
    setAdminMessage('Buletin Jumat tidak boleh kosong.', true);
    return;
  }
  const imageUrl = elements.bulletinImageInput?.value.trim() || 'images/masjid.jpeg';
  const data = getStoredData();
  data.bulletin = text;
  data.bulletinImage = imageUrl;
  try {
    const result = await saveAppData(data);
    setBulletinText();
    elements.bulletinInput.value = data.bulletin;
    const message = getSaveSuccessMessage('Buletin Jumat berhasil disimpan.', result);
    setInlineMessage(elements.bulletinMessage, message, false);
    setAdminMessage(message, false);
  } catch (err) {
    const message = 'Buletin tersimpan di browser, tetapi gagal disimpan ke server. Pastikan dibuka melalui XAMPP/localhost.';
    setBulletinText();
    setInlineMessage(elements.bulletinMessage, message, true);
    setAdminMessage(message, true);
  }
}

function renderFinanceSummary() {
  const data = getStoredData();
  const incomeTotal = data.financeEntries
    .filter((item) => item.type === 'Pemasukan')
    .reduce((sum, item) => sum + item.amount, 0);
  const expenseTotal = data.financeEntries
    .filter((item) => item.type === 'Pengeluaran')
    .reduce((sum, item) => sum + item.amount, 0);
  const balanceTotal = incomeTotal - expenseTotal;

  const incomeEl = document.getElementById('incomeTotal');
  const expenseEl = document.getElementById('expenseTotal');
  const balanceEl = document.getElementById('balanceTotal');

  if (incomeEl) incomeEl.textContent = formatCurrency(incomeTotal);
  if (expenseEl) expenseEl.textContent = formatCurrency(expenseTotal);
  if (balanceEl) balanceEl.textContent = formatCurrency(balanceTotal);
}

function renderKasTable() {
  const data = getStoredData();
  const tbody = document.querySelector('#kasTable tbody');
  if (!tbody) return;
  tbody.innerHTML = '';

  data.financeEntries.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach((entry) => {
    const row = document.createElement('tr');
    appendCells(row, [entry.date, entry.type, entry.category, formatCurrency(entry.amount), entry.note]);
    tbody.appendChild(row);
  });
}

function renderFridayTeam() {
  const data = getStoredData();
  const tbody = document.querySelector('#jumatTeamTable tbody');
  if (!tbody) return;
  tbody.innerHTML = '';
  data.fridayTeam.forEach((member) => {
    const row = document.createElement('tr');
    appendCells(row, [member.role, member.name]);
    tbody.appendChild(row);
  });
}

function renderAgenda(containerId, limit = null) {
  const data = getStoredData();
  const container = document.getElementById(containerId);
  if (!container) return;
  container.innerHTML = '';

  const agendasToRender = limit ? data.agendas.slice(0, limit) : data.agendas;

  agendasToRender.forEach((agenda) => {
    const item = document.createElement('div');
    item.className = 'agenda-item';
    item.appendChild(createTextElement('h3', agenda.title));
    item.appendChild(createTextElement('p', `${agenda.datetime} - ${agenda.location}`));
    item.appendChild(createTextElement('p', `Pemateri: ${agenda.speaker}`));
    container.appendChild(item);
  });
}

function getAdminElements() {
  return {
    loginSection: document.getElementById('loginSection'),
    adminContent: document.getElementById('adminContent'),
    loginForm: document.getElementById('loginForm'),
    loginButton: document.getElementById('loginButton'),
    loginMessage: document.getElementById('loginMessage'),
    announcementForm: document.getElementById('announcementForm'),
    announcementText: document.getElementById('announcementText'),
    announcementMessage: document.getElementById('announcementMessage'),
    bulletinForm: document.getElementById('bulletinForm'),
    bulletinInput: document.getElementById('bulletinInput'),
    bulletinImageInput: document.getElementById('bulletinImageInput'),
    bulletinMessage: document.getElementById('bulletinMessage'),
    bulletinSaveButton: document.getElementById('saveBulletinButton'),
    kasForm: document.getElementById('kasForm'),
    kasDate: document.getElementById('kasDate'),
    kasType: document.getElementById('kasType'),
    kasCategory: document.getElementById('kasCategory'),
    kasAmount: document.getElementById('kasAmount'),
    kasNote: document.getElementById('kasNote'),
    adminKasTable: document.querySelector('#adminKasTable tbody'),
    agendaForm: document.getElementById('agendaForm'),
    agendaTitle: document.getElementById('agendaTitle'),
    agendaDate: document.getElementById('agendaDate'),
    agendaSpeaker: document.getElementById('agendaSpeaker'),
    agendaLocation: document.getElementById('agendaLocation'),
    adminAgendaList: document.getElementById('adminAgendaList'),
    logoutButton: document.getElementById('logoutButton'),
    exportDataButton: document.getElementById('exportDataButton'),
    adminMessage: document.getElementById('adminMessage')
  };
}

function showAdminArea(loggedIn) {
  const { loginSection, adminContent } = getAdminElements();
  if (!loginSection || !adminContent) return;
  loginSection.classList.toggle('hidden', loggedIn);
  adminContent.classList.toggle('hidden', !loggedIn);
}

function setAdminMessage(text, isError = false) {
  const { adminMessage, loginMessage, adminContent } = getAdminElements();
  const target = adminContent?.classList.contains('hidden') ? loginMessage : adminMessage;
  if (!target) return;
  setInlineMessage(target, text, isError);
}

function setAnnouncementMessage(text, isError = false) {
  const { announcementMessage } = getAdminElements();
  if (!announcementMessage) return;
  setInlineMessage(announcementMessage, text, isError);
}

function setInlineMessage(element, text, isError = false) {
  element.textContent = text;
  element.classList.toggle('hidden', !text);
  element.classList.toggle('alert', !isError);
  element.style.background = isError ? '#fee2e2' : '#ecfdf5';
  element.style.borderColor = isError ? '#fecaca' : '#d1fae5';
  element.style.color = isError ? '#991b1b' : '#065f46';
}

function setAdminLoginState(value) {
  showAdminArea(value);
}

function getSaveSuccessMessage(message, result) {
  if (result?.savedToServer === false) {
    return `${message} Data hanya tersimpan di browser dan perangkat ini.`;
  }
  return message;
}

function attachAdminInputToggles() {
  document.querySelectorAll('.input-toggle-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const targetId = button.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;

      const shouldShow = input.type === 'password';
      input.type = shouldShow ? 'text' : 'password';
      button.textContent = shouldShow ? 'Sembunyikan' : 'Lihat';
      button.setAttribute('aria-pressed', String(shouldShow));
    });
  });
}

function getAdminViewMode() {
  const params = new URLSearchParams(window.location.search);
  return params.get('view') === 'dashboard' ? 'dashboard' : 'login';
}

async function initAdminPage() {
  const elements = getAdminElements();
  if (!elements.loginForm || !elements.announcementForm || !elements.kasForm || !elements.agendaForm) return;

  const localOnlyMode = window.location.protocol === 'file:' || !window.location.pathname.includes('/web-masjid/');

  let isLoggedIn = false;
  try {
    if (localOnlyMode) throw new Error('local-only');
    const response = await fetch(AUTH_API_URL, { cache: 'no-store' });
    if (!response.ok) throw new Error('Sesi tidak dapat diperiksa.');
    const status = await response.json();
    isLoggedIn = status.authenticated === true;
    csrfToken = status.csrfToken || null;
  } catch (err) {
    if (!localOnlyMode) setAdminMessage('Tidak dapat terhubung ke layanan autentikasi server.', true);
  }

  setAdminLoginState(isLoggedIn);
  elements.announcementText.value = getStoredData().announcement;
  if (elements.bulletinInput) {
    elements.bulletinInput.value = getStoredData().bulletin;
  }
  if (elements.bulletinImageInput) {
    elements.bulletinImageInput.value = getStoredData().bulletinImage || 'images/masjid.jpeg';
  }
  renderAdminKasTable();
  renderAdminAgendaList();
  attachAdminInputToggles();

  elements.exportDataButton?.addEventListener('click', () => {
    const data = { ...getStoredData() };
    delete data.prayerTimes;
    const blob = new Blob([`${JSON.stringify(data, null, 2)}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'masjid-data.json';
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setAdminMessage('Data berhasil diunduh. Ganti isi defaultData di js/main.js dengan isi file JSON ini, lalu commit dan push js/main.js.', false);
  });

  if (localOnlyMode) {
    setAdminLoginState(true);
    setAdminMessage('Mode uji coba: perubahan tersimpan hanya di browser dan perangkat ini.', false);
  }

  const handleAdminLogin = async (event) => {
    event.preventDefault();
    const username = document.getElementById('adminUsername')?.value.trim();
    const password = document.getElementById('adminPassword')?.value.trim();

    if (!username || !password) {
      setAdminMessage('Masukkan username dan password terlebih dahulu.', true);
      return;
    }

    if (localOnlyMode) {
      setAdminLoginState(true);
      setAdminMessage('Mode uji coba tidak memakai login server. Perubahan tersimpan lokal di browser ini.', false);
      elements.loginForm.reset();
      return;
    }

    try {
      const response = await fetch(AUTH_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'login', username, password })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || 'Login gagal.');
      csrfToken = result.csrfToken;
      setAdminLoginState(true);
      setAdminMessage('Login berhasil. Anda sekarang dapat mengelola data masjid.', false);
      elements.loginForm.reset();
      document.querySelectorAll('.input-toggle-btn').forEach((toggleButton) => {
        const input = document.getElementById(toggleButton.dataset.target);
        if (!input) return;
        input.type = toggleButton.dataset.target === 'adminUsername' ? 'text' : 'password';
        toggleButton.textContent = toggleButton.dataset.target === 'adminUsername' ? 'Sembunyikan' : 'Lihat';
        toggleButton.setAttribute('aria-pressed', 'false');
      });
    } catch (err) {
      setAdminMessage(err.message || 'Login gagal. Coba lagi.', true);
    }
  };

  elements.loginForm.addEventListener('submit', handleAdminLogin);

  elements.logoutButton?.addEventListener('click', async () => {
    try {
      await fetch(AUTH_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' })
      });
    } finally {
      csrfToken = null;
    }
    setAdminLoginState(false);
    setAdminMessage('Anda telah keluar dari admin.', false);
  });

  elements.announcementForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = getStoredData();
    const text = elements.announcementText.value.trim();
    if (!text) {
      setAnnouncementMessage('Pengumuman tidak boleh kosong.', true);
      setAdminMessage('Pengumuman tidak boleh kosong.', true);
      return;
    }
    data.announcement = text;
    try {
      const result = await saveAppData(data);
      setAnnouncementText();
      elements.announcementText.value = data.announcement;
      const message = getSaveSuccessMessage('Pengumuman berhasil disimpan.', result);
      setAnnouncementMessage(message, false);
      setAdminMessage(message, false);
    } catch (err) {
      const message = 'Pengumuman tersimpan di browser, tetapi gagal disimpan ke server. Pastikan dibuka melalui XAMPP/localhost.';
      setAnnouncementText();
      setAnnouncementMessage(message, true);
      setAdminMessage(message, true);
    }
  });

  elements.bulletinSaveButton?.addEventListener('click', async () => {
    await saveBulletinFromAdmin();
  });

  elements.bulletinForm?.addEventListener('submit', async (event) => {
    event.preventDefault();
    await saveBulletinFromAdmin();
  });

  let editingKasId = null;
  elements.kasForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = getStoredData();
    const entry = {
      id: editingKasId || `kas-${Date.now()}`,
      date: elements.kasDate.value,
      type: elements.kasType.value,
      category: elements.kasCategory.value.trim(),
      amount: Number(elements.kasAmount.value) || 0,
      note: elements.kasNote.value.trim()
    };
    if (!entry.date || !entry.category || !entry.amount || !entry.note) {
      setAdminMessage('Lengkapi semua data kas sebelum menyimpan.', true);
      return;
    }

    if (editingKasId) {
      data.financeEntries = data.financeEntries.map((item) => (item.id === editingKasId ? entry : item));
      setAdminMessage('Data kas berhasil diperbarui.', false);
    } else {
      data.financeEntries.unshift(entry);
      setAdminMessage('Data kas berhasil ditambahkan.', false);
    }

    try {
      await saveAppData(data);
      elements.kasForm.reset();
      editingKasId = null;
      elements.kasForm.querySelector('button[type="submit"]').textContent = 'Tambah Data Kas';
      renderAdminKasTable();
      renderFinanceSummary();
      renderKasTable();
    } catch (err) {
      setAdminMessage('Data kas tersimpan di browser, tetapi gagal disimpan ke server. Pastikan dibuka melalui XAMPP/localhost.', true);
    }
  });

  let editingAgendaId = null;
  elements.agendaForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    const data = getStoredData();
    const agenda = {
      id: editingAgendaId || `agenda-${Date.now()}`,
      title: elements.agendaTitle.value.trim(),
      datetime: elements.agendaDate.value.trim(),
      speaker: elements.agendaSpeaker.value.trim(),
      location: elements.agendaLocation.value.trim()
    };

    if (!agenda.title || !agenda.datetime || !agenda.speaker || !agenda.location) {
      setAdminMessage('Lengkapi semua data agenda sebelum menyimpan.', true);
      return;
    }

    if (editingAgendaId) {
      data.agendas = data.agendas.map((item) => (item.id === editingAgendaId ? agenda : item));
      setAdminMessage('Agenda berhasil diperbarui.', false);
    } else {
      data.agendas.unshift(agenda);
      setAdminMessage('Agenda berhasil ditambahkan.', false);
    }

    try {
      await saveAppData(data);
      elements.agendaForm.reset();
      editingAgendaId = null;
      renderAgenda('agendaList');
      renderAgenda('homeAgendaList', 3);
      renderAdminAgendaList();
    } catch (err) {
      setAdminMessage('Agenda tersimpan di browser, tetapi gagal disimpan ke server. Pastikan dibuka melalui XAMPP/localhost.', true);
    }
  });

  function renderAdminKasTable() {
    const data = getStoredData();
    const tbody = elements.adminKasTable;
    if (!tbody) return;
    tbody.innerHTML = '';

    data.financeEntries.slice().sort((a, b) => b.date.localeCompare(a.date)).forEach((entry) => {
      const row = document.createElement('tr');
      appendCells(row, [entry.date, entry.type, entry.category, formatCurrency(entry.amount), entry.note]);
      const actions = document.createElement('td');
      ['edit', 'delete'].forEach((action) => {
        const button = createTextElement('button', action === 'edit' ? 'Edit' : 'Hapus', 'btn-inline');
        button.type = 'button';
        button.dataset.action = action;
        button.dataset.id = entry.id;
        actions.appendChild(button);
      });
      row.appendChild(actions);
      tbody.appendChild(row);
    });
  }

  function renderAdminAgendaList() {
    const data = getStoredData();
    const container = elements.adminAgendaList;
    if (!container) return;
    container.innerHTML = '';

    data.agendas.forEach((agenda) => {
      const card = document.createElement('div');
      card.className = 'admin-card';
      card.appendChild(createTextElement('h3', agenda.title));
      card.appendChild(createTextElement('p', `${agenda.datetime} - ${agenda.location}`));
      card.appendChild(createTextElement('p', `Pemateri: ${agenda.speaker}`));
      const actions = document.createElement('div');
      actions.className = 'admin-actions';
      [['edit-agenda', 'Edit'], ['delete-agenda', 'Hapus']].forEach(([action, label]) => {
        const button = createTextElement('button', label, 'btn-inline');
        button.type = 'button';
        button.dataset.action = action;
        button.dataset.id = agenda.id;
        actions.appendChild(button);
      });
      card.appendChild(actions);
      container.appendChild(card);
    });
  }

  elements.adminKasTable?.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    event.preventDefault();
    const action = button.dataset.action;
    const id = button.dataset.id;
    const data = getStoredData();
    if (action === 'edit') {
      const entry = data.financeEntries.find((item) => item.id === id);
      if (!entry) return;
      editingKasId = id;
      elements.kasDate.value = entry.date;
      elements.kasType.value = entry.type;
      elements.kasCategory.value = entry.category;
      elements.kasAmount.value = entry.amount;
      elements.kasNote.value = entry.note;
      elements.kasForm.querySelector('button[type="submit"]').textContent = 'Simpan Perubahan Kas';
      setAdminMessage('Edit data kas: ubah lalu tekan Simpan.', false);
    }
    if (action === 'delete') {
      data.financeEntries = data.financeEntries.filter((item) => item.id !== id);
      try {
        await saveAppData(data);
        renderAdminKasTable();
        renderFinanceSummary();
        renderKasTable();
        setAdminMessage('Data kas berhasil dihapus.', false);
      } catch (err) {
        setAdminMessage('Data kas tersimpan di browser, tetapi gagal disimpan ke server. Pastikan dibuka melalui XAMPP/localhost.', true);
      }
    }
  });

  elements.adminAgendaList?.addEventListener('click', async (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    event.preventDefault();
    const action = button.dataset.action;
    const id = button.dataset.id;
    const data = getStoredData();
    if (action === 'edit-agenda') {
      const agenda = data.agendas.find((item) => item.id === id);
      if (!agenda) return;
      editingAgendaId = id;
      elements.agendaTitle.value = agenda.title;
      elements.agendaDate.value = agenda.datetime;
      elements.agendaSpeaker.value = agenda.speaker;
      elements.agendaLocation.value = agenda.location;
      setAdminMessage('Edit agenda: ubah lalu tekan Simpan.', false);
    }
    if (action === 'delete-agenda') {
      data.agendas = data.agendas.filter((item) => item.id !== id);
      try {
        await saveAppData(data);
        renderAgenda('agendaList');
        renderAgenda('homeAgendaList', 3);
        renderAdminAgendaList();
        setAdminMessage('Agenda berhasil dihapus.', false);
      } catch (err) {
        setAdminMessage('Agenda tersimpan di browser, tetapi gagal disimpan ke server. Pastikan dibuka melalui XAMPP/localhost.', true);
      }
    }
  });
}

async function initPage() {
  window.appData = await loadAppData();
  window.appData.prayerTimes = getDailyPrayerTimes(new Date(), PRAYER_LOCATION);
  const page = document.body.dataset.page;
  const prayerEl = document.getElementById('prayerWidget');
  if (prayerEl) {
    renderPrayerWidget(prayerEl);
  }

  setAnnouncementText();
  renderFinanceSummary();
  renderKasTable();
  renderAgenda('homeAgendaList', 3);
  renderFridayTeam();
  renderAgenda('agendaList');
  setBulletinText();

  if (page === 'admin') {
    await initAdminPage();
  }
}

window.addEventListener('DOMContentLoaded', initPage);
