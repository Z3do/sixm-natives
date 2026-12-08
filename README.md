# SixM Natives

Référence communautaire des **natives de GTA VI** : les fonctions internes que les scripts du jeu appellent (faire apparaître un véhicule, régler l'heure, téléporter le joueur…), sur le modèle de la [référence des natives de FiveM](https://docs.fivem.net/natives/).

- **Le site** : la page GitHub Pages de ce dépôt (`index.html`), qui affiche `natives.json`.
- **Les données** : [`natives.json`](natives.json), à lire directement depuis un outil.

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
| `name` | Nom de la native, `^[A-Z0-9_]+$`. |
| `namespace` | Catégorie (`CLOCK`, `PLAYER`, `ENTITY`, `VEHICLE`…). |
| `addresses` | Adresse de la native par version du jeu (image chargée à `0x140000000`). |
| `byte_signature` | Premiers octets de la fonction, `??` pour les octets qui changent : de quoi retrouver la native après une mise à jour du jeu. |
| `params` | Paramètres, dans l'ordre : `name` et `type`. |
| `returns` | Types rendus, dans l'ordre ; `["void"]` si rien. |
| `description` | Ce que fait la native. |
| `lua_example` | Un appel d'exemple. |
| `confidence` | `tested` (appelée par nous en jeu et vue marcher), `observed` (vue à l'œuvre quand le jeu l'appelle lui-même), `read` (lue dans le code), `assumed` (supposée). |
| `name_source` | `gta5` (même nom et même rôle que dans GTA V), `own` (nom choisi ici). |
| `evidence` | Ce qui établit le comportement. |
| `date` | Dernière mise à jour de l'entrée, `AAAA-MM-JJ`. |

Types : `int`, `int64`, `float`, `bool`, `string`, `hash`, `handle` (128 bits), `vector3`, et `void` pour un retour.

## L'utiliser dans un outil

L'exécutable du jeu ne contient pas le nom des natives : une native se désigne par son adresse. Pour l'appeler par son nom, il suffit de faire correspondre `name` à `addresses["1.0.2.1"]`, puis de passer les arguments dans l'ordre de `params`.

## Publier la page

Dans les réglages du dépôt : **Settings → Pages → Build and deployment → Deploy from a branch**, branche principale, dossier **/ (root)**. Le site lit `natives.json` à côté de `index.html` : il n'y a rien à construire.
