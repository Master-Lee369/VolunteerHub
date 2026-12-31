import {Router, type Response, type NextFunction} from 'express';
import mongoose, {type Types} from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {
  Application,
  Event,
  Message,
  Organisation,
  User,
  VolunteerProfile,
  type ApplicationStatus,
} from '../models/index.ts';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {messageRateLimiter} from '../middleware/rateLimit.ts';
import {
  createMessageSchema,
  messageApplicationIdParamSchema,
  messageThreadQuerySchema,
  messagesInboxQuerySchema,
} from '../validators/messages.ts';
import {createNotificationIfEnabled} from '../utils/notifications.ts';

interface AuthorizedThreadContext {
  application: {
    _id: Types.ObjectId;
    event: Types.ObjectId;
    volunteer: Types.ObjectId;
    status: ApplicationStatus;
  };
  event: {
    _id: Types.ObjectId;
    title: string;
    coordinator: Types.ObjectId;
  };
  isVolunteer: boolean;
  isCoordinator: boolean;
  otherUserId: Types.ObjectId;
}

async function resolveThreadAccess(
  applicationId: string,
  userId: string,
): Promise<{ctx?: AuthorizedThreadContext; status?: number; message?: string}> {
  const application = await Application.findById(applicationId)
    .select('event volunteer status')
    .lean();
  if (!application) {
    return {status: 404, message: 'Application not found.'};
  }

  const event = await Event.findById(application.event)
    .select('title coordinator')
    .lean();
  if (!event) {
    return {status: 404, message: 'Event not found.'};
  }

  const isVolunteer = application.volunteer.toString() === userId;
  const isCoordinator = event.coordinator.toString() === userId;

  if (!isVolunteer && !isCoordinator) {
    return {
      status: 403,
      message: 'You do not have permission to access messages for this application.',
    };
  }

  return {
    ctx: {
      application: {
        _id: application._id as Types.ObjectId,
        event: application.event as Types.ObjectId,
        volunteer: application.volunteer as Types.ObjectId,
        status: application.status,
      },
      event: {
        _id: event._id as Types.ObjectId,
        title: event.title,
        coordinator: event.coordinator as Types.ObjectId,
      },
      isVolunteer,
      isCoordinator,
      otherUserId: isVolunteer
        ? (event.coordinator as Types.ObjectId)
        : (application.volunteer as Types.ObjectId),
    },
  };
}

// ============================================================================
// 1. Thread endpoints mounted at /api/applications (both roles, strictly scoped)
// ============================================================================

export const applicationMessagesRouter = Router();

/**
 * GET /api/applications/:id/messages
 * Returns the message thread oldest first. Only the application's volunteer
 * and the event's coordinator are allowed.
 */
applicationMessagesRouter.get(
  '/:id/messages',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = messageApplicationIdParamSchema.parse(req.params);
      const {limit} = messageThreadQuerySchema.parse(req.query);
      const access = await resolveThreadAccess(id, req.user!.id);
      if (!access.ctx) {
        res.status(access.status!).json({message: access.message!});
        return;
      }

      const {application, event} = access.ctx;
      const newestFirst = await Message.find({application: application._id})
        .sort({createdAt: -1})
        .limit(limit)
        .select('application from to text read createdAt')
        .lean();
      const messages = newestFirst.reverse();

      const userIds = Array.from(
        new Set([
          application.volunteer.toString(),
          event.coordinator.toString(),
          ...messages.map((m) => m.from.toString()),
        ]),
      );

      const [users, profiles] = await Promise.all([
        User.find({_id: {$in: userIds}}).select('name role').lean(),
        VolunteerProfile.find({user: {$in: userIds}}).select('user avatar').lean(),
      ]);

      const userMap = new Map<string, {name: string; role: string}>();
      for (const u of users) {
        userMap.set(u._id.toString(), {name: u.name, role: u.role});
      }
      const avatarMap = new Map<string, string>();
      for (const p of profiles) {
        avatarMap.set(p.user.toString(), p.avatar ?? '');
      }

      const items = messages.map((m) => {
        const fromKey = m.from.toString();
        const sender = userMap.get(fromKey);
        return {
          id: m._id.toString(),
          applicationId: m.application.toString(),
          from: fromKey,
          fromName: sender?.name ?? 'User',
          fromRole: sender?.role ?? 'volunteer',
          fromAvatar: avatarMap.get(fromKey) ?? '',
          to: m.to.toString(),
          text: m.text,
          read: Boolean(m.read),
          isMine: fromKey === req.user!.id,
          createdAt: m.createdAt,
        };
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        applicationId: application._id.toString(),
        eventId: event._id.toString(),
        eventTitle: event.title,
        status: application.status,
        items,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/applications/:id/messages
 * Sends a message on an application thread (20/min per user rate limit) and
 * notifies the other participant.
 */
applicationMessagesRouter.post(
  '/:id/messages',
  requireAuth,
  messageRateLimiter,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = messageApplicationIdParamSchema.parse(req.params);
      const {text} = createMessageSchema.parse(req.body ?? {});

      const access = await resolveThreadAccess(id, req.user!.id);
      if (!access.ctx) {
        res.status(access.status!).json({message: access.message!});
        return;
      }

      const {application, event, isVolunteer, otherUserId} = access.ctx;
      const senderObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const [created, senderUser] = await Promise.all([
        Message.create({
          application: application._id,
          from: senderObjectId,
          to: otherUserId,
          text,
          read: false,
        }),
        User.findById(senderObjectId).select('name role').lean(),
      ]);

      const senderName = senderUser?.name?.trim() || (isVolunteer ? 'A volunteer' : 'Coordinator');
      const notificationLink = isVolunteer
        ? `/my-events/${event._id.toString()}/applicants`
        : '/my-applications';

      await createNotificationIfEnabled({
        user: otherUserId,
        type: 'message',
        text: `${senderName} sent a message about ${event.title}`,
        link: notificationLink,
        preferenceKey: 'inAppMessages',
      });

      res.status(201).json({
        item: {
          id: created._id.toString(),
          applicationId: created.application.toString(),
          from: created.from.toString(),
          fromName: senderName,
          fromRole: senderUser?.role ?? req.user!.role,
          to: created.to.toString(),
          text: created.text,
          read: false,
          isMine: true,
          createdAt: created.createdAt,
        },
        message: 'Message sent.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PATCH /api/applications/:id/messages/read
 * Marks the other side's unread messages in this thread as read.
 */
applicationMessagesRouter.patch(
  '/:id/messages/read',
  requireAuth,
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = messageApplicationIdParamSchema.parse(req.params);
      const access = await resolveThreadAccess(id, req.user!.id);
      if (!access.ctx) {
        res.status(access.status!).json({message: access.message!});
        return;
      }

      const currentUserObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const result = await Message.updateMany(
        {
          application: access.ctx.application._id,
          to: currentUserObjectId,
          from: {$ne: currentUserObjectId},
          read: false,
        },
        {$set: {read: true}},
      );

      res.status(200).json({
        applicationId: access.ctx.application._id.toString(),
        updatedCount: result.modifiedCount ?? 0,
        message: 'Messages marked as read.',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// Shared inbox aggregation helper
// ============================================================================

interface ThreadSummaryRow {
  _id: Types.ObjectId;
  lastMessage: string;
  lastMessageAt: Date;
  lastMessageFrom: Types.ObjectId;
  unreadCount: number;
}

async function aggregateThreadsForApplications(
  appIds: Types.ObjectId[],
  currentUserObjectId: Types.ObjectId,
): Promise<ThreadSummaryRow[]> {
  if (appIds.length === 0) return [];
  return Message.aggregate<ThreadSummaryRow>([
    {$match: {application: {$in: appIds}}},
    {$sort: {createdAt: -1}},
    {
      $group: {
        _id: '$application',
        lastMessage: {$first: '$text'},
        lastMessageAt: {$first: '$createdAt'},
        lastMessageFrom: {$first: '$from'},
        unreadCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  {$eq: ['$to', currentUserObjectId]},
                  {$ne: ['$from', currentUserObjectId]},
                  {$ne: ['$read', true]},
                ],
              },
              1,
              0,
            ],
          },
        },
      },
    },
    {$sort: {lastMessageAt: -1}},
  ]);
}

// ============================================================================
// 2. Coordinator inbox mounted at /api/coordinator/messages
// ============================================================================

export const coordinatorMessagesRouter = Router();

/**
 * GET /api/coordinator/messages
 * Coordinator inbox: one row per application with a message thread.
 */
coordinatorMessagesRouter.get(
  '/',
  requireAuth,
  requireRole('coordinator'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {page, limit} = messagesInboxQuerySchema.parse(req.query);
      const coordinatorObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const myEvents = await Event.find({coordinator: coordinatorObjectId})
        .select('title')
        .lean();

      if (myEvents.length === 0) {
        res.status(200).json({items: [], total: 0, unreadTotal: 0, page, limit});
        return;
      }

      const eventMap = new Map<string, string>();
      const eventIds: Types.ObjectId[] = [];
      for (const ev of myEvents) {
        eventMap.set(ev._id.toString(), ev.title);
        eventIds.push(ev._id as Types.ObjectId);
      }

      const applications = await Application.find({event: {$in: eventIds}})
        .select('event volunteer status')
        .lean();

      if (applications.length === 0) {
        res.status(200).json({items: [], total: 0, unreadTotal: 0, page, limit});
        return;
      }

      const appMap = new Map<string, (typeof applications)[number]>();
      const appIds: Types.ObjectId[] = [];
      for (const app of applications) {
        appMap.set(app._id.toString(), app);
        appIds.push(app._id as Types.ObjectId);
      }

      const allThreadRows = await aggregateThreadsForApplications(appIds, coordinatorObjectId);
      const unreadTotal = allThreadRows.reduce((sum, row) => sum + row.unreadCount, 0);
      const total = allThreadRows.length;
      const skip = (page - 1) * limit;
      const threadRows = allThreadRows.slice(skip, skip + limit);
      const volunteerIds = Array.from(
        new Set(
          threadRows
            .map((row) => appMap.get(row._id.toString())?.volunteer.toString())
            .filter((v): v is string => Boolean(v)),
        ),
      );

      const [volUsers, volProfiles] = await Promise.all([
        volunteerIds.length > 0
          ? User.find({_id: {$in: volunteerIds}}).select('name').lean()
          : Promise.resolve([]),
        volunteerIds.length > 0
          ? VolunteerProfile.find({user: {$in: volunteerIds}})
              .select('user avatar')
              .lean()
          : Promise.resolve([]),
      ]);

      const userNameMap = new Map<string, string>();
      for (const u of volUsers) userNameMap.set(u._id.toString(), u.name);
      const avatarMap = new Map<string, string>();
      for (const p of volProfiles) avatarMap.set(p.user.toString(), p.avatar ?? '');

      const items = threadRows
        .map((row) => {
          const appId = row._id.toString();
          const app = appMap.get(appId);
          if (!app) return null;
          const volId = app.volunteer.toString();
          const evId = app.event.toString();

          return {
            applicationId: appId,
            eventId: evId,
            eventTitle: eventMap.get(evId) ?? 'Event',
            volunteerId: volId,
            volunteerName: userNameMap.get(volId) ?? 'Volunteer',
            volunteerAvatar: avatarMap.get(volId) ?? '',
            lastMessage: row.lastMessage,
            lastMessageAt: row.lastMessageAt,
            lastMessageFromMe: row.lastMessageFrom.toString() === req.user!.id,
            unreadCount: row.unreadCount,
            status: app.status,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({items, total, unreadTotal, page, limit});
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// 3. Volunteer inbox mounted at /api/messages
// ============================================================================

export const volunteerMessagesRouter = Router();

/**
 * GET /api/messages/mine
 * Volunteer inbox: one row per own application with a message thread.
 */
volunteerMessagesRouter.get(
  '/mine',
  requireAuth,
  requireRole('volunteer'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {page, limit} = messagesInboxQuerySchema.parse(req.query);
      const volunteerObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const applications = await Application.find({volunteer: volunteerObjectId})
        .select('event status')
        .lean();

      if (applications.length === 0) {
        res.status(200).json({items: [], total: 0, unreadTotal: 0, page, limit});
        return;
      }

      const appMap = new Map<string, (typeof applications)[number]>();
      const appIds: Types.ObjectId[] = [];
      for (const app of applications) {
        appMap.set(app._id.toString(), app);
        appIds.push(app._id as Types.ObjectId);
      }

      const allThreadRows = await aggregateThreadsForApplications(appIds, volunteerObjectId);
      const unreadTotal = allThreadRows.reduce((sum, row) => sum + row.unreadCount, 0);
      const total = allThreadRows.length;
      const skip = (page - 1) * limit;
      const threadRows = allThreadRows.slice(skip, skip + limit);
      const eventIds = Array.from(
        new Set(
          threadRows
            .map((row) => appMap.get(row._id.toString())?.event.toString())
            .filter((v): v is string => Boolean(v)),
        ),
      );

      const events =
        eventIds.length > 0
          ? await Event.find({_id: {$in: eventIds}})
              .select('title coordinator')
              .lean()
          : [];

      const eventMap = new Map<string, (typeof events)[number]>();
      const coordinatorIds: Types.ObjectId[] = [];
      for (const ev of events) {
        eventMap.set(ev._id.toString(), ev);
        coordinatorIds.push(ev.coordinator as Types.ObjectId);
      }

      const [coordUsers, orgs] = await Promise.all([
        coordinatorIds.length > 0
          ? User.find({_id: {$in: coordinatorIds}}).select('name').lean()
          : Promise.resolve([]),
        coordinatorIds.length > 0
          ? Organisation.find({user: {$in: coordinatorIds}})
              .select('user name logo')
              .lean()
          : Promise.resolve([]),
      ]);

      const coordNameMap = new Map<string, string>();
      for (const u of coordUsers) coordNameMap.set(u._id.toString(), u.name);
      const orgMap = new Map<string, {name: string; logo: string}>();
      for (const o of orgs) orgMap.set(o.user.toString(), {name: o.name, logo: o.logo ?? ''});

      const items = threadRows
        .map((row) => {
          const appId = row._id.toString();
          const app = appMap.get(appId);
          if (!app) return null;
          const evId = app.event.toString();
          const ev = eventMap.get(evId);
          const coordId = ev?.coordinator.toString() ?? '';
          const org = coordId ? orgMap.get(coordId) : undefined;

          return {
            applicationId: appId,
            eventId: evId,
            eventTitle: ev?.title ?? 'Event',
            coordinatorId: coordId,
            coordinatorName: coordNameMap.get(coordId) ?? 'Coordinator',
            organiserName: org?.name ?? coordNameMap.get(coordId) ?? 'VolunteerHub Organiser',
            organiserLogo: org?.logo ?? '',
            lastMessage: row.lastMessage,
            lastMessageAt: row.lastMessageAt,
            lastMessageFromMe: row.lastMessageFrom.toString() === req.user!.id,
            unreadCount: row.unreadCount,
            status: app.status,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({items, total, unreadTotal, page, limit});
    } catch (err) {
      next(err);
    }
  },
);
