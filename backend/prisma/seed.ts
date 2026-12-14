import {
  OrderStatus,
  Prisma,
  PrismaClient,
  RecordStatus,
  Role,
  RouteStatus,
  VisitStatus,
} from '@prisma/client';
import * as bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

// Development seed password for local and test accounts only (never use in production):
// RutaStock2026!
const DEV_SEED_PASSWORD = 'RutaStock2026!';
const BCRYPT_ROUNDS = 10;

interface SeedUser {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  role: Role;
}

interface SeedStore {
  id: string;
  code: string;
  name: string;
  address: string;
  reference: string;
  contactName: string;
  contactPhone: string;
  zone: string;
}

interface SeedProduct {
  id: string;
  sku: string;
  name: string;
  description: string;
  unit: string;
  unitPrice: string;
}

interface SeedOrderItemInput {
  productSku: string;
  quantity: number;
}

interface SeedOrder {
  id: string;
  orderNumber: string;
  storeCode: string;
  driverEmail: string;
  notes: string;
  items: SeedOrderItemInput[];
}

interface SeedRoute {
  id: string;
  code: string;
  name: string;
  driverEmail: string;
  stops: Array<{
    stopOrder: number;
    storeCode: string;
    orderNumber: string;
    visitNotes?: string;
  }>;
}

const USERS: SeedUser[] = [
  {
    id: '10000000-0000-4000-8000-000000000001',
    email: 'admin@rutastock.local',
    fullName: 'Laura Morales',
    phone: '+593 99 100 0001',
    role: Role.ADMINISTRADOR,
  },
  {
    id: '10000000-0000-4000-8000-000000000002',
    email: 'carlos.mendoza@rutastock.local',
    fullName: 'Carlos Mendoza',
    phone: '+593 99 200 0011',
    role: Role.REPARTIDOR,
  },
  {
    id: '10000000-0000-4000-8000-000000000003',
    email: 'elena.vasquez@rutastock.local',
    fullName: 'Elena Vásquez',
    phone: '+593 99 200 0022',
    role: Role.REPARTIDOR,
  },
];

const STORES: SeedStore[] = [
  // Santa Elena Centro & La Libertad (Carlos Mendoza)
  {
    id: '20000000-0000-4000-8000-000000000001',
    code: 'TIENDA-N01',
    name: 'Despensa Su Economía',
    address: 'Av. Francisco Pizarro y 10 de Agosto, Santa Elena, Ecuador',
    reference: 'Esquina comercial centro de Santa Elena',
    contactName: 'Marta Rojas',
    contactPhone: '+593 98 410 1001',
    zone: 'Santa Elena Centro',
  },
  {
    id: '20000000-0000-4000-8000-000000000002',
    code: 'TIENDA-N02',
    name: 'Mantekilla Markett',
    address: 'Calle Guayaquil, Santa Elena, Ecuador',
    reference: 'Sector céntrico cerca del parque Vicente Rocafuerte',
    contactName: 'Pedro Castillo',
    contactPhone: '+593 98 410 1002',
    zone: 'Santa Elena Centro',
  },
  {
    id: '20000000-0000-4000-8000-000000000003',
    code: 'TIENDA-N03',
    name: 'Despensa T&D',
    address: 'Calle 16 NE y Avenida 14, La Libertad, Santa Elena, Ecuador',
    reference: 'A una cuadra de la vía principal',
    contactName: 'Lucía Herrera',
    contactPhone: '+593 98 410 1003',
    zone: 'La Libertad',
  },
  {
    id: '20000000-0000-4000-8000-000000000004',
    code: 'TIENDA-N04',
    name: 'Despensa 3 Hermanos',
    address: 'Ciudadela UNE, Avenida 21A entre calles 13 y 14, La Libertad, Santa Elena, Ecuador',
    reference: 'Zona residencial Ciudadela UNE',
    contactName: 'Jorge Ramírez',
    contactPhone: '+593 98 410 1004',
    zone: 'La Libertad',
  },
  // La Libertad Sur (Elena Vásquez)
  {
    id: '20000000-0000-4000-8000-000000000005',
    code: 'TIENDA-S01',
    name: 'Minimarket Salinas',
    address: 'Ciudadela José Tamariz, Calle 32 y Avenida 6, La Libertad, Santa Elena, Ecuador',
    reference: 'Sector Ciudadela José Tamariz',
    contactName: 'Sofía Paredes',
    contactPhone: '+593 98 520 2001',
    zone: 'La Libertad',
  },
  {
    id: '20000000-0000-4000-8000-000000000006',
    code: 'TIENDA-S02',
    name: 'Despensa Eugenio Espejo',
    address: 'Barrio Eugenio Espejo, Avenida 23 y Calle 16A, La Libertad, Santa Elena, Ecuador',
    reference: 'Frente al parque del barrio Eugenio Espejo',
    contactName: 'Ricardo Gómez',
    contactPhone: '+593 98 520 2002',
    zone: 'La Libertad',
  },
  {
    id: '20000000-0000-4000-8000-000000000007',
    code: 'TIENDA-S03',
    name: 'Bazar y Despensa K y B',
    address: 'Ciudadela La Propicia, Avenida 30 NE, Calles 46 y 47, La Libertad, Santa Elena, Ecuador',
    reference: 'Esquina principal Ciudadela La Propicia',
    contactName: 'Patricia Medina',
    contactPhone: '+593 98 520 2003',
    zone: 'La Libertad',
  },
  {
    id: '20000000-0000-4000-8000-000000000008',
    code: 'TIENDA-S04',
    name: 'Tienda Lolita',
    address: 'Barrio 24 de Mayo, La Libertad, Santa Elena, Ecuador',
    reference: 'Punto Banco del Barrio, portón azul',
    contactName: 'Andrés Salazar',
    contactPhone: '+593 98 520 2004',
    zone: 'La Libertad',
  },
];

const PRODUCTS: SeedProduct[] = [
  {
    id: '30000000-0000-4000-8000-000000000001',
    sku: 'BEB-001',
    name: 'Agua Mineral Sin Gas 600ml',
    description: 'Agua purificada embotellada sin gas en presentación comercial.',
    unit: 'Pack x12',
    unitPrice: '14.50',
  },
  {
    id: '30000000-0000-4000-8000-000000000002',
    sku: 'BEB-002',
    name: 'Gaseosa Cola Clásica 1.5L',
    description: 'Bebida carbonatada sabor cola en botella PET familiar.',
    unit: 'Pack x6',
    unitPrice: '22.80',
  },
  {
    id: '30000000-0000-4000-8000-000000000003',
    sku: 'BEB-003',
    name: 'Jugo de Naranja Natural 1L',
    description: 'Néctar de naranja pasteurizado en envase Tetra Pak.',
    unit: 'Caja x6',
    unitPrice: '28.40',
  },
  {
    id: '30000000-0000-4000-8000-000000000004',
    sku: 'LAC-001',
    name: 'Leche Entera UHT 1L',
    description: 'Leche entera larga vida enriquecida con vitaminas A y D.',
    unit: 'Caja x12',
    unitPrice: '36.00',
  },
  {
    id: '30000000-0000-4000-8000-000000000005',
    sku: 'LAC-002',
    name: 'Yogurt Bebible Fresa 1L',
    description: 'Yogurt semidescremado sabor fresa con probióticos.',
    unit: 'Pack x6',
    unitPrice: '25.50',
  },
  {
    id: '30000000-0000-4000-8000-000000000006',
    sku: 'ABA-001',
    name: 'Arroz Blanco Extra 1kg',
    description: 'Arroz grano largo seleccionado calidad superior.',
    unit: 'Fardo x10',
    unitPrice: '32.00',
  },
  {
    id: '30000000-0000-4000-8000-000000000007',
    sku: 'ABA-002',
    name: 'Aceite Vegetal 900ml',
    description: 'Aceite vegetal refinado libre de colesterol.',
    unit: 'Caja x12',
    unitPrice: '54.00',
  },
  {
    id: '30000000-0000-4000-8000-000000000008',
    sku: 'ABA-003',
    name: 'Azúcar Blanca Refinada 1kg',
    description: 'Azúcar blanca estándar empacada para venta minorista.',
    unit: 'Fardo x10',
    unitPrice: '24.50',
  },
  {
    id: '30000000-0000-4000-8000-000000000009',
    sku: 'ABA-004',
    name: 'Pasta Espagueti 500g',
    description: 'Pasta alimenticia de sémola de trigo fortificada.',
    unit: 'Caja x20',
    unitPrice: '26.00',
  },
  {
    id: '30000000-0000-4000-8000-000000000010',
    sku: 'SNK-001',
    name: 'Galletas Saladas Integrales 250g',
    description: 'Galletas horneadas con fibra integral en empaque individual.',
    unit: 'Caja x12',
    unitPrice: '19.20',
  },
  {
    id: '30000000-0000-4000-8000-000000000011',
    sku: 'LIM-001',
    name: 'Detergente Líquido 1.8L',
    description: 'Detergente concentrado multiuso para ropa blanca y color.',
    unit: 'Caja x6',
    unitPrice: '48.60',
  },
  {
    id: '30000000-0000-4000-8000-000000000012',
    sku: 'LIM-002',
    name: 'Papel Higiénico Doble Hoja x4',
    description: 'Rollo suave doble hoja de alta absorción para consumo familiar.',
    unit: 'Bulto x12',
    unitPrice: '38.40',
  },
];

const ORDERS: SeedOrder[] = [
  // Carlos Mendoza (Ruta Norte)
  {
    id: '40000000-0000-4000-8000-000000000001',
    orderNumber: 'ORD-2026-1001',
    storeCode: 'TIENDA-N01',
    driverEmail: 'carlos.mendoza@rutastock.local',
    notes: 'Entregar antes de las 10:00 AM en recepción.',
    items: [
      { productSku: 'BEB-001', quantity: 4 },
      { productSku: 'LAC-001', quantity: 2 },
      { productSku: 'ABA-001', quantity: 3 },
    ],
  },
  {
    id: '40000000-0000-4000-8000-000000000002',
    orderNumber: 'ORD-2026-1002',
    storeCode: 'TIENDA-N02',
    driverEmail: 'carlos.mendoza@rutastock.local',
    notes: 'Confirmar firma de recibido con Don Pedro.',
    items: [
      { productSku: 'BEB-002', quantity: 3 },
      { productSku: 'ABA-002', quantity: 2 },
      { productSku: 'SNK-001', quantity: 4 },
    ],
  },
  {
    id: '40000000-0000-4000-8000-000000000003',
    orderNumber: 'ORD-2026-1003',
    storeCode: 'TIENDA-N03',
    driverEmail: 'carlos.mendoza@rutastock.local',
    notes: 'Revisar fecha de vencimiento de lácteos al descargar.',
    items: [
      { productSku: 'LAC-002', quantity: 3 },
      { productSku: 'BEB-003', quantity: 2 },
      { productSku: 'LIM-001', quantity: 1 },
    ],
  },
  {
    id: '40000000-0000-4000-8000-000000000004',
    orderNumber: 'ORD-2026-1004',
    storeCode: 'TIENDA-N04',
    driverEmail: 'carlos.mendoza@rutastock.local',
    notes: 'Pedido mayorista de reposición semanal.',
    items: [
      { productSku: 'ABA-003', quantity: 4 },
      { productSku: 'ABA-004', quantity: 3 },
      { productSku: 'LIM-002', quantity: 2 },
    ],
  },
  // Elena Vásquez (Ruta Sur)
  {
    id: '40000000-0000-4000-8000-000000000005',
    orderNumber: 'ORD-2026-2001',
    storeCode: 'TIENDA-S01',
    driverEmail: 'elena.vasquez@rutastock.local',
    notes: 'Tocar timbre lateral de bodega.',
    items: [
      { productSku: 'BEB-001', quantity: 5 },
      { productSku: 'ABA-001', quantity: 2 },
      { productSku: 'ABA-003', quantity: 2 },
    ],
  },
  {
    id: '40000000-0000-4000-8000-000000000006',
    orderNumber: 'ORD-2026-2002',
    storeCode: 'TIENDA-S02',
    driverEmail: 'elena.vasquez@rutastock.local',
    notes: 'Entregar factura impresa en caja principal.',
    items: [
      { productSku: 'LAC-001', quantity: 3 },
      { productSku: 'ABA-002', quantity: 2 },
      { productSku: 'LIM-001', quantity: 2 },
    ],
  },
  {
    id: '40000000-0000-4000-8000-000000000007',
    orderNumber: 'ORD-2026-2003',
    storeCode: 'TIENDA-S03',
    driverEmail: 'elena.vasquez@rutastock.local',
    notes: 'Cliente solicita acomodo en estantería seca.',
    items: [
      { productSku: 'BEB-002', quantity: 2 },
      { productSku: 'ABA-004', quantity: 4 },
      { productSku: 'SNK-001', quantity: 3 },
    ],
  },
  {
    id: '40000000-0000-4000-8000-000000000008',
    orderNumber: 'ORD-2026-2004',
    storeCode: 'TIENDA-S04',
    driverEmail: 'elena.vasquez@rutastock.local',
    notes: 'Última parada del recorrido matutino.',
    items: [
      { productSku: 'BEB-003', quantity: 3 },
      { productSku: 'LAC-002', quantity: 2 },
      { productSku: 'LIM-002', quantity: 3 },
    ],
  },
];

const ROUTES: SeedRoute[] = [
  {
    id: '50000000-0000-4000-8000-000000000001',
    code: 'RUTA-NORTE-01',
    name: 'Ruta Santa Elena — La Libertad',
    driverEmail: 'carlos.mendoza@rutastock.local',
    stops: [
      {
        stopOrder: 1,
        storeCode: 'TIENDA-N01',
        orderNumber: 'ORD-2026-1001',
        visitNotes: 'Prioridad apertura de tienda.',
      },
      {
        stopOrder: 2,
        storeCode: 'TIENDA-N02',
        orderNumber: 'ORD-2026-1002',
      },
      {
        stopOrder: 3,
        storeCode: 'TIENDA-N03',
        orderNumber: 'ORD-2026-1003',
      },
      {
        stopOrder: 4,
        storeCode: 'TIENDA-N04',
        orderNumber: 'ORD-2026-1004',
      },
    ],
  },
  {
    id: '50000000-0000-4000-8000-000000000002',
    code: 'RUTA-SUR-01',
    name: 'Ruta La Libertad Sur — Santa Elena',
    driverEmail: 'elena.vasquez@rutastock.local',
    stops: [
      {
        stopOrder: 1,
        storeCode: 'TIENDA-S01',
        orderNumber: 'ORD-2026-2001',
        visitNotes: 'Acceso temprano por calle secundaria.',
      },
      {
        stopOrder: 2,
        storeCode: 'TIENDA-S02',
        orderNumber: 'ORD-2026-2002',
      },
      {
        stopOrder: 3,
        storeCode: 'TIENDA-S03',
        orderNumber: 'ORD-2026-2003',
      },
      {
        stopOrder: 4,
        storeCode: 'TIENDA-S04',
        orderNumber: 'ORD-2026-2004',
      },
    ],
  },
];

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash(DEV_SEED_PASSWORD, BCRYPT_ROUNDS);
  const serviceDate = new Date('2026-12-14T00:00:00.000Z');

  // 1. Seed users (admin + 2 drivers for RF12 isolation testing)
  const usersByEmail = new Map<string, string>();
  for (const user of USERS) {
    const saved = await prisma.user.upsert({
      where: { email: user.email },
      update: {
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        status: RecordStatus.ACTIVO,
      },
      create: {
        id: user.id,
        email: user.email,
        passwordHash,
        fullName: user.fullName,
        phone: user.phone,
        role: user.role,
        status: RecordStatus.ACTIVO,
      },
    });
    usersByEmail.set(saved.email, saved.id);
  }

  // 2. Seed 8 stores
  const storesByCode = new Map<string, string>();
  for (const store of STORES) {
    const saved = await prisma.store.upsert({
      where: { code: store.code },
      update: {
        name: store.name,
        address: store.address,
        reference: store.reference,
        contactName: store.contactName,
        contactPhone: store.contactPhone,
        zone: store.zone,
        status: RecordStatus.ACTIVO,
      },
      create: {
        id: store.id,
        code: store.code,
        name: store.name,
        address: store.address,
        reference: store.reference,
        contactName: store.contactName,
        contactPhone: store.contactPhone,
        zone: store.zone,
        status: RecordStatus.ACTIVO,
      },
    });
    storesByCode.set(saved.code, saved.id);
  }

  // 3. Seed 12 products
  const productsBySku = new Map<string, { id: string; unitPrice: Prisma.Decimal }>();
  for (const product of PRODUCTS) {
    const saved = await prisma.product.upsert({
      where: { sku: product.sku },
      update: {
        name: product.name,
        description: product.description,
        unit: product.unit,
        unitPrice: new Prisma.Decimal(product.unitPrice),
        status: RecordStatus.ACTIVO,
      },
      create: {
        id: product.id,
        sku: product.sku,
        name: product.name,
        description: product.description,
        unit: product.unit,
        unitPrice: new Prisma.Decimal(product.unitPrice),
        status: RecordStatus.ACTIVO,
      },
    });
    productsBySku.set(saved.sku, { id: saved.id, unitPrice: saved.unitPrice });
  }

  // 4. Seed orders and their order items
  const ordersByNumber = new Map<string, string>();
  for (const order of ORDERS) {
    const storeId = storesByCode.get(order.storeCode);
    const assignedDriverId = usersByEmail.get(order.driverEmail);
    if (!storeId || !assignedDriverId) {
      throw new Error(`Missing store or driver reference for order ${order.orderNumber}`);
    }

    let totalAmount = new Prisma.Decimal(0);
    const resolvedItems = order.items.map((item) => {
      const product = productsBySku.get(item.productSku);
      if (!product) {
        throw new Error(`Missing product SKU ${item.productSku} for order ${order.orderNumber}`);
      }
      const lineSubtotal = product.unitPrice.mul(item.quantity);
      totalAmount = totalAmount.add(lineSubtotal);
      return {
        productId: product.id,
        quantity: item.quantity,
        unitPrice: product.unitPrice,
        lineSubtotal,
      };
    });

    const savedOrder = await prisma.order.upsert({
      where: { orderNumber: order.orderNumber },
      update: {
        storeId,
        assignedDriverId,
        scheduledDate: serviceDate,
        totalAmount,
        notes: order.notes,
      },
      create: {
        id: order.id,
        orderNumber: order.orderNumber,
        storeId,
        assignedDriverId,
        scheduledDate: serviceDate,
        status: OrderStatus.PENDIENTE,
        totalAmount,
        notes: order.notes,
      },
    });
    ordersByNumber.set(savedOrder.orderNumber, savedOrder.id);

    for (const item of resolvedItems) {
      await prisma.orderItem.upsert({
        where: {
          orderId_productId: {
            orderId: savedOrder.id,
            productId: item.productId,
          },
        },
        update: {
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineSubtotal: item.lineSubtotal,
        },
        create: {
          orderId: savedOrder.id,
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineSubtotal: item.lineSubtotal,
        },
      });
    }
  }

  // 5. Seed ordered routes and route stops for both drivers
  for (const route of ROUTES) {
    const driverId = usersByEmail.get(route.driverEmail);
    if (!driverId) {
      throw new Error(`Missing driver reference for route ${route.code}`);
    }

    const savedRoute = await prisma.route.upsert({
      where: { code: route.code },
      update: {
        name: route.name,
        driverId,
        routeDate: serviceDate,
        status: RouteStatus.EN_PROGRESO,
      },
      create: {
        id: route.id,
        code: route.code,
        name: route.name,
        driverId,
        routeDate: serviceDate,
        status: RouteStatus.EN_PROGRESO,
      },
    });

    for (const stop of route.stops) {
      const storeId = storesByCode.get(stop.storeCode);
      const orderId = ordersByNumber.get(stop.orderNumber);
      if (!storeId || !orderId) {
        throw new Error(
          `Missing store or order reference for route ${route.code} stop ${stop.stopOrder}`,
        );
      }

      await prisma.routeStop.upsert({
        where: {
          routeId_stopOrder: {
            routeId: savedRoute.id,
            stopOrder: stop.stopOrder,
          },
        },
        update: {
          storeId,
          orderId,
          visitNotes: stop.visitNotes ?? null,
        },
        create: {
          routeId: savedRoute.id,
          storeId,
          orderId,
          stopOrder: stop.stopOrder,
          visitStatus: VisitStatus.PENDIENTE,
          visitNotes: stop.visitNotes ?? null,
        },
      });
    }
  }

  console.log(
    `Seed completed: ${USERS.length} users, ${STORES.length} stores, ${PRODUCTS.length} products, ${ORDERS.length} orders, ${ROUTES.length} routes.`,
  );
}

main()
  .catch((error: unknown) => {
    console.error('Database seed failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
