import { describe, it, expect } from 'vitest';
import { WORKSPACES } from '../src/config/workspaces';
import { can, rolesFor, STAFF } from '../src/config/permissions';

const ESPACES_ATTENDUS = ['relation-client', 'documents', 'achats', 'livraisons', 'comptabilite'];

describe('Espaces de travail (menu à onglets)', () => {
  it('regroupe les écrans en 5 espaces sans doublon de route', () => {
    expect(Object.keys(WORKSPACES).sort()).toEqual([...ESPACES_ATTENDUS].sort());
    const chemins = Object.values(WORKSPACES).flatMap((w) => w.tabs.map((t) => t.to));
    expect(new Set(chemins).size).toBe(chemins.length);
    for (const workspace of Object.values(WORKSPACES)) {
      expect(workspace.tabs.length).toBeGreaterThanOrEqual(2);
      for (const tab of workspace.tabs) {
        expect(tab.to === workspace.base || tab.to.startsWith(`${workspace.base}/`)).toBe(true);
        expect(tab.label.length).toBeGreaterThan(0);
        expect(tab.icon.length).toBeGreaterThan(0);
      }
    }
  });

  it('chaque onglet est adossé à une permission d’écran réelle et à des rôles du personnel', () => {
    for (const workspace of Object.values(WORKSPACES)) {
      for (const tab of workspace.tabs) {
        const roles = rolesFor(tab.perm);
        expect(roles.length, tab.perm).toBeGreaterThan(0);
        for (const role of roles) {
          expect(STAFF, `${tab.perm} → ${role}`).toContain(role);
          expect(can(role, tab.perm)).toBe(true);
        }
      }
    }
  });

  it('la permission de l’espace est l’union des rôles autorisés de ses onglets', () => {
    for (const [nom, workspace] of Object.entries(WORKSPACES)) {
      const union = [...new Set(workspace.tabs.flatMap((tab) => rolesFor(tab.perm)))].sort();
      expect([...rolesFor(`screen.${nom}`)].sort(), nom).toEqual(union);
    }
  });
});
