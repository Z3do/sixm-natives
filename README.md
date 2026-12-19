# SixM Natives

Référence communautaire des **natives de GTA VI** : les fonctions internes que les scripts du jeu appellent (faire apparaître un véhicule, régler l'heure, téléporter le joueur…), sur le modèle de la [référence des natives de FiveM](https://docs.fivem.net/natives/).

- **Le site** : la page GitHub Pages de ce dépôt (`index.html`), qui affiche `natives.json`.
- **Les données** : [`natives.json`](natives.json), à lire directement depuis un outil : les natives nommées et documentées.
- **Le catalogue** : [`catalogue.json`](catalogue.json), toutes les natives repérées dans le jeu (environ 6 800), nommées ou non, avec leur identifiant, leur adresse, leurs nombres de cases d'argument et de retour, et combien de fois les scripts du jeu les appellent. Sur le site : case « natives sans nom ».

Version couverte : **1.0.2.1** de `game_scarlett_master.exe` (Xbox Series).

Projet communautaire, sans lien avec Rockstar Games ni Take-Two Interactive. Aucun fichier du jeu n'est publié ici.

## Le format de `natives.json`

```json
{
  "format": 1,
  "game": { "exe": "game_scarlett_master.exe", "version": "1.0.2.1", "blake3_prefix": "b99f876b74d4a77f", "image_base": "0x140000000" },
  "natives": [
    {
      "name": "SET_CLOCK_TIME",
      "namespace": "CLOCK",
      "addresses": { "1.0.2.1": "0x14xxxxxxx" },
      "byte_signature": "48 89 5C 24 ?? 57 48 83 EC 20",
      "params": [ { "name": "hour", "type": "int" } ],
      "returns": [ "void" ],
      "description": "…",
      "lua_example": "CLOCK.SET_CLOCK_TIME(12, 0, 0)",
      "confidence": "tested",
      "name_source": "gta5",
      "evidence": "…",
      "date": "2026-12-08"
    }
  ]
}
```

| Champ | Contenu |
|---|---|
| `name` | Nom de la native, `^[A-Z0-9_]+$`. Comme sur FiveM, un nom qui commence par `_` n'est pas prouvé, et une native sans nom connu s'écrit `_0x` suivi de son identifiant. |
| `namespace` | Catégorie (`CLOCK`, `PLAYER`, `ENTITY`, `VEHICLE`…). |
| `addresses` | Adresse de la native par version du jeu (image chargée à `0x140000000`). |
| `byte_signature` | Premiers octets de la fonction, `??` pour les octets qui changent : de quoi retrouver la native après une mise à jour du jeu. |
| `params` | Paramètres, dans l'ordre : `name` et `type` ; `null` s'ils ne sont pas encore typés (la forme de l'appel est alors dans `description`). |
| `returns` | Types rendus, dans l'ordre ; `["void"]` si rien ; `null` s'ils ne sont pas encore typés. |
| `description` | Ce que fait la native. |
| `lua_example` | Un appel d'exemple. |
| `confidence` | `tested` (appelée par nous en jeu et vue marcher), `observed` (vue à l'œuvre quand le jeu l'appelle lui-même), `read` (lue dans le code), `assumed` (supposée). |
| `name_source` | `hash` (nom prouvé par hachage, voir plus bas), `community` (même native que dans RDR2 ou GTA V, mais nom donné par la communauté), `gta5` (même nom et même rôle que dans GTA V), `own` (nom choisi ici), `openrage` (nom donné par OpenRAGE), `ident` (pas de nom connu). |
| `evidence` | Ce qui établit le comportement. |
| `date` | Dernière mise à jour de l'entrée, `AAAA-MM-JJ`. |
| `ident` | Identifiant de 64 bits que la native contient (elle l'écrit dans `args[0]` quand on l'appelle avec `argc` négatif). Facultatif. C'est aussi la clé qu'utilisent des outils comme ViceHook. |

## Le format de `catalogue.json`

Une entrée par native repérée :

```json
{ "ident": "0x35ac71f2b30d834b", "address": "0x144467430", "args": 1, "rets": 2, "calls": 123713, "scripts": 605, "name": null }
```

| Champ | Contenu |
|---|---|
| `ident` | Identifiant de 64 bits, ou `null` pour les quelques natives d'une autre forme. |
| `address` | Adresse dans la version 1.0.2.1. |
| `args`, `rets` | Cases d'argument et de retour (une case = 8 octets ; un handle ou une position en prennent deux), lues dans les scripts du jeu ; `null` si aucun script ne l'appelle. |
| `calls`, `scripts` | Nombre d'appels dans les scripts du jeu, et nombre de scripts qui l'appellent. |
| `name` | Le nom s'il est connu (il est alors aussi dans `natives.json`), sinon `null`. Le site affiche alors un nom provisoire : `_0x` suivi de l'identifiant. |

Types : `int`, `int64`, `float`, `bool`, `string`, `hash`, `handle` (128 bits), `vector3`, et `void` pour un retour.

## Sources

- **Relevés et tests en jeu** : le testeur Lua et le journal des natives de RVI (appels observés, puis appels directs).
- **Équipe SixM** : natives testées en jeu par leur module (serveur RP), reçues le 08/12/2026.
- **viper** ([github.com/viper-community/viper](https://github.com/viper-community/viper)) : adresses pour le même exécutable 1.0.2.1, citées dans la preuve de chaque native concernée.
- **Kerosene** (menu pour GTA VI, licence MIT) : sa table nom → identifiant.
- **OpenRAGE** (explorateur de fichiers RAGE, licence GPL-3.0) : sa table de natives GTA VI nommées d'après leur code, et son désassembleur de scripts, qui a donné les valeurs passées par le jeu (SET_ENTITY_COORDS, SET_WEATHER_TYPE_OVERTIME).
- **scripthook-vi** ([github.com/modpapi/scripthook-vi](https://github.com/modpapi/scripthook-vi), base NativeDB sous licence CC BY 4.0) : noms tirés de l'ordre des fonctions internes du jeu, qui ont corrigé ou contesté plusieurs de nos noms (citées dans la preuve de chaque native concernée). Les divergences ont été relevées par un coéquipier de SixM.
- **Riptide** ([github.com/Dev-gu/Riptide](https://github.com/Dev-gu/Riptide), dérivé de Kerosene, licence MIT) : ses appels réels ont révélé des types et deux noms faux dans nos fiches ; chaque écart a été vérifié dans le code du jeu avant correction.
- **La chaîne de hachages** : l'identifiant d'une native de GTA VI vaut `NOT(rotl64(h, 32))`, où `h` est le hachage de la même native dans RDR2 ou GTA V. Relation relevée par **vi-natives** ([github.com/ragetools/vi-natives](https://github.com/ragetools/vi-natives)) et recalculée ici sur les 6829 identifiants de l'exécutable, avec des contrôles à 0 : 2296 natives sont liées. Les noms et hachages de référence viennent des bases d'**alloc8or** ([gta5-nativedb-data](https://github.com/alloc8or/gta5-nativedb-data), [rdr3-nativedb-data](https://github.com/alloc8or/rdr3-nativedb-data)). Pour 200 natives, le hachage est celui de la version 372 de GTA V, que seule donne la table de correspondance de **FiveM** ([citizenfx/fivem](https://github.com/citizenfx/fivem)) : RDR2, puis GTA VI, l'ont repris. Un nom est **prouvé** quand `joaat(nom)` vaut aussi le hachage des versions PS3/360 : c'est le cas de 1216 natives, toutes ici. Ce lien prouve le nom, pas la signature : les paramètres viennent toujours du code et des scripts.
- **Le catalogue** : natives repérées par leur forme dans l'exécutable ; nombres de cases et d'appels relevés dans les scripts du jeu.

Le niveau de confiance de chaque native dit ce qui a été vérifié, et sa preuve dit par qui.

## L'utiliser dans un outil

L'exécutable du jeu ne contient pas le nom des natives : une native se désigne par son adresse (ou par sa signature d'octets, pour la retrouver dans une autre version). Pour l'appeler par son nom, il suffit de faire correspondre `name` à `addresses["1.0.2.1"]`.

### Comment le jeu appelle une native (1.0.2.1)

L'interpréteur de scripts appelle la native avec un seul argument (`rcx`, convention Windows x64) : l'adresse de ce contexte.

| Décalage | Taille | Rôle |
|---|---|---|
| `+0x00` | 8 | `args` : pointeur vers la première case d'argument |
| `+0x08` | 8 | `results` : pointeur où la native écrit ses retours (nul s'il n'y en a pas) |
| `+0x10` | 4 | `argc` : nombre de cases d'argument (signé) |
| `+0x14` | 4 | `retc` : nombre de cases de retour |

- La native prend elle-même le verrou global des natives et le rend : l'appelant n'a rien à prendre.
- Avec `argc` négatif, une native écrit son identifiant de 64 bits dans `args[0]` puis exécute quand même son corps : ne jamais l'appeler ainsi.
- Une case vaut 8 octets :

| Type | Cases | Rangement |
|---|---|---|
| `int`, `int64` | 1 | entier signé, étendu à 64 bits |
| `float` | 1 | `f32` dans les 4 octets de poids faible |
| `bool` | 1 | 0 ou 1 |
| `hash` | 1 | 32 bits (joaat du texte en minuscules) |
| `string` | 1 | pointeur vers le texte |
| `handle` | 2 | 128 bits, poids faible d'abord |
| `vector3` | 2 | x et y (`f32`) dans la 1re case, z dans la 2e |

## Publier la page

Dans les réglages du dépôt : **Settings → Pages → Build and deployment → Deploy from a branch**, branche principale, dossier **/ (root)**. Le site lit `natives.json` à côté de `index.html` : il n'y a rien à construire.
