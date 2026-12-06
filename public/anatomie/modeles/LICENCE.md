# Licences des modèles 3D de l'atlas

Ce dossier mélange deux origines. La licence ci-dessous ne s'applique **qu'aux
fichiers listés** ; les autres `.glb` sont des enveloppes produites pour le
projet Sen Lab Visa.

| Fichier     | Origine                                   | Licence      |
|-------------|-------------------------------------------|--------------|
| `coeur.glb` | Z-Anatomy, dérivé de BodyParts3D          | CC BY-SA 4.0 |

## coeur.glb

**Modèle 3D dérivé de Z-Anatomy, lui-même dérivé de BodyParts3D, distribué
sous licence [Creative Commons Attribution - Partage dans les mêmes conditions
4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/deed.fr).**

### Attributions exigées par les auteurs

- **« Z-Anatomy - The libre 3D atlas of anatomy - CC-BY-SA 4.0 »**
  Gauthier Kervyn (design, 3D, anatomie), Marcin Zielinski (module Blender).
  Source : <https://github.com/Z-Anatomy/Models-of-human-anatomy>
  (fichier `Z-Anatomy.zip` → `Startup.blend`, téléchargé le 6 décembre 2026).
- **« BodyParts3D - The Database Center for Life Science - CC-BY-SA 2.1 Japan »**
  Kousaku Okubo (modèle original).
  Source : <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/download.html>

### Modifications apportées par Sen Lab Visa

Script reproductible : `scripts/anatomie/export_coeur.py` (Blender 5.2,
`blender --background --disable-autoexec Startup.blend --python export_coeur.py -- coeur.glb points.json`).

1. Extraction des seuls objets du cœur et des gros vaisseaux (oreillettes,
   ventricules, muscles papillaires, valves, aorte et ses trois branches,
   tronc et artères pulmonaires, veines caves, veines pulmonaires, artères
   coronaires, veines du cœur).
2. Conversion des vaisseaux (courbes) en maillages, application des
   modificateurs de subdivision.
3. Regroupement en 16 maillages nommés en français (`oreillette-droite`,
   `ventricule-gauche`, `valve-mitrale`, `aorte`, `artere-pulmonaire`…).
4. Recadrage par six plans autour du cœur (les vaisseaux sont coupés à
   quelques centimètres de leur origine).
5. Nouvelles couleurs (convention des manuels : sang riche en dioxygène en
   rouge, sang pauvre en dioxygène en bleu), suppression des autres matériaux.
6. Export glTF binaire compressé Draco.

### Partage dans les mêmes conditions

Toute œuvre dérivée de `coeur.glb` doit être distribuée sous la même licence
CC BY-SA 4.0, avec les attributions ci-dessus. Cette obligation porte sur le
modèle, pas sur le code de l'application qui l'affiche.

### Avertissement pour les prochains organes

Le fichier Z-Anatomy contient quelques modèles sous licence **non
commerciale** (« Kidney - by Lissie Cowley - CC-BY-NC 4.0 », « Anatomy of the
Inner Ear - CC-BY-NC-SA 4.0 »). Vérifier l'origine de chaque objet avant de
l'exporter : un rein tiré de ce fichier ne serait pas CC BY-SA.
