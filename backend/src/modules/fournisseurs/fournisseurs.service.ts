import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { convertDecimalToNumber, convertDecimalArray } from '../../common/utils/decimal.util';

@Injectable()
export class FournisseursService {
  constructor(private prisma: PrismaService) {}

  async findAll(tenantId: string, page = 1, limit = 50, search?: string) {
    const skip = (page - 1) * limit;
    const where: any = { tenantId, actif: true };
    if (search) {
      where.OR = [
        { nom: { contains: search, mode: 'insensitive' } },
        { contact: { contains: search, mode: 'insensitive' } },
        { tel: { contains: search, mode: 'insensitive' } },
      ];
    }

    const [data, total] = await Promise.all([
      this.prisma.fournisseur.findMany({ where, skip, take: limit, orderBy: { nom: 'asc' } }),
      this.prisma.fournisseur.count({ where }),
    ]);

    return { data: convertDecimalArray(data), meta: { page, limit, total } };
  }

  async findOne(tenantId: string, id: string) {
    const fournisseur = await this.prisma.fournisseur.findFirst({
      where: { id, tenantId },
      include: { achats: { orderBy: { date: 'desc' }, take: 10 } },
    });
    if (!fournisseur) throw new NotFoundException('Fournisseur non trouvé');
    return convertDecimalToNumber(fournisseur);
  }

  async create(tenantId: string, data: any) {
    const fournisseur = await this.prisma.fournisseur.create({ data: { ...data, tenantId } });
    return convertDecimalToNumber(fournisseur);
  }

  async update(tenantId: string, id: string, data: any) {
    const existing = await this.prisma.fournisseur.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Fournisseur non trouvé');
    const updated = await this.prisma.fournisseur.update({ where: { id }, data });
    return convertDecimalToNumber(updated);
  }

  async remove(tenantId: string, id: string) {
    const existing = await this.prisma.fournisseur.findFirst({ where: { id, tenantId } });
    if (!existing) throw new NotFoundException('Fournisseur non trouvé');
    return this.prisma.fournisseur.update({ where: { id }, data: { actif: false } });
  }
}
