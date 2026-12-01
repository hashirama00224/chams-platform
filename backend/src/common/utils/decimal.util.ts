import { Prisma } from '@prisma/client';

/**
 * Convertit un objet Prisma contenant des champs Decimal en nombres.
 * À utiliser dans les services avant de retourner les données au frontend.
 */
export function convertDecimalToNumber(obj: any): any {
  if (obj === null || obj === undefined) return obj;
  if (obj instanceof Prisma.Decimal) return obj.toNumber();
  if (Array.isArray(obj)) return obj.map(convertDecimalToNumber);
  if (typeof obj === 'object' && obj.constructor === Object) {
    const result: any = {};
    for (const key of Object.keys(obj)) {
      result[key] = convertDecimalToNumber(obj[key]);
    }
    return result;
  }
  return obj;
}

/**
 * Convertit un tableau d'objets Prisma.
 */
export function convertDecimalArray(arr: any[]): any[] {
  return arr.map(convertDecimalToNumber);
}
