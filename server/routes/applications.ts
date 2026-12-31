import {Router, type Response, type NextFunction} from 'express';
import mongoose, {type Types} from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {
  Application,
  Event,
  Message,
  type ApplicationStatus,
  type IStatusHistoryEntry,
} from '../models/index.ts';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  applicationIdParamSchema,
  myApplicationsQuerySchema,
} from '../validators/applications.ts';
import {
  checkLocalCoverExists,
  getCategoryFallbackGradient,
  getOrganisersByCoordinatorIds,
} from '../utils/eventHelpers.ts';

const router = Router();

// All routes in this router are strictly for authenticated volunteers operating on their own data
router.use(requireAuth, requireRole('volunteer'));

const WITHDRAWABLE_STATUSES: ApplicationStatus[] = ['Reviewing', 'Shortlisted'];

interface LatestMessageAggRow {
  _id: Types.ObjectId;
  messageId: Types.ObjectId;
  text: string;
  from: Types.ObjectId;
  createdAt: Date;
}

/**
 * GET /api/applications/mine?status=
 * Returns the authenticated volunteer's own applications with event summaries,
 * organiser info, statusHistory, latest coordinator message (if any), and
 * status counts across all of their applications.
 */
router.get(
  '/mine',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const query = myApplicationsQuerySchema.parse(req.query);
      const volunteerObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const countRows = await Application.aggregate<{_id: ApplicationStatus; count: number}>([
        {$match: {volunteer: volunteerObjectId}},
        {$group: {_id: '$status', count: {$sum: 1}}},
      ]);

      const counts: Record<'all' | ApplicationStatus, number> = {
        all: 0,
        Reviewing: 0,
        Shortlisted: 0,
        Accepted: 0,
        Rejected: 0,
      };
      for (const row of countRows) {
        if (row._id in counts) {
          counts[row._id] = row.count;
          counts.all += row.count;
        }
      }

      const filter: Record<string, unknown> = {volunteer: volunteerObjectId};
      if (query.status) {
        filter.status = query.status;
      }

      const skip = (query.page - 1) * query.limit;
      const total = query.status ? counts[query.status] : counts.all;

      const applications = await Application.find(filter)
        .sort({createdAt: -1})
        .skip(skip)
        .limit(query.limit)
        .lean();

      const appIds = applications.map((app) => app._id as Types.ObjectId);
      const eventIds = Array.from(
        new Map(applications.map((app) => [app.event.toString(), app.event])).values(),
      );

      const [events, latestMessageRows] = await Promise.all([
        eventIds.length > 0
          ? Event.find({_id: {$in: eventIds}})
              .select('title date startTime endTime location coverImage category coordinator')
              .lean()
          : Promise.resolve([]),
        appIds.length > 0
          ? Message.aggregate<LatestMessageAggRow>([
              {
                $match: {
                  application: {$in: appIds},
                  to: volunteerObjectId,
                  from: {$ne: volunteerObjectId},
                },
              },
              {$sort: {createdAt: -1}},
              {
                $group: {
                  _id: '$application',
                  messageId: {$first: '$_id'},
                  text: {$first: '$text'},
                  from: {$first: '$from'},
                  createdAt: {$first: '$createdAt'},
                },
              },
            ])
          : Promise.resolve([]),
      ]);

      const coordinatorIds = events.map((ev) => ev.coordinator);
      const organiserMap = await getOrganisersByCoordinatorIds(coordinatorIds);

      const eventMap = new Map<string, (typeof events)[number]>();
      for (const ev of events) {
        eventMap.set(ev._id.toString(), ev);
      }

      const messageMap = new Map<string, LatestMessageAggRow>();
      for (const row of latestMessageRows) {
        messageMap.set(row._id.toString(), row);
      }

      const items = applications.map((app) => {
        const appId = app._id.toString();
        const ev = eventMap.get(app.event.toString());
        const organiser = ev
          ? organiserMap.get(ev.coordinator.toString()) ?? {
              id: ev.coordinator.toString(),
              name: 'VolunteerHub Organiser',
              description: '',
              website: '',
              logo: '',
            }
          : null;

        const coverImage = ev?.coverImage ?? '';
        const latestMsg = messageMap.get(appId);
        const statusHistory: IStatusHistoryEntry[] =
          app.statusHistory && app.statusHistory.length > 0
            ? app.statusHistory
            : [{status: app.status, at: app.createdAt}];

        return {
          id: appId,
          status: app.status,
          message: app.message ?? '',
          statusHistory,
          createdAt: app.createdAt,
          updatedAt: app.updatedAt,
          latestCoordinatorMessage: latestMsg
            ? {
                id: latestMsg.messageId.toString(),
                text: latestMsg.text,
                from: latestMsg.from.toString(),
                createdAt: latestMsg.createdAt,
              }
            : null,
          event: ev
            ? {
                id: ev._id.toString(),
                title: ev.title,
                date: ev.date,
                startTime: ev.startTime,
                endTime: ev.endTime,
                location: ev.location,
                coverImage,
                coverFallbackGradient: getCategoryFallbackGradient(ev.category),
                coverImageExists: checkLocalCoverExists(coverImage),
                category: ev.category,
                organiserName: organiser?.name ?? 'VolunteerHub Organiser',
                organiser,
              }
            : null,
        };
      });

      res.status(200).json({items, counts, total, page: query.page, limit: query.limit});
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/applications/:id
 * Withdraws the authenticated volunteer's own application only while its status
 * is Reviewing or Shortlisted. Never exposes or modifies another volunteer's record.
 */
router.delete(
  '/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = applicationIdParamSchema.parse(req.params);
      const volunteerObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const appObjectId = new mongoose.Types.ObjectId(id);

      // Atomic conditional delete scoped to owner and withdrawable statuses
      const deleted = await Application.findOneAndDelete({
        _id: appObjectId,
        volunteer: volunteerObjectId,
        status: {$in: WITHDRAWABLE_STATUSES},
      }).lean();

      if (!deleted) {
        const ownApplication = await Application.findOne({
          _id: appObjectId,
          volunteer: volunteerObjectId,
        })
          .select('status')
          .lean();

        if (!ownApplication) {
          res.status(404).json({message: 'Application not found.'});
          return;
        }

        res.status(400).json({
          message: `Cannot withdraw an application with status ${ownApplication.status}. Only Reviewing or Shortlisted applications can be withdrawn.`,
        });
        return;
      }

      await Message.deleteMany({application: deleted._id});

      res.status(200).json({
        withdrawn: true,
        applicationId: id,
        message: 'Application withdrawn.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
