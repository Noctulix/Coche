(() => {
  'use strict';
  const STORE_KEY = 'coche.data.v1';
  const COLORS = ['#3c765e', '#6484c2', '#ce9761', '#a47cb7', '#d47770', '#65a3a0', '#87916a'];
  const ICONS = {
    plus: '<svg viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m5 12 4 4L19 6"/></svg>',
    back: '<svg viewBox="0 0 24 24"><path d="m15 18-6-6 6-6M9 12h11"/></svg>',
    search: '<svg viewBox="0 0 24 24"><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.2 4.2"/></svg>',
    edit: '<svg viewBox="0 0 24 24"><path d="m14 5 5 5M4 20l4.3-.9L19 8.4 15.6 5 4.9 15.7 4 20Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M4 7h16M9 7V4h6v3m3 0-1 13H7L6 7m3 3v7m6-7v7"/></svg>',
    archive: '<svg viewBox="0 0 24 24"><path d="M4 7h16v13H4zM3 4h18v3H3zM9 11h6"/></svg>',
    restore: '<svg viewBox="0 0 24 24"><path d="M4 7h16v13H4zM3 4h18v3H3zM12 11v5m-2-2 2 2 2-2"/></svg>',
    calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>',
    sort: '<svg viewBox="0 0 24 24"><path d="M4 6h16M7 12h10m-7 6h4"/></svg>'
  };

  const freshState = () => ({ version: 1, lists: [], theme: 'light', createdAt: Date.now() });
  let state = loadState();
  let activeTab = 'lists';
  let selectedListId = null;
  let detailFilter = 'all';
  let searchQuery = '';
  let selectedColor = COLORS[0];
  let toastTimer;

  const view = document.getElementById('view');
  const modalRoot = document.getElementById('modal-root');
  const toast = document.getElementById('toast');

  function loadState() {
    try {
      const raw = localStorage.getItem(STORE_KEY);
      if (!raw) return freshState();
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.lists)) return freshState();
      parsed.theme = parsed.theme === 'dark' ? 'dark' : 'light';
      parsed.lists = parsed.lists.filter(l => l && typeof l.id === 'string').map(l => ({
        id: l.id, name: String(l.name || 'Sans titre').slice(0, 60), color: COLORS.includes(l.color) ? l.color : COLORS[0],
        archived: !!l.archived, createdAt: Number(l.createdAt) || Date.now(),
        items: Array.isArray(l.items) ? l.items.filter(t => t && typeof t.id === 'string').map(t => ({
          id: t.id, text: String(t.text || '').slice(0, 180), note: String(t.note || '').slice(0, 500), done: !!t.done,
          priority: ['low', 'normal', 'high'].includes(t.priority) ? t.priority : 'normal',
          due: /^\d{4}-\d{2}-\d{2}$/.test(t.due || '') ? t.due : '', createdAt: Number(t.createdAt) || Date.now(), completedAt: Number(t.completedAt) || 0
        })) : []
      }));
      return parsed;
    } catch { return freshState(); }
  }
  function persist() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch { showToast('Stockage indisponible sur cet appareil.'); }
  }
  function uid() { return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`; }
  function esc(value) { return String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 2300);
  }
  function applyTheme() {
    document.documentElement.dataset.theme = state.theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = state.theme === 'dark' ? '#151a17' : '#f6f7f5';
  }
  function allActiveLists() { return state.lists.filter(l => !l.archived); }
  function totals(lists = allActiveLists()) {
    const tasks = lists.flatMap(l => l.items);
    const done = tasks.filter(t => t.done).length;
    return { total: tasks.length, done, percent: tasks.length ? Math.round(done / tasks.length * 100) : 0 };
  }
  function getList(id) { return state.lists.find(l => l.id === id); }
  function localISODate(d = new Date()) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }
  function fmtDate(date) {
    if (!date) return '';
    const d = new Date(`${date}T12:00:00`);
    return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }).replace('.', '');
  }
  function isLate(date) { return !!date && date < localISODate(); }
  function dateLabel(date) {
    if (!date) return '';
    if (date === localISODate()) return "Aujourd'hui";
    const tomorrow = new Date(); tomorrow.setDate(tomorrow.getDate() + 1);
    if (date === localISODate(tomorrow)) return 'Demain';
    return fmtDate(date);
  }
  function setTab(tab) {
    activeTab = tab; selectedListId = null;
    document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
    render();
  }
  function setActiveNav() {
    const tab = selectedListId ? 'lists' : activeTab;
    document.querySelectorAll('.nav-item').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
  }

  function render() {
    applyTheme(); setActiveNav();
    if (selectedListId) {
      const list = getList(selectedListId);
      if (list && !list.archived) return renderDetail(list);
      selectedListId = null;
    }
    if (activeTab === 'lists') renderHome();
    else if (activeTab === 'search') renderSearch();
    else if (activeTab === 'archive') renderArchive();
    else renderSettings();
  }

  function renderHome() {
    const lists = allActiveLists();
    const t = totals(lists);
    const today = new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' });
    const cards = lists.map(list => {
      const done = list.items.filter(x => x.done).length;
      const total = list.items.length;
      const pct = total ? Math.round(done / total * 100) : 0;
      return `<div class="list-card" role="button" tabindex="0" data-action="open-list" data-id="${esc(list.id)}">
        <div class="list-card-top"><span class="list-dot" style="background:${list.color}"></span><button class="list-menu" aria-label="Options de ${esc(list.name)}" data-action="list-menu" data-id="${esc(list.id)}">···</button></div>
        <div class="list-name">${esc(list.name)}</div>
        <div class="list-count">${done} / ${total} tâche${total > 1 ? 's' : ''} terminée${done > 1 ? 's' : ''}</div>
        <div class="mini-track"><div class="mini-fill" style="width:${pct}%; background:${list.color}"></div></div>
      </div>`;
    }).join('');

    view.innerHTML = `
      <div class="eyebrow">${esc(today)}</div>
      <h1 class="page-title">Tes listes,<br>en toute clarté.</h1>
      <p class="subtitle">Un petit pas après l'autre. Tout est ici.</p>
      <section class="hero" aria-label="Progression globale">
        <div class="hero-top"><div><div class="hero-label">Ta progression</div><div class="hero-number">${t.done}<small> / ${t.total} tâches</small></div></div><div class="hero-ring">${t.percent}%</div></div>
        <div class="hero-bottom"><div class="hero-progress" style="width:${t.percent}%"></div></div>
        <div class="hero-note">${t.total ? (t.total === t.done ? 'Tout est terminé. Beau travail !' : `${t.total - t.done} tâche${t.total - t.done > 1 ? 's' : ''} encore à cocher.`) : 'Crée ta première liste pour commencer.'}</div>
      </section>
      <div class="section-heading"><div><h2>Mes listes</h2><div class="section-meta">${lists.length} liste${lists.length > 1 ? 's' : ''}</div></div><button class="add-btn" data-action="add-list">${ICONS.plus} Nouvelle liste</button></div>
      ${lists.length ? `<div class="list-grid">${cards}</div>` : `<div class="empty-state"><div class="empty-icon">${ICONS.check}</div><h3>Tout commence ici</h3><p>Crée une liste pour organiser tes idées, tes tâches ou tes projets.</p><button class="add-btn" data-action="add-list">${ICONS.plus} Créer une liste</button></div>`}
      <div class="footer-space"></div>`;
  }

  function taskMarkup(task, list) {
    const late = !task.done && isLate(task.due);
    const priority = task.priority === 'high' ? '<span class="meta-pill high">Prioritaire</span>' : task.priority === 'low' ? '<span class="meta-pill">Basse priorité</span>' : '';
    const due = task.due ? `<span class="meta-pill ${late ? 'due-late' : ''}">${ICONS.calendar}${esc(dateLabel(task.due))}${late ? ' · En retard' : ''}</span>` : '';
    return `<article class="task ${task.done ? 'done' : ''}">
      <button class="check" data-action="toggle-task" data-list="${esc(list.id)}" data-id="${esc(task.id)}" aria-label="${task.done ? 'Marquer comme à faire' : 'Terminer la tâche'}">${ICONS.check}</button>
      <div class="task-content"><span class="task-text">${esc(task.text)}</span>${task.note ? `<div class="task-note">${esc(task.note)}</div>` : ''}${priority || due ? `<div class="task-meta">${priority}${due}</div>` : ''}</div>
      <button class="task-edit" data-action="edit-task" data-list="${esc(list.id)}" data-id="${esc(task.id)}" aria-label="Modifier la tâche">${ICONS.edit}</button>
    </article>`;
  }

  function renderDetail(list) {
    const done = list.items.filter(t => t.done).length;
    const total = list.items.length;
    const pct = total ? Math.round(done / total * 100) : 0;
    let items = [...list.items];
    if (detailFilter === 'todo') items = items.filter(t => !t.done);
    if (detailFilter === 'done') items = items.filter(t => t.done);
    items.sort((a, b) => {
      if (a.done !== b.done) return Number(a.done) - Number(b.done);
      const priority = { high: 0, normal: 1, low: 2 };
      if (priority[a.priority] !== priority[b.priority]) return priority[a.priority] - priority[b.priority];
      if (a.due && b.due) return a.due.localeCompare(b.due);
      if (a.due) return -1; if (b.due) return 1;
      return a.createdAt - b.createdAt;
    });
    view.innerHTML = `
      <div class="back-line"><button class="back-btn" data-action="back">${ICONS.back} Toutes les listes</button><button class="icon-btn" data-action="list-menu" data-id="${esc(list.id)}" aria-label="Options de la liste">···</button></div>
      <div class="detail-title-row"><div><div class="eyebrow">Ma liste</div><h1 class="detail-title">${esc(list.name)}</h1><div class="detail-count">${done} tâche${done > 1 ? 's' : ''} terminée${done > 1 ? 's' : ''} sur ${total}</div></div><span class="list-dot" style="width:13px;height:13px;margin:9px 5px 0 0;background:${list.color}"></span></div>
      <div class="detail-progress"><span style="width:${pct}%;background:${list.color}"></span></div>
      <div class="section-heading"><h2>Tâches</h2><button class="add-btn" data-action="add-task" data-list="${esc(list.id)}">${ICONS.plus} Ajouter</button></div>
      <div class="filter-row"><button class="chip ${detailFilter === 'all' ? 'selected' : ''}" data-action="filter" data-filter="all">Toutes (${total})</button><button class="chip ${detailFilter === 'todo' ? 'selected' : ''}" data-action="filter" data-filter="todo">À faire (${total - done})</button><button class="chip ${detailFilter === 'done' ? 'selected' : ''}" data-action="filter" data-filter="done">Terminées (${done})</button></div>
      ${items.length ? `<div class="task-list">${items.map(t => taskMarkup(t, list)).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">${ICONS.check}</div><h3>${detailFilter === 'done' ? 'Rien de terminé' : detailFilter === 'todo' ? 'Tout est à jour' : 'Aucune tâche pour le moment'}</h3><p>${detailFilter === 'done' ? 'Les tâches terminées apparaîtront ici.' : 'Ajoute une tâche pour donner vie à cette liste.'}</p>${detailFilter === 'all' ? `<button class="add-btn" data-action="add-task" data-list="${esc(list.id)}">${ICONS.plus} Ajouter une tâche</button>` : ''}</div>`}
      ${done ? `<div class="detail-actions"><button class="secondary-btn" data-action="clear-done" data-list="${esc(list.id)}">${ICONS.trash} Effacer les terminées</button></div>` : ''}
      <div class="footer-space"></div>`;
  }

  function renderSearch() {
    const q = searchQuery.trim().toLocaleLowerCase('fr');
    const results = allActiveLists().flatMap(list => list.items.map(task => ({ list, task }))).filter(({list, task}) => !q || `${task.text} ${task.note} ${list.name}`.toLocaleLowerCase('fr').includes(q));
    view.innerHTML = `<div class="eyebrow">Retrouver rapidement</div><h1 class="page-title">Recherche</h1><p class="subtitle">Cherche dans toutes tes listes.</p>
      <div class="search-field">${ICONS.search}<input id="search-input" type="search" placeholder="Une tâche, une idée…" value="${esc(searchQuery)}" autocomplete="off"></div>
      <div class="search-result-label">${q ? `${results.length} résultat${results.length > 1 ? 's' : ''}` : 'Toutes les tâches'}</div>
      ${results.length ? `<div class="task-list">${results.map(({list, task}) => `<div class="task ${task.done ? 'done' : ''}"><button class="check" data-action="toggle-task" data-list="${esc(list.id)}" data-id="${esc(task.id)}">${ICONS.check}</button><div class="task-content"><span class="task-text">${esc(task.text)}</span><div class="task-meta"><span class="meta-pill"><span class="list-dot" style="width:6px;height:6px;background:${list.color}"></span>${esc(list.name)}</span>${task.due ? `<span class="meta-pill">${ICONS.calendar}${esc(dateLabel(task.due))}</span>` : ''}</div></div><button class="task-edit" data-action="edit-task" data-list="${esc(list.id)}" data-id="${esc(task.id)}">${ICONS.edit}</button></div>`).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">${ICONS.search}</div><h3>${q ? 'Aucun résultat' : 'Rien à rechercher'}</h3><p>${q ? 'Essaie un autre mot ou une autre expression.' : 'Tes tâches apparaîtront ici au fur et à mesure.'}</p></div>`}`;
    const input = document.getElementById('search-input');
    input?.addEventListener('input', e => { searchQuery = e.target.value; renderSearchResultsOnly(); });
  }
  function renderSearchResultsOnly() {
    const input = document.getElementById('search-input');
    const pos = input?.selectionStart;
    const q = searchQuery.trim().toLocaleLowerCase('fr');
    const results = allActiveLists().flatMap(list => list.items.map(task => ({ list, task }))).filter(({list, task}) => !q || `${task.text} ${task.note} ${list.name}`.toLocaleLowerCase('fr').includes(q));
    const label = view.querySelector('.search-result-label');
    if (label) label.textContent = q ? `${results.length} résultat${results.length > 1 ? 's' : ''}` : 'Toutes les tâches';
    const old = view.querySelector('.task-list, .empty-state');
    const wrap = document.createElement('div');
    wrap.innerHTML = results.length ? `<div class="task-list">${results.map(({list, task}) => `<div class="task ${task.done ? 'done' : ''}"><button class="check" data-action="toggle-task" data-list="${esc(list.id)}" data-id="${esc(task.id)}">${ICONS.check}</button><div class="task-content"><span class="task-text">${esc(task.text)}</span><div class="task-meta"><span class="meta-pill"><span class="list-dot" style="width:6px;height:6px;background:${list.color}"></span>${esc(list.name)}</span>${task.due ? `<span class="meta-pill">${ICONS.calendar}${esc(dateLabel(task.due))}</span>` : ''}</div></div><button class="task-edit" data-action="edit-task" data-list="${esc(list.id)}" data-id="${esc(task.id)}">${ICONS.edit}</button></div>`).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">${ICONS.search}</div><h3>${q ? 'Aucun résultat' : 'Rien à rechercher'}</h3><p>${q ? 'Essaie un autre mot ou une autre expression.' : 'Tes tâches apparaîtront ici au fur et à mesure.'}</p></div>`;
    old?.replaceWith(wrap.firstElementChild);
    const next = document.getElementById('search-input');
    if (next) { next.focus(); next.setSelectionRange(pos, pos); }
  }

  function renderArchive() {
    const lists = state.lists.filter(l => l.archived);
    view.innerHTML = `<div class="eyebrow">Mettre de côté</div><h1 class="page-title">Archives</h1><p class="subtitle">Tes anciennes listes restent accessibles ici.</p><div style="height:22px"></div>
      ${lists.length ? `<div class="list-grid">${lists.map(list => `<div class="list-card"><div class="list-card-top"><span class="list-dot" style="background:${list.color}"></span><button class="list-menu" data-action="archive-menu" data-id="${esc(list.id)}">···</button></div><div class="list-name">${esc(list.name)}</div><div class="list-count">${list.items.length} tâche${list.items.length > 1 ? 's' : ''}</div><div class="mini-track"><div class="mini-fill" style="width:${list.items.length ? Math.round(list.items.filter(t=>t.done).length/list.items.length*100) : 0}%;background:${list.color}"></div></div><button class="settings-action" data-action="restore-list" data-id="${esc(list.id)}">Restaurer la liste</button></div>`).join('')}</div>` : `<div class="empty-state"><div class="empty-icon">${ICONS.archive}</div><h3>Aucune archive</h3><p>Les listes archivées apparaîtront ici. Rien ne sera supprimé sans ton accord.</p></div>`}`;
  }

  function renderSettings() {
    view.innerHTML = `<div class="eyebrow">Personnaliser</div><h1 class="page-title">Réglages</h1><p class="subtitle">Coche reste simple, et tes données restent sur ton appareil.</p>
      <section class="setting-group"><h3>Apparence</h3><div class="setting-row"><div><strong>Mode sombre</strong><small>Une interface plus douce dans la pénombre.</small></div><button class="switch ${state.theme === 'dark' ? 'on' : ''}" data-action="theme" aria-label="Activer ou désactiver le mode sombre"><span></span></button></div></section>
      <section class="setting-group"><h3>Données</h3><div class="setting-row"><div><strong>Exporter une sauvegarde</strong><small>Copie toutes tes listes dans un fichier JSON.</small></div><button class="settings-action" data-action="export">Exporter ${ICONS.back}</button></div><div class="setting-row"><div><strong>Importer une sauvegarde</strong><small>Restaure des listes depuis une sauvegarde JSON.</small></div><button class="settings-action" data-action="import">Importer ${ICONS.back}</button></div><div class="setting-row"><div><strong>Réinitialiser l'application</strong><small>Supprime les listes et les préférences de cet appareil.</small></div><button class="settings-action danger-text" data-action="reset">Réinitialiser</button></div></section>
      <div class="about-note">COCHE · Version 1.0<br>Hors ligne · Sans compte · Données stockées localement</div>`;
  }

  function openModal(title, body, submitLabel = 'Enregistrer', onSubmit = null) {
    modalRoot.innerHTML = `<div class="modal-backdrop" data-action="backdrop"><section class="modal" role="dialog" aria-modal="true" aria-label="${esc(title)}"><div class="modal-head"><h2>${esc(title)}</h2><button class="close-btn" data-action="close-modal" aria-label="Fermer">×</button></div>${body}${onSubmit ? `<div class="modal-footer"><button class="secondary-btn" data-action="close-modal">Annuler</button><button class="add-btn" id="modal-submit">${submitLabel}</button></div>` : ''}</section></div>`;
    if (onSubmit) document.getElementById('modal-submit').addEventListener('click', onSubmit);
    modalRoot.querySelector('.modal-backdrop')?.addEventListener('click', e => { if (e.target.classList.contains('modal-backdrop')) closeModal(); });
    modalRoot.querySelector('input, textarea, select')?.focus();
  }
  function closeModal() { modalRoot.innerHTML = ''; }

  function addListModal() {
    selectedColor = COLORS[0];
    openModal('Nouvelle liste', `<label class="form-label" for="list-name">Nom de la liste</label><input id="list-name" class="form-control" maxlength="60" placeholder="Ex. : Projet perso" autocomplete="off"><span class="form-label">Couleur</span><div class="color-options">${COLORS.map(c => `<button type="button" class="color-choice ${c === selectedColor ? 'selected' : ''}" style="background:${c}" data-action="color" data-color="${c}" aria-label="Choisir la couleur ${c}"></button>`).join('')}</div>`, 'Créer la liste', () => {
      const name = document.getElementById('list-name').value.trim();
      if (!name) return showToast('Donne un nom à ta liste.');
      const list = { id: uid(), name, color: selectedColor, archived: false, createdAt: Date.now(), items: [] };
      state.lists.unshift(list); persist(); closeModal(); selectedListId = list.id; detailFilter = 'all'; render(); showToast('Liste créée.');
    });
  }

  function taskModal(listId, taskId = null) {
    const list = getList(listId);
    if (!list) return;
    const task = taskId ? list.items.find(t => t.id === taskId) : null;
    openModal(task ? 'Modifier la tâche' : 'Nouvelle tâche', `
      <label class="form-label" for="task-text">Tâche</label><input id="task-text" class="form-control" maxlength="180" placeholder="Que faut-il faire ?" value="${esc(task?.text || '')}" autocomplete="off">
      <label class="form-label" for="task-note">Note (facultatif)</label><textarea id="task-note" class="form-control" maxlength="500" placeholder="Un détail à ne pas oublier…">${esc(task?.note || '')}</textarea>
      <div class="form-two"><div><label class="form-label" for="task-date">Échéance</label><input id="task-date" type="date" class="form-control" value="${esc(task?.due || '')}"></div><div><label class="form-label" for="task-priority">Priorité</label><select id="task-priority" class="form-control"><option value="low" ${task?.priority === 'low' ? 'selected' : ''}>Basse</option><option value="normal" ${!task || task.priority === 'normal' ? 'selected' : ''}>Normale</option><option value="high" ${task?.priority === 'high' ? 'selected' : ''}>Haute</option></select></div></div>
      ${task ? `<button class="settings-action danger-text" style="margin-top:13px" data-action="delete-task" data-list="${esc(listId)}" data-id="${esc(taskId)}">Supprimer cette tâche</button>` : ''}`, task ? 'Enregistrer' : 'Ajouter', () => {
      const text = document.getElementById('task-text').value.trim();
      if (!text) return showToast('Écris le nom de la tâche.');
      const note = document.getElementById('task-note').value.trim();
      const due = document.getElementById('task-date').value;
      const priority = document.getElementById('task-priority').value;
      if (task) Object.assign(task, { text, note, due, priority });
      else list.items.push({ id: uid(), text, note, due, priority, done: false, createdAt: Date.now(), completedAt: 0 });
      persist(); closeModal(); render(); showToast(task ? 'Tâche modifiée.' : 'Tâche ajoutée.');
    });
  }

  function listMenu(listId, archived = false) {
    const list = getList(listId); if (!list) return;
    const buttons = archived
      ? `<button class="option-btn" data-action="restore-list" data-id="${esc(list.id)}">${ICONS.restore} Restaurer cette liste</button><button class="option-btn danger-text" data-action="delete-list" data-id="${esc(list.id)}">${ICONS.trash} Supprimer définitivement</button>`
      : `<button class="option-btn" data-action="rename-list" data-id="${esc(list.id)}">${ICONS.edit} Renommer la liste</button><button class="option-btn" data-action="archive-list" data-id="${esc(list.id)}">${ICONS.archive} Archiver la liste</button><button class="option-btn danger-text" data-action="delete-list" data-id="${esc(list.id)}">${ICONS.trash} Supprimer la liste</button>`;
    openModal('Options de la liste', `<div class="modal-options">${buttons}</div>`);
  }

  function confirmModal(title, message, action, id) {
    openModal(title, `<p class="subtitle" style="font-size:13px;line-height:1.55">${message}</p><div class="modal-footer"><button class="secondary-btn" data-action="close-modal">Annuler</button><button class="add-btn" id="confirm-action">Confirmer</button></div>`);
    document.getElementById('confirm-action').addEventListener('click', () => { closeModal(); action(id); });
  }

  function exportBackup() {
    const backup = JSON.stringify({ app: 'Coche', version: 1, exportedAt: new Date().toISOString(), data: state }, null, 2);
    openModal('Sauvegarde', `<p class="subtitle" style="margin-bottom:10px">Copie ce texte et conserve-le dans un endroit sûr. Il contient toutes tes listes.</p><textarea id="backup-text" class="form-control backup-area" readonly></textarea><div class="modal-footer"><button class="secondary-btn" data-action="close-modal">Fermer</button><button class="add-btn" id="copy-backup">Copier le texte</button></div>`);
    const area = document.getElementById('backup-text'); area.value = backup; area.focus(); area.select();
    document.getElementById('copy-backup').addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(backup); showToast('Sauvegarde copiée.'); }
      catch { area.focus(); area.select(); try { document.execCommand('copy'); showToast('Sauvegarde copiée.'); } catch { showToast('Sélectionne le texte pour le copier.'); } }
    });
  }
  function importBackup() {
    openModal('Importer une sauvegarde', `<p class="subtitle" style="margin-bottom:10px">Colle ici le contenu JSON d'une sauvegarde Coche. L'import remplacera tes listes actuelles.</p><textarea id="import-text" class="form-control backup-area" placeholder="Colle le contenu de ta sauvegarde…"></textarea><div class="modal-footer"><button class="secondary-btn" data-action="close-modal">Annuler</button><button class="add-btn" id="do-import">Importer</button></div>`);
    document.getElementById('do-import').addEventListener('click', () => {
      try {
        const parsed = JSON.parse(document.getElementById('import-text').value);
        const data = parsed.data || parsed;
        if (!data || !Array.isArray(data.lists)) throw new Error('Format incorrect');
        const safe = JSON.stringify(data);
        const old = state;
        state = JSON.parse(safe);
        state.theme = state.theme === 'dark' ? 'dark' : 'light';
        state.lists = state.lists.map(l => ({ ...l, archived: !!l.archived, color: COLORS.includes(l.color) ? l.color : COLORS[0], items: Array.isArray(l.items) ? l.items : [] }));
        persist(); closeModal(); selectedListId = null; activeTab = 'lists'; render(); showToast('Sauvegarde importée.');
      } catch { showToast('Sauvegarde invalide. Vérifie le texte.'); }
    });
  }

  function doAction(action, el) {
    const id = el.dataset.id;
    const listId = el.dataset.list;
    if (action === 'home' || action === 'back') { selectedListId = null; activeTab = 'lists'; render(); return; }
    if (action === 'close-modal') { closeModal(); return; }
    if (action === 'add-list') { addListModal(); return; }
    if (action === 'add-task') { taskModal(listId || selectedListId); return; }
    if (action === 'search') { setTab('search'); return; }
    if (action === 'settings') { setTab('settings'); return; }
    if (action === 'open-list') { selectedListId = id; detailFilter = 'all'; render(); return; }
    if (action === 'color') { selectedColor = el.dataset.color; modalRoot.querySelectorAll('.color-choice').forEach(b => b.classList.toggle('selected', b.dataset.color === selectedColor)); return; }
    if (action === 'filter') { detailFilter = el.dataset.filter; render(); return; }
    if (action === 'list-menu') { listMenu(id); return; }
    if (action === 'archive-menu') { listMenu(id, true); return; }
    if (action === 'edit-task') { taskModal(listId, id); return; }
    if (action === 'toggle-task') {
      const list = getList(listId); const task = list?.items.find(t => t.id === id); if (!task) return;
      task.done = !task.done; task.completedAt = task.done ? Date.now() : 0; persist();
      if (selectedListId) renderDetail(list); else if (activeTab === 'search') renderSearch(); else render();
      return;
    }
    if (action === 'delete-task') {
      const list = getList(listId); if (!list) return;
      list.items = list.items.filter(t => t.id !== id); persist(); closeModal(); render(); showToast('Tâche supprimée.'); return;
    }
    if (action === 'rename-list') {
      const list = getList(id); if (!list) return;
      closeModal(); openModal('Renommer la liste', `<label class="form-label" for="rename-input">Nom</label><input id="rename-input" class="form-control" maxlength="60" value="${esc(list.name)}">`, 'Enregistrer', () => { const name = document.getElementById('rename-input').value.trim(); if (!name) return showToast('Le nom ne peut pas être vide.'); list.name = name; persist(); closeModal(); render(); showToast('Liste renommée.'); }); return;
    }
    if (action === 'archive-list') {
      const list = getList(id); if (!list) return; list.archived = true; persist(); closeModal(); selectedListId = null; activeTab = 'lists'; render(); showToast('Liste archivée.'); return;
    }
    if (action === 'restore-list') {
      const list = getList(id); if (!list) return; list.archived = false; persist(); closeModal(); activeTab = 'lists'; selectedListId = null; render(); showToast('Liste restaurée.'); return;
    }
    if (action === 'delete-list') {
      const list = getList(id); if (!list) return;
      confirmModal('Supprimer la liste ?', `La liste « ${esc(list.name)} » et toutes ses tâches seront supprimées de cet appareil. Cette action est définitive.`, (listIdToDelete) => {
        state.lists = state.lists.filter(l => l.id !== listIdToDelete); persist(); selectedListId = null; activeTab = 'lists'; render(); showToast('Liste supprimée.');
      }, id); return;
    }
    if (action === 'clear-done') {
      const list = getList(id); if (!list) return;
      confirmModal('Effacer les tâches terminées ?', 'Les tâches déjà cochées seront supprimées de cette liste.', listIdToClear => { const l = getList(listIdToClear); if (l) l.items = l.items.filter(t => !t.done); persist(); render(); showToast('Tâches terminées effacées.'); }, id); return;
    }
    if (action === 'theme') { state.theme = state.theme === 'dark' ? 'light' : 'dark'; persist(); render(); return; }
    if (action === 'export') { exportBackup(); return; }
    if (action === 'import') { importBackup(); return; }
    if (action === 'reset') {
      confirmModal('Réinitialiser Coche ?', 'Toutes tes listes et préférences seront supprimées de cet appareil. Pense à exporter une sauvegarde avant.', () => { state = freshState(); persist(); closeModal(); activeTab = 'lists'; selectedListId = null; render(); showToast('Application réinitialisée.'); }, null); return;
    }
  }

  document.addEventListener('click', e => {
    const nav = e.target.closest('[data-tab]');
    if (nav) { setTab(nav.dataset.tab); return; }
    const target = e.target.closest('[data-action]');
    if (!target) return;
    if (target.dataset.action === 'backdrop') { if (e.target === target) closeModal(); return; }
    if (target.dataset.action === 'open-list' && e.target.closest('[data-action="list-menu"]')) return;
    doAction(target.dataset.action, target);
  });
  document.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('.list-card[role="button"]')) { e.preventDefault(); doAction('open-list', e.target); }
    if (e.key === 'Escape') closeModal();
  });

  render();
})();
