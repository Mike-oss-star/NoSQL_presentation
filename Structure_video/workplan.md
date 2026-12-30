# Demonstration pour ma video :  NoSQL 

## Mettre en place un banc d'essai comparatif sous Redis (ou Redis Stack / Valkey) : 

### 0. Préparation

Depuis PowerShell, dans le dossier qui contient [compose.yaml](compose.yaml), démarrer Redis 8 (HyperLogLog et filtre de Bloom inclus), puis entrer dans le conteneur :

```powershell
docker compose up -d --wait
docker compose exec redis bash
```

Toutes les commandes suivantes se tapent **dans le conteneur**.

Générer un seul fichier d'identifiants, utilisé pour les trois structures, afin que la comparaison soit équitable :

```bash
cd /tmp
N=1000000      # ou 5000000

# N identifiants aléatoires de 64 bits (16 caractères hexadécimaux)
od -An -v -tx8 -w8 /dev/urandom | head -n $N | tr -d ' ' > ids.txt

# 1 million d'identifiants jamais insérés (le préfixe garantit leur absence)
od -An -v -tx8 -w8 /dev/urandom | head -n 1000000 | sed 's/ */absent:/' > absents.txt

head -n 3 ids.txt absents.txt
redis-cli DEL set:ids hll:ids bf:ids
```

### 1. SET ordinaire

Insérer 1 à 5 millions d'identifiants aléatoires dans un SET Redis ordinaire et relever la consommation mémoire (MEMORY USAGE).

```bash
sed 's/^/SADD set:ids /' ids.txt | redis-cli --pipe

redis-cli SCARD set:ids           # nombre exact d'éléments
redis-cli MEMORY USAGE set:ids    # mémoire en octets
```

### 2. HyperLogLog

Réaliser la même opération avec un PFADD (HyperLogLog), mesurer la mémoire occupée (constante à ~12 Ko) et calculer le pourcentage d'erreur sur l'estimation finale (PFCOUNT). 

```bash
sed 's/^/PFADD hll:ids /' ids.txt | redis-cli --pipe

redis-cli PFCOUNT hll:ids         # estimation
redis-cli STRLEN hll:ids          # taille de la structure : 12304 octets
redis-cli MEMORY USAGE hll:ids    # avec le surcoût de l'allocation Redis

# Pourcentage d'erreur
REEL=$(redis-cli SCARD set:ids)
ESTIME=$(redis-cli PFCOUNT hll:ids)
awk -v r=$REEL -v e=$ESTIME 'BEGIN { d = e - r; if (d < 0) d = -d
  printf "Réel : %d | Estimé : %d | Erreur : %.3f %%\n", r, e, 100 * d / r }'
```

L'erreur type théorique est de 0,81 % (1,04 / √16384). C'est un écart type, pas un maximum : une erreur de 2 % sur un tirage reste possible.

### 3. Filtre de Bloom

Tester un filtre de Bloom (BF.ADD / BF.EXISTS) en injectant des éléments non présents pour mesurer empiriquement le taux de faux positifs réel face à la théorie.

```bash
# Filtre dimensionné pour N éléments et 1 % de faux positifs
redis-cli BF.RESERVE bf:ids 0.01 $N NONSCALING
sed 's/^/BF.ADD bf:ids /' ids.txt | redis-cli --pipe

redis-cli MEMORY USAGE bf:ids
redis-cli BF.INFO bf:ids

# Test unitaire
redis-cli BF.EXISTS bf:ids $(head -n 1 ids.txt)    # 1 : probablement présent
redis-cli BF.EXISTS bf:ids absent:test             # 0 en général : certainement absent

# Faux négatifs : toujours 0
xargs -n 1000 redis-cli BF.MEXISTS bf:ids < ids.txt | grep -c '^0'

# Faux positifs sur 1 million d'absents (BF.MEXISTS = BF.EXISTS par lots)
FP=$(xargs -n 1000 redis-cli BF.MEXISTS bf:ids < absents.txt | grep -c '^1')

# Mesure face à la théorie : p = (1 - e^(-kn/m))^k
BITS=$(( $(redis-cli BF.INFO bf:ids SIZE) * 8 ))
awk -v fp=$FP -v n=$N -v m=$BITS 'BEGIN { k = 7
  printf "Mesuré : %.3f %% | Théorique : %.3f %%\n", 100 * fp / 1000000, 100 * (1 - exp(-k * n / m)) ^ k }'
```

- `NONSCALING` est nécessaire pour comparer à la théorie : sans cette option, Redis vise en interne un taux deux fois plus faible (environ 0,5 % mesuré).
- `k = 7` est le nombre de fonctions de hachage pour un taux de 1 % : log2(1 / 0,01) arrondi au supérieur.
- `BF.INFO` affiche un peu moins de N éléments insérés : un élément pris pour un doublon (faux positif) n'est pas compté.

### 4. Tableau final

```bash
for CLE in set:ids hll:ids bf:ids; do
  redis-cli MEMORY USAGE $CLE | awk -v c=$CLE '{ printf "%-8s %12d octets  %10.2f Mo\n", c, $1, $1 / 1e6 }'
done
```

Résultats obtenus lors d'un essai avec Redis 8.10.2 (les taux varient légèrement à chaque tirage) :

| Structure | Mémoire, 1 M | Mémoire, 5 M | Précision, 1 M | Précision, 5 M |
|---|---|---|---|---|
| SET | 42,4 Mo | 270,7 Mo | exacte | exacte |
| HyperLogLog | 14,4 Ko (dont 12,3 Ko de données) | 14,4 Ko (dont 12,3 Ko de données) | 0,061 % d'erreur | 1,956 % d'erreur |
| Bloom (1 %) | 1,2 Mo | 6,0 Mo | 1,020 % de faux positifs | 0,993 % de faux positifs |

À retenir : le SET est exact mais coûteux, HyperLogLog ne sait que compter, le filtre de Bloom ne sait que tester la présence.

### 5. Même essai avec 5 000 000 d'identifiants

Les clés et le fichier portent le suffixe `5m` : les résultats de l'essai à 1 million restent disponibles pour la comparaison.

#### 5.0 Préparation

```bash
cd /tmp
N5=5000000

# 5 millions d'identifiants aléatoires de 64 bits
od -An -v -tx8 -w8 /dev/urandom | head -n $N5 | tr -d ' ' > ids5m.txt

# 1 million d'identifiants jamais insérés
od -An -v -tx8 -w8 /dev/urandom | head -n 1000000 | sed 's/ */absent:/' > absents.txt

wc -l ids5m.txt absents.txt
redis-cli DEL set:ids5m hll:ids5m bf:ids5m
```

#### 5.1 SET ordinaire

```bash
sed 's/^/SADD set:ids5m /' ids5m.txt | redis-cli --pipe

redis-cli SCARD set:ids5m           # nombre exact d'éléments
redis-cli MEMORY USAGE set:ids5m    # mémoire en octets
```

#### 5.2 HyperLogLog

```bash
sed 's/^/PFADD hll:ids5m /' ids5m.txt | redis-cli --pipe

redis-cli PFCOUNT hll:ids5m         # estimation
redis-cli STRLEN hll:ids5m          # toujours 12304 octets
redis-cli MEMORY USAGE hll:ids5m    # avec le surcoût de l'allocation Redis

# Pourcentage d'erreur
REEL5=$(redis-cli SCARD set:ids5m)
ESTIME5=$(redis-cli PFCOUNT hll:ids5m)
awk -v r=$REEL5 -v e=$ESTIME5 'BEGIN { d = e - r; if (d < 0) d = -d
  printf "Réel : %d | Estimé : %d | Erreur : %.3f %%\n", r, e, 100 * d / r }'
```

#### 5.3 Filtre de Bloom

```bash
# Filtre dimensionné pour 5 millions d'éléments et 1 % de faux positifs
redis-cli BF.RESERVE bf:ids5m 0.01 $N5 NONSCALING
sed 's/^/BF.ADD bf:ids5m /' ids5m.txt | redis-cli --pipe

redis-cli MEMORY USAGE bf:ids5m
redis-cli BF.INFO bf:ids5m

# Test unitaire
redis-cli BF.EXISTS bf:ids5m $(head -n 1 ids5m.txt)    # 1 : probablement présent
redis-cli BF.EXISTS bf:ids5m absent:test               # 0 en général : certainement absent

# Faux négatifs : toujours 0
xargs -n 1000 redis-cli BF.MEXISTS bf:ids5m < ids5m.txt | grep -c '^0'

# Faux positifs sur 1 million d'absents
FP5=$(xargs -n 1000 redis-cli BF.MEXISTS bf:ids5m < absents.txt | grep -c '^1')

# Mesure face à la théorie : p = (1 - e^(-kn/m))^k
BITS5=$(( $(redis-cli BF.INFO bf:ids5m SIZE) * 8 ))
awk -v fp=$FP5 -v n=$N5 -v m=$BITS5 'BEGIN { k = 7
  printf "Mesuré : %.3f %% | Théorique : %.3f %%\n", 100 * fp / 1000000, 100 * (1 - exp(-k * n / m)) ^ k }'
```

#### 5.4 Tableau comparatif 1 M / 5 M

Les lignes à 1 million supposent que les sections 0 à 3 ont été exécutées avec `N=1000000`.

```bash
for CLE in set:ids set:ids5m hll:ids hll:ids5m bf:ids bf:ids5m; do
  redis-cli MEMORY USAGE $CLE | awk -v c=$CLE '{ printf "%-10s %12d octets  %10.2f Mo\n", c, $1, $1 / 1e6 }'
done
```

### 6. Nettoyage

Quitter le conteneur avec `exit`, puis depuis PowerShell :

```powershell
docker compose down
```
