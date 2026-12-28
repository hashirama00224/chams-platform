import { describe, it, expect } from 'vitest';
import {
  LIBELLES_MOUVEMENT,
  CLASSES_MOUVEMENT,
  libelleMouvement,
  classeMouvement,
  sensMouvement,
  quantiteSignee,
  nomUtilisateur,
} from '../src/utils/mouvements';

describe('Affichage des mouvements de stock', () => {
  it('fournit un libellé et une classe de badge pour chaque type', () => {
    for (const type of Object.keys(LIBELLES_MOUVEMENT)) {
      expect(libelleMouvement(type)).toBe(LIBELLES_MOUVEMENT[type]);
      expect(classeMouvement(type)).toMatch(/^badge-/);
      expect(CLASSES_MOUVEMENT[type]).toBeTruthy();
    }
    expect(libelleMouvement('INCONNU')).toBe('INCONNU');
    expect(classeMouvement('INCONNU')).toBe('badge-gris');
    expect(libelleMouvement(null)).toBe('—');
  });

  it('déduit le sens du mouvement depuis le type puis la quantité', () => {
    expect(sensMouvement({ type: 'ENTREE', quantite: 5 })).toBe(1);
    expect(sensMouvement({ type: 'SORTIE', quantite: 5 })).toBe(-1);
    expect(sensMouvement({ type: 'SORTIE', quantite: -5 })).toBe(-1);
    expect(sensMouvement({ type: 'RESERVATION', quantite: 2 })).toBe(-1);
    expect(sensMouvement({ type: 'LIBERATION', quantite: 2 })).toBe(1);
    expect(sensMouvement({ type: 'PERTE', quantite: 1 })).toBe(-1);
    expect(sensMouvement({ type: 'AJUSTEMENT', quantite: 3 })).toBe(1);
    expect(sensMouvement({ type: 'AJUSTEMENT', quantite: -4 })).toBe(-1);
  });

  it('formate les quantités signées', () => {
    expect(quantiteSignee({ type: 'ENTREE', quantite: 12 })).toBe('+12');
    expect(quantiteSignee({ type: 'SORTIE', quantite: 5 })).toBe('−5');
    expect(quantiteSignee({ type: 'SORTIE', quantite: -5 })).toBe('−5');
    expect(quantiteSignee({ type: 'AJUSTEMENT', quantite: -2 })).toBe('−2');
    expect(quantiteSignee({ type: 'AJUSTEMENT', quantite: 2 })).toBe('+2');
  });

  it('affiche le nom de l’auteur ou Système', () => {
    expect(nomUtilisateur({ prenom: 'Awa', nom: 'Koné' })).toBe('Awa Koné');
    expect(nomUtilisateur({ email: 'awa@chams.ci' })).toBe('awa@chams.ci');
    expect(nomUtilisateur(null)).toBe('Système');
  });
});
