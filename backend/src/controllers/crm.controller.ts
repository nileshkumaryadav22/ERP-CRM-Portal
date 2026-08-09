import { Response, NextFunction } from 'express';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middlewares/auth.js';
import { AppError } from '../middlewares/errors.js';

export const customerSchema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(6, 'Phone must be at least 6 digits'),
  address: z.string().min(5, 'Address is required'),
});

export const followUpSchema = z.object({
  contactType: z.enum(['CALL', 'EMAIL', 'MEETING'], {
    errorMap: () => ({ message: "Contact type must be 'CALL', 'EMAIL', or 'MEETING'" }),
  }),
  details: z.string().min(10, 'Details must be at least 10 characters'),
  scheduledAt: z.string().datetime('Invalid ISO datetime for scheduled date'),
});

export const getCustomers = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { search } = req.query;

    const whereClause: any = {};
    if (search) {
      const searchStr = String(search);
      whereClause.OR = [
        { name: { contains: searchStr } },
        { email: { contains: searchStr } },
        { code: { contains: searchStr } },
        { phone: { contains: searchStr } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where: whereClause,
      include: {
        _count: {
          select: { followUps: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json({
      success: true,
      data: customers,
    });
  } catch (err) {
    next(err);
  }
};

export const getCustomerById = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;

    const customer = await prisma.customer.findUnique({
      where: { id },
      include: {
        followUps: {
          include: {
            createdByUser: {
              select: { id: true, name: true, email: true },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer record not found');
    }

    res.json({
      success: true,
      data: customer,
    });
  } catch (err) {
    next(err);
  }
};

export const createCustomer = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { name, email, phone, address } = req.body;

    // Generate unique code
    const count = await prisma.customer.count();
    const code = `CUST-${(count + 1).toString().padStart(4, '0')}`;

    const customer = await prisma.customer.create({
      data: {
        code,
        name,
        email,
        phone,
        address,
      },
    });

    res.status(201).json({
      success: true,
      data: customer,
    });
  } catch (err) {
    next(err);
  }
};

export const updateCustomer = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params;
    const { name, email, phone, address } = req.body;

    const existing = await prisma.customer.findUnique({ where: { id } });
    if (!existing) {
      throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer record not found');
    }

    const customer = await prisma.customer.update({
      where: { id },
      data: {
        name,
        email,
        phone,
        address,
      },
    });

    res.json({
      success: true,
      data: customer,
    });
  } catch (err) {
    next(err);
  }
};

export const createFollowUp = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const { id } = req.params; // customerId
    const { contactType, details, scheduledAt } = req.body;
    const userId = req.user?.id;

    if (!userId) {
      throw new AppError(401, 'UNAUTHORIZED', 'User session details not found');
    }

    const customer = await prisma.customer.findUnique({ where: { id } });
    if (!customer) {
      throw new AppError(404, 'CUSTOMER_NOT_FOUND', 'Customer record not found');
    }

    const followUp = await prisma.customerFollowUp.create({
      data: {
        customerId: id,
        createdByUserId: userId,
        contactType,
        details,
        scheduledAt: new Date(scheduledAt),
      },
      include: {
        createdByUser: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    res.status(201).json({
      success: true,
      data: followUp,
    });
  } catch (err) {
    next(err);
  }
};

export const getCRMAnalytics = async (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  try {
    const totalCustomers = await prisma.customer.count();
    const now = new Date();

    // Active customers have at least 1 followUp record
    const activeCustomers = await prisma.customer.count({
      where: {
        followUps: {
          some: {}
        }
      }
    });

    const overdueFollowUps = await prisma.customerFollowUp.count({
      where: {
        scheduledAt: { lt: now },
      },
    });

    const recentFollowUps = await prisma.customerFollowUp.findMany({
      take: 5,
      include: {
        customer: { select: { name: true, id: true } },
        createdByUser: { select: { name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    const upcomingFollowUps = await prisma.customerFollowUp.findMany({
      where: {
        scheduledAt: { gte: now },
      },
      take: 5,
      include: {
        customer: { select: { name: true, id: true } },
        createdByUser: { select: { name: true } },
      },
      orderBy: { scheduledAt: 'asc' },
    });

    res.json({
      success: true,
      data: {
        totalCustomers,
        activeCustomers,
        overdueFollowUps,
        recentFollowUps,
        upcomingFollowUps,
      },
    });
  } catch (err) {
    next(err);
  }
};
