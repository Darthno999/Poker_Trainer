# CLAUDE.md — mémoire du projet « Poker Transcendence »

Fichier lu automatiquement par Claude Code à chaque session. Il résume ce qu'il
faut savoir pour travailler sur le dépôt sans tout relire. **À tenir à jour**
quand l'architecture, les conventions ou l'état du projet changent.

## Le projet

Poker Transcendence est un jeu de poker Texas Hold'em No-Limit en 3D dans le navigateur : un saloon, une
table, un croupier cowboy, et des adversaires IA qui jouent la stratégie d'un
**solveur MCCFR écrit en C++** (dépôt voisin `../CFR`, anciennement `../Cfr_Algo`). Avec un back-end
(comptes, parties enregistrées coup par coup, statistiques, succès, classement)
et un **tableau des ranges** éducatif. Le projet est la base de travail 42
**ft_transcendence** (plan des modules et état : `ressource/ROADMAP.md`).

- Le travail DevOps a été réalisé sur `adecauch`, puis le nettoyage a été
  fusionné depuis `adecauch2` dans `main`.
- Langue : l'utilisateur parle **français** ; l'interface est en français ;
  le code et ses commentaires sont en anglais ; la doc de fonctionnement
  (`server/README.md`, `server/STATS.md`) est en français, pour être relue et
  défendue en soutenance. Le README du rendu 42 devra être **en anglais**.
- L'écran de l'utilisateur est abîmé : toute UI (et surtout le debug) doit être
  **très grande et très contrastée**.
- Le déploiement complet avec Podman Compose (services `server`, `nginx`) et HTTPS de développement est en place.

## Façon de travailler (demandes de l'utilisateur)

- **Code bien séparé et propre : un fichier par rôle, chaque service remplit
  son rôle** (ex. `schemas.js` = forme des requêtes, `service.js` = base de
  données, `routes.js` = HTTP seulement ; un fichier par onglet d'écran).
  Logique pure et partagée dans `src/back/`, jamais dupliquée entre front et serveur.
- **Documenter** chaque fonctionnalité dans les `.md` (le pourquoi, pas seulement le quoi).
- **Une page de manuel par section** : un `MAN.md` dans chaque dossier (NOM, SYNOPSIS,
  DESCRIPTION, FICHIERS, chaque FONCTION avec entrée → sortie et rôle, POURQUOI / PIÈGES,
  VOIR AUSSI). Les tenir à jour avec le code. `npm run docs:man` les rassemble dans
  `docs/man/index.html` (page générée, ne pas l'éditer) ; un nouveau `MAN.md` doit être
  ajouté à `scripts/docs/pages.js`, sinon la génération échoue.
- Ne **jamais commiter / pousser** sans demande explicite.
- Pour valider des visuels, l'utilisateur aime une page de captures publiée sur
  claude.ai (Artifact) ; captures faites en Chrome headless (voir plus bas).
- Il interrompt parfois pour recadrer : suivre la nouvelle consigne (ex. le quiz
  des ranges a été **retiré**, à garder pour un futur projet à part).

## Stack et commandes

- `make` / `make up` : certificats, build des images server/nginx, puis
  recréation des conteneurs. `make fclean` nettoie conteneurs, images locales
  des services et dist en conservant la base ; `make re` nettoie puis relance.
  `make fclean-db` efface aussi le volume PostgreSQL (tous les comptes et données).

- **Front** : vanilla JS (modules ES) + Three.js 0.169 + Vite. Le moteur de jeu
  et l'IA tournent **encore dans le navigateur**.
- **Back-end** (`server/`) : Node + Fastify 5 + Prisma 6 + PostgreSQL 17 (Podman).
  Doc : `server/README.md` (comptes, sessions, ranges enregistrées) et
  `server/STATS.md` (parties, rejeu anti-triche, stats, succès, classement,
  range jouée, infosets / comparaison au solveur).

```bash
npm run dev          # jeu (:3000, vite.config open: true) ET serveur (:3100) ensemble, logs préfixés [jeu] / [serveur]
npm run dev:front    # le jeu seul (Vite) ; /api/* est redirigé vers :3100
npm run debug_ia     # = vite --mode aidebug : cartes des IA visibles + gros panneau de debug
npm run build
npm run test:ai      # node --test tests/*.test.mjs (logique pure) — 64 tests
npm run docs:man     # tous les MAN.md → docs/man/index.html (manuel navigable)
npm run ai:sync      # copie buckets/seuils de ../CFR/data (ou $MCCFR_DIR) + compacte le strategy*.txt le plus récent → server/data/strategy.bin (privé)
                     # pendant un entraînement, strategy.txt est réécrit : MCCFR_STRATEGY=data/backup_50M_97272ca04d/strategy.txt (stratégie finie)
npm run ai:analysis  # stratégie d'ANALYSE (serveur seul) → server/data/analysis.bin : la référence de « Face au solveur » ; mêmes buckets que le jeu exigés

podman compose up -d db                              # PostgreSQL (127.0.0.1:5432), identifiants dans .env
npm run server                                       # le serveur seul, http://127.0.0.1:3100 (node --watch)
npm run test:server                                  # routes contre la vraie base (db lancée) — 41 tests
npm --prefix server run db:migrate -- --name xxx     # après un changement de schema.prisma
npm --prefix server run db:deploy                    # applique les migrations (base neuve)
npm --prefix server run db:rebuild-infosets          # reconstruit PlayerInfoset depuis l'historique
```

- Secrets dans **`.env` à la racine** (ignoré par git, modèle `.env.example`),
  lus par Podman Compose et par le serveur (`node --env-file=../.env`).
  `PASSWORD_PEPPER` : le changer invalide tous les mots de passe.
- Prisma **6**, pas 7 : Prisma 7 refuse Node 23 (celui de la machine).
- Sur macOS, Podman Machine doit être démarré ; sur Fedora, Podman fonctionne nativement.
- `window.__poker` (dev uniquement) expose toon, opponents, engine,
  cameraController, tableCards, tableChips, tableController (dont `.bot`),
  table, dealer, tableInput, startCards.
- Le port **3001** est pris par une autre appli. Serveur de test :
  `npx vite --port 3050 --strictPort --no-open` (`--open false` ouvrirait `/false` ; sinon Vite ouvre un onglet
  chez l'utilisateur) + `cd server && node --env-file=../.env src/index.js`.
- Vérifications visuelles : Chrome headless via `puppeteer-core` (installé
  dans le scratchpad de session, pas dans le projet), `executablePath` et
  options selon la machine (tableau « Installation selon la machine »). Comptes de test en `…@test.invalid`, à supprimer
  après (`delete from "User" where email like '%@test.invalid'`) ; le compte
  réel de l'utilisateur (`luckyluku`) ne doit pas être touché.

## Architecture

Règle : **`src/front/` et `server/` peuvent importer `src/back/`, jamais
l'inverse.** Détails : `src/back/README.md`, `src/front/README.md`, `server/README.md`.
**Guide en français de chaque partie** (rôle de chaque fichier, fonctions
principales, trajet d'une main, où ajouter quoi) : `ressource/CODE.md` — à tenir
à jour quand un fichier est ajouté, déplacé ou découpé.

```
src/back/      LOGIQUE PURE (pas de DOM, pas de Three.js, pas de timers), partagée
  poker/       PokerGame (la table : tapis, bouton, blinds, donne, tours, abattage ;
               émet des événements, demande les décisions aux `agent`s ; options `deck`, `endWhen`),
               viewpoint (la table tournée vers un joueur : tables en ligne),
               betting, showdown, handEvaluator, cards, ranges (grille 13×13, notation,
               stats, cleanRange)
  ai/          PokerBot (siège IA), preflopRanges (vraies ranges de l'IA), mccfr/
               (infosetKey, historyTranslator, cardAbstraction, handStrength,
               bettingTree (tailles du solveur), StrategyTable, infoset = LA chaîne
               décision → clé, historyWords)
  stats/       handLog (journal envoyé par le navigateur), replay (rejeu vérifié),
               handRecord (enregistrement complet), achievements, rangeAnalysis,
               playerInfosets, savedHand
  theory/      equityMatrix, huRanges, preflopModel (modèle préflop explicable, « Mon historique »)
  auth/        rules (règles de compte + messages FR, front et serveur)
src/front/     AFFICHAGE
  main.js      démarrage et câblage (accueil → connexion → salle ; enregistreur ; ranges)
   game/        TableController (RemoteGame en mode normal, PokerGame en debug),
               GameRecorder (parties locales/debug uniquement)
  net/         request (fetch, erreurs FR), authApi, gamesApi, rangesApi, aiApi, friendsApi, lobbyApi, socialLive (SSE amis), RemoteGame, statsLive (SSE)
  scene/       room/, dealer/, opponents/, cards/, chips/, start/, seatLayout.js
  ui/          WelcomeScreen, UserBadge, auth/ (AuthScreen), newGame/ (NewGameMenu), actionBar/ (ActionBar,
               RaisePanel), pause/ (PauseMenu, OptionsPanel), preferences, chipUnit ; un écran avec son CSS = un dossier + styles.js,
               stats/ (StatsMenu + tabs/ un fichier par onglet, dashboard/, pdf/), AchievementToast, AiDebugPanel, overlay/,
               ranges/ (tableau des ranges), friends/ (FriendsMenu + tabs/, « Mes amis »), online/ (« Table en ligne »), theme/saloon.css
  camera/      CameraController, CameraMoves ; input/ TableInput, CardPicker
  render/      Engine, Lighting, AssetLoader, ToonStyle ; config/ newGameOptions, rangePresets, preferences
server/
  prisma/      schema.prisma + migrations/ (versionnées)
  src/         app.js (Fastify, injectable pour les tests), index.js, config.js,
                auth/ (password, sessions, guard, schemas, routes), games/ (schemas,
                service, routes), stats/ (totals, infosets, solverReport,
                rebuildInfosets, dashboard, exportCsv, liveFeed, schemas, routes), ranges/ (schemas, service, routes),
                table/ (routes, session, registry, humanAgent, shared + channel : tables en ligne, PROTOCOL.md), friends/ (service, presence,
                schemas, routes), lobby/ (service, schemas, routes),
                ai/ (solverData : fichiers du solveur lus une fois ; preflop, schemas, routes : GET /api/ai/preflop)
  scripts/     rebuild-infosets.js
  tests/       helpers.mjs + auth, games, infosets, ranges, dashboard, table, ai, friends, shared
```

Contrat moteur → affichage : `PokerGame({ players, startingStack, blinds, onEvent, deck? })`,
`await game.playHand()`. Événements `handStart`, `blind`, `deal`, `street`,
`turn`, `action`, `roundEnd`, `win`, `showdown`, `handEnd` (liste complète en
tête de `PokerGame.js`). Chaque joueur a un `agent.decide(request)` ; la
`request` est exactement ce qu'attend `PokerBot.decide()`.

### Base de données (`server/prisma/schema.prisma`)

`User` 1─n `Session`, `Game` 1─n `Hand` 1─n `Action`, `UserAchievement`,
`PlayerInfoset`, `SavedRange`, `Friendship` (demande `PENDING` puis `ACCEPTED`, une ligne par paire),
`TableInvitation` (une par paire, 30 min, `tableId` = code de la table partagée) (tout en `onDelete: Cascade` depuis `User`) ; `User.lastSeenAt`.
6 migrations : `init_auth`, `games_hands_stats`, `player_infosets_saved_ranges`, `user_friend_tag`, `friends_invitations`, `invitation_table`.
**Code ami** : le pseudo n'est plus unique ; `User.tag` (4 chiffres tirés à l'inscription) et
`@@unique([username, tag])` → `Pseudo#1234` (`friendCode` / `parseFriendCode` dans `back/auth/rules.js`).

### Comptes (`server/README.md`)

- Mots de passe : **Argon2id** (+ poivre optionnel), jamais stockés ni loggés.
  Sessions : jeton aléatoire dans un cookie `sid` httpOnly / SameSite=Strict,
  seul son SHA-256 est en base ; déconnexion = ligne supprimée.
- Validation JSON Schema des requêtes **et** des réponses (le hash ne peut pas
  fuiter) ; 10 essais / minute / IP sur register et login ; même `401` pour
  « email inconnu » et « mauvais mot de passe ».
- `/api/auth/me` répond `200 { user: null }` si personne n'est connecté (un 4xx
  s'afficherait en rouge dans la console de Chrome).
- Front : accueil → `/me` → sinon `ui/auth/AuthScreen.js` (Connexion / Inscription /
  « Jouer sans compte ») ; `ui/UserBadge.js` en haut à droite (📖 Ranges,
  👥 Amis ● n en ligne, 📊 Mes stats, Déconnexion ; caché en partie ; le pseudo suivi de son `#tag`). Pas en mode `debug_ia`.
- **Amis et invitations** (`server/src/friends/`, `server/src/lobby/`, front `ui/friends/`,
  `ui/online/`) : demandes, amitiés, recherche par code ami, invitations à une table (amis en
  ligne seulement). **Présence** (`friends/presence.js`, en mémoire) : en ligne = la page connectée
  garde ouvert `GET /api/friends/live` (SSE, `net/socialLive.js`) ; en partie = une table serveur
  dans `TableRegistry` (`onChange`) ; sinon `lastSeenAt`. Le même flux pousse `friends` /
  `invitations` : badge, onglets et carte « Table en ligne · n » se mettent à jour sans recharger.
- **Tables partagées** (mode en ligne, `server/src/table/shared.js`, protocole `PROTOCOL.md`) :
  carte d'invitation → « Créer une table » (0 à 3 IA, tapis, blinds) → code de 6 lettres ; on
  rejoint par invitation (elle porte le code) ou en tapant le code ; salle d'attente
  (`ui/online/WaitingRoom.js`, messages `lobby`), l'hôte lance (2 joueurs min., 5 places).
  **Chaque joueur reçoit la table tournée vers lui** (`back/poker/viewpoint.js`) : siège 0 = lui,
  `isHuman` = lui, cartes des autres cachées → navigateur, `HandRecorder`, stats et solveur
  inchangés ; chaque main est enregistrée **pour chaque joueur** (sa ligne `Game`). Pas de pause,
  un départ = couché à chaque tour, fin quand un seul a des jetons (`endWhen: 'lastStanding'`).

### Parties enregistrées (module 6, `server/STATS.md`)

- Tables WebSocket : un compte ne peut occuper qu'une table vivante, même
  déconnecté temporairement (`TableRegistry.tableForUser`). Cela protège
  l'historique : `startGame` clôture les anciennes parties. Les reconnexions
  partagées vérifient la séquence du canal du joueur et refusent un siège quitté.
  Les échecs de démarrage ferment proprement la table et les parties créées.

- En mode normal, `front/net/RemoteGame.js` envoie uniquement les actions
  humaines par WebSocket ; `server/src/table/session.js` exécute `PokerGame` et
  `PokerBot` côté serveur. `HandRecorder` enregistre directement chaque main à
  `handEnd`, sans journal fourni par le navigateur.
- En mode local/debug, `front/game/GameRecorder.js` (via
  `tableController.recorder`, seulement si connecté) conserve le chemin HTTP
  historique : il envoie le **journal** (`back/stats/handLog.js`) à la fin de
  chaque main, et le serveur le **rejoue** avec `PokerGame` (`back/stats/replay.js`).
  Coup illégal, carte en double ou coup manquant → `422`; main renvoyée deux fois
  → `409`.
- Stockage : `Hand` (+ colonnes `hero…` pour des stats en SQL simple) et chaque
  `Action` (blindes comprises). L'historique ne montre pas les cartes non
  retournées des IA. Le mode distant mélange côté serveur ; le chemin
  local/debug conserve la limite historique du mélange côté navigateur.
- Stats (`server/src/stats/totals.js`, `COUNT(*) FILTER`), 12 succès
  (`back/stats/achievements.js`, partagé), classement (`RANK()`, public).
- UI : `ui/stats/StatsMenu.js` « Mon carnet » (fenêtre seule ; un fichier par onglet dans `ui/stats/tabs/`) (Statistiques, Tableau de bord, Historique
  partie → mains → coups, Succès, Face au solveur, Classement), `ui/AchievementToast.js`.

### Tableau de bord (module 4, `server/STATS.md` §7 quater)

- Onglet « Tableau de bord » de Mon carnet (`front/ui/stats/dashboard/` : `Dashboard`,
  `charts` (Chart.js), `filters`, `pdfExport` (jsPDF, chargé au clic), `styles`).
- `GET /api/stats/dashboard` (`server/src/stats/dashboard.js`) : tuiles, courbe
  cumulée (≤ 300 points), frise par jour / semaine (fuseau du navigateur `tz`),
  BB/100 par niveau d'IA, position, nombre d'IA, actions par tour. **Tout en BB**
  (`heroNet / bigBlind`). Un seul filtre SQL partagé : `filteredHands()`.
- Filtres : période (7 j / 30 j / 3 mois / tout / dates), niveau (`mixed` si
  plusieurs), nombre d'IA ; mêmes filtres pour `GET /api/stats/export.csv`
  (BOM UTF-8, formules neutralisées).
- Temps réel : SSE `GET /api/stats/live` (`stats/liveFeed.js`, `app.live`),
  `publish` après chaque main enregistrée ; le tableau recharge (600 ms de
  regroupement). En mémoire, un seul processus. `destroy()` ferme tout.

### Tableau des ranges (éducatif, `front/ui/ranges/`)

- Ouvert par l'événement `ranges:open` (bouton « 📖 Ranges » du badge, invités
  compris, et bouton du menu pause). `RangeScreen` = fenêtre et aiguillage,
  `RangeGrid` = grille, un fichier par onglet, `Brush` (pinceau), `draftStore`, `html`, `styles`.
- Encadré « La main » : décrit la case survolée ; **un clic fixe la case** (📌,
  le survol ne la remplace plus, pour pouvoir faire défiler le panneau), un
  second clic la libère, un clic ailleurs déplace l'épingle (`RangeScreen`, tous les onglets).
- N'importe quelle range = `{ main → { action → fréquence } }` (fréquences
  mixtes comprises). Logique pure : `back/poker/ranges.js` (notation
  `QQ+, ATs+, A5s-A2s`).
- **🔍 Explorer** (`ExploreMode`) : ranges d'exemple + leçons FR dans
  `front/config/rangePresets.js` (ajouter une entrée suffit ; `actions` : la
  première gagne les chevauchements, la dernière = le reste), et 3 **vraies
  ranges de l'IA** calculées par le serveur (`GET /api/ai/preflop`, `server/src/ai/preflop.js` →
  `back/ai/preflopRanges.js` ; chargées par `ui/ranges/aiRanges.js`), spots
  `sbOpen` / `bbVsLimp` / `bbVsRaise` = face à l'ouverture 2,5 BB, historique `3`.
  Toutes les tailles du solveur sont additionnées en « relancer ». En petite
  blinde elle ouvre autant à 2 BB qu'à 2,5 BB et se couche rarement (~8 %, elle limpe ses mains faibles).
- **🖌️ Construire** (`BuildMode`) : pinceau (clic ou glisser, `Brush.js`) pur ou
  **mélangé** (curseurs Relancer % / Suivre %, pas de 5 %, le reste = se coucher ;
  raccourcis 50/50, 75/25, bluff 25 %… ; pipette pour reprendre le mélange d'une
  case ; copier un modèle garde ses fréquences) ; brouillon dans le
  `localStorage` ; connecté, enregistrement sur le compte (table `SavedRange`,
  `/api/ranges`, `server/src/ranges/`, contenu validé par `cleanRange()`), nom
  unique par joueur, 50 max.
- **📜 Mon historique** (`HistoryMode`) : la range **vraiment jouée**
  (`GET /api/stats/range` → `back/stats/rangeAnalysis.js`, première décision
  préflop, « personne n'a relancé » / « face à une relance »), erreurs préflop
  nettes (couché gratuit en grosse blinde, couché avec une des 14 meilleures
  mains, payé une relance avec une main < 38 % d'équité), plus grosses pertes.
  Un invité ne fait pas la requête (pas de 401 en console).

### Décisions face au solveur (`PlayerInfoset`, `server/STATS.md` §7 ter)

- Les décisions du joueur classées sous les **clés MCCFR**, avec **la même
  chaîne que le bot** (`back/ai/mccfr/infoset.js` `describeInfoset`, utilisée
  par `PokerBot` ; un test vérifie l'égalité) → sa propre table de stratégie.
- Remplie à chaque main enregistrée (`replayHand` renvoie `decisions` →
  `server/src/stats/infosets.js`) ; décisions hors abstraction ignorées ; clé en
  texte (dépasse le bigint signé) ; chaque ligne porte une **version
  d'abstraction** (hash des fichiers de buckets **et** des tailles de mise, `BETTING_ID`). Donnée **dérivée** :
  `Hand` / `Action` restent la source de vérité, `db:rebuild-infosets` reconstruit.
- Comparaison : `GET /api/stats/solver` (`solverReport.js`) contre la **référence**
  `SolverData.strategy()` = `server/data/analysis.bin` (stratégie plus entraînée,
  `npm run ai:analysis`, lue par le serveur seul) sinon `server/data/strategy.bin` ;
  le rapport renvoie `reference: { kind, id }`, affiché dans l'onglet et le PDF. Tous les tours
  (`FROM_ROUND = 0` depuis les tailles de mise), en fold / call / raise (les
  tailles du solveur additionnées, `foldCallRaise`), situations vues ≥ `MIN_SAMPLES` (4) ; onglet « Face au solveur » (`ui/stats/tabs/solverTab.js`),
  bouton ⬇ PDF (`ui/stats/pdf/solverPdf.js` ; `ui/stats/pdf/pdfPage.js` = page PDF commune aux deux exports).
  Il faut plusieurs centaines de mains pour que beaucoup de situations reviennent.

### Tests

- `npm run test:ai` (`tests/`) : pokerGame (parties complètes), pokerBot (clés,
  légalité), showdown, betting (raccourcis de relance), replay (journal → rejeu,
  triche refusée, décisions → clés), ranges (grille, notation, IA, cleanRange,
  historique, chaîne infoset bot = stats, historique en français), arbre de mises
  JS = solveur (chaque nœud existe, même nombre d'options), tailles jouées, strategy.bin, montants en BB, mises en un clic — 52 tests.
- `npm run test:server` (`server/tests/`, base lancée) : auth, games, infosets,
  ranges, dashboard ; `helpers.mjs` = app de test, joueurs connectés, parties jouées au
  hasard ; chaque fichier supprime ses comptes — 23 tests.

## Décisions prises (et pourquoi)

- **Pas de Supabase** : on a notre PostgreSQL + Prisma + Fastify. Supabase
  ferait doublon (comptes, API) et ne tourne pas simplement dans Podman Compose
  local, exigé par 42.
- **Pas de Vercel pour le rendu 42** (serverless, pas de Podman). Une démo en
  ligne irait plutôt sur un VPS ou Railway / Render avec le même Compose.
- **Historique stocké en clair** (`Hand` / `Action`) ; les clés MCCFR ne sont
  qu'une couche dérivée (`PlayerInfoset`) : le hachage perd l'information et
  change à chaque réentraînement.
- **Quiz des ranges retiré** : futur projet à part.
- **À trancher** : un mauvais mot de passe renvoie `401`, que Chrome affiche en
  rouge dans la console (règle 42 « aucune erreur console »). Laissé ainsi pour l'instant.

## Style visuel des menus

Direction choisie : **« saloon bois et cuir »**, cartoon années 2000 (esprit
Governor of Poker). Tout passe par `src/front/ui/theme/saloon.css` :
`.wood-panel` (planches + rivets), `.wood-sign` (enseigne dorée du titre),
`.leather` (encart), `.wood-btn` (+ `--red`, `--green`, `--gold`, `--grey` ;
`aria-pressed="true"` = doré), `.saloon-label`, `.saloon-ol`, `.saloon-key`,
`.saloon-backdrop`. Polices Rye (titres), Lilita One (UI), Nunito 800/900
(texte), en local via `@fontsource`. Contours épais, ombres dures, transitions
élastiques. Les composants gardent leur CSS de mise en page et piochent ces
classes. Seul `AiDebugPanel` garde son propre style. Couleurs d'actions des
ranges : `ACTIONS` dans `config/rangePresets.js`.

Rendu 3D cartoon (plan en 5 étapes : 1 matériaux toon, 2 contours, 3 lumières
et tone mapping, 4 sol et murs repeints, 5 finitions). **Étapes 1 et 2 faites**
dans `src/front/render/ToonStyle.js`, appelé à chaque image : tout matériau
Standard / Physical / Phong / Lambert devient un `MeshToonMaterial` (rampe
3 tons, même couleur et textures, cache par matériau, remplace `mesh.material`)
et chaque mesh opaque reçoit une coque inversée noire (épaisseur constante en
pixels, normales lissées dans l'attribut `outlineNormal`, coque skinnée pour le
cowboy, jamais touchée par le raycast). Exclure un mesh du contour :
`userData.noOutline = true` (sol, murs, plafond, cartes). `?realiste` dans
l'URL désactive tout, pour comparer.

## Repères 3D

- Tapis : feutre ≈ stade `x ∈ [-3.1, 3.1]`, `z ∈ [-0.98, 0.98]`, bouts arrondis.
- Le **joueur** est côté `z < 0` (cartes à `(0, -0.75)`), le **croupier** côté
  `z > 0` (cowboy à `(0, 2.6)`, sur deux caisses). Paquet `(0.9, 0.75)`,
  pot `(-0.35, 0.5)`, board au centre `z = 0`.
- **Objets de départ** (`scene/start/`, cachés en partie) : à gauche le paquet « Contre l'IA »
  (`x = 0.8` : vu du joueur, `+x` est à gauche) → menu de partie ; à droite la carte
  d'invitation « Table en ligne · n » (`x = -0.8`) → `ui/online/`. Étiquettes de taille fixe à
  l'écran (`makeLabel`, `sizeAttenuation: false`), sans emoji (pas de police emoji dans un canvas).
- Caméra d'arrivée : `(0, 9.5, -10)` → `(0, 2.6, 0.8)`, du côté joueur, face au
  croupier. Place du joueur : `(0, 6.2, -6.4)` → `(0, 2.3, 0.4)` (reculée pour voir
  les adversaires sur leurs chaises).
- Caméra : `CameraController.setMode()` — `overview` (menus : orbite, zoom,
  pan), `seat` (en partie : glisser = ±30° de côté, ±10° en hauteur, ni zoom
  ni pan), `fixed` (aucune entrée, aucune limite : gros plans, show du
  croupier). Un `tweenTo` lève toutes les limites (OrbitControls les applique
  à chaque `update`, même désactivé) puis applique celles du mode autour du
  point d'arrivée. En partie, clic sur sa main ou le board → vue du dessus
  très proche (`CameraMoves.closeUp`, zone donnée par `TableCards.closeUpArea`) ;
  **survoler** sa main ou le board les lève face au joueur (`peekHand('look')`, `peekBoard`) ;
  clic n'importe où ou clic droit → retour au siège. Le gros plan se recadre
  à chaque nouvelle carte du board et se ferme si ses cartes disparaissent
  (`TableCards.onChange`).
- Une suspension pend en `(0, 5.5, -2)` : elle masque le croupier en ligne
  droite depuis la place du joueur (d'où `Dealer.showView` en biais).
- Échelle : carte 0.3 × 0.42 (63 mm → 0.3) ; jeton r ≈ 0.093, h ≈ 0.0157.
- Codes de cartes : `'AS'`, `'TD'`, `'7H'` (rang + couleur S H D C).

## Déroulé d'une partie (`back/poker/PokerGame.js` + `front/game/TableController.js`)

- Siège 0 = le joueur, puis les IA dans le sens horaire (positions 3D :
  `front/scene/seatLayout.js`, `SEATS_BY_COUNT` pour 1 à 4 adversaires).
  **Tête-à-tête par défaut.**
- Le bouton tourne à chaque main parmi les sièges encore en jeu ; en
  tête-à-tête, le bouton est la petite blinde (parle en premier préflop).
- Tapis conservés d'une main à l'autre ; un siège à 0 est éliminé. Fin de
  partie → bouton « Rejouer ». Sinon la main suivante démarre seule après
  `NEXT_HAND_DELAY` (3,5 s).
- `PokerGame` possède le paquet et les chiffres ; l'historique (`history[street]`)
  enregistre `{ seat, type }` et, pour les relances / calls à tapis, `to`,
  `potBefore`, `allIn`. `TableCards` ne mélange rien : il reçoit les cartes.
- **Options du joueur** : menu pause → ⚙️ Options (`ui/pause/OptionsPanel.js`), pas
  de bouton de plus à l'écran (ne pas surcharger). Une option = une entrée dans
  `config/preferences.js` (libellé, choix, raccourci clavier en partie) ; valeurs
  gardées dans le `localStorage` (`ui/preferences.js` : `getPref`, `setPref`,
  `onPrefChange`). Première option : **Montants en jetons / BB** (touche **B**) :
  tapis, mises, pot, barre d'actions, notes des IA et résultats (`ui/chipUnit.js`,
  `money()`). Affichage seulement : le moteur reste en jetons ; en BB la relance
  se tape en BB (`parseBB`, `fmtBB` dans `back/poker/betting.js`).
- **Mises en un clic** (`quickBets()` dans `back/poker/betting.js`, rangée de la barre
  d'actions, comme Winamax : un clic = joué, sans confirmation) : préflop 2 / 2,5 / 3 BB ;
  face à une mise ×2,5 / ×3 / Pot ; postflop ⅓ / ½ / ⅔ / Pot ; toujours Tapis (cadre rouge).
  Cachées quand le panneau de relance est ouvert.
- Raccourcis du panneau de relance (`raisePresets()` dans `back/poker/betting.js`) :
  préflop sans relance 2 / 2,5 / 3 / 4 BB ; face à une mise ×2,5 / ×3 / ×4 + Pot ;
  première mise postflop ⅓ / ½ / ⅔ / ¾ / 1 / 1,5 pot ; toujours Min et Tapis.
  Hors bornes = retiré (pas ramené), doublons fusionnés. `turn.preflop` le permet.
- **Adversaires 3D** (`front/scene/opponents/`) : un personnage par IA, assis
  sur la chaise de son siège (`chair` dans `seatLayout.js`, source unique des
  positions de chaises, aussi utilisée par `Chairs.js`). Pose assise = dernière
  image de `SitDown`, figée. Réactions **procédurales et discrètes** (petites
  rotations buste / tête ajoutées chaque image) : `raise` hochement, `fold` tête
  basse, `lose` secoue la tête, `win` menton levé, `out` s'affaisse sur la chaise.
  Les clips du pack (Punch, Victory, Death…) sont animés debout : joués assis,
  ils traversent la table — ne pas les réutiliser. Taille `HEIGHT` 6.0 (le
  croupier 5.2) : la table est haute (feutre y ≈ 2.3, assise y ≈ 1.0).
  **Modèles provisoires** : le `Cowboy_Male` du croupier recoloré par nom de
  matériau (`characters.js`) ; les vrais (Suit_Male, Cowboy_Hair, Suit_Female,
  OldClassy_Male du même pack) sont à déposer dans `public/models/characters/`
  (le Google Drive de Quaternius renvoyait « quota dépassé »).
- Tous les délais passent par des `wait()` liés à la boucle de rendu : la
  pause (`game:pause`) fige tout. Événements : `game:start` (config en
  `detail`), `game:pause`, `game:resume`, `game:quit`, `ranges:open`.

## IA MCCFR — ce qui doit rester identique au C++

Détails complets dans `src/back/ai/README.md`. L'essentiel :

- Solveur : tête-à-tête, blinds 1/2, tapis 400 (**200 BB**, la profondeur de Slumbot). Joueur 0 = SB (parle en
  premier préflop), joueur 1 = BB (parle en premier après le flop).
- **Tailles de mise** (`../CFR/src/abstraction/betting.cpp`, miroir exact
  `back/ai/mccfr/bettingTree.js`) : options d'un nœud = [0] fold, [1] call,
  [2..] tailles du niveau de relance, [n-1] tapis. Préflop : open **2 BB ou 2,5 BB**
  (à la racine `2` = 2 BB, `3` = 2,5 BB, `4` = tapis), 3-bet ×3,
  4-bet ×2,5 ; postflop : ⅓ ½ ⅔ pot puis relance ×3 ; tapis partout ; 4 mises
  max par tour ; taille retirée si < min-raise, = tapis, > ⅔ du tapis ou même
  montant. Donc `2` = « la première taille de CE nœud » (½ pot dans un pot limpé :
  ⅓ de 4 < 2). Un test rejoue des mains abstraites au hasard : chaque nœud doit
  exister dans la stratégie avec le même nombre d'options.
- Clé 64 bits (`KEY_LAYOUT_VERSION` 2 du C++) : `[0-1] tour · [2] joueur · [3-12] bucket ·
  [13-21] profondeur en BB · [22-63] FNV-1a(historique)` ; profondeur toujours
  `SOLVER_DEPTH` = 200 (seule profondeur entraînée, quelle que soit la vraie table),
  historique = index d'options `f`, `c`, `2`..`7` + `/` par tour, toujours 4 `/` (ex. `2c/c3///`).
  Les clés dépassent 2^53 : **BigInt**, stockées en chaînes (en base aussi).
  Une décision → clé : **toujours** via `back/ai/mccfr/infoset.js`.
- Buckets : préflop via `buckets.txt` (**169** : un par type de main, sans perte) ; postflop EHS → seuils (50 par tour).
  L'EHS JS reproduit **exactement** celui du C++ (river exacte, 45 / 50 tirages
  au turn / flop), vérifié contre le binaire C++ compilé. Les tirages rendent
  le bucket d'une main à la frontière légèrement aléatoire.
- Stratégie du solveur : `clé p_0 … p_(n-1)` (une proba par option, 2 à 7),
  dans le jeu **`97272ca04d`** = `../CFR/data/backup_50M_97272ca04d/strategy.txt`
  (50 M itérations, 4 159 729 infosets, 170 Mo). `ai:sync` la compacte en **`server/data/strategy.bin`**
  (**49 Mo** : clés u64 triées + probas sur 1 octet, `StrategyTable.js` /
  `scripts/pack-strategy.mjs`), lue uniquement par le serveur
  (`server/src/ai/solverData.js`, ou `MCCFR_DIR`). Ancienne version du jeu
  (100 BB, 30 buckets, `3fe0d220e9`) : `../CFR/data/backup_game_mccfr_3fe0d220e9/`.
  Un entraînement à 100 M (reprise du checkpoint) tournait le 04/10 : il réécrit
  `data/strategy.txt`, pas la copie de sauvegarde.
- Traduction des mises réelles (`historyTranslator.js`) : taille du solveur la
  plus proche en « relance à / pot avant » (échelle log) ; la suite de la main
  continue avec le montant **du solveur**. Une relance réelle non-tapis ne devient
  jamais le tapis du solveur (sauf s'il n'y a rien d'autre). Le bot mise avec la
  formule du solveur appliquée à la **vraie** table (`sizeTo`).
- Hors abstraction (5e mise d'un tour, tapis abstrait déjà fait) → `offTree` :
  on ne consulte **pas** la table, repli call/fold avec seuils
  `CALL_SHOVE_PREFLOP` 0.62 / `CALL_SHOVE_POSTFLOP` 0.75.
- **Match contre Slumbot** : déplacé le 03/10/2026 dans le dépôt du solveur
  (`../CFR/tests/slumbot/`, doc `README.md` à côté) ; `npm run ai:slumbot` et
  `scripts/slumbot/` n'existent plus ici. Les décisions viennent du binaire C++
  `bin/slumbot_bot` (le code du solveur, lit `data/strategy.txt`), plus du
  `PokerBot` JS. `make slumbot ARGS="--hands N"` / `ARGS="--report"` (dans `../CFR`) ;
  résultats `../CFR/tests/slumbot/results/*.jsonl`, regroupés par empreinte de
  stratégie. Mbb/main ± marge à 95 %, brut et **corrigé par la baseline** de
  Slumbot en variable de contrôle `gain − β × baseline` (pas β = 1 : ajoutait du bruit).
  Coupures réseau : chaque requête est réessayée (pause doublée jusqu'à 1 min),
  la main coupée est abandonnée et remplacée, arrêt propre après 15 min sans
  réponse (le match de 20 000 mains du 03/10 était mort sur un `EAI_AGAIN` DNS
  après 653 mains). Résultats :
  | Stratégie | Mains | Corrigé (mbb/main) |
  |---|---|---|
  | `3fe0d220e9` (ancien jeu, 100 BB, 30 buckets, 28/09) | 3 000 | −653 ± 510 |
  | `97272ca04d` (jeu actuel, 200 BB, 169 buckets) | 23 000 | −89 ± 173 (pas significatif ; bouton +192 ± 254, **grosse blinde −376 ± 235 : perte nette**) |
  Anciens fichiers du 28/09 et leur rapport : `ressource/slumbot/` (copiés aussi dans `../CFR`).
- `USE_LEVELS = false` dans `PokerBot.js` : tous les niveaux jouent la stratégie
  pure pour l'instant.
- Limites connues : à plusieurs, l'IA ramène la table à « moi contre le reste »
  (approximatif ; après un call qui ferme le tour en tête-à-tête, les checks
  suivants sont ignorés) ; tapis réels lus comme 200 BB quelle que soit la
  profondeur (le jeu démarre à 50 BB) ; `strategy.bin` pèse 49 Mo, chargé uniquement
  par le serveur. Bilan du match du 28/09 (ancienne stratégie) :
  `ressource/slumbot/RAPPORT_3fe0d220e9.md`.

## Pièges déjà rencontrés

- GLTFLoader retire les points des noms de nœuds : l'os `UpperArm.R` s'appelle
  `UpperArmR`.
- Une animation « clampée » (dernière image de SitDown) ne se réapplique pas :
  on restaure une pose mémorisée à chaque image avant les petits mouvements
  additifs, sinon ils s'accumulent (croupier et adversaires).
- Une fonction `async` qui renvoie une promesse l'attend aussi : pour lancer
  une carte sans attendre son atterrissage, `TableCards._toss()` renvoie `{ landed }`.
- `OrbitControls` applique ses limites à chaque `update()`, même désactivé :
  il faut les lever pendant un `tweenTo` (géré dans `CameraController`).
- Le modèle de table d'origine avait jetons et cartes fondus dans le mesh :
  `poker_table_empty.glb` est la version nettoyée (triangles retirés).
- Chrome affiche **toute réponse 4xx** en rouge dans la console : éviter les
  requêtes vouées au 401 (invité) et préférer `200 { user: null }` pour « personne ».
- `EADDRINUSE` sur 3100 / 3050 : un ancien serveur de test tourne encore ; sinon on teste
  l'ancien code sans le savoir. L'arrêter **par son port** :
  `ss -ltnp | grep -E ':3050|:3100'` puis `kill <pid>`. **Pas** `pkill -f "vite --port 3050"` :
  la ligne de commande du shell contient ce texte, il se tue lui-même (code 144).
- Tests navigateur à **deux joueurs** : **un Chrome headless par joueur** (`puppeteer.launch()` deux
  fois), pas deux contextes du même navigateur : ils partagent un seul processus graphique logiciel
  (swiftshader) et la scène 3D de l'un bloque l'autre (une lecture de page de 110 s).
- Limites : 10 connexions et 10 inscriptions / minute / IP ; 30 recherches, demandes d'ami ou
  invitations / minute. Un script qui connecte beaucoup de comptes doit attendre sur un `429`.
- **WebSocket : écouter avant d'attendre** (`table/routes.js`) : le navigateur envoie dès
  l'ouverture ; un `await` (session en base) avant `socket.on('message')` perdait ce message
  sous charge. Les messages arrivés pendant l'attente sont gardés puis traités.
- **Échap dans une fenêtre ouverte en partie** (Amis depuis la salle d'attente) : l'écouter en
  capture + `stopPropagation()`, sinon le menu pause s'ouvre aussi et fige la table.
- **Navigateurs de test orphelins** : un test puppeteer coupé (`timeout`) laisse ses Chrome tourner
  (rendu 3D en continu : machine saturée, plantages). Les tuer par chemin d'exécutable
  (`readlink /proc/<pid>/exe` dans `~/.cache/puppeteer/`). Outils de test : `~/.cache/claude-ft-tests/`.
- Comptes de démo : `bot0@mail.com` … `bot9@mail.com` (`Bot0#…` … `Bot9#…`), mot de passe
  `salut123`, laissés sans amis ni parties.
- Les deux cartes d'une main sont écartées : le centre de la main tombe entre
  elles (un raycast au centre ne touche rien).
- **Migrations Prisma** : `db:migrate` (`migrate dev`) est interactif et échoue dans
  Claude Code. Écrire `prisma/migrations/<horodatage>_<nom>/migration.sql` **à la main**
  puis `db:deploy`. **Jamais** la vraie `DATABASE_URL` en `--shadow-database-url` :
  Prisma vide la base fantôme (le 08/10/2026, ça a effacé toute la base locale).
  Avant toute commande qui peut effacer : `docker exec transcandance-db-1 pg_dump -U poker poker > sauvegarde.sql`.

## Crédits des assets

Faces de cartes : RevK SVG playing cards (CC0). Table : « Poker Table » de
Pieter Ferreira, CC BY 4.0 (version modifiée). Cowboy et revolver : Quaternius
(CC0). Voir la section Crédits du README.

## État et prochaines étapes

**Fait** : salle 3D cartoon, menus saloon, partie complète contre 1 à 4 IA
(abattage, pots secondaires, enchaînement des mains), cartes et jetons 3D,
croupier et adversaires animés, caméra (regard ±30°, gros plans), IA MCCFR,
mode `debug_ia`. Back-end : comptes (Argon2id, sessions), écran de connexion,
parties enregistrées coup par coup et rejouées par le serveur, stats, 12
succès, classement, tableau des ranges (Explorer / Construire + ranges
enregistrées / Mon historique), `PlayerInfoset` + comparaison au solveur,
tableau de bord (module 4 : graphiques, filtres, CSV / PDF, temps réel SSE).

**À faire**, par ordre d'intention (état détaillé : `ressource/ROADMAP.md`) :
1. **Fait** : Podman Compose complet (`server`, `nginx`) + HTTPS de développement. Reste à valider le déploiement final sur Fedora et à durcir l'exposition des ports.
   (`NODE_ENV=production` active `secure` sur le cookie ; `DATABASE_URL` vers l'hôte `db`).
2. Partie obligatoire 42 restante : framework CSS (à décider vu `saloon.css`),
   pages légales, zéro erreur console (le `401` du mauvais mot de passe), README anglais.
3. Côté solveur (`../CFR`) : nouvelle abstraction (200 BB, 169 buckets) **portée dans le
   jeu** le 04/10 (stratégie 50 M). Match contre Slumbot fini (23 000 mains, fuite en grosse
   blinde à creuser) ; à la fin de l'entraînement 100 M : `npm run ai:analysis` (référence
   des joueurs ; décidé avec l'utilisateur), et éventuellement `ai:sync` pour le bot.
4. Modules : 5 (profil, avatar, amis), 11 (XP / niveaux en plus des succès), 10 (OAuth 42),
   2 (mode local à plusieurs sur le même écran), 3 (servir l'IA par le back-end, 3 niveaux).
5. Déplacer le moteur de jeu et l'IA côté serveur (le serveur mélangera : fin
   de la limite anti-triche). Recherche en temps réel façon Pluribus (discuté, pas commencé).
