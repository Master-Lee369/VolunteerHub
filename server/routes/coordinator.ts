import {Router, type Response, type NextFunction} from 'express';
import mongoose, {type Types} from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {
  Application,
  Event,
  Message,
  Organisation,
  SavedEvent,
  User,
  VolunteerProfile,
  type ApplicationStatus,
  type IEvent,
} from '../models/index.ts';
import {
  canCoordinatorViewVolunteerProfile,
  createNotificationIfEnabled,
  createNotificationsBulkIfEnabled,
  type NotificationPayload,
} from '../utils/notifications.ts';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  bulkUpdateApplicationStatusSchema,
  coordinatorEventsQuerySchema,
  createCoordinatorEventSchema,
  eventApplicantsQuerySchema,
  objectIdParamSchema,
  updateApplicationNotesSchema,
  updateApplicationStatusSchema,
  updateCoordinatorEventSchema,
  updateEventStatusSchema,
  updateOrganisationSchema,
} from '../validators/coordinator.ts';
import {
  checkLocalCoverExists,
  computeSkillMatch,
  escapeRegex,
  getAcceptedCountsByEventIds,
  getCategoryFallbackGradient,
  normalizeEventRoleDetails,
  startOfToday,
  type RawEventDoc,
} from '../utils/eventHelpers.ts';
import {getOffsetCityCoords} from '../constants/indianCities.ts';

const router = Router();

// Every coordinator endpoint strictly requires authentication AND the coordinator role
router.use(requireAuth, requireRole('coordinator'));

const STATUS_SORT_RANK: Record<ApplicationStatus, number> = {
  Reviewing: 0,
  Shortlisted: 1,
  Accepted: 2,
  Rejected: 3,
};

interface EventAppCounts {
  applicantCount: number;
  acceptedCount: number;
  reviewingCount: number;
  shortlistedCount: number;
  rejectedCount: number;
}

function emptyEventAppCounts(): EventAppCounts {
  return {
    applicantCount: 0,
    acceptedCount: 0,
    reviewingCount: 0,
    shortlistedCount: 0,
    rejectedCount: 0,
  };
}

async function getApplicationCountsByEventIds(
  eventIds: Types.ObjectId[],
): Promise<Map<string, EventAppCounts>> {
  const map = new Map<string, EventAppCounts>();
  if (eventIds.length === 0) return map;

  const rows = await Application.aggregate<{
    _id: {event: Types.ObjectId; status: ApplicationStatus};
    count: number;
  }>([
    {$match: {event: {$in: eventIds}}},
    {
      $group: {
        _id: {event: '$event', status: '$status'},
        count: {$sum: 1},
      },
    },
  ]);

  for (const row of rows) {
    const eventKey = row._id.event.toString();
    const bucket = map.get(eventKey) ?? emptyEventAppCounts();
    bucket.applicantCount += row.count;
    if (row._id.status === 'Accepted') bucket.acceptedCount += row.count;
    else if (row._id.status === 'Reviewing') bucket.reviewingCount += row.count;
    else if (row._id.status === 'Shortlisted') bucket.shortlistedCount += row.count;
    else if (row._id.status === 'Rejected') bucket.rejectedCount += row.count;
    map.set(eventKey, bucket);
  }

  return map;
}

function formatCoordinatorEvent(
  event: RawEventDoc | IEvent,
  counts: EventAppCounts = emptyEventAppCounts(),
) {
  const coverImage = event.coverImage ?? '';
  const spotsLeft = Math.max(0, event.volunteersNeeded - counts.acceptedCount);
  const roleDetails = normalizeEventRoleDetails({
    roles: event.roles,
    roleDetails: event.roleDetails,
  });

  return {
    id: event._id.toString(),
    coordinator: event.coordinator.toString(),
    title: event.title,
    category: event.category,
    description: event.description,
    coverImage,
    coverFallbackGradient: getCategoryFallbackGradient(event.category),
    coverImageExists: checkLocalCoverExists(coverImage),
    date: event.date,
    startTime: event.startTime,
    endTime: event.endTime,
    location: event.location,
    latitude: typeof event.latitude === 'number' ? event.latitude : null,
    longitude: typeof event.longitude === 'number' ? event.longitude : null,
    isOnline: Boolean(event.isOnline),
    onlineLink: event.onlineLink ?? '',
    volunteersNeeded: event.volunteersNeeded,
    roles: roleDetails,
    skills: event.skills ?? [],
    requirements: event.requirements ?? '',
    responsibilities: event.responsibilities ?? [],
    schedule: event.schedule ?? [],
    deadline: event.deadline ?? null,
    perks: event.perks ?? '',
    whatToBring: event.whatToBring ?? '',
    applicantQuestion: event.applicantQuestion ?? '',
    status: event.status,
    applicantCount: counts.applicantCount,
    acceptedCount: counts.acceptedCount,
    reviewingCount: counts.reviewingCount,
    shortlistedCount: counts.shortlistedCount,
    rejectedCount: counts.rejectedCount,
    spotsLeft,
    filledPercent:
      event.volunteersNeeded > 0
        ? Math.min(100, Math.round((counts.acceptedCount / event.volunteersNeeded) * 100))
        : 0,
    createdAt: event.createdAt,
    updatedAt: event.updatedAt,
  };
}

function buildStatusNotificationText(
  eventTitle: string,
  status: ApplicationStatus,
  message?: string,
): string {
  const base = `Your application for ${eventTitle} was ${status}`;
  const trimmed = message?.trim();
  const combined = trimmed ? `${base}: ${trimmed}` : base;
  return combined.length > 500 ? `${combined.slice(0, 497)}...` : combined;
}

function toUtcDayKey(date: Date): string {
  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, '0');
  const day = String(date.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

async function assertOwnedEvent(
  eventId: string,
  coordinatorId: string,
): Promise<{event?: IEvent; status?: number; message?: string}> {
  const event = await Event.findById(eventId);
  if (!event) {
    return {status: 404, message: 'Event not found.'};
  }
  if (event.coordinator.toString() !== coordinatorId) {
    return {status: 403, message: 'You do not have permission to access this event.'};
  }
  return {event};
}

// ============================================================================
// DASHBOARD
// ============================================================================

/**
 * GET /api/coordinator/dashboard
 * Returns coordinator KPIs, 30-day applicationsPerDay series, status counts,
 * events needing attention (Reviewing > 0), and upcoming events with fill progress.
 */
router.get(
  '/dashboard',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const coordinatorObjectId = new mongoose.Types.ObjectId(req.user!.id);
      const myEvents = (await Event.find({coordinator: coordinatorObjectId})
        .sort({date: 1})
        .lean()) as unknown as RawEventDoc[];

      const eventIds = myEvents.map((ev) => ev._id);
      const today = startOfToday();

      const thirtyDaysStart = new Date(Date.UTC(
        new Date().getUTCFullYear(),
        new Date().getUTCMonth(),
        new Date().getUTCDate() - 29,
        0,
        0,
        0,
        0,
      ));

      const [countsMap, dailyRows] = await Promise.all([
        getApplicationCountsByEventIds(eventIds),
        eventIds.length > 0
          ? Application.aggregate<{_id: string; count: number}>([
              {
                $match: {
                  event: {$in: eventIds},
                  createdAt: {$gte: thirtyDaysStart},
                },
              },
              {
                $group: {
                  _id: {
                    $dateToString: {format: '%Y-%m-%d', date: '$createdAt', timezone: 'UTC'},
                  },
                  count: {$sum: 1},
                },
              },
            ])
          : Promise.resolve([]),
      ]);

      const dailyMap = new Map<string, number>();
      for (const row of dailyRows) {
        dailyMap.set(row._id, row.count);
      }

      const applicationsPerDay: {date: string; count: number}[] = [];
      for (let i = 0; i < 30; i++) {
        const d = new Date(thirtyDaysStart);
        d.setUTCDate(thirtyDaysStart.getUTCDate() + i);
        const key = toUtcDayKey(d);
        applicationsPerDay.push({date: key, count: dailyMap.get(key) ?? 0});
      }

      const countsByStatus: Record<'all' | ApplicationStatus, number> = {
        all: 0,
        Reviewing: 0,
        Shortlisted: 0,
        Accepted: 0,
        Rejected: 0,
      };

      let activeEvents = 0;
      const needsAttention: ReturnType<typeof formatCoordinatorEvent>[] = [];
      const upcomingEvents: ReturnType<typeof formatCoordinatorEvent>[] = [];

      for (const ev of myEvents) {
        const evCounts = countsMap.get(ev._id.toString()) ?? emptyEventAppCounts();
        countsByStatus.all += evCounts.applicantCount;
        countsByStatus.Reviewing += evCounts.reviewingCount;
        countsByStatus.Shortlisted += evCounts.shortlistedCount;
        countsByStatus.Accepted += evCounts.acceptedCount;
        countsByStatus.Rejected += evCounts.rejectedCount;

        if (ev.status === 'published') {
          activeEvents++;
        }

        const formatted = formatCoordinatorEvent(ev, evCounts);
        if (evCounts.reviewingCount > 0) {
          needsAttention.push(formatted);
        }
        if (new Date(ev.date).getTime() >= today.getTime()) {
          upcomingEvents.push(formatted);
        }
      }

      needsAttention.sort((a, b) => {
        if (b.reviewingCount !== a.reviewingCount) return b.reviewingCount - a.reviewingCount;
        return new Date(a.date).getTime() - new Date(b.date).getTime();
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        stats: {
          activeEvents,
          totalApplicants: countsByStatus.all,
          awaitingReview: countsByStatus.Reviewing,
          volunteersConfirmed: countsByStatus.Accepted,
        },
        applicationsPerDay,
        countsByStatus,
        needsAttention,
        upcomingEvents,
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// EVENTS CRUD
// ============================================================================

/**
 * GET /api/coordinator/events?status=&q=
 * Lists the signed-in coordinator's own events with applicant metrics.
 */
router.get(
  '/events',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const query = coordinatorEventsQuerySchema.parse(req.query);
      const filter: Record<string, unknown> = {
        coordinator: new mongoose.Types.ObjectId(req.user!.id),
      };

      if (query.status) {
        filter.status = query.status;
      }
      if (query.q) {
        const qRegex = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = [{title: qRegex}, {location: qRegex}, {category: qRegex}];
      }

      const skip = (query.page - 1) * query.limit;
      const [rawEvents, total] = await Promise.all([
        Event.find(filter)
          .sort({date: 1, createdAt: -1})
          .skip(skip)
          .limit(query.limit)
          .lean() as unknown as Promise<RawEventDoc[]>,
        Event.countDocuments(filter),
      ]);

      const countsMap = await getApplicationCountsByEventIds(rawEvents.map((ev) => ev._id));
      const items = rawEvents.map((ev) =>
        formatCoordinatorEvent(ev, countsMap.get(ev._id.toString())),
      );

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({items, total, page: query.page, limit: query.limit});
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/coordinator/events
 * Creates a new event owned by the signed-in coordinator (status draft or published).
 */
router.post(
  '/events',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const parsed = createCoordinatorEventSchema.parse(req.body ?? {});
      const roleDetails = parsed.roles.map((r) => ({
        name: r.name,
        count: r.count,
        responsibilities: r.responsibilities,
      }));

      const resolvedLocation = parsed.location || (parsed.isOnline ? 'Online' : '');
      const fallbackCoords =
        !parsed.isOnline &&
        (typeof parsed.latitude !== 'number' || typeof parsed.longitude !== 'number')
          ? getOffsetCityCoords(resolvedLocation)
          : null;
      const latitude = parsed.isOnline
        ? undefined
        : typeof parsed.latitude === 'number'
          ? parsed.latitude
          : fallbackCoords?.latitude;
      const longitude = parsed.isOnline
        ? undefined
        : typeof parsed.longitude === 'number'
          ? parsed.longitude
          : fallbackCoords?.longitude;

      const event = await Event.create({
        coordinator: new mongoose.Types.ObjectId(req.user!.id),
        title: parsed.title,
        category: parsed.category,
        description: parsed.description,
        coverImage: parsed.coverImage,
        date: parsed.date,
        startTime: parsed.startTime,
        endTime: parsed.endTime,
        location: resolvedLocation,
        latitude,
        longitude,
        isOnline: parsed.isOnline,
        onlineLink: parsed.isOnline ? parsed.onlineLink : '',
        volunteersNeeded: parsed.volunteersNeeded,
        roles: roleDetails.map((r) => r.name),
        roleDetails,
        skills: parsed.skills,
        requirements: parsed.requirements,
        responsibilities: parsed.responsibilities,
        schedule: parsed.schedule,
        deadline: parsed.deadline,
        perks: parsed.perks,
        whatToBring: parsed.whatToBring,
        applicantQuestion: parsed.applicantQuestion,
        status: parsed.status,
      });

      res.status(201).json({
        event: formatCoordinatorEvent(event),
        message: 'Event created.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/coordinator/events/:id
 * Edits an event owned by the signed-in coordinator (403 otherwise).
 */
router.put(
  '/events/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const parsed = updateCoordinatorEventSchema.parse(req.body ?? {});

      const owned = await assertOwnedEvent(id, req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const event = owned.event;
      const prevStatus = event.status;
      const prevDateKey = event.date ? new Date(event.date).toISOString().slice(0, 10) : '';
      const roleDetails = parsed.roles.map((r) => ({
        name: r.name,
        count: r.count,
        responsibilities: r.responsibilities,
      }));

      event.title = parsed.title;
      event.category = parsed.category;
      event.description = parsed.description;
      event.coverImage = parsed.coverImage;
      event.date = parsed.date;
      event.startTime = parsed.startTime;
      event.endTime = parsed.endTime;
      const resolvedLocation = parsed.location || (parsed.isOnline ? 'Online' : '');
      event.location = resolvedLocation;
      if (parsed.isOnline) {
        event.latitude = undefined;
        event.longitude = undefined;
      } else if (typeof parsed.latitude === 'number' && typeof parsed.longitude === 'number') {
        event.latitude = parsed.latitude;
        event.longitude = parsed.longitude;
      } else if (typeof event.latitude !== 'number' || typeof event.longitude !== 'number') {
        const fallbackCoords = getOffsetCityCoords(resolvedLocation, event._id.toString());
        if (fallbackCoords) {
          event.latitude = fallbackCoords.latitude;
          event.longitude = fallbackCoords.longitude;
        }
      }
      event.isOnline = parsed.isOnline;
      event.onlineLink = parsed.isOnline ? parsed.onlineLink : '';
      event.volunteersNeeded = parsed.volunteersNeeded;
      event.roles = roleDetails.map((r) => r.name);
      event.roleDetails = roleDetails;
      event.skills = parsed.skills;
      event.requirements = parsed.requirements;
      event.responsibilities = parsed.responsibilities;
      event.schedule = parsed.schedule;
      event.deadline = parsed.deadline;
      event.perks = parsed.perks;
      event.whatToBring = parsed.whatToBring;
      event.applicantQuestion = parsed.applicantQuestion;
      if (parsed.status) {
        event.status = parsed.status;
      }

      await event.save();
      const newDateKey = event.date ? new Date(event.date).toISOString().slice(0, 10) : '';
      const becamePublished = prevStatus !== 'published' && event.status === 'published';
      const becameClosed = prevStatus !== 'closed' && event.status === 'closed';
      const dateChanged = prevDateKey !== newDateKey;

      const notifPayloads: NotificationPayload[] = [];
      if (becamePublished || dateChanged) {
        const savedRows = await SavedEvent.find({event: event._id}).select('user').lean();
        if (savedRows.length > 0) {
          const eventLink = `/events/${event._id.toString()}`;
          const formattedDate = new Date(event.date).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            timeZone: 'UTC',
          });
          for (const row of savedRows) {
            if (becamePublished) {
              notifPayloads.push({
                user: row.user,
                type: 'event_published',
                text: `${event.title} is now published and open for applications.`,
                link: eventLink,
                preferenceKey: 'eventReminders',
              });
            } else if (dateChanged) {
              notifPayloads.push({
                user: row.user,
                type: 'event_updated',
                text: `${event.title} has a new date: ${formattedDate}.`,
                link: eventLink,
                preferenceKey: 'eventReminders',
              });
            }
          }
        }
      }

      if (becameClosed) {
        const appRows = await Application.find({event: event._id})
          .select('volunteer')
          .lean();
        for (const row of appRows) {
          notifPayloads.push({
            user: row.volunteer,
            type: 'event_closed',
            text: `Applications for ${event.title} are now closed.`,
            link: '/my-applications',
            preferenceKey: 'eventReminders',
          });
        }
      }

      if (notifPayloads.length > 0) {
        await createNotificationsBulkIfEnabled(notifPayloads);
      }

      const countsMap = await getApplicationCountsByEventIds([event._id as Types.ObjectId]);

      res.status(200).json({
        event: formatCoordinatorEvent(event, countsMap.get(event._id.toString())),
        message: 'Event updated.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PATCH /api/coordinator/events/:id/status
 * Transitions an owned event between draft, published, and closed.
 */
router.patch(
  '/events/:id/status',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const {status} = updateEventStatusSchema.parse(req.body ?? {});

      const owned = await assertOwnedEvent(id, req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const prevStatus = owned.event.status;
      owned.event.status = status;
      await owned.event.save();

      if (prevStatus !== 'published' && status === 'published') {
        const savedRows = await SavedEvent.find({event: owned.event._id}).select('user').lean();
        if (savedRows.length > 0) {
          const eventLink = `/events/${owned.event._id.toString()}`;
          await createNotificationsBulkIfEnabled(
            savedRows.map((row) => ({
              user: row.user,
              type: 'event_published',
              text: `${owned.event!.title} is now published and open for applications.`,
              link: eventLink,
              preferenceKey: 'eventReminders',
            })),
          );
        }
      } else if (prevStatus !== 'closed' && status === 'closed') {
        const appRows = await Application.find({event: owned.event._id})
          .select('volunteer')
          .lean();
        if (appRows.length > 0) {
          await createNotificationsBulkIfEnabled(
            appRows.map((row) => ({
              user: row.volunteer,
              type: 'event_closed',
              text: `Applications for ${owned.event!.title} are now closed.`,
              link: '/my-applications',
              preferenceKey: 'eventReminders',
            })),
          );
        }
      }

      const countsMap = await getApplicationCountsByEventIds([owned.event._id as Types.ObjectId]);

      res.status(200).json({
        event: formatCoordinatorEvent(owned.event, countsMap.get(owned.event._id.toString())),
        message: `Event status updated to ${status}.`,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/coordinator/events/:id/duplicate
 * Clones an owned event into a new draft event with no slug collision.
 */
router.post(
  '/events/:id/duplicate',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const owned = await assertOwnedEvent(id, req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const source = owned.event;
      const roleDetails = normalizeEventRoleDetails({
        roles: source.roles,
        roleDetails: source.roleDetails,
      });
      const copyTitle = `${source.title} (Copy)`.slice(0, 160);

      const duplicate = await Event.create({
        coordinator: source.coordinator,
        title: copyTitle,
        category: source.category,
        description: source.description,
        coverImage: source.coverImage,
        date: source.date,
        startTime: source.startTime,
        endTime: source.endTime,
        location: source.location,
        isOnline: source.isOnline,
        onlineLink: source.onlineLink,
        volunteersNeeded: source.volunteersNeeded,
        roles: roleDetails.map((r) => r.name),
        roleDetails,
        skills: [...(source.skills ?? [])],
        requirements: source.requirements,
        responsibilities: [...(source.responsibilities ?? [])],
        schedule: (source.schedule ?? []).map((s) => ({time: s.time, activity: s.activity})),
        deadline: source.deadline,
        perks: source.perks,
        whatToBring: source.whatToBring,
        applicantQuestion: source.applicantQuestion,
        status: 'draft',
      });

      res.status(201).json({
        event: formatCoordinatorEvent(duplicate),
        message: 'Event duplicated as draft.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/coordinator/events/:id
 * Deletes an owned event only if it has zero applications; otherwise returns 409.
 */
router.delete(
  '/events/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const owned = await assertOwnedEvent(id, req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const applicationCount = await Application.countDocuments({event: owned.event._id});
      if (applicationCount > 0) {
        res.status(409).json({
          message: `Cannot delete this event because it has ${applicationCount} application${applicationCount === 1 ? '' : 's'}. Close the event instead.`,
        });
        return;
      }

      const savedRows = await SavedEvent.find({event: owned.event._id})
        .select('user')
        .lean();
      const deletedTitle = owned.event.title;

      await Promise.all([
        SavedEvent.deleteMany({event: owned.event._id}),
        Event.deleteOne({_id: owned.event._id, coordinator: owned.event.coordinator}),
      ]);

      if (savedRows.length > 0) {
        await createNotificationsBulkIfEnabled(
          savedRows.map((row) => ({
            user: row.user,
            type: 'event_deleted',
            text: `${deletedTitle} has been removed by the organiser.`,
            link: '/explore',
            preferenceKey: 'eventReminders',
          })),
        );
      }

      res.status(200).json({
        deleted: true,
        eventId: id,
        message: 'Event deleted.',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// APPLICANTS & APPLICATIONS
// ============================================================================

/**
 * GET /api/coordinator/events/:id/applicants?status=&q=&sort=
 * Returns applicants for an owned event with matchPercent, profile summary, notes, and counts.
 */
router.get(
  '/events/:id/applicants',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const query = eventApplicantsQuerySchema.parse(req.query);

      const owned = await assertOwnedEvent(id, req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const event = owned.event;
      const allApps = await Application.find({event: event._id}).lean();

      const counts: Record<'all' | ApplicationStatus, number> = {
        all: 0,
        Reviewing: 0,
        Shortlisted: 0,
        Accepted: 0,
        Rejected: 0,
      };
      for (const app of allApps) {
        counts.all++;
        if (app.status in counts) counts[app.status]++;
      }

      const volunteerIds = allApps.map((app) => app.volunteer);
      const [users, profiles] = await Promise.all([
        volunteerIds.length > 0
          ? User.find({_id: {$in: volunteerIds}}).select('name email').lean()
          : Promise.resolve([]),
        volunteerIds.length > 0
          ? VolunteerProfile.find({user: {$in: volunteerIds}})
              .select('user avatar city skills experience')
              .lean()
          : Promise.resolve([]),
      ]);

      const userMap = new Map<string, {name: string; email: string}>();
      for (const u of users) {
        userMap.set(u._id.toString(), {name: u.name, email: u.email});
      }

      const profileMap = new Map<string, (typeof profiles)[number]>();
      for (const p of profiles) {
        profileMap.set(p.user.toString(), p);
      }

      const requiredSkills = event.skills ?? [];
      const qLower = query.q.toLowerCase();

      let items = allApps
        .map((app) => {
          const volKey = app.volunteer.toString();
          const u = userMap.get(volKey);
          const p = profileMap.get(volKey);
          const skills = p?.skills ?? [];
          const match = computeSkillMatch(requiredSkills, skills);
          const matchPercent =
            match.total > 0 ? Math.round((match.matched / match.total) * 100) : 100;

          return {
            id: app._id.toString(),
            eventId: event._id.toString(),
            volunteerId: volKey,
            name: u?.name ?? 'Volunteer',
            email: u?.email ?? '',
            avatar: p?.avatar ?? '',
            city: p?.city ?? '',
            skills,
            matchPercent,
            matchedSkills: match.matchedSkills,
            experienceCount: p?.experience?.length ?? 0,
            appliedAt: app.createdAt,
            createdAt: app.createdAt,
            status: app.status,
            notes: app.notes ?? '',
            message: app.message ?? '',
          };
        })
        .filter((item) => {
          if (query.status && item.status !== query.status) return false;
          if (!qLower) return true;
          const haystack = [item.name, item.email, item.city, ...item.skills]
            .join(' ')
            .toLowerCase();
          return haystack.includes(qLower);
        });

      switch (query.sort) {
        case 'newest':
          items = items.sort(
            (a, b) => new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime(),
          );
          break;
        case 'oldest':
          items = items.sort(
            (a, b) => new Date(a.appliedAt).getTime() - new Date(b.appliedAt).getTime(),
          );
          break;
        case 'name':
          items = items.sort((a, b) => a.name.localeCompare(b.name));
          break;
        case 'status':
          items = items.sort((a, b) => STATUS_SORT_RANK[a.status] - STATUS_SORT_RANK[b.status]);
          break;
        case 'match':
        default:
          items = items.sort((a, b) => {
            if (b.matchPercent !== a.matchPercent) return b.matchPercent - a.matchPercent;
            return new Date(b.appliedAt).getTime() - new Date(a.appliedAt).getTime();
          });
          break;
      }

      const total = items.length;
      const skip = (query.page - 1) * query.limit;
      const pagedItems = items.slice(skip, skip + query.limit);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        event: {
          id: event._id.toString(),
          title: event.title,
          date: event.date,
          location: event.location,
          status: event.status,
          volunteersNeeded: event.volunteersNeeded,
          acceptedCount: counts.Accepted,
          spotsLeft: Math.max(0, event.volunteersNeeded - counts.Accepted),
          skills: requiredSkills,
        },
        counts,
        items: pagedItems,
        total,
        page: query.page,
        limit: query.limit,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/coordinator/applications/bulk-status
 * Bulk-updates status for multiple owned applications with the same capacity and
 * notification rules as single-application updates.
 */
router.post(
  '/applications/bulk-status',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {ids, status} = bulkUpdateApplicationStatusSchema.parse(req.body ?? {});
      const objectIds = ids.map((id) => new mongoose.Types.ObjectId(id));

      const applications = await Application.find({_id: {$in: objectIds}});
      if (applications.length !== ids.length) {
        res.status(404).json({message: 'One or more applications were not found.'});
        return;
      }

      const eventIds = Array.from(
        new Map(applications.map((app) => [app.event.toString(), app.event])).values(),
      );
      const events = await Event.find({_id: {$in: eventIds}});
      const eventMap = new Map<string, IEvent>();
      for (const ev of events) {
        if (ev.coordinator.toString() !== req.user!.id) {
          res.status(403).json({
            message: 'You do not have permission to update one or more selected applications.',
          });
          return;
        }
        eventMap.set(ev._id.toString(), ev);
      }

      if (applications.length !== ids.length || eventMap.size !== eventIds.length) {
        res.status(404).json({message: 'Related event could not be found.'});
        return;
      }

      // Enforce per-event capacity before writing any updates
      if (status === 'Accepted') {
        const acceptedMap = await getAcceptedCountsByEventIds(eventIds);
        const additionsByEvent = new Map<string, number>();

        for (const app of applications) {
          if (app.status !== 'Accepted') {
            const key = app.event.toString();
            additionsByEvent.set(key, (additionsByEvent.get(key) ?? 0) + 1);
          }
        }

        for (const [eventKey, additionalCount] of additionsByEvent.entries()) {
          const ev = eventMap.get(eventKey);
          if (!ev) continue;
          const currentAccepted = acceptedMap.get(eventKey) ?? 0;
          if (currentAccepted + additionalCount > ev.volunteersNeeded) {
            const remaining = Math.max(0, ev.volunteersNeeded - currentAccepted);
            res.status(400).json({
              message: `"${ev.title}" only has ${remaining} spot${remaining === 1 ? '' : 's'} left.`,
            });
            return;
          }
        }
      }

      const notificationsToInsert: NotificationPayload[] = [];

      const updated: {id: string; status: ApplicationStatus; changed: boolean}[] = [];

      for (const app of applications) {
        const changed = app.status !== status;
        if (changed) {
          app.status = status;
          await app.save();
          const ev = eventMap.get(app.event.toString());
          if (ev) {
            notificationsToInsert.push({
              user: app.volunteer,
              type: 'application_status',
              text: buildStatusNotificationText(ev.title, status),
              link: '/my-applications',
              preferenceKey: 'inAppApplicationUpdates',
            });
          }
        }
        updated.push({id: app._id.toString(), status: app.status, changed});
      }

      if (notificationsToInsert.length > 0) {
        await createNotificationsBulkIfEnabled(notificationsToInsert);
      }

      res.status(200).json({
        updatedCount: updated.filter((u) => u.changed).length,
        status,
        items: updated,
        message: `Updated ${updated.filter((u) => u.changed).length} application(s) to ${status}.`,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/coordinator/applications/:id
 * Returns the full applicant profile, message, statusHistory, and coordinator notes.
 */
router.get(
  '/applications/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const application = await Application.findById(id).lean();
      if (!application) {
        res.status(404).json({message: 'Application not found.'});
        return;
      }

      const owned = await assertOwnedEvent(application.event.toString(), req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const event = owned.event;
      const [volunteerUser, volunteerProfile] = await Promise.all([
        User.findById(application.volunteer)
          .select('name email profileVisibility createdAt')
          .lean(),
        VolunteerProfile.findOne({user: application.volunteer}).lean(),
      ]);

      // Applicants' profiles stay visible to the event's coordinator regardless of visibility mode
      const profileVisible = canCoordinatorViewVolunteerProfile(
        volunteerUser?.profileVisibility,
        true,
      );
      const skills = profileVisible ? volunteerProfile?.skills ?? [] : [];
      const match = computeSkillMatch(event.skills ?? [], skills);
      const matchPercent =
        match.total > 0 ? Math.round((match.matched / match.total) * 100) : 100;

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        application: {
          id: application._id.toString(),
          status: application.status,
          message: application.message ?? '',
          notes: application.notes ?? '',
          statusHistory:
            application.statusHistory && application.statusHistory.length > 0
              ? application.statusHistory
              : [{status: application.status, at: application.createdAt}],
          createdAt: application.createdAt,
          updatedAt: application.updatedAt,
          matchPercent,
          matchedSkills: match.matchedSkills,
          event: {
            id: event._id.toString(),
            title: event.title,
            category: event.category,
            date: event.date,
            startTime: event.startTime,
            endTime: event.endTime,
            location: event.location,
            skills: event.skills ?? [],
            volunteersNeeded: event.volunteersNeeded,
            status: event.status,
          },
          volunteer: {
            id: application.volunteer.toString(),
            name: volunteerUser?.name ?? 'Volunteer',
            email: volunteerUser?.email ?? '',
            avatar: volunteerProfile?.avatar ?? '',
            city: volunteerProfile?.city ?? '',
            phone: volunteerProfile?.phone ?? '',
            bio: volunteerProfile?.bio ?? '',
            skills,
            interests: volunteerProfile?.interests ?? [],
            availability: volunteerProfile?.availability ?? [],
            experience: volunteerProfile?.experience ?? [],
            experienceCount: volunteerProfile?.experience?.length ?? 0,
          },
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PATCH /api/coordinator/applications/:id/status
 * Updates an application's status with capacity enforcement, statusHistory append,
 * optional Message record, and volunteer Notification.
 */
router.patch(
  '/applications/:id/status',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const {status, message} = updateApplicationStatusSchema.parse(req.body ?? {});

      const application = await Application.findById(id);
      if (!application) {
        res.status(404).json({message: 'Application not found.'});
        return;
      }

      const owned = await assertOwnedEvent(application.event.toString(), req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      const event = owned.event;
      const statusChanged = application.status !== status;

      if (status === 'Accepted' && statusChanged) {
        const acceptedCount = await Application.countDocuments({
          event: event._id,
          status: 'Accepted',
          _id: {$ne: application._id},
        });
        if (acceptedCount >= event.volunteersNeeded) {
          res.status(400).json({message: 'This event has no spots left.'});
          return;
        }
      }

      if (statusChanged) {
        application.status = status;
        await application.save();
      }

      const trimmedMessage = message.trim();
      if (trimmedMessage) {
        await Message.create({
          application: application._id,
          from: new mongoose.Types.ObjectId(req.user!.id),
          to: application.volunteer,
          text: trimmedMessage,
          read: false,
        });
      }

      if (statusChanged) {
        await createNotificationIfEnabled({
          user: application.volunteer,
          type: 'application_status',
          text: buildStatusNotificationText(event.title, status, trimmedMessage),
          link: '/my-applications',
          preferenceKey: 'inAppApplicationUpdates',
        });
      } else if (trimmedMessage) {
        await createNotificationIfEnabled({
          user: application.volunteer,
          type: 'message',
          text: `New message about ${event.title}: ${trimmedMessage}`,
          link: '/my-applications',
          preferenceKey: 'inAppMessages',
        });
      }

      res.status(200).json({
        application: {
          id: application._id.toString(),
          event: application.event.toString(),
          volunteer: application.volunteer.toString(),
          status: application.status,
          statusHistory: application.statusHistory,
          notes: application.notes,
          updatedAt: application.updatedAt,
        },
        message: `Application updated to ${status}.`,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PATCH /api/coordinator/applications/:id/notes
 * Saves private coordinator notes for an application on an owned event.
 */
router.patch(
  '/applications/:id/notes',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = objectIdParamSchema.parse(req.params);
      const {notes} = updateApplicationNotesSchema.parse(req.body ?? {});

      const application = await Application.findById(id);
      if (!application) {
        res.status(404).json({message: 'Application not found.'});
        return;
      }

      const owned = await assertOwnedEvent(application.event.toString(), req.user!.id);
      if (!owned.event) {
        res.status(owned.status!).json({message: owned.message!});
        return;
      }

      application.notes = notes;
      await application.save();

      res.status(200).json({
        application: {
          id: application._id.toString(),
          notes: application.notes,
          updatedAt: application.updatedAt,
        },
        message: 'Notes saved.',
      });
    } catch (err) {
      next(err);
    }
  },
);

// ============================================================================
// ORGANISATION
// ============================================================================

/**
 * GET /api/coordinator/organisation
 * Returns the signed-in coordinator's organisation profile.
 */
router.get(
  '/organisation',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);
      let org = await Organisation.findOne({user: userObjectId}).lean();

      if (!org) {
        const userDoc = await User.findById(userObjectId).select('name').lean();
        const created = await Organisation.create({
          user: userObjectId,
          name: userDoc?.name || 'VolunteerHub Organiser',
          description: '',
          website: '',
          logo: '',
        });
        org = created.toObject();
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        organisation: {
          id: org._id.toString(),
          user: org.user.toString(),
          name: org.name ?? '',
          description: org.description ?? '',
          website: org.website ?? '',
          logo: org.logo ?? '',
          createdAt: org.createdAt,
          updatedAt: org.updatedAt,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * PUT /api/coordinator/organisation
 * Updates the signed-in coordinator's organisation profile (logo data URL under 200 KB).
 */
router.put(
  '/organisation',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const parsed = updateOrganisationSchema.parse(req.body ?? {});
      const userObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const org = await Organisation.findOneAndUpdate(
        {user: userObjectId},
        {
          $set: {
            name: parsed.name,
            description: parsed.description,
            website: parsed.website,
            logo: parsed.logo,
          },
          $setOnInsert: {user: userObjectId},
        },
        {upsert: true, new: true, runValidators: true},
      ).lean();

      if (!org) {
        res.status(500).json({message: 'Could not save organisation profile.'});
        return;
      }

      res.status(200).json({
        organisation: {
          id: org._id.toString(),
          user: org.user.toString(),
          name: org.name ?? '',
          description: org.description ?? '',
          website: org.website ?? '',
          logo: org.logo ?? '',
          createdAt: org.createdAt,
          updatedAt: org.updatedAt,
        },
        message: 'Organisation updated.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
