import {Router, type Response, type NextFunction} from 'express';
import mongoose from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {Notification} from '../models/index.ts';
import {requireAuth, type AuthenticatedRequest} from '../middleware/auth.ts';
import {
  notificationIdParamSchema,
  notificationsQuerySchema,
} from '../validators/notifications.ts';

const router = Router();

// Every notification route requires auth and scopes strictly to req.user.id
router.use(requireAuth);

const APPLICATION_NOTIFICATION_TYPES = [
  'application_received',
  'application_status',
  'application_update',
  'message',
];

const EVENT_NOTIFICATION_TYPES = [
  'event_published',
  'event_updated',
  'event_date_changed',
  'event_closed',
  'event_deleted',
  'event_reminder',
];

function serializeNotification(doc: {
  _id: mongoose.Types.ObjectId;
  type: string;
  text: string;
  read: boolean;
  link: string;
  createdAt: Date;
}) {
  return {
    id: doc._id.toString(),
    type: doc.type,
    text: doc.text,
    read: Boolean(doc.read),
    link: doc.link || '',
    createdAt: doc.createdAt,
  };
}

/**
 * GET /api/notifications/unread-count
 * Cheap unread counter polled by the navbar bell.
 */
router.get(
  '/unread-count',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const unreadCount = await Notification.countDocuments({
        user: userObjectId,
        read: false,
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({unreadCount});
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/notifications?filter=all|unread|applications|events&page=&limit=
 * Returns newest-first notifications owned by the current user.
 */
router.get(
  '/',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const query = notificationsQuerySchema.parse(req.query);
      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const filterQuery: Record<string, unknown> = {user: userObjectId};
      if (query.filter === 'unread') {
        filterQuery.read = false;
      } else if (query.filter === 'applications') {
        filterQuery.type = {$in: APPLICATION_NOTIFICATION_TYPES};
      } else if (query.filter === 'events') {
        filterQuery.type = {$in: EVENT_NOTIFICATION_TYPES};
      }

      const skip = (query.page - 1) * query.limit;

      const [docs, total, unreadCount] = await Promise.all([
        Notification.find(filterQuery)
          .sort({createdAt: -1})
          .skip(skip)
          .limit(query.limit)
          .select('type text read link createdAt')
          .lean(),
        Notification.countDocuments(filterQuery),
        Notification.countDocuments({user: userObjectId, read: false}),
      ]);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        items: docs.map(serializeNotification),
        unreadCount,
        total,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/notifications/read-all
 * Marks all unread notifications belonging to the current user as read.
 */
router.post(
  '/read-all',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const result = await Notification.updateMany(
        {user: userObjectId, read: false},
        {$set: {read: true}},
      );

      res.status(200).json({
        updatedCount: result.modifiedCount ?? 0,
        unreadCount: 0,
        message: 'All notifications marked as read.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PATCH /api/notifications/:id/read
 * Marks a single owned notification as read.
 */
router.patch(
  '/:id/read',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = notificationIdParamSchema.parse(req.params);
      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const updated = await Notification.findOneAndUpdate(
        {_id: new mongoose.Types.ObjectId(id), user: userObjectId},
        {$set: {read: true}},
        {new: true},
      )
        .select('type text read link createdAt')
        .lean();

      if (!updated) {
        res.status(404).json({message: 'Notification not found.'});
        return;
      }

      const unreadCount = await Notification.countDocuments({
        user: userObjectId,
        read: false,
      });

      res.status(200).json({
        notification: serializeNotification(updated),
        unreadCount,
        message: 'Notification marked as read.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/notifications/:id
 * Deletes a single owned notification.
 */
router.delete(
  '/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = notificationIdParamSchema.parse(req.params);
      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const deleted = await Notification.findOneAndDelete({
        _id: new mongoose.Types.ObjectId(id),
        user: userObjectId,
      })
        .select('_id')
        .lean();

      if (!deleted) {
        res.status(404).json({message: 'Notification not found.'});
        return;
      }

      const unreadCount = await Notification.countDocuments({
        user: userObjectId,
        read: false,
      });

      res.status(200).json({
        deleted: true,
        id,
        unreadCount,
        message: 'Notification deleted.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
