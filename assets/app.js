// Affichage de la référence : lit natives.json, construit la liste et le détail.
// Tout le texte passe par textContent (jamais de HTML brut) : une description
// piégée s'affiche telle quelle.
import {
  GAME_VERSION,
  CONFIDENCE_LABELS,
  NAME_SOURCE_LABELS,
  parseNatives,
  groupByNamespace,
  searchNatives,
  signatureParts,
  formatSignature,
  findByAnchor,
  validateCatalogue,
  provisionalName,
  unnamedEntries,
  searchCatalogue,
  STATUS_LABELS,
  statusOf,
  byStatus,
  displayableNatives,
  fivemName,
} from './natives-core.js?v=20261210-1';

const STYLE_KEY = 'sixm.signature';
const ABOUT_ANCHOR = 'a-propos';

// Textes propres à chaque onglet (voir STATUS_LABELS).
const STATUS_HINTS = {
  attested: 'Testées en jeu et vues marcher : sûres',
  bench: 'Appelées par le banc sans erreur, valeur plausible : pas encore vues marcher',
  testing: 'Pas encore vues marcher : à vérifier en jeu',
};
const EMPTY_TITLES = {
  attested: 'Aucune native attestée pour l\'instant',
  bench: 'Aucune native testée au banc pour l\'instant',
  testing: 'Aucune native en test',
};

const state = {
  natives: [],
  // Le catalogue (natives sans nom), chargé seulement quand on coche la case.
  catalogue: null,
  catalogueTotal: 0,
  showUnnamed: false,
  // L'onglet : 'attested' (testées en jeu), 'bench' (testées au banc) ou 'testing' (tout le reste).
  status: 'attested',
  query: '',
  selected: null,
  style: readStyle(),
  missingAnchor: null,
  // Données plus récentes que ce code (cache du navigateur) : le conseil de recharger reste affiché.
  staleWarning: '',
};

/** Une entrée du catalogue (et non une native de la référence) ? */
const isEntry = (item) => item !== null && !('namespace' in item);
/** La clé d'une ligne : le nom, provisoire pour une entrée du catalogue. */
const keyOf = (item) => (isEntry(item) ? provisionalName(item) : item.name);

const dom = {
  search: document.getElementById('search'),
  counters: document.getElementById('counters'),
  detail: document.getElementById('detail'),
  list: document.getElementById('list'),
  notice: document.getElementById('notice'),
  styleButtons: [...document.querySelectorAll('.segmented-button')],
  showUnnamed: document.getElementById('show-unnamed'),
  unnamedToggle: document.getElementById('unnamed-toggle'),
  tabs: [...document.querySelectorAll('.status-tab')],
};

/** Les natives de l'onglet ouvert. */
const shown = () => byStatus(state.natives, state.status);
/** Le catalogue (natives sans nom) ne s'affiche que dans l'onglet « En test ». */
const catalogueShown = () => state.status === 'testing' && state.showUnnamed && state.catalogue !== null;

/** Crée un élément : attributs (class, title, type…) puis enfants (texte ou éléments). */
function el(tag, attrs = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'dataset') Object.assign(node.dataset, value);
    else node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of children.flat()) {
    if (child === undefined || child === null || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/** Ajoute les enfants à parent, sans les blocs absents (null, undefined, false), que append écrirait en texte. */
function appendShown(parent, ...children) {
  parent.append(...children.flat().filter((child) => child !== undefined && child !== null && child !== false));
}

function readStyle() {
  try {
    return localStorage.getItem(STYLE_KEY) === 'lua' ? 'lua' : 'raw';
  } catch {
    return 'raw';
  }
}

function saveStyle(style) {
  try {
    localStorage.setItem(STYLE_KEY, style);
  } catch {
    // Stockage refusé (navigation privée stricte) : la bascule marche quand même pour la visite.
  }
}

function currentAnchor() {
  return decodeURIComponent(location.hash.replace(/^#/, ''));
}

function signatureBlock(native) {
  const code = el('pre', { class: 'code has-copy' });
  // Comme FiveM : en brut, le nom d'appel Lua en commentaire ; en lua, le nom brut.
  code.append(el('span', { class: 'k-comment' },
    state.style === 'lua' ? `-- ${native.name}\n` : `// ${fivemName(native.name)}\n`));
  for (const part of signatureParts(native, state.style)) {
    code.append(el('span', { class: `k-${part.kind}` }, part.text));
  }
  const copy = el('button', { type: 'button', class: 'copy', title: 'Copier la signature' }, 'Copier');
  copy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(formatSignature(native, state.style));
      copy.textContent = 'Copié';
    } catch {
      copy.textContent = 'Échec';
    }
    setTimeout(() => { copy.textContent = 'Copier'; }, 1400);
  });
  code.append(copy);
  return code;
}

function renderEntryDetail(entry) {
  const slots = (n) => (n === null ? 'inconnu (jamais appelée par les scripts)' : String(n));
  appendShown(dom.detail,
    el('div', { class: 'info' },
      el('span', {}, 'Namespace: ', el('strong', {}, 'SANS NOM')),
      el('span', {}, 'Statut: ', el('strong', {}, 'catalogue'))),
    el('h1', { class: 'detail-name' }, provisionalName(entry)),
    entry.ident ? el('p', { class: 'detail-hash' }, entry.ident) : null,
    el('p', { class: 'detail-address' }, `adresse ${entry.address} · ${GAME_VERSION}`),
    el('p', { class: 'muted' },
      'Cette native n\'a pas encore de nom. Les nombres de cases viennent des scripts du jeu ; une case vaut 8 octets, un handle ou une position en prennent deux.'),
    el('dl', { class: 'meta' },
      el('dt', {}, 'Identifiant'), el('dd', {}, entry.ident ?? 'aucun (autre forme de native)'),
      el('dt', {}, 'Adresse'), el('dd', {}, entry.address),
      el('dt', {}, 'Cases d\'argument'), el('dd', {}, slots(entry.args)),
      el('dt', {}, 'Cases de retour'), el('dd', {}, slots(entry.rets)),
      el('dt', {}, 'Appels'), el('dd', {}, entry.calls.toLocaleString('fr-FR')),
      el('dt', {}, 'Scripts'), el('dd', {}, entry.scripts.toLocaleString('fr-FR'))),
  );
}

function renderDetail() {
  const native = state.selected;
  dom.detail.replaceChildren();
  if (isEntry(native)) {
    renderEntryDetail(native);
    return;
  }
  if (!native) {
    appendShown(dom.detail,
      el('p', { class: 'detail-empty' },
        state.natives.length === 0
          ? 'Les natives apparaîtront ici dès qu\'elles seront référencées.'
          : 'Choisis une native dans la liste.'),
    );
    return;
  }
  const address = native.addresses[GAME_VERSION];
  const results = (native.returns ?? []).filter((type) => type !== 'void');
  // Dans l'ordre de la référence FiveM : namespace, nom, identifiant, signature, paramètres, retour,
  // description, exemple ; puis ce qui est propre à ce site (preuve, signature d'octets).
  appendShown(dom.detail,
    el('div', { class: 'info' },
      el('span', {}, 'Namespace: ', el('strong', {}, native.namespace)),
      el('span', {}, 'Statut: ', el('strong', { class: native.confidence }, CONFIDENCE_LABELS[native.confidence] ?? native.confidence))),
    statusOf(native) === 'bench'
      ? el('p', { class: 'warn' }, 'Au banc : appelée en jeu par le banc automatique, sans erreur et avec une valeur plausible. Pas encore vue faire ce que son nom dit : à vérifier avant de s\'en servir.')
      : statusOf(native) === 'testing'
        ? el('p', { class: 'warn' }, native.confidence === 'observed'
          ? 'En test : un effet a été vu en jeu, mais elle n\'est pas encore attestée (voir la preuve). À vérifier avant de s\'en servir.'
          : 'En test : pas encore vue marcher en jeu. À vérifier avant de s\'en servir.')
        : null,
    el('h1', { class: 'detail-name' }, native.name),
    native.ident ? el('p', { class: 'detail-hash' }, native.ident) : null,
    el('p', { class: 'detail-address' }, `adresse ${address} · ${GAME_VERSION}`),
    signatureBlock(native),
    el('h3', {}, 'Paramètres :'),
    native.params === null
      ? el('p', { class: 'muted' }, 'Pas encore typés : voir la description.')
      : native.params.length === 0
      ? el('p', { class: 'muted' }, 'Aucun.')
      : el('ul', { class: 'params' },
        native.params.map((p) => el('li', {}, el('strong', {}, p.name), ' : ', el('span', { class: 'type' }, p.type)))),
    el('h3', {}, 'Retour :'),
    native.returns === null
      ? el('p', { class: 'muted' }, 'Pas encore typé : voir la description.')
      : results.length === 0
      ? el('p', { class: 'muted' }, 'Rien (void).')
      : el('p', { class: 'returns' }, results.join(', ')),
    el('h3', {}, 'Description :'),
    el('p', { class: 'desc' }, native.description || '—'),
    el('h3', {}, 'Exemple :'),
    el('pre', { class: 'code' }, native.lua_example || '—'),
    el('h3', {}, 'Preuve :'),
    el('p', { class: 'muted' }, native.evidence || '—'),
    el('h3', {}, 'Signature d\'octets :'),
    el('p', { class: 'bytes' }, native.byte_signature),
    el('dl', { class: 'meta' },
      el('dt', {}, 'Nom'), el('dd', {}, NAME_SOURCE_LABELS[native.name_source] ?? native.name_source),
      el('dt', {}, 'Appel Lua'), el('dd', {}, `${fivemName(native.name)}(…)`),
      el('dt', {}, 'Date'), el('dd', {}, native.date)),
  );
}

function rowFor(native) {
  const params = native.params === null ? '…' : native.params.map((p) => `${p.type} ${p.name}`).join(', ');
  return el('button', {
    type: 'button',
    class: 'row',
    title: CONFIDENCE_LABELS[native.confidence],
    dataset: { name: native.name },
  },
  el('span', { class: 'row-name' }, native.name),
  el('span', { class: `row-dot ${native.confidence}` }),
  el('span', { class: 'row-params' }, `(${params})`));
}

function rowForEntry(entry) {
  const slots = entry.args === null ? '?' : `${entry.args} case${entry.args > 1 ? 's' : ''}`;
  const rets = entry.rets === null ? '?' : String(entry.rets);
  return el('button', {
    type: 'button',
    class: 'row row-unnamed',
    title: 'Native sans nom (catalogue)',
    dataset: { name: provisionalName(entry) },
  },
  el('span', { class: 'row-name' }, provisionalName(entry)),
  el('span', { class: 'row-dot unnamed' }),
  el('span', { class: 'row-params' }, `(${slots}) → ${rets} · ${entry.calls.toLocaleString('fr-FR')} appels`));
}

// La liste est construite une seule fois par chargement : la recherche masque
// des lignes et le choix d'une native ne touche que deux lignes. Le focus
// clavier reste ainsi sur la ligne choisie, même avec des milliers de natives.
const list = { groups: [], rows: new Map(), noMatch: null };

function buildList() {
  dom.list.replaceChildren();
  list.groups = [];
  list.rows = new Map();
  if (shown().length === 0 && !catalogueShown()) {
    dom.list.append(el('div', { class: 'empty' },
      el('strong', {}, EMPTY_TITLES[state.status] ?? EMPTY_TITLES.testing),
      'La référence se remplit au fur et à mesure que les natives sont trouvées et vérifiées.'));
    return;
  }
  for (const group of groupByNamespace(shown())) {
    const count = el('span', { class: 'ns-count' }, String(group.natives.length));
    const title = el('h2', { class: 'group-title' }, el('span', { class: 'ns-label' }, 'Namespace: '), group.namespace, count);
    const rows = group.natives.map((native) => {
      const row = rowFor(native);
      list.rows.set(native.name, row);
      return row;
    });
    list.groups.push({ title, count, rows });
    dom.list.append(title, ...rows);
  }
  if (catalogueShown()) {
    const count = el('span', { class: 'ns-count' }, String(state.catalogue.length));
    const title = el('h2', { class: 'group-title' }, el('span', { class: 'ns-label' }, 'Namespace: '), 'SANS NOM', count);
    const rows = state.catalogue.map((entry) => {
      const row = rowForEntry(entry);
      list.rows.set(provisionalName(entry), row);
      return row;
    });
    list.groups.push({ title, count, rows });
    dom.list.append(title, ...rows);
  }
  list.noMatch = el('div', { class: 'empty', hidden: true });
  dom.list.append(list.noMatch);
}

function filterList() {
  if (list.rows.size === 0) {
    return;
  }
  const visible = new Set(searchNatives(shown(), state.query).map((n) => n.name));
  if (catalogueShown()) {
    for (const entry of searchCatalogue(state.catalogue, state.query)) visible.add(provisionalName(entry));
  }
  for (const group of list.groups) {
    let shown = 0;
    for (const row of group.rows) {
      row.hidden = !visible.has(row.dataset.name);
      if (!row.hidden) shown += 1;
    }
    group.title.hidden = shown === 0;
    group.count.textContent = String(shown);
  }
  list.noMatch.hidden = visible.size > 0;
  list.noMatch.replaceChildren(
    el('strong', {}, 'Aucune native ne correspond'),
    `Rien pour « ${state.query.trim()} ». Essaie un nom, une catégorie ou une adresse.`);
}

function markSelected() {
  for (const row of dom.list.querySelectorAll('.row.is-selected')) {
    row.classList.remove('is-selected');
    row.removeAttribute('aria-current');
  }
  const row = state.selected ? list.rows.get(keyOf(state.selected)) : null;
  if (row) {
    row.classList.add('is-selected');
    row.setAttribute('aria-current', 'true');
  }
}

function renderNotice() {
  if (state.missingAnchor) {
    dom.notice.hidden = false;
    dom.notice.replaceChildren(`Native introuvable : ${state.missingAnchor}`);
  } else if (state.staleWarning) {
    dom.notice.hidden = false;
    dom.notice.replaceChildren(state.staleWarning);
  } else {
    dom.notice.hidden = true;
    dom.notice.replaceChildren();
  }
}

function renderCounters() {
  for (const tab of dom.tabs) {
    const count = byStatus(state.natives, tab.dataset.status).length;
    tab.querySelector('.tab-count').textContent = String(count);
    const active = tab.dataset.status === state.status;
    tab.classList.toggle('is-active', active);
    tab.setAttribute('aria-pressed', String(active));
  }
  dom.unnamedToggle.hidden = state.status !== 'testing';
  const parts = [STATUS_HINTS[state.status] ?? STATUS_HINTS.testing];
  if (state.status === 'testing' && state.catalogueTotal) {
    parts.push(' · ', el('strong', {}, state.catalogueTotal.toLocaleString('fr-FR')), ' au catalogue');
  }
  dom.counters.replaceChildren(...parts);
}

function setStatus(status) {
  if (status === state.status) return;
  state.status = status;
  renderCounters();
  buildList();
  filterList();
  markSelected();
}

function renderStyleButtons() {
  for (const button of dom.styleButtons) {
    const active = button.dataset.style === state.style;
    button.classList.toggle('is-active', active);
    button.setAttribute('aria-pressed', String(active));
  }
}

function select(native, updateHash) {
  state.selected = native;
  state.missingAnchor = null;
  if (updateHash) {
    history.replaceState(null, '', `#${encodeURIComponent(keyOf(native))}`);
  }
  renderNotice();
  renderDetail();
  markSelected();
  if (updateHash && window.matchMedia('(max-width: 900px)').matches) {
    dom.detail.scrollIntoView({ block: 'start' });
  }
}

async function applyAnchor() {
  const anchor = currentAnchor();
  if (!anchor || anchor === ABOUT_ANCHOR) {
    return;
  }
  if (/^_(0x|A)/.test(anchor) && !state.showUnnamed) {
    setStatus('testing');
    dom.showUnnamed.checked = true;
    await setShowUnnamed(true);
  }
  const native = findByAnchor(state.natives, anchor) ?? findEntry(anchor);
  if (native) {
    // Un lien vers une native de l'autre onglet ouvre cet onglet.
    setStatus(isEntry(native) ? 'testing' : statusOf(native));
    select(native, false);
  } else {
    state.selected = null;
    state.missingAnchor = anchor;
    renderNotice();
    renderDetail();
    markSelected();
  }
}

function findEntry(key) {
  return state.catalogue?.find((entry) => provisionalName(entry) === key) ?? null;
}

async function loadCatalogue() {
  const response = await fetch('catalogue.json', { cache: 'no-cache' });
  if (!response.ok) throw new Error(`réponse ${response.status}`);
  const data = JSON.parse(await response.text());
  const errors = validateCatalogue(data);
  if (errors.length > 0) throw new Error(errors.slice(0, 3).join(' ; '));
  state.catalogueTotal = data.natives.length;
  state.catalogue = unnamedEntries(data, state.natives);
}

async function setShowUnnamed(show) {
  state.showUnnamed = show;
  if (show && !state.catalogue) {
    dom.showUnnamed.disabled = true;
    try {
      await loadCatalogue();
    } catch (error) {
      state.showUnnamed = false;
      dom.showUnnamed.checked = false;
      dom.notice.hidden = false;
      dom.notice.replaceChildren(`Impossible de lire catalogue.json : ${error.message}`);
    } finally {
      dom.showUnnamed.disabled = false;
    }
  }
  renderCounters();
  buildList();
  filterList();
  markSelected();
}

function showLoadError(errors) {
  dom.counters.replaceChildren('Référence indisponible');
  dom.detail.replaceChildren(el('p', { class: 'detail-empty' }, 'La référence n\'a pas pu être chargée.'));
  dom.list.replaceChildren();
  dom.notice.hidden = false;
  dom.notice.replaceChildren('Impossible de lire natives.json', el('ul', {}, errors.map((e) => el('li', {}, e))));
}

async function load() {
  let text;
  try {
    const response = await fetch('natives.json', { cache: 'no-cache' });
    if (!response.ok) {
      throw new Error(`réponse ${response.status}`);
    }
    text = await response.text();
  } catch (error) {
    showLoadError([`natives.json introuvable : ${error.message}`]);
    return;
  }
  const { data, errors } = parseNatives(text);
  const natives = displayableNatives(data);
  if (natives.length === 0) {
    showLoadError(errors.length > 0 ? errors : ['natives.json ne contient aucune native affichable']);
    return;
  }
  if (errors.length > 0) {
    // Souvent l'ancien code du site gardé en cache face à des données plus récentes : on affiche quand même.
    state.staleWarning = `${errors.length} point(s) de natives.json non reconnu(s) par cette version de la page. `
      + 'Recharge-la avec Ctrl+F5 pour prendre la dernière version du site.';
    renderNotice();
  }
  state.natives = natives;
  renderCounters();
  renderDetail();
  buildList();
  filterList();
  applyAnchor();
}

dom.search.addEventListener('input', () => {
  state.query = dom.search.value;
  filterList();
});

dom.list.addEventListener('click', (event) => {
  const row = event.target.closest('.row');
  const native = row ? (findByAnchor(state.natives, row.dataset.name) ?? findEntry(row.dataset.name)) : null;
  if (native) {
    select(native, true);
  }
});

document.addEventListener('keydown', (event) => {
  const typing = event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement;
  if (event.key === '/' && !typing) {
    event.preventDefault();
    dom.search.focus();
  } else if (event.key === 'Escape' && event.target === dom.search) {
    dom.search.value = '';
    state.query = '';
    filterList();
  }
});

for (const button of dom.styleButtons) {
  button.addEventListener('click', () => {
    state.style = button.dataset.style === 'lua' ? 'lua' : 'raw';
    saveStyle(state.style);
    renderStyleButtons();
    renderDetail();
  });
}

dom.showUnnamed.addEventListener('change', () => setShowUnnamed(dom.showUnnamed.checked));

for (const tab of dom.tabs) {
  tab.addEventListener('click', () => setStatus(Object.hasOwn(STATUS_LABELS, tab.dataset.status) ? tab.dataset.status : 'attested'));
}

window.addEventListener('hashchange', applyAnchor);

renderStyleButtons();
load();
