# API Banque Node.js

Cette version du projet banque est désormais migrée en Node.js. Elle conserve toutes les fonctionnalités existantes de l'API PHP, y compris la gestion des comptes, les opérations bancaires, les transferts inter-services et l'historique des transactions.

## Installation

1. Installer les dépendances:

```bash
npm install
```

2. Démarrer le serveur:

```bash
npm start
```

3. Ouvrir l'API:

- `http://localhost:3000/api.php`
- `http://localhost:3000/swagger-ui/index.html`

## Notes

- Le serveur Node.js expose le même endpoint `api.php` pour assurer la compatibilité avec l'ancienne interface et la documentation existante.
- Les données sont conservées dans `comptes.json` et `transactions.json`.
- Le serveur sert également les fichiers statiques présents dans le projet.

## Tests

Lancer la suite de tests Node.js :

```bash
npm test
```
