import { Injectable, NotFoundException } from '@nestjs/common';
import { RecordStatus, Role } from '@prisma/client';
import type { AuthenticatedUser } from '../auth/interfaces/authenticated-user.interface';
import { toNumber } from '../common/utils/decimal.util';
import { PrismaService } from '../prisma/prisma.service';
import type { ProductResponseDto } from './dto/product-response.dto';

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(user: AuthenticatedUser): Promise<ProductResponseDto[]> {
    const where =
      user.role === Role.REPARTIDOR
        ? {
            OR: [
              { status: RecordStatus.ACTIVO },
              {
                orderItems: {
                  some: {
                    order: { assignedDriverId: user.id },
                  },
                },
              },
            ],
          }
        : undefined;

    const products = await this.prisma.product.findMany({
      where,
      orderBy: { name: 'asc' },
    });

    return products.map((product) => ({
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      unit: product.unit,
      unitPrice: toNumber(product.unitPrice),
      status: product.status,
      updatedAt: product.updatedAt.toISOString(),
    }));
  }

  async findOne(id: string): Promise<ProductResponseDto> {
    const product = await this.prisma.product.findUnique({
      where: { id },
    });

    if (!product) {
      throw new NotFoundException({
        code: 'RESOURCE_NOT_FOUND',
        message: 'Product not found',
      });
    }

    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      unit: product.unit,
      unitPrice: toNumber(product.unitPrice),
      status: product.status,
      updatedAt: product.updatedAt.toISOString(),
    };
  }
}
