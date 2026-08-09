import { prisma } from '../config/db.js';
import { confirmChallan } from '../controllers/erp.controller.js';
import { AppError } from '../middlewares/errors.js';

// Simple unit assertion test runner
async function assert(condition: boolean, message: string) {
  if (!condition) {
    console.error(`❌ FAIL: ${message}`);
    process.exit(1);
  } else {
    console.log(`✅ PASS: ${message}`);
  }
}

async function runTests() {
  console.log('\n--- Starting Sales Challan Core Transaction Integration Tests ---\n');

  try {
    // 1. Setup mock data specifically for testing
    // Fetch a user, a customer, and products
    const user = await prisma.user.findFirst();
    const customer = await prisma.customer.findFirst();
    const product = await prisma.product.findFirst();
    const warehouse = await prisma.warehouse.findFirst();

    if (!user || !customer || !product || !warehouse) {
      throw new Error('Database is empty. Please run seeds before running tests.');
    }

    console.log(`Using Test Entities:`);
    console.log(`- User: ${user.name}`);
    console.log(`- Customer: ${customer.name}`);
    console.log(`- Product SKU: ${product.sku}`);
    console.log(`- Warehouse: ${warehouse.name}`);

    // Set initial stock to exactly 10 units
    await prisma.stock.upsert({
      where: {
        product_warehouse: { productId: product.id, warehouseId: warehouse.id },
      },
      update: { quantity: 10 },
      create: { productId: product.id, warehouseId: warehouse.id, quantity: 10 },
    });

    console.log('\n--- TEST CASE 1: Successful Stock Confirmation & Deduction ---');
    // Create a draft challan requesting 4 units (stock has 10)
    const challanNumber1 = `TEST-CHAL-01-${Date.now()}`;
    const draftChallan1 = await prisma.salesChallan.create({
      data: {
        challanNumber: challanNumber1,
        customerId: customer.id,
        warehouseId: warehouse.id,
        createdByUserId: user.id,
        status: 'DRAFT',
      },
    });

    const challanItem1 = await prisma.salesChallanItem.create({
      data: {
        salesChallanId: draftChallan1.id,
        productId: product.id,
        quantity: 4,
        unitPriceSnapshot: product.unitPrice,
        productNameSnapshot: product.name,
        productSkuSnapshot: product.sku,
      },
    });

    // Execute confirmation controller logic manually (mocking Request/Response objects)
    const req1: any = {
      params: { id: draftChallan1.id },
      user: { id: user.id, name: user.name, role: 'Warehouse Manager' },
    };

    let responseData1: any = null;
    const res1: any = {
      json: (data: any) => {
        responseData1 = data;
      },
    };

    await confirmChallan(req1, res1, (err) => {
      if (err) throw err;
    });

    // Assertions for Case 1
    const updatedChallan1 = await prisma.salesChallan.findUnique({
      where: { id: draftChallan1.id },
      include: { items: true },
    });
    const updatedStock1 = await prisma.stock.findUnique({
      where: { product_warehouse: { productId: product.id, warehouseId: warehouse.id } },
    });
    const stockMovement1 = await prisma.stockMovement.findFirst({
      where: { referenceId: challanItem1.id },
    });

    await assert(updatedChallan1?.status === 'CONFIRMED', 'Challan status changed to CONFIRMED');
    await assert(updatedStock1?.quantity === 6, `Inventory stock correctly decremented from 10 to ${updatedStock1?.quantity}`);
    await assert(!!stockMovement1, 'StockMovement log created successfully');
    await assert(stockMovement1?.quantityDelta === -4, `StockMovement delta matches requested deduction (-4)`);
    await assert(
      updatedChallan1?.items[0].productNameSnapshot === product.name,
      'Product details snapshot written correctly'
    );

    console.log('\n--- TEST CASE 2: Insufficient Stock Allocation Rollback ---');
    // Stock now has 6 units. Let's create a challan requesting 8 units.
    const challanNumber2 = `TEST-CHAL-02-${Date.now()}`;
    const draftChallan2 = await prisma.salesChallan.create({
      data: {
        challanNumber: challanNumber2,
        customerId: customer.id,
        warehouseId: warehouse.id,
        createdByUserId: user.id,
        status: 'DRAFT',
      },
    });

    await prisma.salesChallanItem.create({
      data: {
        salesChallanId: draftChallan2.id,
        productId: product.id,
        quantity: 8, // Requesting 8 (available is 6)
        unitPriceSnapshot: product.unitPrice,
        productNameSnapshot: product.name,
        productSkuSnapshot: product.sku,
      },
    });

    const req2: any = {
      params: { id: draftChallan2.id },
      user: { id: user.id, name: user.name, role: 'Warehouse Manager' },
    };

    let caughtError: any = null;
    const res2: any = {
      json: () => {},
    };

    await confirmChallan(req2, res2, (err) => {
      caughtError = err;
    });

    // Assertions for Case 2
    const updatedChallan2 = await prisma.salesChallan.findUnique({
      where: { id: draftChallan2.id },
    });
    const updatedStock2 = await prisma.stock.findUnique({
      where: { product_warehouse: { productId: product.id, warehouseId: warehouse.id } },
    });
    const stockMovementCount2 = await prisma.stockMovement.count({
      where: { productId: product.id, warehouseId: warehouse.id, quantityDelta: -8 },
    });

    await assert(caughtError instanceof AppError, 'Exception correctly raised for insufficient stock');
    await assert(caughtError.code === 'INSUFFICIENT_STOCK', 'Error code matches INSUFFICIENT_STOCK');
    await assert(caughtError.statusCode === 409, 'Error HTTP status code is 409 Conflict');
    await assert(updatedChallan2?.status === 'DRAFT', 'Challan status remains DRAFT (rolled back)');
    await assert(updatedStock2?.quantity === 6, 'Database stock remains at 6 (not decremented)');
    await assert(stockMovementCount2 === 0, 'No StockMovement log written for failed transaction');

    console.log('\n--- TEST CASE 3: Role Authorization Check (Accounts Role Restriction) ---');
    const { requireRoles } = await import('../middlewares/auth.js');
    const authMiddleware = requireRoles('Admin', 'Warehouse Manager');
    const req3: any = {
      user: { id: user.id, name: user.name, role: 'Accounts' }
    };
    
    let caughtAuthError: any = null;
    const res3: any = {};
    const next3 = (err: any) => {
      caughtAuthError = err;
    };
    
    authMiddleware(req3, res3, next3);
    
    await assert(caughtAuthError instanceof AppError, 'Accounts user call successfully intercepted by RBAC middleware');
    await assert(caughtAuthError.statusCode === 403, 'Interception returns HTTP 403 Forbidden');
    await assert(caughtAuthError.code === 'FORBIDDEN', 'Error code matches FORBIDDEN');

    console.log('\n🎉 ALL TESTS PASSED SUCCESSFULLY! TRANSACTION INTEGRITY GUARANTEED. 🎉\n');
  } catch (err) {
    console.error('\n❌ Integration tests failed with unexpected error:', err);
    process.exit(1);
  }
}

runTests();
