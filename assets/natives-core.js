// Logique pure de la référence des natives : lecture et vérification de
// natives.json, regroupement, recherche, mise en forme des signatures.
// Aucun accès au DOM ici : app.js affiche, ce module calcule.

export const GAME_VERSION = '1.0.2.1';

export const CONFIDENCE_LABELS = {
  tested: 'testée en jeu',
  // Appelée par le banc automatique de lecture (deux fois, arguments neutres) : aucune erreur,
  // valeur plausible et stable. Pas encore vue faire ce que son nom dit.
  bench: 'testée au banc',
  observed: 'observée en jeu',
  read: 'lue dans le code',
  assumed: 'supposée',
};

export const NAME_SOURCE_LABELS = {
  gta5: 'nom de GTA V',
  own: 'nom à nous',
  openrage: 'nom d’OpenRAGE',
  // Identifiant GTA VI = NOT(rotl64(h, 32)), h = hachage de la même native dans RDR2 ou GTA V,
  // et joaat(nom) = hachage des consoles PS3/360 : le nom lui-même est prouvé.
  hash: 'nom prouvé par hachage',
  // Même native que dans RDR2 ou GTA V (lien par hachage), mais nom donné par la communauté (« _ »).
  community: 'nom communautaire (RDR2 / GTA V)',
  // Aucun nom connu : _0x + identifiant, comme au catalogue (FiveM : N_0x…).
  ident: 'pas de nom connu (identifiant)',
};

// Les trois onglets du site : « Attestées » ne garde que les natives appelées par nous en jeu et
// vues marcher ; « Au banc », celles que le banc automatique a appelées sans erreur ; le reste est « En test ».
export const STATUS_LABELS = {
  attested: 'Attestées',
  bench: 'Au banc',
  testing: 'En test',
};

/** L'onglet d'une native : 'attested' (testée en jeu), 'bench' (testée au banc) ou 'testing'. */
export function statusOf(native) {
  if (native.confidence === 'tested') return 'attested';
  if (native.confidence === 'bench') return 'bench';
  return 'testing';
}

/** Les natives d'un onglet, dans leur ordre. */
export function byStatus(natives, status) {
  return natives.filter((native) => statusOf(native) === status);
}

/**
 * Les natives qu'on peut afficher même si natives.json ne passe pas la vérification : un
 * navigateur peut garder l'ancien code du site en cache et recevoir des données plus récentes.
 * Il suffit d'un nom, d'une catégorie et d'une adresse 1.0.2.1 en texte.
 */
export function displayableNatives(data) {
  if (!data || typeof data !== 'object' || !Array.isArray(data.natives)) {
    return [];
  }
  return data.natives.filter((native) =>
    native !== null
    && typeof native === 'object'
    && typeof native.name === 'string' && native.name !== ''
    && typeof native.namespace === 'string' && native.namespace !== ''
    && typeof native.addresses?.[GAME_VERSION] === 'string');
}

export const PARAM_TYPES = ['int', 'int64', 'float', 'bool', 'string', 'hash', 'handle', 'vector3'];
export const RETURN_TYPES = [...PARAM_TYPES, 'void'];

const NAME_PATTERN = /^[A-Z0-9_]+$/;
// Native sans nom connu : _0x suivi de son identifiant en majuscules (voir provisionalName).
const IDENT_NAME_PATTERN = /^_0x[0-9A-F]{16}$/;
const isNativeName = (name) => typeof name === 'string' && (NAME_PATTERN.test(name) || IDENT_NAME_PATTERN.test(name));
const ADDRESS_PATTERN = /^0x[0-9a-fA-F]+$/;
const BYTE_SIGNATURE_PATTERN = /^(?:[0-9A-F]{2}|\?\?)(?: (?:[0-9A-F]{2}|\?\?))*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const IDENT_PATTERN = /^0x[0-9a-fA-F]{16}$/;
const TEXT_FIELDS = ['description', 'lua_example', 'evidence'];

/** Vrai si value est une clé propre de labels (pas une clé héritée comme « constructor »). */
const isKnown = (labels, value) => typeof value === 'string' && Object.hasOwn(labels, value);

/** Lit le texte de natives.json : { data, errors }. data vaut null si le JSON est illisible. */
export function parseNatives(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    return { data: null, errors: [`natives.json illisible : ${error.message}`] };
  }
  return { data, errors: validateNatives(data) };
}

/** Vérifie tout le fichier ; rend la liste des problèmes, en français (vide si tout va bien). */
export function validateNatives(data) {
  const errors = [];
  if (data === null || typeof data !== 'object') {
    return ['natives.json : le fichier doit contenir un objet'];
  }
  if (data.format !== 1) {
    errors.push(`format : 1 attendu, trouvé ${JSON.stringify(data.format)}`);
  }
  if (!Array.isArray(data.natives)) {
    errors.push('natives : une liste est attendue');
    return errors;
  }
  const seenNames = new Set();
  const seenAddresses = new Map();
  data.natives.forEach((native, index) => {
    const label = native && typeof native.name === 'string' && native.name ? native.name : `natives[${index}]`;
    errors.push(...validateOne(native, label));
    if (native && typeof native.name === 'string') {
      if (seenNames.has(native.name)) {
        errors.push(`${label} : nom en double`);
      }
      seenNames.add(native.name);
    }
    const address = native?.addresses?.[GAME_VERSION];
    if (typeof address === 'string' && ADDRESS_PATTERN.test(address)) {
      const key = address.toLowerCase();
      if (seenAddresses.has(key)) {
        errors.push(`${label} : adresse ${address} déjà prise par ${seenAddresses.get(key)}`);
      } else {
        seenAddresses.set(key, label);
      }
    }
  });
  return errors;
}

function validateOne(native, label) {
  const errors = [];
  if (native === null || typeof native !== 'object') {
    return [`${label} : une native doit être un objet`];
  }
  if (!isNativeName(native.name)) {
    errors.push(`${label} : name doit suivre ^[A-Z0-9_]+$, ou _0x suivi des 16 chiffres de l'identifiant`);
  }
  if (typeof native.namespace !== 'string' || !NAME_PATTERN.test(native.namespace)) {
    errors.push(`${label} : namespace doit suivre ^[A-Z0-9_]+$`);
  }
  const address = native.addresses?.[GAME_VERSION];
  if (typeof address !== 'string' || !ADDRESS_PATTERN.test(address)) {
    errors.push(`${label} : addresses["${GAME_VERSION}"] doit être une adresse hexadécimale commençant par 0x`);
  }
  if (typeof native.byte_signature !== 'string' || !BYTE_SIGNATURE_PATTERN.test(native.byte_signature)) {
    errors.push(`${label} : byte_signature doit être des octets en majuscules (« 48 8B ?? ») séparés par une espace`);
  }
  if (native.params === null) {
    // Paramètres inconnus : la forme de l'appel est dans la description.
  } else if (!Array.isArray(native.params)) {
    errors.push(`${label} : params doit être une liste, ou null si inconnus`);
  } else {
    native.params.forEach((param, i) => {
      if (!param || typeof param.name !== 'string' || !param.name) {
        errors.push(`${label} : params[${i}] sans nom`);
      }
      if (!PARAM_TYPES.includes(param?.type)) {
        errors.push(`${label} : params[${i}] de type inconnu « ${param?.type} »`);
      }
    });
  }
  if (native.returns === null) {
    // Retours inconnus.
  } else if (!Array.isArray(native.returns) || native.returns.length === 0) {
    errors.push(`${label} : returns doit être une liste non vide (["void"] si rien), ou null si inconnus`);
  } else {
    native.returns.forEach((type, i) => {
      if (!RETURN_TYPES.includes(type)) {
        errors.push(`${label} : returns[${i}] de type inconnu « ${type} »`);
      }
    });
    if (native.returns.includes('void') && native.returns.length > 1) {
      errors.push(`${label} : returns ne peut contenir void que seul (["void"])`);
    }
  }
  for (const field of TEXT_FIELDS) {
    if (typeof native[field] !== 'string') {
      errors.push(`${label} : ${field} doit être un texte`);
    }
  }
  if (!isKnown(CONFIDENCE_LABELS, native.confidence)) {
    errors.push(`${label} : confidence « ${native.confidence} » inconnu (${Object.keys(CONFIDENCE_LABELS).join(', ')})`);
  }
  if (!isKnown(NAME_SOURCE_LABELS, native.name_source)) {
    errors.push(`${label} : name_source « ${native.name_source} » inconnu (${Object.keys(NAME_SOURCE_LABELS).join(', ')})`);
  }
  if (typeof native.date !== 'string' || !DATE_PATTERN.test(native.date)) {
    errors.push(`${label} : date doit être au format AAAA-MM-JJ`);
  }
  if (native.ident !== undefined && (typeof native.ident !== 'string' || !IDENT_PATTERN.test(native.ident))) {
    errors.push(`${label} : ident doit être l'identifiant de 64 bits en hexadécimal (0x suivi de 16 chiffres)`);
  }
  return errors;
}

const byName = (a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0);

/** Natives rangées par catégorie : catégories de A à Z, natives de A à Z dans chacune. */
export function groupByNamespace(natives) {
  const groups = new Map();
  for (const native of natives) {
    if (!groups.has(native.namespace)) {
      groups.set(native.namespace, []);
    }
    groups.get(native.namespace).push(native);
  }
  return [...groups.keys()]
    .sort()
    .map((namespace) => ({ namespace, natives: groups.get(namespace).slice().sort(byName) }));
}

const withoutHexPrefix = (text) => text.replace(/^0x/, '');

/** Filtre par nom, catégorie ou adresse 1.0.2.1 (0x facultatif), sans tenir compte de la casse. */
export function searchNatives(natives, query) {
  const q = query.trim().toLowerCase();
  if (!q) {
    return natives.slice();
  }
  const qAddress = withoutHexPrefix(q);
  return natives.filter((native) => {
    if (native.name.toLowerCase().includes(q) || native.namespace.toLowerCase().includes(q)) {
      return true;
    }
    const address = native.addresses?.[GAME_VERSION];
    return typeof address === 'string' && qAddress !== '' && withoutHexPrefix(address.toLowerCase()).includes(qAddress);
  });
}

/**
 * Le nom d'appel Lua d'une native, comme sur FiveM : GET_ENTITY_COORDS -> GetEntityCoords.
 * Le « _ » d'un nom non officiel tombe ; une native sans nom (_0x + identifiant) devient N_0x….
 */
export function fivemName(name) {
  if (/^_0x[0-9a-f]{16}$/i.test(name)) {
    return `N_0x${name.slice(3).toLowerCase()}`;
  }
  return name
    .split('_')
    .filter((word) => word.length > 0)
    .map((word) => word[0].toUpperCase() + word.slice(1).toLowerCase())
    .join('');
}

/**
 * La signature d'une native en morceaux typés ({ kind, text }), pour l'afficher
 * en couleurs : kind vaut type, name, param, punct ou keyword.
 * Style « raw » : void NOM(int a); — style « lua », comme FiveM : local retval = NomEnPascalCase(a)
 */
export function signatureParts(native, style) {
  const parts = [];
  const push = (kind, text) => parts.push({ kind, text });
  if (style === 'lua') {
    const results = (native.returns ?? []).filter((type) => type !== 'void');
    if (results.length > 0) {
      push('keyword', 'local ');
      results.forEach((_, i) => {
        if (i > 0) push('punct', ', ');
        push('param', i === 0 ? 'retval' : `r${i + 1}`);
      });
      push('punct', ' = ');
    }
    push('name', fivemName(native.name));
    if (native.params === null) {
      push('punct', '(…)');
      return parts;
    }
    push('punct', '(');
    native.params.forEach((p, i) => {
      if (i > 0) push('punct', ', ');
      push('param', p.name);
    });
    push('punct', ')');
    return parts;
  }
  (native.returns ?? ['?']).forEach((type, i) => {
    if (i > 0) push('punct', ', ');
    push('type', type);
  });
  push('punct', ' ');
  push('name', native.name);
  if (native.params === null) {
    push('punct', '(…);');
    return parts;
  }
  push('punct', '(');
  native.params.forEach((p, i) => {
    if (i > 0) push('punct', ', ');
    push('type', p.type);
    push('punct', ' ');
    push('param', p.name);
  });
  push('punct', ');');
  return parts;
}

/** La signature d'une native, en C brut (« void NOM(int a); ») ou en Lua (« NS.NOM(a) »). */
export function formatSignature(native, style) {
  return signatureParts(native, style).map((part) => part.text).join('');
}

/** La native désignée par une ancre d'URL (son nom, sans #), ou null. */
export function findByAnchor(natives, anchor) {
  return natives.find((native) => native.name === anchor) ?? null;
}

// --- Le catalogue : toutes les natives repérées, nommées ou non (catalogue.json). ---

const isCount = (v) => Number.isInteger(v) && v >= 0;

/** Vérifie catalogue.json ; rend la liste des problèmes, en français. */
export function validateCatalogue(data) {
  if (data === null || typeof data !== 'object') {
    return ['catalogue.json : le fichier doit contenir un objet'];
  }
  const errors = [];
  if (data.format !== 1) {
    errors.push(`catalogue : format 1 attendu, trouvé ${JSON.stringify(data.format)}`);
  }
  if (!Array.isArray(data.natives)) {
    return [...errors, 'catalogue : natives doit être une liste'];
  }
  const seen = new Set();
  data.natives.forEach((entry, index) => {
    const label = `catalogue[${index}]`;
    if (!entry || typeof entry !== 'object') {
      errors.push(`${label} : une entrée doit être un objet`);
      return;
    }
    if (entry.ident !== null && (typeof entry.ident !== 'string' || !IDENT_PATTERN.test(entry.ident))) {
      errors.push(`${label} : ident doit être null ou 0x suivi de 16 chiffres hexadécimaux`);
    }
    if (typeof entry.address !== 'string' || !ADDRESS_PATTERN.test(entry.address)) {
      errors.push(`${label} : address doit être une adresse hexadécimale commençant par 0x`);
    } else if (seen.has(entry.address.toLowerCase())) {
      errors.push(`${label} : adresse ${entry.address} en double`);
    } else {
      seen.add(entry.address.toLowerCase());
    }
    for (const field of ['args', 'rets']) {
      if (entry[field] !== null && !isCount(entry[field])) {
        errors.push(`${label} : ${field} doit être null ou un entier positif`);
      }
    }
    for (const field of ['calls', 'scripts']) {
      if (!isCount(entry[field])) {
        errors.push(`${label} : ${field} doit être un entier positif`);
      }
    }
    if (entry.name !== null && !isNativeName(entry.name)) {
      errors.push(`${label} : name doit être null ou suivre ^[A-Z0-9_]+$ (ou _0x + identifiant)`);
    }
  });
  return errors;
}

/** Le nom d'une entrée du catalogue : le vrai, sinon _0x + identifiant, sinon _A + adresse. */
export function provisionalName(entry) {
  if (entry.name) return entry.name;
  if (entry.ident) return `_0x${entry.ident.slice(2).toUpperCase()}`;
  return `_A${entry.address.slice(2).toUpperCase()}`;
}

/** Les entrées du catalogue qui ne sont pas (encore) dans natives.json, les plus appelées d'abord. */
export function unnamedEntries(catalogue, natives) {
  const named = new Set(natives.map((n) => (n.addresses?.[GAME_VERSION] ?? '').toLowerCase()));
  return catalogue.natives
    .filter((entry) => !named.has(entry.address.toLowerCase()))
    .slice()
    .sort((a, b) => b.calls - a.calls || (a.address < b.address ? -1 : 1));
}

/** Filtre le catalogue par nom (provisoire ou non), identifiant ou adresse, sans tenir compte de la casse. */
export function searchCatalogue(entries, query) {
  const q = query.trim().toLowerCase();
  if (!q) return entries.slice();
  const bare = withoutHexPrefix(q);
  return entries.filter((entry) => {
    if (provisionalName(entry).toLowerCase().includes(q)) return true;
    if (entry.ident && bare && withoutHexPrefix(entry.ident.toLowerCase()).includes(bare)) return true;
    return Boolean(bare) && withoutHexPrefix(entry.address.toLowerCase()).includes(bare);
  });
}
