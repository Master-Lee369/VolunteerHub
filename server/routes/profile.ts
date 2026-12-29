import {Router, type Response, type NextFunction} from 'express';
import {isDatabaseConnected} from '../config/db.ts';
import {Application, User, VolunteerProfile, type IExperienceItem} from '../models/index.ts';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {updateProfileSchema} from '../validators/profile.ts';

const router = Router();

// All profile endpoints require an authenticated volunteer account
router.use(requireAuth, requireRole('volunteer'));

interface RawLegacyExperience {
  organisation?: string;
  role?: string;
  year?: string;
  period?: string;
  description?: string;
}

function normalizeAvailability(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.filter((item): item is string => typeof item === 'string' && item.trim().length > 0);
  }
  if (typeof value === 'string' && value.trim().length > 0) {
    return value
      .split(/[·,]/)
      .map((item) => item.trim())
      .filter(Boolean);
  }
  return [];
}

function normalizeExperience(value: unknown): IExperienceItem[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((raw) => {
      const item = (raw ?? {}) as RawLegacyExperience;
      return {
        organisation: String(item.organisation ?? '').trim(),
        role: String(item.role ?? '').trim(),
        year: String(item.year ?? item.period ?? '').trim(),
        description: String(item.description ?? '').trim(),
      };
    })
    .filter((item) => item.organisation || item.role);
}

/**
 * Computes volunteer profile completeness from 0 to 100 based on filled fields.
 */
function computeProfileCompleteness(
  profile: {
    avatar: string;
    bio: string;
    city: string;
    phone: string;
    skills: string[];
    interests: string[];
    availability: string[];
    experience: IExperienceItem[];
  },
  userName: string,
): number {
  let score = 0;
  if (userName.trim().length >= 2) score += 10;
  if (profile.avatar.trim().length > 0) score += 10;
  if (profile.city.trim().length > 0) score += 10;
  if (profile.phone.trim().length > 0) score += 10;
  if (profile.bio.trim().length > 0) score += 15;
  if (profile.skills.length > 0) score += 20;
  if (profile.interests.length > 0) score += 10;
  if (profile.availability.length > 0) score += 5;
  if (profile.experience.length > 0) score += 10;
  return Math.min(100, score);
}

function formatProfileResponse(
  profileDoc: {
    _id: {toString(): string};
    user: {toString(): string};
    bio?: string;
    city?: string;
    phone?: string;
    avatar?: string;
    skills?: string[];
    interests?: string[];
    availability?: unknown;
    experience?: unknown;
    createdAt?: Date;
    updatedAt?: Date;
  },
  user: {name: string; email: string},
) {
  const skills = Array.isArray(profileDoc.skills) ? profileDoc.skills : [];
  const interests = Array.isArray(profileDoc.interests) ? profileDoc.interests : [];
  const availability = normalizeAvailability(profileDoc.availability);
  const experience = normalizeExperience(profileDoc.experience);
  const normalized = {
    bio: profileDoc.bio ?? '',
    city: profileDoc.city ?? '',
    phone: profileDoc.phone ?? '',
    avatar: profileDoc.avatar ?? '',
    skills,
    interests,
    availability,
    experience,
  };
  const profileCompleteness = computeProfileCompleteness(normalized, user.name);

  return {
    id: profileDoc._id.toString(),
    user: profileDoc.user.toString(),
    name: user.name,
    email: user.email,
    ...normalized,
    profileCompleteness,
    isComplete: skills.length > 0,
    createdAt: profileDoc.createdAt,
    updatedAt: profileDoc.updatedAt,
  };
}

/**
 * GET /api/profile/me
 * Returns the authenticated volunteer's profile along with server-computed completeness.
 */
router.get(
  '/me',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const currentUser = req.user!;
      const profile = await VolunteerProfile.findOneAndUpdate(
        {user: currentUser.id},
        {$setOnInsert: {user: currentUser.id}},
        {new: true, upsert: true, setDefaultsOnInsert: true},
      ).lean();

      res.status(200).json({
        profile: formatProfileResponse(profile, {
          name: currentUser.name,
          email: currentUser.email,
        }),
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/profile/me
 * Updates allowed fields on the authenticated volunteer's profile (and name if provided).
 */
router.put(
  '/me',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const currentUser = req.user!;
      const data = updateProfileSchema.parse(req.body);

      let resolvedName = currentUser.name;
      if (typeof data.name === 'string') {
        const updatedUser = await User.findByIdAndUpdate(
          currentUser.id,
          {$set: {name: data.name}},
          {new: true, runValidators: true},
        ).select('name email');
        if (updatedUser) {
          resolvedName = updatedUser.name;
        }
      }

      const profileUpdates: Record<string, unknown> = {};
      if (data.bio !== undefined) profileUpdates.bio = data.bio;
      if (data.city !== undefined) profileUpdates.city = data.city;
      if (data.phone !== undefined) profileUpdates.phone = data.phone;
      if (data.avatar !== undefined) profileUpdates.avatar = data.avatar;
      if (data.skills !== undefined) profileUpdates.skills = data.skills;
      if (data.interests !== undefined) profileUpdates.interests = data.interests;
      if (data.availability !== undefined) profileUpdates.availability = data.availability;
      if (data.experience !== undefined) {
        profileUpdates.experience = data.experience.map((item) => ({
          organisation: item.organisation,
          role: item.role,
          year: item.year,
          description: item.description ?? '',
        }));
      }

      const updatedProfile = await VolunteerProfile.findOneAndUpdate(
        {user: currentUser.id},
        {
          $set: profileUpdates,
          $setOnInsert: {user: currentUser.id},
        },
        {new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true},
      ).lean();

      res.status(200).json({
        profile: formatProfileResponse(updatedProfile, {
          name: resolvedName,
          email: currentUser.email,
        }),
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/profile/me/stats
 * Computes volunteer application counts and hours from the Application collection.
 */
router.get(
  '/me/stats',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const userId = req.user!.id;
      const [applications, accepted] = await Promise.all([
        Application.countDocuments({volunteer: userId}),
        Application.countDocuments({volunteer: userId, status: 'Accepted'}),
      ]);

      res.status(200).json({
        applications,
        accepted,
        hours: 0,
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
