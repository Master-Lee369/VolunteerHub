import {Router, type Request, type Response, type NextFunction} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {getJwtSecret, env} from '../config/env.ts';
import {isDatabaseConnected} from '../config/db.ts';
import {User, VolunteerProfile, Organisation, type UserRole} from '../models/index.ts';
import {requireAuth, type AuthenticatedRequest} from '../middleware/auth.ts';
import {authRateLimiter} from '../middleware/rateLimit.ts';
import {registerSchema, loginSchema, updateMeSchema} from '../validators/auth.ts';

const router = Router();
const BCRYPT_ROUNDS = 12;
const DUMMY_BCRYPT_HASH = '$2a$12$R9h/cIPz0gi.URNNX3kh2OPST9/PgBkqquzi.Ss7KIUgO2t0jWMUW';

function signToken(userId: string, role: UserRole): string {
  return jwt.sign({sub: userId, role}, getJwtSecret(), {
    algorithm: 'HS256',
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function formatSafeUser(user: {
  _id: {toString(): string};
  name: string;
  email: string;
  role: UserRole;
  createdAt?: Date;
  updatedAt?: Date;
}) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
}

/**
 * POST /api/auth/register
 * Creates a new user account, hashes the password with bcrypt, provisions an
 * initial VolunteerProfile or Organisation document, and returns a Bearer JWT.
 */
router.post(
  '/register',
  authRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({
          message: 'Database is not connected yet. Please configure MONGODB_URI and try again.',
        });
        return;
      }

      const data = registerSchema.parse(req.body);

      const existing = await User.findOne({email: data.email}).select('_id');
      if (existing) {
        res.status(409).json({message: 'An account with this email already exists.'});
        return;
      }

      const passwordHash = await bcrypt.hash(data.password, BCRYPT_ROUNDS);

      const user = await User.create({
        name: data.name,
        email: data.email,
        passwordHash,
        role: data.role,
      });

      let organisationName: string | undefined;
      if (data.role === 'volunteer') {
        await VolunteerProfile.create({user: user._id});
      } else {
        organisationName = data.organisationName || `${data.name}'s Organisation`;
        await Organisation.create({
          user: user._id,
          name: organisationName,
        });
      }

      const token = signToken(user._id.toString(), user.role);

      res.status(201).json({
        token,
        user: {
          ...formatSafeUser(user),
          ...(organisationName ? {organisationName} : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/auth/login
 * Authenticates a user by email and password and returns a Bearer JWT.
 */
router.post(
  '/login',
  authRateLimiter,
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({
          message: 'Database is not connected yet. Please configure MONGODB_URI and try again.',
        });
        return;
      }

      const data = loginSchema.parse(req.body);

      const user = await User.findOne({email: data.email}).select('+passwordHash');
      const isMatch = await bcrypt.compare(
        data.password,
        user ? user.passwordHash : DUMMY_BCRYPT_HASH,
      );
      if (!user || !isMatch) {
        res.status(401).json({message: 'Invalid email or password.'});
        return;
      }

      let organisationName: string | undefined;
      let avatar: string | undefined;
      if (user.role === 'coordinator') {
        const org = await Organisation.findOne({user: user._id}).select('name');
        organisationName = org?.name;
      } else {
        const profile = await VolunteerProfile.findOne({user: user._id}).select('avatar').lean();
        if (profile?.avatar) avatar = profile.avatar;
      }

      const token = signToken(user._id.toString(), user.role);

      res.status(200).json({
        token,
        user: {
          ...formatSafeUser(user),
          ...(organisationName ? {organisationName} : {}),
          ...(avatar ? {avatar} : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/auth/me
 * Returns the authenticated user's profile snapshot.
 */
router.get(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const currentUser = req.user!;
      let organisationName: string | undefined;
      let avatar: string | undefined;
      if (currentUser.role === 'coordinator') {
        const org = await Organisation.findOne({user: currentUser.id}).select('name');
        organisationName = org?.name;
      } else {
        const profile = await VolunteerProfile.findOne({user: currentUser.id}).select('avatar').lean();
        if (profile?.avatar) avatar = profile.avatar;
      }

      res.status(200).json({
        user: {
          ...currentUser,
          ...(organisationName ? {organisationName} : {}),
          ...(avatar ? {avatar} : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PATCH /api/auth/me
 * Updates allowed fields for the authenticated user (never role or passwordHash).
 */
router.patch(
  '/me',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      const currentUser = req.user!;
      const data = updateMeSchema.parse(req.body);

      const updates: {name?: string} = {};
      if (typeof data.name === 'string') {
        updates.name = data.name;
      }

      let updatedUser = await User.findByIdAndUpdate(
        currentUser.id,
        {$set: updates},
        {new: true, runValidators: true},
      ).select('name email role createdAt updatedAt');

      if (!updatedUser) {
        res.status(404).json({message: 'Account not found.'});
        return;
      }

      let organisationName: string | undefined;
      if (currentUser.role === 'coordinator') {
        if (typeof data.organisationName === 'string' && data.organisationName.length > 0) {
          const org = await Organisation.findOneAndUpdate(
            {user: currentUser.id},
            {$set: {name: data.organisationName}},
            {new: true, upsert: true, runValidators: true},
          ).select('name');
          organisationName = org?.name;
        } else {
          const org = await Organisation.findOne({user: currentUser.id}).select('name');
          organisationName = org?.name;
        }
      }

      res.status(200).json({
        user: {
          ...formatSafeUser(updatedUser),
          ...(organisationName ? {organisationName} : {}),
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
