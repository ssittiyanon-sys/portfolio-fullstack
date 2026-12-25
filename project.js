const API_BASE = 'http://localhost:5247/api';

let state = {
  lang: localStorage.getItem('lang') || 'th',
  token: localStorage.getItem('jwt_token'),
  projectId: Number(new URLSearchParams(window.location.search).get('id')),
  project: null,
  blocks: [],
  editorOpen: false
};

function isAdminSession() {
  return Boolean(state.token && state.token.trim().length > 0);
}

function syncAdminUi() {
  const canEdit = isAdminSession();
  const toggleBtn = document.getElementById('btn-toggle-editor');
  const panel = document.getElementById('cs-editor-panel');
  const editorList = document.getElementById('cs-editor-list');

  if (!canEdit) {
    state.editorOpen = false;
    toggleBtn?.classList.add('hidden');
    panel?.classList.add('hidden');
    panel?.setAttribute('aria-hidden', 'true');
    if (editorList) editorList.innerHTML = '';
    return;
  }

  toggleBtn?.classList.remove('hidden');
  panel?.classList.toggle('hidden', !state.editorOpen);
  panel?.setAttribute('aria-hidden', String(!state.editorOpen));
}

async function apiFetch(endpoint, options = {}) {
  const headers = { ...options.headers };
  if (!(options.body instanceof FormData)) headers['Content-Type'] = 'application/json';
  if (isAdminSession()) headers['Authorization'] = `Bearer ${state.token}`;

  const res = await fetch(`${API_BASE}${endpoint}`, { ...options, headers });
  if (res.status === 401 || res.status === 403) {
    localStorage.removeItem('jwt_token');
    localStorage.removeItem('jwt_user');
    state.token = null;
    syncAdminUi();
  }
  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`HTTP ${res.status}${errText ? `: ${errText}` : ''}`);
  }
  return res.json();
}

async function uploadImageFile(file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await apiFetch('/Upload', { method: 'POST', body: formData });
  return res.url ?? res.Url ?? null;
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getYouTubeEmbedUrl(url = '') {
  const m = String(url).match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/)([A-Za-z0-9_-]{11})/);
  return m ? `https://www.youtube.com/embed/${m[1]}` : null;
}

async function loadProject() {
  if (!state.projectId) {
    document.getElementById('cs-title').textContent = 'ไม่พบรหัสผลงาน (?id=...)';
    return;
  }
  try {
    const p = await apiFetch(`/Projects/${state.projectId}`);
    state.project = p;
    const rawBlocks = p.contentBlocksJson ?? p.ContentBlocksJson;
    state.blocks = rawBlocks ? JSON.parse(rawBlocks) : [];
    renderView();
    syncAdminUi();
    if (isAdminSession() && state.editorOpen) renderEditor();
  } catch (err) {
    document.getElementById('cs-title').textContent = `โหลดผลงานไม่สำเร็จ: ${err.message}`;
  }
}

function renderView() {
  const p = state.project;
  if (!p) return;
  const isTh = state.lang === 'th';

  const cat = String(p.category ?? p.Category ?? '').toUpperCase();
  const title = isTh ? (p.titleTh ?? p.TitleTh) : (p.titleEn ?? p.TitleEn);
  const desc = isTh ? (p.descriptionTh ?? p.DescriptionTh ?? '') : (p.descriptionEn ?? p.DescriptionEn ?? '');
  const tags = String(p.tags ?? p.Tags ?? '').split(',').filter(Boolean);
  const cover = p.thumbnailUrl ?? p.ThumbnailUrl;
  const extUrl = p.projectUrl ?? p.ProjectUrl;

  document.title = `${title} — Suppakorn Sittiyanon`;
  document.getElementById('cs-category').textContent = cat === 'ART' ? 'ART LIFE' : 'DEV LIFE';
  document.getElementById('cs-title').textContent = title;
  document.getElementById('cs-desc').textContent = desc;
  document.getElementById('cs-tags').innerHTML = tags.map(t => `<span class="tag">${escapeHtml(t.trim())}</span>`).join('');

  const coverEl = document.getElementById('cs-cover');
  if (cover) {
    coverEl.src = cover;
    coverEl.classList.remove('hidden');
  } else {
    coverEl.classList.add('hidden');
  }

  const linkEl = document.getElementById('cs-external-link');
  if (extUrl) {
    linkEl.href = extUrl;
    linkEl.classList.remove('hidden');
  } else {
    linkEl.classList.add('hidden');
  }

  const view = document.getElementById('cs-blocks-view');
  if (!state.blocks.length) {
    view.innerHTML = isAdminSession()
      ? '<p style="color:var(--muted); margin-top:2rem;">ยังไม่มีเนื้อหา — กด "จัดแต่งเลย์เอาต์หน้า" เพื่อเริ่มจัดบล็อก</p>'
      : '';
    return;
  }

  view.innerHTML = state.blocks.map(b => {
    const align = ['left', 'center', 'right'].includes(b.align) ? b.align : 'left';
    const textHtml = escapeHtml(b.text || '').replace(/\n/g, '<br/>');
    const captionHtml = b.caption ? `<figcaption>${escapeHtml(b.caption)}</figcaption>` : '';
    const sizeClass = b.size === 'small' ? 'cs-img-sm' : b.size === 'full' ? 'cs-img-full' : 'cs-img-md';

    if (b.type === 'heading') {
      return `<h2 class="cs-heading" style="text-align:${align};">${textHtml}</h2>`;
    }
    if (b.type === 'paragraph') {
      return `<p class="cs-paragraph" style="text-align:${align};">${textHtml}</p>`;
    }
    if (b.type === 'image') {
      return `
        <figure class="cs-figure align-${align} ${sizeClass}">
          ${b.url ? `<img src="${escapeHtml(b.url)}" alt="${escapeHtml(b.caption || '')}" loading="lazy" />` : ''}
          ${captionHtml}
        </figure>`;
    }
    if (b.type === 'video') {
      const ytUrl = getYouTubeEmbedUrl(b.url);
      if (ytUrl) {
        return `
          <figure class="cs-figure align-${align} ${sizeClass}">
            <div class="cs-video-wrap"><iframe src="${ytUrl}" allowfullscreen loading="lazy"></iframe></div>
            ${captionHtml}
          </figure>`;
      }
      return `
        <figure class="cs-figure align-${align} ${sizeClass}">
          ${b.url ? `<video src="${escapeHtml(b.url)}" controls playsinline class="cs-video-file"></video>` : ''}
          ${captionHtml}
        </figure>`;
    }
    if (b.type === 'media-left' || b.type === 'media-right') {
      const reverse = b.type === 'media-right' ? 'is-reverse' : '';
      return `
        <div class="cs-split ${reverse}">
          <figure class="cs-figure">
            ${b.url ? `<img src="${escapeHtml(b.url)}" alt="${escapeHtml(b.caption || '')}" loading="lazy" />` : ''}
            ${captionHtml}
          </figure>
          <div class="cs-split-text" style="text-align:${align};"><p>${textHtml}</p></div>
        </div>`;
    }
    return '';
  }).join('');
}

function renderEditor() {
  if (!isAdminSession()) return;
  const list = document.getElementById('cs-editor-list');
  list.innerHTML = '';

  state.blocks.forEach((b, idx) => {
    const card = document.createElement('div');
    card.className = 'cs-editor-item';

    const showText = b.type !== 'image' && b.type !== 'video';
    const showMedia = b.type === 'image' || b.type === 'video' || b.type === 'media-left' || b.type === 'media-right';
    const showSize = b.type === 'image' || b.type === 'video';
    const acceptAttr = b.type === 'video' ? 'video/mp4,video/webm' : 'image/*';

    card.innerHTML = `
      <div class="cs-editor-top">
        <strong>#${idx + 1} · ${b.type}</strong>
        <div style="display:flex; gap:0.35rem; flex-wrap:wrap;">
          <select class="ed-align">
            <option value="left" ${b.align === 'left' ? 'selected' : ''}>ชิดซ้าย</option>
            <option value="center" ${b.align === 'center' ? 'selected' : ''}>กึ่งกลาง</option>
            <option value="right" ${b.align === 'right' ? 'selected' : ''}>ชิดขวา</option>
          </select>
          ${showSize ? `
            <select class="ed-size">
              <option value="small" ${b.size === 'small' ? 'selected' : ''}>เล็ก</option>
              <option value="medium" ${!b.size || b.size === 'medium' ? 'selected' : ''}>กลาง</option>
              <option value="full" ${b.size === 'full' ? 'selected' : ''}>เต็มจอ</option>
            </select>` : ''}
          <button type="button" class="btn btn-outline btn-sm ed-up" ${idx === 0 ? 'disabled' : ''}>↑</button>
          <button type="button" class="btn btn-outline btn-sm ed-down" ${idx === state.blocks.length - 1 ? 'disabled' : ''}>↓</button>
          <button type="button" class="btn btn-danger btn-sm ed-del">✕</button>
        </div>
      </div>
      ${showMedia ? `
        <div style="display:flex; gap:0.5rem; flex-wrap:wrap; align-items:center;">
          <input type="file" class="ed-file" accept="${acceptAttr}" />
          <input type="text" class="ed-url" value="${escapeHtml(b.url || '')}" placeholder="${b.type === 'video' ? 'ลิงก์ YouTube หรือ URL วิดีโอ' : 'URL รูปภาพ'}" style="flex:1; min-width:200px;" />
        </div>
        <input type="text" class="ed-caption" value="${escapeHtml(b.caption || '')}" placeholder="คำบรรยายใต้สื่อ (ไม่บังคับ)" />` : ''}
      ${showText ? `
        <textarea class="ed-text" rows="${b.type === 'heading' ? 1 : 3}" placeholder="พิมพ์ข้อความ...">${escapeHtml(b.text || '')}</textarea>` : ''}
    `;

    card.querySelector('.ed-align').onchange = (e) => { b.align = e.target.value; renderView(); };
    card.querySelector('.ed-size')?.addEventListener('change', (e) => { b.size = e.target.value; renderView(); });
    card.querySelector('.ed-text')?.addEventListener('input', (e) => { b.text = e.target.value; renderView(); });
    card.querySelector('.ed-url')?.addEventListener('input', (e) => { b.url = e.target.value; renderView(); });
    card.querySelector('.ed-caption')?.addEventListener('input', (e) => { b.caption = e.target.value; renderView(); });

    card.querySelector('.ed-file')?.addEventListener('change', async (e) => {
      const file = e.target.files?.[0];
      if (!file) return;
      const toast = document.getElementById('cs-toast');
      toast.textContent = 'กำลังอัปโหลด...';
      try {
        const url = await uploadImageFile(file);
        b.url = url;
        card.querySelector('.ed-url').value = url;
        toast.textContent = '✅ อัปโหลดสำเร็จ (อย่าลืมกดบันทึกเลย์เอาต์)';
        renderView();
      } catch (err) {
        toast.textContent = `❌ อัปโหลดไม่สำเร็จ: ${err.message}`;
      }
    });

    card.querySelector('.ed-up').onclick = () => {
      [state.blocks[idx - 1], state.blocks[idx]] = [state.blocks[idx], state.blocks[idx - 1]];
      renderEditor();
      renderView();
    };
    card.querySelector('.ed-down').onclick = () => {
      [state.blocks[idx + 1], state.blocks[idx]] = [state.blocks[idx], state.blocks[idx + 1]];
      renderEditor();
      renderView();
    };
    card.querySelector('.ed-del').onclick = () => {
      state.blocks.splice(idx, 1);
      renderEditor();
      renderView();
    };

    list.appendChild(card);
  });
}

async function saveBlocks() {
  if (!isAdminSession()) return;
  const p = state.project;
  const toast = document.getElementById('cs-toast');
  toast.textContent = 'กำลังบันทึกลง SQL...';
  try {
    await apiFetch(`/Projects/${state.projectId}`, {
      method: 'PUT',
      body: JSON.stringify({
        category: p.category ?? p.Category,
        titleEn: p.titleEn ?? p.TitleEn,
        titleTh: p.titleTh ?? p.TitleTh,
        descriptionEn: p.descriptionEn ?? p.DescriptionEn,
        descriptionTh: p.descriptionTh ?? p.DescriptionTh,
        thumbnailUrl: p.thumbnailUrl ?? p.ThumbnailUrl,
        projectUrl: p.projectUrl ?? p.ProjectUrl,
        tags: p.tags ?? p.Tags,
        sortOrder: p.sortOrder ?? p.SortOrder ?? 0,
        isVisible: p.isVisible ?? p.IsVisible ?? true,
        contentBlocksJson: JSON.stringify(state.blocks)
      })
    });
    toast.textContent = '✅ บันทึกเลย์เอาต์ลง SQL เรียบร้อยแล้ว!';
  } catch (err) {
    toast.textContent = `❌ บันทึกไม่สำเร็จ: ${err.message}`;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const themeBtn = document.getElementById('theme-toggle');
  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    if (themeBtn) themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  };
  applyTheme(localStorage.getItem('theme') || 'dark');
  themeBtn.onclick = () => applyTheme(document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark');

  const langSelect = document.getElementById('lang-select');
  langSelect.value = state.lang;
  langSelect.onchange = (e) => {
    state.lang = e.target.value;
    localStorage.setItem('lang', state.lang);
    renderView();
  };

  syncAdminUi();

  document.getElementById('btn-toggle-editor').onclick = () => {
    if (!isAdminSession()) return;
    state.editorOpen = !state.editorOpen;
    syncAdminUi();
    if (state.editorOpen) renderEditor();
  };

  document.querySelectorAll('[data-add]').forEach(btn => {
    btn.onclick = () => {
      if (!isAdminSession()) return;
      state.blocks.push({ type: btn.dataset.add, align: 'left', size: 'medium', text: '', url: '', caption: '' });
      renderEditor();
      renderView();
    };
  });

  document.getElementById('btn-save-blocks').onclick = saveBlocks;

  loadProject();
});