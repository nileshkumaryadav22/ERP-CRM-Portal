import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding database...');

  // 1. Create Roles
  const adminRole = await prisma.role.upsert({
    where: { name: 'Admin' },
    update: {},
    create: {
      name: 'Admin',
      description: 'System administrator with full access',
    },
  });

  const managerRole = await prisma.role.upsert({
    where: { name: 'Warehouse Manager' },
    update: {},
    create: {
      name: 'Warehouse Manager',
      description: 'Warehouse manager responsible for stock control and confirming challans',
    },
  });

  const salesRole = await prisma.role.upsert({
    where: { name: 'Sales Representative' },
    update: {},
    create: {
      name: 'Sales Representative',
      description: 'Sales representative managing customers, follow-ups, and draft challans',
    },
  });

  const accountsRole = await prisma.role.upsert({
    where: { name: 'Accounts' },
    update: {},
    create: {
      name: 'Accounts',
      description: 'Accounting user responsible for auditing invoicing value and customer followups',
    },
  });

  console.log('Roles seeded.');

  // 2. Hash Passwords
  const passwordHash = await bcrypt.hash('password123', 10);

  // 3. Create Users
  const adminUser = await prisma.user.upsert({
    where: { email: 'admin@erp.com' },
    update: {},
    create: {
      email: 'admin@erp.com',
      passwordHash,
      name: 'Admin User',
      roleId: adminRole.id,
    },
  });

  const managerUser = await prisma.user.upsert({
    where: { email: 'manager@erp.com' },
    update: {},
    create: {
      email: 'manager@erp.com',
      passwordHash,
      name: 'Warehouse Manager User',
      roleId: managerRole.id,
    },
  });

  const salesUser = await prisma.user.upsert({
    where: { email: 'sales@erp.com' },
    update: {},
    create: {
      email: 'sales@erp.com',
      passwordHash,
      name: 'Sales Rep User',
      roleId: salesRole.id,
    },
  });

  const accountsUser = await prisma.user.upsert({
    where: { email: 'accounts@erp.com' },
    update: {},
    create: {
      email: 'accounts@erp.com',
      passwordHash,
      name: 'Accounts Auditor User',
      roleId: accountsRole.id,
    },
  });

  console.log('Users seeded (password is "password123").');

  // 4. Create Categories
  const electronicsCategory = await prisma.category.upsert({
    where: { name: 'Electronics' },
    update: {},
    create: {
      name: 'Electronics',
      description: 'Computing devices, smartphones, and smart gear',
    },
  });

  const appliancesCategory = await prisma.category.upsert({
    where: { name: 'Appliances' },
    update: {},
    create: {
      name: 'Appliances',
      description: 'Home appliances and kitchenware',
    },
  });

  console.log('Categories seeded.');

  // 5. Create Products
  const laptop = await prisma.product.upsert({
    where: { sku: 'PROD-LAPTOP-01' },
    update: {},
    create: {
      sku: 'PROD-LAPTOP-01',
      name: 'Developer Laptop X1',
      description: '16-inch high-performance developer workstation laptop',
      unitPrice: 1200.00,
      minStockThreshold: 5,
      categoryId: electronicsCategory.id,
    },
  });

  const phone = await prisma.product.upsert({
    where: { sku: 'PROD-PHONE-01' },
    update: {},
    create: {
      sku: 'PROD-PHONE-01',
      name: 'Enterprise Phone S24',
      description: '6.5-inch secure workspace corporate smartphone',
      unitPrice: 799.99,
      minStockThreshold: 10,
      categoryId: electronicsCategory.id,
    },
  });

  const monitor = await prisma.product.upsert({
    where: { sku: 'PROD-MONITOR-01' },
    update: {},
    create: {
      sku: 'PROD-MONITOR-01',
      name: 'UltraWide Monitor 34"',
      description: '34-inch curved productivity desktop monitor',
      unitPrice: 450.00,
      minStockThreshold: 4,
      categoryId: electronicsCategory.id,
    },
  });

  console.log('Products seeded.');

  // 6. Create Warehouses
  const mainWarehouse = await prisma.warehouse.upsert({
    where: { name: 'Main Warehouse' },
    update: {},
    create: {
      name: 'Main Warehouse',
      location: '100 Logistics Blvd, Chicago, IL',
    },
  });

  const westWarehouse = await prisma.warehouse.upsert({
    where: { name: 'West Coast Hub' },
    update: {},
    create: {
      name: 'West Coast Hub',
      location: '500 Pacific Way, Los Angeles, CA',
    },
  });

  console.log('Warehouses seeded.');

  // 7. Seed Stocks & Stock Movements
  const stockItems = [
    { product: laptop, warehouse: mainWarehouse, qty: 15 },
    { product: laptop, warehouse: westWarehouse, qty: 3 }, // low stock
    { product: phone, warehouse: mainWarehouse, qty: 25 },
    { product: phone, warehouse: westWarehouse, qty: 8 },  // low stock
    { product: monitor, warehouse: mainWarehouse, qty: 12 },
    { product: monitor, warehouse: westWarehouse, qty: 10 },
  ];

  for (const item of stockItems) {
    // Stock Upsert
    await prisma.stock.upsert({
      where: {
        product_warehouse: {
          productId: item.product.id,
          warehouseId: item.warehouse.id,
        },
      },
      update: { quantity: item.qty },
      create: {
        productId: item.product.id,
        warehouseId: item.warehouse.id,
        quantity: item.qty,
      },
    });

    // Create Stock Movement log
    await prisma.stockMovement.create({
      data: {
        productId: item.product.id,
        warehouseId: item.warehouse.id,
        quantityDelta: item.qty,
        movementType: 'PURCHASE',
      },
    });
  }

  console.log('Stock inventory seeded.');

  // 8. Create Customers
  const customer1 = await prisma.customer.upsert({
    where: { code: 'CUST-ACME-01' },
    update: {},
    create: {
      code: 'CUST-ACME-01',
      name: 'Acme Corporation',
      email: 'procurement@acme.com',
      phone: '+1-555-0199',
      address: '123 Enterprise Way, Silicon Valley, CA 94025',
    },
  });

  const customer2 = await prisma.customer.upsert({
    where: { code: 'CUST-GLOBEX-02' },
    update: {},
    create: {
      code: 'CUST-GLOBEX-02',
      name: 'Globex Industries',
      email: 'orders@globex.net',
      phone: '+1-555-0321',
      address: '99 Summit Ave, Denver, CO 80202',
    },
  });

  console.log('Customers seeded.');

  // 9. Create Customer Follow-ups
  await prisma.customerFollowUp.create({
    data: {
      customerId: customer1.id,
      createdByUserId: salesUser.id,
      contactType: 'CALL',
      details: 'Spoke with Jane from procurement regarding Developer Laptop X1 volume discounts. She is interested in purchasing 10 units next month.',
      scheduledAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // in 7 days
    },
  });

  await prisma.customerFollowUp.create({
    data: {
      customerId: customer2.id,
      createdByUserId: adminUser.id,
      contactType: 'MEETING',
      details: 'In-person meeting at Globex office. Discussed setting up a custom catalog and connecting the ERP to their systems.',
      scheduledAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000), // 2 days ago (overdue!)
    },
  });

  console.log('Follow-ups seeded.');
  console.log('Database Seeding Complete!');
}

main()
  .catch((e) => {
    console.error('Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
