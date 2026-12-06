# Présentation interactive : structures de données probabilistes

Toute la soutenance (30 min, les 22 diapos du PowerPoint et leurs notes) se fait depuis cette page : diapositives reveal.js, simulateurs, votes, et **zones de code qui s'exécutent vraiment** (Python dans le navigateur, commandes Redis sur le conteneur).

Page React construite comme le projet `learning` : Vite, Tailwind CSS v4 avec le plugin typography, police Fira Sans, et un contenu écrit en **MDX**.

## Lancer

Redis Stack doit tourner (pour les consoles Redis et la mesure en direct) :

```bash
docker run -d --name redis-proba -p 6390:6379 redis/redis-stack-server
```

Puis :

```bash
npm install
npm run dev        # http://localhost:3000
```

Le jour J, de préférence : `npm run build` puis `npm run preview` (http://localhost:3000). Les commandes Redis passent par le serveur Vite (`server/redisApi.ts`) : un simple `dist/` ouvert sans serveur n'exécute que le Python. Autre adresse Redis : variable `REDIS_URL`.

Python tourne avec Pyodide, copié dans `public/pyodide` à l'installation : aucune connexion Internet n'est nécessaire.

## Présenter

Cliquez sur la diapo, puis :

| Touche | Effet |
| --- | --- |
| Espace, → | étape suivante (fragment ou diapo) |
| ← | retour |
| F | plein écran |
| S | vue présentateur : notes, minuteur, diapo suivante |
| Échap | vue d'ensemble |

Le bouton « Notes sous la diapo » affiche les notes du présentateur sous la diapo, sans seconde fenêtre. Dans une diapo, simulateurs, votes et zones de code gardent les proportions de la page (texte de 16 px) et sont agrandis d'un seul facteur, jusqu'à ×2,2 ; ce facteur baisse automatiquement si la diapo déborde ou si une ligne de code serait coupée. Une zone de code seule sur sa diapo affiche le code à gauche et la sortie à droite. Si cela ne suffit pas, toute la diapo est réduite ; pour l'éviter, raccourcissez-la dans le MDX.

## Écrire les diapos

Tout est dans `src/content/demo.mdx`, entre `:::::deck` et `:::::`. La syntaxe est celle de learning :

```mdx
# Les quatre structures          ← nouvelle partie (diapo de section)

## Bloom Filter                  ← nouvelle diapo et son titre

Texte toujours visible.

. . .

Apparaît au clic suivant.

:::incremental
- un point par clic
- puis un autre
:::

::::columns
:::column
Colonne gauche
:::
:::column
Colonne droite
:::
::::

:::notes
[2:00 → 3:00 · 1 min] Ce que je dis à l'oral.
:::
```

Pour des colonnes de largeurs différentes (par exemple un simulateur à côté d'un texte court) : `::::columns{ratio="3:2"}`.

`---` crée une diapo sans titre. `<Deck.Standout>` crée une diapo de transition sur fond sombre.

### Zones de code exécutables

````mdx
<Python title="Bloom en Python">

```python
print("Ctrl+Entrée pour exécuter")
```

</Python>

<RedisConsole title="Le même filtre dans RedisBloom">

```redis
BF.RESERVE bf:ip 0.01 1000000
BF.ADD bf:ip 10.0.0.1
BF.EXISTS bf:ip 10.0.0.1
```

</RedisConsole>
````

Laissez une ligne vide autour du bloc de code. Le code reste modifiable pendant la présentation ; « Code d'origine » le rétablit. La console Redis a aussi une invite `redis>` pour taper une commande à la main.

### Autres éléments interactifs

- `<Vote id="debut" choices={{ A: '…', B: '…' }} />` : comptage à main levée ; `compare="debut"` affiche un vote précédent.
- `<LiveBench />` : lance SET, HyperLogLog et Bloom sur Redis à l'instant (10 k à 1 M identifiants) et affiche la mémoire mesurée.

## Où modifier quoi

| Je veux changer…                         | Fichier                                   |
| ---------------------------------------- | ----------------------------------------- |
| les diapos, leurs notes, le texte          | `src/content/demo.mdx`                    |
| le lecteur de diapos (touches, notes, ajustement) | `src/components/Deck.tsx`, `deck.css` |
| les zones Python et Redis                | `src/components/code.tsx`, `server/redisApi.ts` |
| un simulateur (Bloom, Cuckoo, HLL, CMS)  | `src/demos/*.tsx`                         |
| les graphiques et le tableau des mesures | `src/demos/Measures.tsx`                  |
| les exercices (choix multiple, sondage, association) | `src/components/exercises.tsx` |
| les encadrés Définition, Remarque…       | `src/components/Environment.tsx`          |
| la barre du haut, la table des matières  | `src/components/Layout.tsx`, `Page.tsx`   |
| les couleurs des structures, la police   | `src/style.css`                           |

## Écrire dans le MDX

Le MDX est du Markdown dans lequel on peut placer des composants.

Encadrés, comme dans learning :

```mdx
:::remark[Un titre facultatif]
Le texte de la remarque.
:::
```

Types disponibles : `definition`, `example`, `remark`, `exercise`, `question`, `info`, `measure`.

Exercices :

```mdx
<Sequence>
  <MultipleChoice choices={{ A: 'Certaine', B: 'Probable' }} answer="A" explanation="Un bit vaut 0.">
    Le filtre répond « absent ». Que vaut cette réponse ?
  </MultipleChoice>
  <Poll id="vote" choices={{ A: 'Oui', B: 'Non' }}>Votre avis ?</Poll>
</Sequence>
```

Simulateurs et leurs réglages : `<BloomFilter m={32} k={3} />`, `<HyperLogLog b={6} />`, `<CountMinSketch d={4} w={12} stream="..." />`.

Valeurs mesurées dans le texte : `{bytes(last.hll)}`, `{nf(last.n)}` (importées en haut du fichier).

## Mettre à jour les mesures

Les chiffres viennent de `../demo/results/` (banc d'essai Redis). Après avoir relancé `python benchmark.py` :

```bash
npm run data
```

La page se met à jour seule : aucune valeur mesurée n'est écrite à la main.
