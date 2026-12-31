import {Router, type Response, type NextFunction} from 'express';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {
  Application,
  Event,
  Message,
  Notification,
  Organisation,
  SavedEvent,
  User,
  VolunteerProfile,
} from '../models/index.ts';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {authRateLimiter} from '../middleware/rateLimit.ts';
import {
  deleteAccountSchema,
  updateNotificationSettingsSchema,
  updatePasswordSchema,
  updatePrivacySettingsSchema,
} from '../validators/settings.ts';
import {normalizeNotificationSettings} from '../utils/notifications.ts';

const router = Router();
const BCRYPT_ROUNDS = 12;

// All settings routes require authentication
router.use(requireAuth);

/**
 * GET /api/settings/notifications
 * Returns the authenticated user's notification preferences (all default true)
 * and current profileVisibility.
 */
router.get(
  '/notifications',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const user = await User.findById(req.user!.id)
        .select('notificationSettings profileVisibility')
        .lean();

      if (!user) {
        res.status(404).json({message: 'User not found.'});
        return;
      }

      const settings = normalizeNotificationSettings(user.notificationSettings);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ...settings,
        profileVisibility: user.profileVisibility ?? 'everyone',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/settings/notifications
 * Updates one or more notification boolean preferences on the current User.
 */
router.put(
  '/notifications',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const parsed = updateNotificationSettingsSchema.parse(req.body ?? {});
      const user = await User.findById(req.user!.id).select('notificationSettings');
      if (!user) {
        res.status(404).json({message: 'User not found.'});
        return;
      }

      const current = normalizeNotificationSettings(user.notificationSettings);
      const nextSettings = {
        emailApplicationUpdates:
          parsed.emailApplicationUpdates ?? current.emailApplicationUpdates,
        inAppApplicationUpdates:
          parsed.inAppApplicationUpdates ?? current.inAppApplicationUpdates,
        inAppMessages: parsed.inAppMessages ?? current.inAppMessages,
        eventReminders: parsed.eventReminders ?? current.eventReminders,
      };

      user.notificationSettings = nextSettings;
      await user.save();

      res.status(200).json({
        ...nextSettings,
        message: 'Notification settings saved.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/settings/privacy
 * Volunteer-only endpoint to control profileVisibility.
 */
router.put(
  '/privacy',
  requireRole('volunteer'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {profileVisibility} = updatePrivacySettingsSchema.parse(req.body ?? {});
      const user = await User.findByIdAndUpdate(
        req.user!.id,
        {$set: {profileVisibility}},
        {new: true},
      )
        .select('profileVisibility')
        .lean();

      if (!user) {
        res.status(404).json({message: 'User not found.'});
        return;
      }

      res.status(200).json({
        profileVisibility: user.profileVisibility,
        message: 'Privacy settings saved.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/settings/password
 * Verifies currentPassword and updates passwordHash with bcrypt.
 */
router.put(
  '/password',
  authRateLimiter,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {currentPassword, newPassword} = updatePasswordSchema.parse(req.body ?? {});
      const user = await User.findById(req.user!.id).select('+passwordHash');
      if (!user) {
        res.status(404).json({message: 'User not found.'});
        return;
      }

      const isMatch = await bcrypt.compare(currentPassword, user.passwordHash);
      if (!isMatch) {
        res.status(400).json({message: 'Current password is incorrect.'});
        return;
      }

      user.passwordHash = await bcrypt.hash(newPassword, BCRYPT_ROUNDS);
      await user.save();

      res.status(200).json({
        updated: true,
        message: 'Password updated successfully.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/settings/account
 * Verifies password and deletes the user along with their profile, applications,
 * saved events, notifications, and messages. Refuses coordinator deletion with
 * 409 if any of their events have applications.
 */
router.delete(
  '/account',
  authRateLimiter,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {password} = deleteAccountSchema.parse(req.body ?? {});
      const user = await User.findById(req.user!.id).select('+passwordHash');
      if (!user) {
        res.status(404).json({message: 'User not found.'});
        return;
      }

      const isMatch = await bcrypt.compare(password, user.passwordHash);
      if (!isMatch) {
        res.status(401).json({message: 'Incorrect password.'});
        return;
      }

      const userObjectId = user._id as mongoose.Types.ObjectId;

      if (user.role === 'coordinator') {
        const myEvents = await Event.find({coordinator: userObjectId})
          .select('_id')
          .lean();
        const myEventIds = myEvents.map((ev) => ev._id);

        if (myEventIds.length > 0) {
          const appCount = await Application.countDocuments({event: {$in: myEventIds}});
          if (appCount > 0) {
            res.status(409).json({
              message: `Cannot delete account while your events have ${appCount} application${appCount === 1 ? '' : 's'}. Close or resolve those events first.`,
            });
            return;
          }

          await Promise.all([
            SavedEvent.deleteMany({event: {$in: myEventIds}}),
            Event.deleteMany({_id: {$in: myEventIds}, coordinator: userObjectId}),
          ]);
        }

        await Organisation.deleteMany({user: userObjectId});
      } else {
        const myApps = await Application.find({volunteer: userObjectId})
          .select('_id')
          .lean();
        const myAppIds = myApps.map((a) => a._id);

        await Promise.all([
          VolunteerProfile.deleteMany({user: userObjectId}),
          myAppIds.length > 0 ? Message.deleteMany({application: {$in: myAppIds}}) : Promise.resolve(),
          Application.deleteMany({volunteer: userObjectId}),
        ]);
      }

      await Promise.all([
        SavedEvent.deleteMany({user: userObjectId}),
        Notification.deleteMany({user: userObjectId}),
        Message.deleteMany({$or: [{from: userObjectId}, {to: userObjectId}]}),
        User.deleteOne({_id: userObjectId}),
      ]);

      res.status(200).json({
        deleted: true,
        message: 'Account deleted.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
