import {Router, type Response, type NextFunction} from 'express';
import mongoose from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {Event, SavedEvent} from '../models/index.ts';
import {requireAuth, type AuthenticatedRequest} from '../middleware/auth.ts';
import {savedQuerySchema} from '../validators/events.ts';
import {
  formatEventSummary,
  getAcceptedCountsByEventIds,
  getOrganisersByCoordinatorIds,
  getVolunteerApplicationStatusMap,
  type RawEventDoc,
} from '../utils/eventHelpers.ts';

const router = Router();

// All saved-events endpoints require authentication
router.use(requireAuth);

/**
 * GET /api/saved
 * Returns published events saved by the authenticated user, most recently saved first.
 */
router.get(
  '/',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {page, limit} = savedQuerySchema.parse(req.query);
      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const savedDocs = await SavedEvent.find({user: userObjectId})
        .sort({createdAt: -1})
        .select('event createdAt')
        .lean();

      if (savedDocs.length === 0) {
        res.status(200).json({items: [], total: 0, page});
        return;
      }

      const savedAtMap = new Map<string, Date>();
      const savedOrderIds = savedDocs.map((doc) => {
        const key = doc.event.toString();
        savedAtMap.set(key, doc.createdAt);
        return doc.event;
      });

      const publishedEvents = (await Event.find({
        _id: {$in: savedOrderIds},
        status: 'published',
      }).lean()) as unknown as RawEventDoc[];

      const eventMap = new Map<string, RawEventDoc>();
      for (const ev of publishedEvents) {
        eventMap.set(ev._id.toString(), ev);
      }

      // Preserve the user's most-recently-saved ordering and exclude unpublished/deleted events
      const orderedEvents = savedOrderIds
        .map((id) => eventMap.get(id.toString()))
        .filter((ev): ev is RawEventDoc => Boolean(ev));

      const total = orderedEvents.length;
      const skip = (page - 1) * limit;
      const pageEvents = orderedEvents.slice(skip, skip + limit);

      const pageEventIds = pageEvents.map((ev) => ev._id);
      const coordinatorIds = pageEvents.map((ev) => ev.coordinator);

      const [acceptedMap, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(pageEventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(req.user!.id, req.user!.role, pageEventIds),
      ]);

      const items = pageEvents.map((ev) => ({
        ...formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount: acceptedMap.get(ev._id.toString()) ?? 0,
          isSaved: true,
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null,
        }),
        savedAt: savedAtMap.get(ev._id.toString()) ?? null,
      }));

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        items,
        total,
        page,
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
