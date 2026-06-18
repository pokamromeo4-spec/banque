import request from 'supertest';
import { describe, it, expect } from 'vitest';

const mod = await import('../src/app.js');
const { app } = mod;

describe('API Banque Integration', () => {
  let accountId = null;
  let otherAccountId = null;

  it('creates a new account', async () => {
    const response = await request(app)
      .post('/api.php')
      .send({ titulaire: 'Vitest Compte' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte).toBeDefined();
    expect(response.body.compte.id).toBeDefined();
    accountId = response.body.compte.id;
  });

  it('performs a deposit', async () => {
    const response = await request(app)
      .post(`/api.php?id=${accountId}&action=depot`)
      .send({ montant: 10000, description: 'Dépôt vitest' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.solde).toBe(10000);
  });

  it('performs a withdrawal', async () => {
    const response = await request(app)
      .post(`/api.php?id=${accountId}&action=retrait`)
      .send({ montant: 5000, description: 'Retrait vitest' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.solde).toBe(5000);
  });

  it('creates a destination account', async () => {
    const response = await request(app)
      .post('/api.php')
      .send({ titulaire: 'Vitest Compte Dest' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.id).toBeDefined();
    otherAccountId = response.body.compte.id;
  });

  it('performs a transfer', async () => {
    const response = await request(app)
      .post(`/api.php?id=${accountId}&action=virement`)
      .send({ montant: 2000, compte_destinataire: otherAccountId })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte_source.solde).toBe(3000);
    expect(response.body.compte_destinataire.solde).toBe(2000);
  });

  it('performs a service transfer', async () => {
    const response = await request(app)
      .post(`/api.php?id=${accountId}&action=transfert_service`)
      .send({ montant: 1000, service_destination: 'OM', numero_beneficiaire: '690000000' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.solde).toBe(2000);
  });

  it('performs a service reception', async () => {
    const response = await request(app)
      .post(`/api.php?id=${accountId}&action=reception_service`)
      .send({ montant: 1000, service_origine: 'OM', numero_emetteur: '690000001' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.solde).toBe(3000);
  });

  it('retrieves the account and transactions', async () => {
    const response = await request(app)
      .get(`/api.php?id=${accountId}`)
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.id).toBe(accountId);
    expect(Array.isArray(response.body.transactions)).toBe(true);
  });

  it('updates the account titulaire', async () => {
    const response = await request(app)
      .put(`/api.php?id=${accountId}`)
      .send({ titulaire: 'Vitest Compte Modifié' })
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.compte.titulaire).toBe('Vitest Compte Modifié');
  });

  it('deletes the account', async () => {
    const response = await request(app)
      .delete(`/api.php?id=${accountId}`)
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(response.body.message).toMatch(/supprimé avec succès/);
  });

  it('lists transactions', async () => {
    const response = await request(app)
      .get('/api.php?action=transactions')
      .set('Accept', 'application/json');

    expect(response.status).toBe(200);
    expect(Array.isArray(response.body.data)).toBe(true);
  });
});
