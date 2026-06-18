const express = require('express');
const fs = require('fs');
const path = require('path');

const app = express();
const comptesFile = path.join(__dirname, '..', 'comptes.json');
const transactionsFile = path.join(__dirname, '..', 'transactions.json');
const servicesValides = ['OM', 'MOMO', 'UBA'];

const ensureDataFile = (filePath) => {
  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, '[]', 'utf8');
  }
};

const readJson = (filePath) => {
  try {
    const content = fs.readFileSync(filePath, 'utf8');
    return content ? JSON.parse(content) : [];
  } catch (error) {
    return [];
  }
};

const writeJson = (filePath, data) => {
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf8');
};

const initData = () => {
  ensureDataFile(comptesFile);
  ensureDataFile(transactionsFile);
};

const loadData = () => ({
  comptes: readJson(comptesFile),
  transactions: readJson(transactionsFile),
});

const validerMontant = (montant, context = 'dépôt') => {
  const MIN_MONTANT = 100;
  const MAX_MONTANT = 10000000;

  if (montant == null || typeof montant !== 'number' || Number.isNaN(montant)) {
    return `Montant invalide pour le ${context}`;
  }
  if (montant <= 0) {
    return `Montant invalide pour le ${context}`;
  }
  if (montant > MAX_MONTANT) {
    return `Montant trop élevé (max: ${MAX_MONTANT} FCFA)`;
  }
  return null;
};

const validerTitulaire = (titulaire) => {
  const MIN_TITULAIRE_LENGTH = 3;
  const MAX_TITULAIRE_LENGTH = 100;
  if (typeof titulaire !== 'string' || !titulaire.trim()) {
    return 'Le nom du titulaire est requis';
  }
  const length = titulaire.trim().length;
  if (length < MIN_TITULAIRE_LENGTH) {
    return `Le titulaire doit contenir au moins ${MIN_TITULAIRE_LENGTH} caractères`;
  }
  if (length > MAX_TITULAIRE_LENGTH) {
    return `Le titulaire ne doit pas dépasser ${MAX_TITULAIRE_LENGTH} caractères`;
  }
  return null;
};

const trouverCompteParId = (comptes, id) => {
  const index = comptes.findIndex((compte) => compte.id === id);
  return index === -1 ? null : { index, compte: comptes[index] };
};

const enregistrerTransaction = (transactions, type, compte_id, montant, description = '', service = null, service_destination = null) => {
  const transaction = {
    id: `${Date.now()}${Math.floor(1000 + Math.random() * 9000)}`,
    compte_id,
    type,
    montant,
    description,
    service,
    service_destination,
    date: new Date().toISOString().replace('T', ' ').slice(0, 19),
  };
  transactions.push(transaction);
  writeJson(transactionsFile, transactions);
  return transaction;
};

const corsMiddleware = (req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204);
  }
  next();
};

app.use(corsMiddleware);
app.use(express.json());
app.use((err, req, res, next) => {
  if (err instanceof SyntaxError) {
    return res.status(400).json({ error: 'Corps JSON invalide ou manquant' });
  }
  next(err);
});

app.get('/api.php', (req, res) => {
  const { swagger, doc, docs, id, action, service } = req.query;
  initData();
  const { comptes, transactions } = loadData();

  if (swagger !== undefined || doc !== undefined || docs !== undefined) {
    return res.sendFile(path.join(__dirname, '..', 'swagger-ui', 'index.html'));
  }

  if (id) {
    const compteId = Number(id);
    if (Number.isNaN(compteId)) {
      return res.status(400).json({ error: 'ID invalide' });
    }
    const result = trouverCompteParId(comptes, compteId);
    if (!result) {
      return res.status(404).json({ error: 'Compte non trouvé' });
    }
    const compteTransactions = transactions.filter((t) => t.compte_id === compteId);
    return res.json({ status: 'success', compte: result.compte, transactions: compteTransactions });
  }

  if (action === 'transactions') {
    return res.json({ status: 'success', data: transactions });
  }

  if (action === 'transactions_service') {
    const serviceQuery = service ? service.toUpperCase() : null;
    if (!serviceQuery) {
      return res.status(400).json({ error: "Paramètre 'service' requis" });
    }
    const filtered = transactions.filter((t) => t.service === serviceQuery || t.service_destination === serviceQuery);
    return res.json({ status: 'success', service: serviceQuery, data: filtered });
  }

  if (action === 'services') {
    return res.json({ status: 'success', services: servicesValides, description: 'Services de paiement supportés' });
  }

  return res.json({ status: 'success', data: comptes });
});

app.post('/api.php', (req, res) => {
  const { id, action } = req.query;
  initData();
  const { comptes, transactions } = loadData();

  if (id && action) {
    const compteId = Number(id);
    if (Number.isNaN(compteId)) {
      return res.status(400).json({ error: 'ID invalide' });
    }

    const result = trouverCompteParId(comptes, compteId);
    if (!result) {
      return res.status(404).json({ error: 'Compte non trouvé' });
    }

    const donnees = req.body;
    if (!donnees || typeof donnees !== 'object') {
      return res.status(400).json({ error: 'Corps JSON invalide ou manquant' });
    }

    if (action === 'depot') {
      const montant = Number(donnees.montant);
      const montantError = validerMontant(montant, 'dépôt');
      if (montantError) {
        return res.status(400).json({ error: montantError });
      }
      comptes[result.index].solde += montant;
      writeJson(comptesFile, comptes);
      const transaction = enregistrerTransaction(transactions, 'depot', compteId, montant, donnees.description || 'Dépôt', donnees.service || null);
      return res.json({ message: 'Dépôt effectué avec succès', compte: comptes[result.index], transaction });
    }

    if (action === 'retrait') {
      const montant = Number(donnees.montant);
      const montantError = validerMontant(montant, 'retrait');
      if (montantError) {
        return res.status(400).json({ error: montantError });
      }
      if (comptes[result.index].solde < montant) {
        return res.status(400).json({ error: 'Solde insuffisant' });
      }
      comptes[result.index].solde -= montant;
      writeJson(comptesFile, comptes);
      enregistrerTransaction(transactions, 'retrait', compteId, -montant, donnees.description || 'Retrait', donnees.service || null);
      return res.json({ message: 'Retrait effectué avec succès', compte: comptes[result.index] });
    }

    if (action === 'virement') {
      const montant = Number(donnees.montant);
      const montantError = validerMontant(montant, 'virement');
      if (montantError) {
        return res.status(400).json({ error: montantError });
      }
      if (!donnees.compte_destinataire) {
        return res.status(400).json({ error: 'ID du compte destinataire requis' });
      }

      const compteDestId = Number(donnees.compte_destinataire);
      if (Number.isNaN(compteDestId)) {
        return res.status(400).json({ error: 'ID du compte destinataire invalide' });
      }
      if (comptes[result.index].solde < montant) {
        return res.status(400).json({ error: 'Solde insuffisant' });
      }

      const destResult = trouverCompteParId(comptes, compteDestId);
      if (!destResult) {
        return res.status(400).json({ error: 'Compte destinataire non trouvé' });
      }

      comptes[result.index].solde -= montant;
      comptes[destResult.index].solde += montant;
      writeJson(comptesFile, comptes);
      enregistrerTransaction(transactions, 'virement_sortant', compteId, -montant, `Virement vers compte ${compteDestId}`);
      enregistrerTransaction(transactions, 'virement_entrant', compteDestId, montant, `Virement depuis compte ${compteId}`);
      return res.json({ message: 'Virement effectué avec succès', compte_source: comptes[result.index], compte_destinataire: comptes[destResult.index] });
    }

    if (action === 'transfert_service') {
      const montant = Number(donnees.montant);
      const montantError = validerMontant(montant, 'transfert');
      if (montantError) {
        return res.status(400).json({ error: montantError });
      }
      if (!donnees.service_destination) {
        return res.status(400).json({ error: 'Service de destination requis (OM, MOMO, UBA)' });
      }

      const serviceDestination = String(donnees.service_destination).toUpperCase();
      if (!servicesValides.includes(serviceDestination)) {
        return res.status(400).json({ error: 'Service invalide. Services acceptés: OM, MOMO, UBA' });
      }
      if (comptes[result.index].solde < montant) {
        return res.status(400).json({ error: 'Solde insuffisant pour ce transfert' });
      }

      comptes[result.index].solde -= montant;
      writeJson(comptesFile, comptes);
      enregistrerTransaction(transactions, 'transfert_service_sortant', compteId, -montant, `Transfert vers ${serviceDestination} - ${donnees.numero_beneficiaire || ''}`, donnees.service_origine || 'BANQUE', serviceDestination);
      return res.json({ status: 'success', message: `Transfert vers ${serviceDestination} effectué avec succès`, compte: comptes[result.index], details: { montant, service_origine: donnees.service_origine || 'BANQUE', service_destination: serviceDestination, numero_beneficiaire: donnees.numero_beneficiaire || null, reference: `REF${Date.now()}`, date: new Date().toISOString().replace('T', ' ').slice(0, 19), }, });
    }

    if (action === 'reception_service') {
      const montant = Number(donnees.montant);
      if (!montant || Number.isNaN(montant) || montant <= 0) {
        return res.status(400).json({ error: 'Montant invalide' });
      }
      if (!donnees.service_origine) {
        return res.status(400).json({ error: 'Service d\'origine requis' });
      }

      const serviceOrigine = String(donnees.service_origine).toUpperCase();
      if (!servicesValides.includes(serviceOrigine)) {
        return res.status(400).json({ error: 'Service d\'origine invalide' });
      }

      comptes[result.index].solde += montant;
      writeJson(comptesFile, comptes);
      enregistrerTransaction(transactions, 'transfert_service_entrant', compteId, montant, `Réception depuis ${serviceOrigine} - ${donnees.numero_emetteur || ''}`, serviceOrigine, 'BANQUE');
      return res.json({ status: 'success', message: `Fonds reçus de ${serviceOrigine} avec succès`, compte: comptes[result.index], details: { montant, service_origine: serviceOrigine, numero_emetteur: donnees.numero_emetteur || null, reference: `REF${Date.now()}`, date: new Date().toISOString().replace('T', ' ').slice(0, 19), }, });
    }

    return res.status(400).json({ error: 'Action non reconnue' });
  }

  const donnees = req.body;
  if (!donnees || typeof donnees !== 'object') {
    return res.status(400).json({ error: 'Corps JSON invalide ou manquant' });
  }

  const titulaireError = validerTitulaire(donnees.titulaire);
  if (titulaireError) {
    return res.status(400).json({ error: titulaireError });
  }

  const nouveauCompte = {
    id: Date.now(),
    numero_compte: `FR${Math.floor(1000 + Math.random() * 9000)}BANK`,
    titulaire: donnees.titulaire.trim(),
    solde: 0,
  };

  comptes.push(nouveauCompte);
  writeJson(comptesFile, comptes);
  return res.json({ message: 'Compte cree avec succes', compte: nouveauCompte });
});

app.put('/api.php', (req, res) => {
  const { id } = req.query;
  initData();
  const { comptes } = loadData();

  if (!id) {
    return res.status(400).json({ error: 'ID du compte requis' });
  }

  const compteId = Number(id);
  if (Number.isNaN(compteId)) {
    return res.status(400).json({ error: 'ID invalide' });
  }

  const result = trouverCompteParId(comptes, compteId);
  if (!result) {
    return res.status(404).json({ error: 'Compte non trouvé' });
  }

  const donnees = req.body;
  if (!donnees || typeof donnees !== 'object') {
    return res.status(400).json({ error: 'Corps JSON invalide ou manquant' });
  }

  const titulaireError = validerTitulaire(donnees.titulaire);
  if (titulaireError) {
    return res.status(400).json({ error: titulaireError });
  }

  comptes[result.index].titulaire = donnees.titulaire.trim();
  writeJson(comptesFile, comptes);
  return res.json({ message: 'Compte mis à jour avec succès', compte: comptes[result.index] });
});

app.delete('/api.php', (req, res) => {
  const { id } = req.query;
  initData();
  const { comptes } = loadData();

  if (!id) {
    return res.status(400).json({ error: 'ID du compte requis' });
  }

  const compteId = Number(id);
  if (Number.isNaN(compteId)) {
    return res.status(400).json({ error: 'ID invalide' });
  }

  const result = trouverCompteParId(comptes, compteId);
  if (!result) {
    return res.status(404).json({ error: 'Compte non trouvé' });
  }

  comptes.splice(result.index, 1);
  writeJson(comptesFile, comptes);
  return res.json({ message: 'Compte supprimé avec succès' });
});

app.use(express.static(path.join(__dirname, '..')));

app.use((req, res) => {
  res.status(404).json({ error: 'Route introuvable' });
});

module.exports = {
  app,
  validerMontant,
  validerTitulaire,
  trouverCompteParId,
  servicesValides,
  initData,
};
