import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middlewares/auth.js';
import { AppError } from '../middlewares/errors.js';

// Schemas
export const createCategorySchema = z.object({
  name: z.string().min(2, 'Category name must be at least 2 characters'),
  description: z.string().optional(),
});

export const createProductSchema = z.object({
  categoryId: z.string().uuid('Invalid category reference'),
  sku: z.string().min(3, 'SKU must be at least 3 characters'),
  name: z.string().min(2, 'Product name must be at least 2 characters'),
  description: z.string().optional(),
  unitPrice: z.number().positive('Unit price must be a positive number'),
  minStockThreshold: z.number().int().nonnegative('Threshold must be zero or positive'),
});

export const adjustStockSchema = z.object({
  productId: z.string().uuid('Invalid product reference'),
  warehouseId: z.string().uuid('Invalid warehouse reference'),
  quantityDelta: z.number().int('Quantity delta must be an integer'),
  movementType: z.enum(['PURCHASE', 'ADJUSTMENT', 'TRANSFER'], {
    errorMap: () => ({ message: "Type must be 'PURCHASE', 'ADJUSTMENT', or 'TRANSFER'" }),
  }),
});

export const createChallanSchema = z.object({
  customerId: z.string().uuid('Invalid customer reference'),
  warehouseId: z.string().uuid('Invalid warehouse reference'),
  items: z.array(
    z.object({
      productId: z.string().uuid('Invalid product reference'),
      quantity: z.number().int().positive('Quantity must be a positive integer'),
      price: z.number().positive('Price must be a positive number').optional(),
    })
  ).min(1, 'Challan must contain at least one item'),
});

export const updateChallanSchema = z.object({
  warehouseId: z.string().uuid('Invalid warehouse reference'),
  items: z.array(
    z.object({
      productId: z.string().uuid('Invalid product reference'),
      quantity: z.number().int().positive('Quantity must be a positive integer'),
      price: z.number().positive('Price must be a positive number').optional(),
    })
  ).min(1, 'Challan must contain at least one item'),
});

// Category Handlers
export const getCategories = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const categories = await prisma.category.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: categories });
  } catch (err) {
    next(err);
  }
};

export const createCategory = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { name, description } = req.body;
    const existing = await prisma.category.findUnique({ where: { name } });
    if (existing) {
      throw new AppError(400, 'CATEGORY_EXISTS', 'A category with this name already exists');
    }
    const category = await prisma.category.create({
      data: { name, description },
    });
    res.status(201).json({ success: true, data: category });
  } catch (err) {
    next(err);
  }
};

// Product Handlers
export const getProducts = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const products = await prisma.product.findMany({
      include: {
        category: { select: { id: true, name: true } },
        stocks: {
          select: {
            quantity: true,
            warehouse: { select: { name: true } },
          },
        },
      },
      orderBy: { name: 'asc' },
    });

    // Format products to compute total stock
    const formatted = products.map((prod) => {
      const totalStock = prod.stocks.reduce((acc, curr) => acc + curr.quantity, 0);
      const isLowStock = prod.stocks.length === 0 || prod.stocks.some((s) => s.quantity <= prod.minStockThreshold);
      return {
        ...prod,
        totalStock,
        isLowStock,
      };
    });

    res.json({ success: true, data: formatted });
  } catch (err) {
    next(err);
  }
};

export const createProduct = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { categoryId, sku, name, description, unitPrice, minStockThreshold } = req.body;

    const existingSku = await prisma.product.findUnique({ where: { sku } });
    if (existingSku) {
      throw new AppError(400, 'SKU_EXISTS', 'A product with this SKU already exists');
    }

    const category = await prisma.category.findUnique({ where: { id: categoryId } });
    if (!category) {
      throw new AppError(404, 'CATEGORY_NOT_FOUND', 'Specified category not found');
    }

    const product = await prisma.product.create({
      data: {
        categoryId,
        sku,
        name,
        description,
        unitPrice,
        minStockThreshold,
      },
    });

    res.status(201).json({ success: true, data: product });
  } catch (err) {
    next(err);
  }
};

// Warehouse Handlers
export const getWarehouses = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const warehouses = await prisma.warehouse.findMany({
      orderBy: { name: 'asc' },
    });
    res.json({ success: true, data: warehouses });
  } catch (err) {
    next(err);
  }
};

export const getWarehouseStock = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const warehouse = await prisma.warehouse.findUnique({ where: { id } });
    if (!warehouse) {
      throw new AppError(404, 'WAREHOUSE_NOT_FOUND', 'Warehouse not found');
    }

    const stocks = await prisma.stock.findMany({
      where: { warehouseId: id },
      include: {
        product: {
          select: { sku: true, name: true, unitPrice: true, minStockThreshold: true },
        },
      },
    });

    res.json({ success: true, data: stocks });
  } catch (err) {
    next(err);
  }
};

export const adjustStock = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { productId, warehouseId, quantityDelta, movementType } = req.body;

    // Verify product & warehouse
    const product = await prisma.product.findUnique({ where: { id: productId } });
    if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', 'Product not found');

    const warehouse = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!warehouse) throw new AppError(404, 'WAREHOUSE_NOT_FOUND', 'Warehouse not found');

    // Run transaction
    const result = await prisma.$transaction(async (tx) => {
      // Find current stock
      const stock = await tx.stock.findUnique({
        where: {
          product_warehouse: { productId, warehouseId },
        },
      });

      const currentQty = stock ? stock.quantity : 0;
      const newQty = currentQty + quantityDelta;

      if (newQty < 0) {
        throw new AppError(
          400,
          'INSUFFICIENT_STOCK',
          `Cannot deduct ${Math.abs(quantityDelta)} units. Warehouse has only ${currentQty} units.`
        );
      }

      // Upsert Stock
      const updatedStock = await tx.stock.upsert({
        where: {
          product_warehouse: { productId, warehouseId },
        },
        update: { quantity: newQty },
        create: { productId, warehouseId, quantity: newQty },
      });

      // Log Movement
      const movement = await tx.stockMovement.create({
        data: {
          productId,
          warehouseId,
          quantityDelta,
          movementType,
        },
      });

      return { stock: updatedStock, movement };
    });

    res.json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
};

// Sales Challan Handlers
export const getChallans = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const challans = await prisma.salesChallan.findMany({
      include: {
        customer: { select: { name: true, code: true } },
        warehouse: { select: { name: true } },
        createdByUser: { select: { name: true } },
        confirmedByUser: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
    res.json({ success: true, data: challans });
  } catch (err) {
    next(err);
  }
};

export const getChallanById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: {
        customer: true,
        warehouse: true,
        createdByUser: { select: { name: true, email: true } },
        confirmedByUser: { select: { name: true, email: true } },
        items: {
          include: {
            product: { select: { sku: true, name: true, unitPrice: true } },
          },
        },
      },
    });

    if (!challan) {
      throw new AppError(404, 'CHALLAN_NOT_FOUND', 'Challan not found');
    }

    res.json({ success: true, data: challan });
  } catch (err) {
    next(err);
  }
};

export const createChallan = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { customerId, warehouseId, items } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session details not found');
    }

    // Verify customer & warehouse
    const customer = await prisma.customer.findUnique({ where: { id: customerId } });
    if (!customer) throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found');

    const warehouse = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!warehouse) throw new AppError(404, 'WAREHOUSE_NOT_FOUND', 'Warehouse not found');

    // Generate unique challan number
    const count = await prisma.salesChallan.count();
    const challanNumber = `CHAL-${Date.now()}-${(count + 1).toString().padStart(3, '0')}`;

    // Create challan in DRAFT state
    const challan = await prisma.$transaction(async (tx) => {
      const createdChallan = await tx.salesChallan.create({
        data: {
          challanNumber,
          customerId,
          warehouseId,
          createdByUserId: userId,
          status: 'DRAFT',
        },
      });

      // Create items
      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ID ${item.productId} not found`);

        const itemPrice = item.price !== undefined && item.price !== null ? Number(item.price) : product.unitPrice;

        await tx.salesChallanItem.create({
          data: {
            salesChallanId: createdChallan.id,
            productId: item.productId,
            quantity: item.quantity,
            unitPriceSnapshot: itemPrice,
            productNameSnapshot: product.name,
            productSkuSnapshot: product.sku,
          },
        });
      }

      return createdChallan;
    });

    res.status(201).json({ success: true, data: challan });
  } catch (err) {
    next(err);
  }
};

export const updateChallan = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { warehouseId, items } = req.body;

    const challan = await prisma.salesChallan.findUnique({ where: { id } });
    if (!challan) throw new AppError(404, 'CHALLAN_NOT_FOUND', 'Challan not found');

    if (challan.status !== 'DRAFT') {
      throw new AppError(400, 'CHALLAN_LOCKED', 'Only draft challans can be edited');
    }

    const warehouse = await prisma.warehouse.findUnique({ where: { id: warehouseId } });
    if (!warehouse) throw new AppError(404, 'WAREHOUSE_NOT_FOUND', 'Warehouse not found');

    // Perform edits inside transaction
    const updated = await prisma.$transaction(async (tx) => {
      // 1. Delete existing items
      await tx.salesChallanItem.deleteMany({ where: { salesChallanId: id } });

      // 2. Update Challan details
      const challanUpdated = await tx.salesChallan.update({
        where: { id },
        data: { warehouseId },
      });

      // 3. Insert new items
      for (const item of items) {
        const product = await tx.product.findUnique({ where: { id: item.productId } });
        if (!product) throw new AppError(404, 'PRODUCT_NOT_FOUND', `Product ID ${item.productId} not found`);

        const itemPrice = item.price !== undefined && item.price !== null ? Number(item.price) : product.unitPrice;

        await tx.salesChallanItem.create({
           data: {
             salesChallanId: id,
             productId: item.productId,
             quantity: item.quantity,
             unitPriceSnapshot: itemPrice,
             productNameSnapshot: product.name,
             productSkuSnapshot: product.sku,
           },
         });
      }

      return challanUpdated;
    });

    res.json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
};

export const confirmChallan = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session details not found');
    }

    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!challan) throw new AppError(404, 'CHALLAN_NOT_FOUND', 'Challan not found');

    if (challan.status !== 'DRAFT') {
      throw new AppError(400, 'CHALLAN_ALREADY_CONFIRMED', 'Challan is already confirmed or cancelled');
    }

    // ACID transaction logic
    const confirmedChallan = await prisma.$transaction(async (tx) => {
      for (const item of challan.items) {
        let currentQty = 0;
        let stockId = '';

        const isPostgres = process.env.DATABASE_URL?.startsWith('postgres');
        if (isPostgres) {
          const stockRows: any[] = await tx.$queryRawUnsafe(
            `SELECT id, quantity FROM stock WHERE product_id = $1::uuid AND warehouse_id = $2::uuid FOR UPDATE`,
            item.productId,
            challan.warehouseId
          );
          if (stockRows && stockRows.length > 0) {
            currentQty = stockRows[0].quantity;
            stockId = stockRows[0].id;
          }
        } else {
          // Fallback for SQLite dev/testing
          const stock = await tx.stock.findUnique({
            where: {
              product_warehouse: {
                productId: item.productId,
                warehouseId: challan.warehouseId,
              },
            },
          });
          if (stock) {
            currentQty = stock.quantity;
            stockId = stock.id;
          }
        }

        if (currentQty < item.quantity) {
          throw new AppError(
            409,
            'INSUFFICIENT_STOCK',
            `Insufficient stock for Product SKU "${item.productSkuSnapshot}" in Warehouse. Requested: ${item.quantity}, Available: ${currentQty}.`
          );
        }

        // 1. Deduct Stock
        await tx.stock.update({
          where: { id: stockId },
          data: {
            quantity: currentQty - item.quantity,
          },
        });

        // 2. Write Stock Movement log
        await tx.stockMovement.create({
          data: {
            productId: item.productId,
            warehouseId: challan.warehouseId,
            quantityDelta: -item.quantity,
            movementType: 'CHALLAN_DISPATCH',
            referenceId: item.id,
          },
        });

        // 3. Freeze Snapshots
        const latestProduct = await tx.product.findUnique({ where: { id: item.productId } });
        if (latestProduct) {
          await tx.salesChallanItem.update({
            where: { id: item.id },
            data: {
              unitPriceSnapshot: latestProduct.unitPrice,
              productNameSnapshot: latestProduct.name,
              productSkuSnapshot: latestProduct.sku,
            },
          });
        }
      }

      // Update Challan Status
      return await tx.salesChallan.update({
        where: { id },
        data: {
          status: 'CONFIRMED',
          confirmedByUserId: userId,
          confirmedAt: new Date(),
        },
      });
    });

    res.json({ success: true, data: confirmedChallan });
  } catch (err) {
    next(err);
  }
};

export const getChallanPDF = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: {
        customer: true,
        warehouse: true,
        createdByUser: { select: { name: true } },
        confirmedByUser: { select: { name: true } },
        items: true,
      },
    });

    if (!challan) throw new AppError(404, 'CHALLAN_NOT_FOUND', 'Challan not found');

    // Generating formatted HTML printable invoice text representation
    const totalAmount = challan.items.reduce(
      (sum, item) => sum + Number(item.unitPriceSnapshot) * item.quantity,
      0
    );

    const invoiceHTML = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Sales Challan - ${challan.challanNumber}</title>
        <style>
          body { font-family: Arial, sans-serif; color: #333; margin: 40px; line-height: 1.5; }
          .header { display: flex; justify-content: space-between; border-bottom: 2px solid #333; padding-bottom: 20px; }
          .title { font-size: 24px; font-weight: bold; }
          .metadata { margin-top: 20px; }
          .billing-info { display: flex; justify-content: space-between; margin-top: 30px; }
          .col { width: 48%; }
          table { width: 100%; border-collapse: collapse; margin-top: 40px; }
          th, td { border: 1px solid #ddd; padding: 12px; text-align: left; }
          th { background-color: #f2f2f2; }
          .total { text-align: right; font-size: 18px; font-weight: bold; margin-top: 30px; }
          .signatures { display: flex; justify-content: space-between; margin-top: 80px; }
          .signature-box { border-top: 1px solid #333; width: 40%; text-align: center; padding-top: 10px; }
        </style>
      </head>
      <body>
        <div class="header">
          <div>
            <div class="title">DELIVERY CHALLAN</div>
            <div>Mini ERP & CRM Portal</div>
          </div>
          <div style="text-align: right;">
            <div><strong>Challan No:</strong> ${challan.challanNumber}</div>
            <div><strong>Date:</strong> ${challan.createdAt.toLocaleDateString()}</div>
            <div><strong>Status:</strong> ${challan.status}</div>
          </div>
        </div>

        <div class="billing-info">
          <div class="col">
            <strong>Customer:</strong><br>
            ${challan.customer.name}<br>
            ${challan.customer.address}<br>
            Email: ${challan.customer.email}<br>
            Phone: ${challan.customer.phone}
          </div>
          <div class="col" style="text-align: right;">
            <strong>Dispatch From:</strong><br>
            ${challan.warehouse.name}<br>
            ${challan.warehouse.location}<br>
            <br>
            <strong>Created By:</strong> ${challan.createdByUser.name}
          </div>
        </div>

        <table>
          <thead>
            <tr>
              <th>SKU</th>
              <th>Product Name</th>
              <th>Qty</th>
              <th>Unit Price</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            ${challan.items
              .map(
                (item) => `
              <tr>
                <td>${item.productSkuSnapshot}</td>
                <td>${item.productNameSnapshot}</td>
                <td>${item.quantity}</td>
                <td>$${Number(item.unitPriceSnapshot).toFixed(2)}</td>
                <td>$${(Number(item.unitPriceSnapshot) * item.quantity).toFixed(2)}</td>
              </tr>
            `
              )
              .join('')}
          </tbody>
        </table>

        <div class="total">
          Total Dispatched Value: $${totalAmount.toFixed(2)}
        </div>

        <div class="signatures">
          <div class="signature-box">
            Authorized Signatory
          </div>
          <div class="signature-box">
            Received By (Customer Signature)
          </div>
        </div>
      </body>
      </html>
    `;

    res.setHeader('Content-Type', 'text/html');
    res.send(invoiceHTML);
  } catch (err) {
    next(err);
  }
};

export const cancelChallan = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'Session details not found');
    }

    const challan = await prisma.salesChallan.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!challan) throw new AppError(404, 'CHALLAN_NOT_FOUND', 'Challan not found');

    if (challan.status === 'CANCELLED') {
      throw new AppError(400, 'CHALLAN_ALREADY_CANCELLED', 'Challan is already cancelled');
    }

    const cancelledChallan = await prisma.$transaction(async (tx) => {
      // Revert stock levels if the challan was already CONFIRMED
      if (challan.status === 'CONFIRMED') {
        for (const item of challan.items) {
          const stock = await tx.stock.findUnique({
            where: {
              product_warehouse: {
                productId: item.productId,
                warehouseId: challan.warehouseId,
              },
            },
          });

          if (stock) {
            await tx.stock.update({
              where: { id: stock.id },
              data: { quantity: stock.quantity + item.quantity },
            });
          } else {
            await tx.stock.create({
              data: {
                productId: item.productId,
                warehouseId: challan.warehouseId,
                quantity: item.quantity,
              },
            });
          }

          // Log Stock Revert Movement
          await tx.stockMovement.create({
            data: {
              productId: item.productId,
              warehouseId: challan.warehouseId,
              quantityDelta: item.quantity,
              movementType: 'ADJUSTMENT',
              referenceId: item.id,
            },
          });
        }
      }

      // Update status to CANCELLED
      return await tx.salesChallan.update({
        where: { id },
        data: { status: 'CANCELLED' },
        include: {
          customer: { select: { name: true, code: true } },
          warehouse: { select: { name: true } },
          createdByUser: { select: { name: true } },
          confirmedByUser: { select: { name: true } },
        },
      });
    });

    res.json({ success: true, data: cancelledChallan });
  } catch (err) {
    next(err);
  }
};

export const getERPAnalytics = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const products = await prisma.product.findMany({
      include: {
        stocks: true,
      },
    });

    let lowStockCount = 0;
    let outOfStockCount = 0;
    let stockValue = 0;
    const lowStockItems: any[] = [];

    products.forEach((prod) => {
      const totalStock = prod.stocks.reduce((acc, curr) => acc + curr.quantity, 0);
      
      // Calculate Stock Value (Total Units * Unit Price)
      stockValue += totalStock * Number(prod.unitPrice);

      const isOutOfStock = totalStock === 0;
      const isLowStock = prod.stocks.length === 0 || prod.stocks.some((s) => s.quantity <= prod.minStockThreshold);

      if (isOutOfStock) {
        outOfStockCount++;
      }

      if (isLowStock) {
        lowStockCount++;
        lowStockItems.push({
          id: prod.id,
          sku: prod.sku,
          name: prod.name,
          currentStock: totalStock,
          threshold: prod.minStockThreshold,
        });
      }
    });

    const totalWarehouses = await prisma.warehouse.count();
    
    // Challans Status breakdown
    const draftChallans = await prisma.salesChallan.count({
      where: { status: 'DRAFT' },
    });
    const confirmedChallans = await prisma.salesChallan.count({
      where: { status: 'CONFIRMED' },
    });

    const recentChallans = await prisma.salesChallan.findMany({
      take: 5,
      include: {
        customer: { select: { name: true } },
        warehouse: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const recentMovements = await prisma.stockMovement.findMany({
      take: 5,
      include: {
        product: { select: { name: true, sku: true } },
        warehouse: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: {
        totalProducts: products.length,
        lowStockCount,
        outOfStockCount,
        stockValue,
        draftChallans,
        confirmedChallans,
        lowStockItems,
        totalWarehouses,
        recentChallans,
        recentMovements,
      },
    });
  } catch (err) {
    next(err);
  }
};
