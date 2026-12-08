// Logique pure de la référence des natives : lecture et vérification de
// natives.json, regroupement, recherche, mise en forme des signatures.
// Aucun accès au DOM ici : app.js affiche, ce module calcule.

export const GAME_VERSION = '1.0.2.1';

export const CONFIDENCE_LABELS = {
  tested: 'testée en jeu',
  observed: 'observée en jeu',
  read: 'lue dans le code',
  assumed: 'supposée',
};

export const NAME_SOURCE_LABELS = {
  gta5: 'nom de GTA V',
  own: 'nom à nous',
};

export const PARAM_TYPES = ['int', 'int64', 'float', 'bool', 'string', 'hash', 'handle', 'vector3'];
export const RETURN_TYPES = [...PARAM_TYPES, 'void'];

const NAME_PATTERN = /^[A-Z0-9_]+$/;
const ADDRESS_PATTERN = /^0x[0-9a-fA-F]+$/;
const BYTE_SIGNATURE_PATTERN = /^(?:[0-9A-F]{2}|\?\?)(?: (?:[0-9A-F]{2}|\?\?))*$/;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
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
  if (typeof native.name !== 'string' || !NAME_PATTERN.test(native.name)) {
    errors.push(`${label} : name doit suivre ^[A-Z0-9_]+$`);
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
  if (!Array.isArray(native.params)) {
    errors.push(`${label} : params doit être une liste`);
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
  if (!Array.isArray(native.returns) || native.returns.length === 0) {
    errors.push(`${label} : returns doit être une liste non vide (["void"] si rien)`);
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
 * La signature d'une native en morceaux typés ({ kind, text }), pour l'afficher
 * en couleurs : kind vaut type, name, param, punct ou keyword.
 * Style « raw » : void NOM(int a); — style « lua » : local r1 = NS.NOM(a)
 */
export function signatureParts(native, style) {
  const parts = [];
  const push = (kind, text) => parts.push({ kind, text });
  if (style === 'lua') {
    const results = native.returns.filter((type) => type !== 'void');
    if (results.length > 0) {
      push('keyword', 'local ');
      results.forEach((_, i) => {
        if (i > 0) push('punct', ', ');
        push('param', `r${i + 1}`);
      });
      push('punct', ' = ');
    }
    push('type', native.namespace);
    push('punct', '.');
    push('name', native.name);
    push('punct', '(');
    native.params.forEach((p, i) => {
      if (i > 0) push('punct', ', ');
      push('param', p.name);
    });
    push('punct', ')');
    return parts;
  }
  native.returns.forEach((type, i) => {
    if (i > 0) push('punct', ', ');
    push('type', type);
  });
  push('punct', ' ');
  push('name', native.name);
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
