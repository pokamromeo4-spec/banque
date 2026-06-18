import { describe, it, expect } from 'vitest';

const mod = await import('../../src/app.js');
const { validerMontant, validerTitulaire, trouverCompteParId, servicesValides } = mod;

describe('Unit helpers', () => {
  it('validates correct amounts', () => {
    expect(validerMontant(100)).toBe(null);
    expect(validerMontant(10000000)).toBe(null);
  });

  it('rejects invalid amounts', () => {
    expect(validerMontant(0)).toBe('Montant invalide pour le dépôt');
    expect(validerMontant(-10)).toBe('Montant invalide pour le dépôt');
    expect(validerMontant(10000001)).toContain('Montant trop élevé');
  });

  it('validates titulaire names', () => {
    expect(validerTitulaire('Jean')).toBe(null);
    expect(validerTitulaire('  Marie  ')).toBe(null);
  });

  it('rejects invalid titulaire names', () => {
    expect(validerTitulaire('')).toBe('Le nom du titulaire est requis');
    expect(validerTitulaire('AB')).toBe('Le titulaire doit contenir au moins 3 caractères');
  });

  it('finds a compte by id', () => {
    const comptes = [{ id: 1, titulaire: 'Test' }, { id: 2, titulaire: 'Demo' }];
    const result = trouverCompteParId(comptes, 2);
    expect(result).toEqual({ index: 1, compte: { id: 2, titulaire: 'Demo' } });
    expect(trouverCompteParId(comptes, 999)).toBe(null);
  });

  it('exposes valid services', () => {
    expect(servicesValides).toContain('OM');
    expect(servicesValides).toContain('MOMO');
    expect(servicesValides).toContain('UBA');
  });
});
