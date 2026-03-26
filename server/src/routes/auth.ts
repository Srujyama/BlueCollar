import { Router } from 'express';
import bcrypt from 'bcryptjs';
import prisma from '../utils/prisma.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ValidationError, UnauthorizedError, NotFoundError } from '../utils/AppError.js';
import { authenticate, generateToken } from '../middleware/auth.js';

const router = Router();

// POST /api/auth/register
router.post('/register', asyncHandler(async (req, res) => {
  const { email, password, firstName, lastName, companyName, companyAddress, primaryTrade } = req.body;

  if (!email || !password || !firstName || !lastName || !companyName) {
    throw new ValidationError('email, password, firstName, lastName, and companyName are required');
  }

  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new ValidationError('A user with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const result = await prisma.$transaction(async (tx) => {
    const company = await tx.company.create({
      data: {
        name: companyName,
        address: companyAddress,
        primaryTrade,
      },
    });

    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        firstName,
        lastName,
        role: 'OWNER',
        companyId: company.id,
      },
    });

    return { user, company };
  });

  const token = generateToken({
    userId: result.user.id,
    companyId: result.company.id,
    email: result.user.email,
    role: result.user.role,
  });

  res.status(201).json({
    token,
    user: {
      id: result.user.id,
      email: result.user.email,
      firstName: result.user.firstName,
      lastName: result.user.lastName,
      role: result.user.role,
    },
    company: {
      id: result.company.id,
      name: result.company.name,
    },
  });
}));

// POST /api/auth/login
router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  if (!email || !password) {
    throw new ValidationError('email and password are required');
  }

  const user = await prisma.user.findUnique({
    where: { email },
    include: { company: true },
  });

  if (!user) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const validPassword = await bcrypt.compare(password, user.passwordHash);
  if (!validPassword) {
    throw new UnauthorizedError('Invalid email or password');
  }

  const token = generateToken({
    userId: user.id,
    companyId: user.companyId,
    email: user.email,
    role: user.role,
  });

  res.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    company: {
      id: user.company.id,
      name: user.company.name,
    },
  });
}));

// GET /api/auth/me
router.get('/me', authenticate, asyncHandler(async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: req.user!.userId },
    include: { company: true },
  });

  if (!user) {
    throw new NotFoundError('User');
  }

  res.json({
    user: {
      id: user.id,
      email: user.email,
      firstName: user.firstName,
      lastName: user.lastName,
      role: user.role,
    },
    company: {
      id: user.company.id,
      name: user.company.name,
      address: user.company.address,
      primaryTrade: user.company.primaryTrade,
      employeeCount: user.company.employeeCount,
    },
  });
}));

export default router;
