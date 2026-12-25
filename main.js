const API_BASE = 'http://localhost:5247/api';

let state = {
  lang: localStorage.getItem('lang') || 'th',
  token: localStorage.getItem('jwt_token'),
  user: JSON.parse(localStorage.getItem('jwt_user') || 'null'),
  dict: {},
  sections: [],
  projects: []
};

// ===== Helpers =====
async function apiFetch(endpoint, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData)) {
    headers['Content-Type'] = 'application/json';
  }
  if (state.token) {
    headers['Authorization'] = `Bearer ${state.token}`;
  }

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${errText ? `: ${errText}` : ''}`);
  }
  return res.json();
}

function getSectionKey(sec) {
  return String(sec?.sectionKey ?? sec?.SectionKey ?? '').trim().toLowerCase();
}

function findSection(key) {
  const target = String(key || '').trim().toLowerCase();
  return state.sections.find(s => getSectionKey(s) === target) || null;
}

function safeParseJson(str, fallback = {}) {
  if (!str) return fallback;
  try {
    return JSON.parse(str);
  } catch {
    return fallback;
  }
}

function unescapeMarkup(str = '') {
  return String(str)
    .replace(/\\"/g, '"')
    .replace(/\\'/g, "'");
}

function getWorksLimit() {
  const worksSec = findSection('works');
  const c = safeParseJson(worksSec?.contentJson ?? worksSec?.ContentJson, {});
  const limit = Number(c.displayLimit);
  return Number.isFinite(limit) && limit > 0 ? limit : 8;
}

async function refreshSections() {
  if (state.token) {
    try {
      const adminList = await apiFetch('/PageSections/admin');
      if (Array.isArray(adminList)) {
        state.sections = adminList;
        return state.sections;
      }
    } catch {
      // Fallback ไป endpoint สาธารณะ
    }
  }

  const pubList = await apiFetch('/PageSections');
  state.sections = Array.isArray(pubList) ? pubList : [];
  return state.sections;
}

async function upsertSection(key, payload) {
  await refreshSections();
  const existing = findSection(key);

  if (existing && (existing.id ?? existing.Id) != null) {
    const id = existing.id ?? existing.Id;
    return apiFetch(`/PageSections/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        sectionKey: key,
        titleTh: unescapeMarkup(payload.titleTh ?? existing.titleTh ?? existing.TitleTh ?? key),
        titleEn: unescapeMarkup(payload.titleEn ?? existing.titleEn ?? existing.TitleEn ?? key),
        contentJson: payload.contentJson,
        sortOrder: payload.sortOrder ?? existing.sortOrder ?? existing.SortOrder ?? 0,
        isVisible: payload.isVisible ?? existing.isVisible ?? existing.IsVisible ?? true
      })
    });
  }

  return apiFetch('/PageSections', {
    method: 'POST',
    body: JSON.stringify({
      sectionKey: key,
      titleTh: unescapeMarkup(payload.titleTh ?? key),
      titleEn: unescapeMarkup(payload.titleEn ?? key),
      contentJson: payload.contentJson,
      sortOrder: payload.sortOrder ?? 0,
      isVisible: payload.isVisible ?? true
    })
  });
}

async function uploadImageFile(fileInput) {
  if (!fileInput?.files?.[0]) return null;
  const formData = new FormData();
  formData.append('file', fileInput.files[0]);

  const res = await fetch(`${API_BASE}/Upload`, {
    method: 'POST',
    headers: state.token ? { Authorization: `Bearer ${state.token}` } : {},
    body: formData
  });
  if (!res.ok) {
    const msg = await res.text().catch(() => '');
    throw new Error(`Upload HTTP ${res.status}${msg ? `: ${msg}` : ''}`);
  }
  const data = await res.json();
  return data.url ?? data.Url ?? null;
}

async function deleteUploadedFileByUrl(url) {
  if (!url || !url.includes('/uploads/')) return;
  const fileName = url.split('/uploads/')[1]?.split('?')[0];
  if (!fileName) return;

  const query = `fileName=${encodeURIComponent(fileName)}`;
  try {
    await apiFetch(`/Upload/file?${query}`, { method: 'DELETE' });
  } catch (err) {
    if (String(err.message).includes('HTTP 405') || String(err.message).includes('HTTP 404')) {
      await apiFetch(`/Upload?${query}`, { method: 'DELETE' });
    } else {
      throw err;
    }
  }
}

// ===== 1. โหลดข้อมูลทั้งหมดจาก SQL =====
async function loadAll() {
  try {
    const [sections, projects] = await Promise.all([
      refreshSections(),
      apiFetch('/Projects')
    ]);
    state.sections = Array.isArray(sections) ? sections : [];
    state.projects = Array.isArray(projects) ? projects : [];
    renderAll();
  } catch (err) {
    console.error('โหลดข้อมูลไม่สำเร็จ:', err);
  }
}

// ===== 2. วาดหน้าเว็บทุกโซน =====
function renderAll() {
  const isTh = state.lang === 'th';
  const isAdmin = Boolean(state.token);

  // อัปเดต Drawer Admin Menu
  const loginForm = document.getElementById('login-form');
  const adminMenu = document.getElementById('admin-menu');
  if (loginForm) loginForm.classList.toggle('hidden', isAdmin);
  if (adminMenu) {
    adminMenu.classList.toggle('hidden', !isAdmin);
    adminMenu.style.display = isAdmin ? 'flex' : 'none';
  }
  if (isAdmin && state.user) {
    const label = document.getElementById('admin-user-label');
    if (label) label.textContent = state.user.username;
  }

  // โซน Hero
  const hero = findSection('hero');
  if (hero) {
    const c = safeParseJson(hero.contentJson ?? hero.ContentJson, {});
    const dbTitle = unescapeMarkup(isTh ? (hero.titleTh ?? hero.TitleTh ?? '') : (hero.titleEn ?? hero.TitleEn ?? ''));
    const i18nTitle = state.dict?.hero_title ? unescapeMarkup(state.dict.hero_title) : '';

    if (dbTitle && !/^Creative Manager,\s*<span/i.test(dbTitle.trim())) {
      document.getElementById('hero-title').innerHTML = dbTitle;
    } else if (i18nTitle) {
      document.getElementById('hero-title').innerHTML = i18nTitle;
    } else if (dbTitle) {
      document.getElementById('hero-title').innerHTML = dbTitle;
    }

    document.getElementById('hero-badge').textContent = isTh
      ? (c.badgeTh || state.dict?.hero_badge || '')
      : (c.badgeEn || state.dict?.hero_badge || '');
    document.getElementById('hero-intro').textContent = isTh
      ? (c.subtitleTh || '')
      : (c.subtitleEn || '');
    if (c.portraitUrl) {
      document.getElementById('hero-portrait').src = c.portraitUrl;
    }
  }

  // โซน Works (จำกัดจำนวนโชว์หน้าแรกตาม displayLimit + ลิงก์ไปหน้า See All)
  const renderCard = (p) => {
    const id = p.id ?? p.Id;
    const titleTh = p.titleTh ?? p.TitleTh ?? '';
    const titleEn = p.titleEn ?? p.TitleEn ?? '';
    const descTh = p.descriptionTh ?? p.DescriptionTh ?? '';
    const descEn = p.descriptionEn ?? p.DescriptionEn ?? '';
    const thumb = p.thumbnailUrl ?? p.ThumbnailUrl;
    const tags = p.tags ?? p.Tags ?? '';

    return `
      <article class="project-card">
        ${thumb ? `<img class="project-thumb" src="${thumb}" alt="${titleEn || titleTh}" loading="lazy" />` : ''}
        <div class="project-body">
          <div class="project-top">
            <h4><a href="project.html?id=${id}" style="text-decoration:none; color:var(--text);">${isTh ? titleTh : titleEn}</a></h4>
            <a href="project.html?id=${id}" class="text-accent" style="text-decoration:none;" title="ดูรายละเอียด">${isTh ? 'อ่านต่อ' : 'View'} ↗</a>
          </div>
          <p>${isTh ? descTh : descEn}</p>
          <div class="tag-row">${tags.split(',').filter(Boolean).map(t => `<span class="tag">${t.trim()}</span>`).join('')}</div>
          ${isAdmin ? `<button type="button" class="btn btn-danger" style="margin-top:0.75rem;padding:0.35rem 0.75rem;" onclick="deleteProject(${id})">🗑️ ลบ</button>` : ''}
        </div>
      </article>`;
  };

  const artAll = state.projects.filter(p => String(p.category ?? p.Category).toLowerCase() === 'art');
  const devAll = state.projects.filter(p => String(p.category ?? p.Category).toLowerCase() === 'dev');
  const totalLimit = getWorksLimit();
  const perColLimit = Math.max(1, Math.ceil(totalLimit / 2));

  document.getElementById('art-cards-grid').innerHTML = artAll.slice(0, perColLimit).map(renderCard).join('');
  document.getElementById('dev-cards-grid').innerHTML = devAll.slice(0, perColLimit).map(renderCard).join('');

  const seeAllWrap = document.getElementById('works-see-all-wrap');
  const seeAllText = document.getElementById('works-see-all-text');
  const totalCount = state.projects.length;
  const hasMore = artAll.length > perColLimit || devAll.length > perColLimit;
  if (seeAllWrap) {
    seeAllWrap.classList.toggle('hidden', !hasMore);
    if (seeAllText) {
      seeAllText.textContent = isTh
        ? `ดูผลงานทั้งหมด (${totalCount} ชิ้น)`
        : `See All Works (${totalCount})`;
    }
  }

  // โซน Skills
  const skillsSec = findSection('skills');
  if (skillsSec) {
    const sData = safeParseJson(skillsSec.contentJson ?? skillsSec.ContentJson, { have: [], learning: [] });
    const renderBars = (arr = []) => arr.map(item => `
      <li class="skill-item">
        <div class="skill-meta"><span>${item.name}</span><span>${item.level}%</span></div>
        <div class="bar-track"><div class="bar-fill" style="width:${item.level}%"></div></div>
      </li>`).join('');
    document.getElementById('skills-have-list').innerHTML = renderBars(sData.have);
    document.getElementById('skills-learning-list').innerHTML = renderBars(sData.learning);
  }
}

window.deleteProject = async (id) => {
  if (!confirm('ยืนยันลบผลงาน?')) return;
  try {
    const target = state.projects.find(p => (p.id ?? p.Id) === id);
    const thumb = target?.thumbnailUrl ?? target?.ThumbnailUrl;
    await apiFetch(`/Projects/${id}`, { method: 'DELETE' });
    await deleteUploadedFileByUrl(thumb).catch(() => {});
    await loadAll();
  } catch (err) {
    alert(`ลบไม่สำเร็จ: ${err.message}`);
  }
};

function createSkillEditorRow(name = '', level = 50) {
  const row = document.createElement('div');
  row.className = 'skill-editor-row';
  row.style.cssText = 'display:grid; grid-template-columns:1fr 120px 48px auto; gap:0.5rem; align-items:center; margin-bottom:0.5rem;';
  row.innerHTML = `
    <input type="text" class="skill-name" value="${String(name).replace(/"/g, '&quot;')}" placeholder="ชื่อทักษะ" required />
    <input type="range" class="skill-range" min="0" max="100" value="${Number(level) || 0}" />
    <span class="skill-val" style="font-size:0.85rem; text-align:right;">${Number(level) || 0}%</span>
    <button type="button" class="btn btn-danger" style="padding:0.35rem 0.6rem;">✕</button>
  `;
  const range = row.querySelector('.skill-range');
  const val = row.querySelector('.skill-val');
  range.oninput = () => (val.textContent = `${range.value}%`);
  row.querySelector('button').onclick = () => row.remove();
  return row;
}

async function loadInbox() {
  const inboxList = document.getElementById('inbox-list');
  try {
    const msgs = await apiFetch('/Contact/admin');
    inboxList.innerHTML = msgs.map(m => `
      <div style="background:var(--bg);padding:0.85rem;border-radius:8px;border:1px solid var(--border);">
        <strong>${m.clientName ?? m.ClientName}</strong> (${m.clientEmail ?? m.ClientEmail}) — <span class="text-accent">${m.jobType ?? m.JobType}</span><br/>
        <small>งบ: ${Number(m.budget ?? m.Budget ?? 0).toLocaleString()} บาท</small>
        <p style="margin-top:0.35rem;color:var(--muted);font-size:0.9rem;">${m.brief ?? m.Brief ?? '-'}</p>
      </div>`).join('') || '<p>ยังไม่มีข้อความ</p>';
  } catch (err) {
    alert(`โหลดข้อความไม่สำเร็จ: ${err.message}`);
  }
}

// ===== 3. ภาษา (i18n) =====
async function loadLanguage(lang) {
  try {
    const res = await fetch(`./locales/${lang}.json`, { cache: 'no-store' });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const dict = await res.json();
    state.dict = dict;

    document.querySelectorAll('[data-i18n]').forEach(el => {
      const key = el.getAttribute('data-i18n');
      if (dict[key]) el.textContent = dict[key];
    });
    document.querySelectorAll('[data-i18n-html]').forEach(el => {
      const key = el.getAttribute('data-i18n-html');
      if (dict[key]) el.innerHTML = unescapeMarkup(dict[key]);
    });
    document.querySelectorAll('[data-i18n-placeholder]').forEach(el => {
      const key = el.getAttribute('data-i18n-placeholder');
      if (dict[key]) el.setAttribute('placeholder', dict[key]);
    });

    document.documentElement.lang = lang;
    state.lang = lang;
    localStorage.setItem('lang', lang);
    renderAll();
  } catch (err) {
    console.error('โหลดไฟล์ภาษาไม่สำเร็จ:', err);
  }
}

// ===== 4. Events =====
document.addEventListener('DOMContentLoaded', () => {
  const drawer = document.getElementById('side-drawer');
  const backdrop = document.getElementById('drawer-backdrop');
  const toggleDrawer = (open) => {
    drawer.classList.toggle('open', open);
    backdrop.classList.toggle('open', open);
  };
  document.getElementById('drawer-open-btn').onclick = () => toggleDrawer(true);
  document.getElementById('drawer-close-btn').onclick = () => toggleDrawer(false);
  backdrop.onclick = () => toggleDrawer(false);

  // Dark / Light Mode
  const themeBtn = document.getElementById('theme-toggle');
  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    if (themeBtn) themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  };
  applyTheme(localStorage.getItem('theme') || 'dark');
  themeBtn?.addEventListener('click', () => {
    const current = document.documentElement.getAttribute('data-theme');
    applyTheme(current === 'dark' ? 'light' : 'dark');
  });

  // สลับภาษา + โหลดภาษาเริ่มต้น
  const langSelect = document.getElementById('lang-select');
  langSelect.value = state.lang;
  langSelect.onchange = (e) => loadLanguage(e.target.value);

  // แท็บกรอง Works
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.onclick = () => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      const f = btn.dataset.filter;
      document.getElementById('col-art').style.display = (f === 'all' || f === 'art') ? '' : 'none';
      document.getElementById('col-dev').style.display = (f === 'all' || f === 'dev') ? '' : 'none';
    };
  });

  // สไลเดอร์งบประมาณ
  document.getElementById('customer-budget').oninput = (e) => {
    document.getElementById('budget-display').textContent = Number(e.target.value).toLocaleString();
  };

  // ส่งฟอร์มติดต่อจ้างงาน (ลง SQL + ส่งเมล)
  document.getElementById('hire-form').onsubmit = async (e) => {
    e.preventDefault();
    const toast = document.getElementById('hire-toast');
    toast.textContent = 'กำลังส่งข้อมูล...';
    try {
      const res = await apiFetch('/Contact', {
        method: 'POST',
        body: JSON.stringify({
          clientName: document.getElementById('contact-name').value,
          clientEmail: document.getElementById('contact-email').value,
          jobType: document.getElementById('job-select').value,
          deadline: document.getElementById('customer-deadline').value || null,
          budget: Number(document.getElementById('customer-budget').value),
          brief: document.getElementById('long-brief').value
        })
      });
      toast.textContent = res.emailSent
        ? '✅ บันทึกลง SQL และส่งอีเมลเรียบร้อย!'
        : '✅ บันทึกลง SQL เรียบร้อย! (ยังไม่ได้ตั้งค่า SMTP)';
      e.target.reset();
      document.getElementById('budget-display').textContent = '10,000';
    } catch (err) {
      toast.textContent = `❌ ส่งไม่สำเร็จ: ${err.message}`;
    }
  };

  // Login / Logout
  document.getElementById('login-form').onsubmit = async (e) => {
    e.preventDefault();
    const toast = document.getElementById('login-toast');
    try {
      const data = await apiFetch('/Auth/login', {
        method: 'POST',
        body: JSON.stringify({
          username: document.getElementById('login-username').value,
          password: document.getElementById('login-password').value
        })
      });
      state.token = data.token;
      state.user = data.user;
      localStorage.setItem('jwt_token', data.token);
      localStorage.setItem('jwt_user', JSON.stringify(data.user));
      toast.textContent = '';
      await loadAll();
    } catch (err) {
      toast.textContent = `❌ ล็อกอินไม่สำเร็จ: ${err.message}`;
    }
  };

  document.getElementById('btn-logout').onclick = () => {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('jwt_user');
    state.token = null;
    state.user = null;
    renderAll();
  };

  // Admin: ตั้งค่าจำนวนผลงานที่แสดงหน้าแรก
  document.getElementById('btn-edit-works-limit')?.addEventListener('click', async () => {
    const current = getWorksLimit();
    const raw = prompt('ต้องการแสดงผลงานหน้าแรกทั้งหมดกี่ชิ้น? (แบ่งครึ่งซ้าย-ขวา เช่น 8 = Art 4, Dev 4)', String(current));
    if (raw === null) return;
    const nextLimit = Number(raw);
    if (!Number.isFinite(nextLimit) || nextLimit < 2) {
      alert('กรุณาใส่ตัวเลขตั้งแต่ 2 ขึ้นไป');
      return;
    }

    try {
      const worksSec = findSection('works');
      const c = safeParseJson(worksSec?.contentJson ?? worksSec?.ContentJson, {});
      c.displayLimit = Math.round(nextLimit);

      await upsertSection('works', {
        titleTh: worksSec?.titleTh ?? worksSec?.TitleTh ?? 'ผลงานที่ผ่านมา',
        titleEn: worksSec?.titleEn ?? worksSec?.TitleEn ?? 'Selected Works',
        contentJson: JSON.stringify(c),
        sortOrder: 2,
        isVisible: true
      });
      await loadAll();
    } catch (err) {
      alert(`บันทึกไม่สำเร็จ: ${err.message}`);
    }
  });

  // Admin: แก้ไข Hero & อัปโหลดรูป
  document.getElementById('btn-edit-hero').onclick = async () => {
    try {
      await refreshSections();
    } catch { /* ใช้ state เดิม */ }

    const hero = findSection('hero');
    const c = safeParseJson(hero?.contentJson ?? hero?.ContentJson, {});
    document.getElementById('edit-hero-title-th').value = unescapeMarkup(hero?.titleTh ?? hero?.TitleTh ?? '');
    document.getElementById('edit-hero-title-en').value = unescapeMarkup(hero?.titleEn ?? hero?.TitleEn ?? '');
    document.getElementById('edit-hero-sub-th').value = unescapeMarkup(c.subtitleTh || '');
    document.getElementById('edit-hero-portrait-url').value = c.portraitUrl || '';
    document.getElementById('edit-hero-file').value = '';
    document.getElementById('modal-hero').showModal();
  };

  document.getElementById('form-hero').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const existingHero = findSection('hero');
      const c = safeParseJson(existingHero?.contentJson ?? existingHero?.ContentJson, {});
      const oldUrl = c.portraitUrl || document.getElementById('edit-hero-portrait-url').value;
      const uploadedUrl = await uploadImageFile(document.getElementById('edit-hero-file'));

      c.subtitleTh = unescapeMarkup(document.getElementById('edit-hero-sub-th').value);
      if (uploadedUrl) {
        c.portraitUrl = uploadedUrl;
        if (oldUrl && oldUrl !== uploadedUrl) {
          await deleteUploadedFileByUrl(oldUrl).catch(() => {});
        }
      } else if (document.getElementById('edit-hero-portrait-url').value) {
        c.portraitUrl = document.getElementById('edit-hero-portrait-url').value;
      }

      await upsertSection('hero', {
        titleTh: document.getElementById('edit-hero-title-th').value,
        titleEn: document.getElementById('edit-hero-title-en').value,
        contentJson: JSON.stringify(c),
        sortOrder: 1,
        isVisible: true
      });

      document.getElementById('modal-hero').close();
      await loadAll();
    } catch (err) {
      alert(`อัปเดต Hero ไม่สำเร็จ: ${err.message}`);
    }
  };

  document.getElementById('btn-delete-hero-image')?.addEventListener('click', async () => {
    if (!confirm('ยืนยันลบรูป Portrait ของ Hero และลบไฟล์ออกจากเซิร์ฟเวอร์?')) return;
    try {
      const hero = findSection('hero');
      const c = safeParseJson(hero?.contentJson ?? hero?.ContentJson, {});
      const oldUrl = c.portraitUrl || document.getElementById('edit-hero-portrait-url').value;

      await deleteUploadedFileByUrl(oldUrl);
      delete c.portraitUrl;
      document.getElementById('edit-hero-portrait-url').value = '';
      document.getElementById('edit-hero-file').value = '';

      await upsertSection('hero', {
        titleTh: document.getElementById('edit-hero-title-th').value || hero?.titleTh || 'Hero',
        titleEn: document.getElementById('edit-hero-title-en').value || hero?.titleEn || 'Hero',
        contentJson: JSON.stringify(c),
        sortOrder: 1,
        isVisible: true
      });

      document.getElementById('hero-portrait').src = 'https://placehold.co/640x800/18181b/d94848?text=No+Image';
      await loadAll();
    } catch (err) {
      alert(`ลบรูป Hero ไม่สำเร็จ: ${err.message}`);
    }
  });

  // Admin: เพิ่มผลงาน
  document.getElementById('btn-add-project').onclick = () => document.getElementById('modal-project').showModal();
  document.getElementById('form-project').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const thumbUrl = await uploadImageFile(document.getElementById('proj-file'));
      await apiFetch('/Projects', {
        method: 'POST',
        body: JSON.stringify({
          category: document.getElementById('proj-cat').value,
          titleTh: document.getElementById('proj-title-th').value,
          titleEn: document.getElementById('proj-title-en').value,
          descriptionTh: document.getElementById('proj-desc-th').value,
          descriptionEn: document.getElementById('proj-desc-th').value,
          tags: document.getElementById('proj-tags').value,
          projectUrl: document.getElementById('proj-url').value || null,
          thumbnailUrl: thumbUrl,
          sortOrder: 0,
          isVisible: true
        })
      });
      e.target.reset();
      document.getElementById('modal-project').close();
      await loadAll();
    } catch (err) {
      alert(`เพิ่มผลงานไม่สำเร็จ: ${err.message}`);
    }
  };

  // Admin: แก้ไขสไลเดอร์ Skills
  document.getElementById('btn-edit-skills').onclick = async () => {
    try {
      await refreshSections();
    } catch { /* ใช้ state เดิม */ }

    const sec = findSection('skills');
    const sData = safeParseJson(sec?.contentJson ?? sec?.ContentJson, { have: [], learning: [] });

    const haveBox = document.getElementById('skills-editor-have');
    const learnBox = document.getElementById('skills-editor-learning');
    haveBox.innerHTML = '';
    learnBox.innerHTML = '';

    (sData.have || []).forEach(item => haveBox.appendChild(createSkillEditorRow(item.name, item.level)));
    (sData.learning || []).forEach(item => learnBox.appendChild(createSkillEditorRow(item.name, item.level)));

    document.getElementById('modal-skills').showModal();
  };

  document.getElementById('btn-add-skill-have').onclick = () => {
    document.getElementById('skills-editor-have').appendChild(createSkillEditorRow('', 50));
  };
  document.getElementById('btn-add-skill-learning').onclick = () => {
    document.getElementById('skills-editor-learning').appendChild(createSkillEditorRow('', 50));
  };

  document.getElementById('form-skills').onsubmit = async (e) => {
    e.preventDefault();
    const readRows = (containerId) =>
      [...document.getElementById(containerId).querySelectorAll('.skill-editor-row')]
        .map(row => ({
          name: row.querySelector('.skill-name').value.trim(),
          level: Number(row.querySelector('.skill-range').value)
        }))
        .filter(x => x.name !== '');

    const payload = {
      have: readRows('skills-editor-have'),
      learning: readRows('skills-editor-learning')
    };

    try {
      await upsertSection('skills', {
        titleTh: 'ทักษะและความชำนาญ',
        titleEn: 'Skills & Capabilities',
        contentJson: JSON.stringify(payload),
        sortOrder: 3,
        isVisible: true
      });
      document.getElementById('modal-skills').close();
      await loadAll();
    } catch (err) {
      alert(`บันทึก Skills ไม่สำเร็จ: ${err.message}`);
    }
  };

  // Admin: ดูข้อความติดต่อจาก SQL
  document.getElementById('btn-view-inbox').onclick = async () => {
    await loadInbox();
    document.getElementById('modal-inbox').showModal();
  };
  document.getElementById('btn-refresh-inbox')?.addEventListener('click', loadInbox);

  loadLanguage(state.lang);
  loadAll();
});