import {Router, type Response, type NextFunction} from 'express';
import mongoose, {type Types} from 'mongoose';
import {isDatabaseConnected} from '../config/db.ts';
import {
  Application,
  Event,
  Organisation,
  SavedEvent,
  User,
  VolunteerProfile,
} from '../models/index.ts';
import {createNotificationIfEnabled} from '../utils/notifications.ts';
import {
  requireAuth,
  requireRole,
  type AuthenticatedRequest,
} from '../middleware/auth.ts';
import {
  eventIdParamSchema,
  listEventsQuerySchema,
  recommendedQuerySchema,
} from '../validators/events.ts';
import {applyToEventBodySchema} from '../validators/applications.ts';
import {
  computeRecommendationScore,
  computeSkillMatch,
  escapeRegex,
  formatEventSummary,
  getAcceptedCountsByEventIds,
  getOrganisersByCoordinatorIds,
  getSavedEventIdSet,
  getVolunteerApplicationStatusMap,
  startOfToday,
  type RawEventDoc,
} from '../utils/eventHelpers.ts';

const router = Router();

// All event endpoints require authentication
router.use(requireAuth);

async function buildPublishedEventsFilter(query: {
  q?: string;
  category?: string;
  location?: string;
  skills: string[];
  dateFrom?: Date;
  dateTo?: Date;
}): Promise<Record<string, unknown>> {
  const filter: Record<string, unknown> = {status: 'published'};

  if (query.category) {
    filter.category = new RegExp(`^${escapeRegex(query.category)}$`, 'i');
  }

  if (query.location) {
    filter.location = new RegExp(escapeRegex(query.location), 'i');
  }

  if (query.skills.length > 0) {
    filter.skills = {
      $in: query.skills.map((skill) => new RegExp(`^${escapeRegex(skill)}$`, 'i')),
    };
  }

  if (query.dateFrom || query.dateTo) {
    const dateFilter: Record<string, Date> = {};
    if (query.dateFrom) dateFilter.$gte = query.dateFrom;
    if (query.dateTo) dateFilter.$lte = query.dateTo;
    filter.date = dateFilter;
  }

  if (query.q) {
    const qRegex = new RegExp(escapeRegex(query.q), 'i');
    const matchingOrgs = await Organisation.find({name: qRegex})
      .select('user')
      .lean();
    const orgCoordinatorIds = matchingOrgs.map((org) => org.user);

    const orConditions: Record<string, unknown>[] = [
      {title: qRegex},
      {location: qRegex},
    ];
    if (orgCoordinatorIds.length > 0) {
      orConditions.push({coordinator: {$in: orgCoordinatorIds}});
    }
    filter.$or = orConditions;
  }

  return filter;
}

/**
 * GET /api/events
 * Lists published events with filtering, organiser search, sorting, and pagination.
 * Returns { items, total, page }.
 */
router.get(
  '/',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const query = listEventsQuerySchema.parse(req.query);
      const userId = req.user!.id;

      const filter = await buildPublishedEventsFilter(query);

      const skip = (query.page - 1) * query.limit;

      let rawEvents: RawEventDoc[] = [];
      let total = 0;

      if (query.sort === 'spots') {
        const [facetResult] = await Event.aggregate<{
          items: RawEventDoc[];
          meta: {total: number}[];
        }>([
          {$match: filter},
          {
            $lookup: {
              from: 'applications',
              let: {eventId: '$_id'},
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        {$eq: ['$event', '$$eventId']},
                        {$eq: ['$status', 'Accepted']},
                      ],
                    },
                  },
                },
                {$count: 'count'},
              ],
              as: 'acceptedAgg',
            },
          },
          {
            $addFields: {
              acceptedCount: {
                $ifNull: [{$arrayElemAt: ['$acceptedAgg.count', 0]}, 0],
              },
            },
          },
          {
            $addFields: {
              spotsLeft: {
                $max: [0, {$subtract: ['$volunteersNeeded', '$acceptedCount']}],
              },
            },
          },
          {$sort: {spotsLeft: -1, date: 1, _id: 1}},
          {
            $facet: {
              items: [{$skip: skip}, {$limit: query.limit}, {$project: {acceptedAgg: 0}}],
              meta: [{$count: 'total'}],
            },
          },
        ]);

        rawEvents = facetResult?.items ?? [];
        total = facetResult?.meta?.[0]?.total ?? 0;
      } else {
        const sortSpec: Record<string, 1 | -1> =
          query.sort === 'newest' ? {createdAt: -1, date: 1} : {date: 1, createdAt: -1};

        const [found, count] = await Promise.all([
          Event.find(filter).sort(sortSpec).skip(skip).limit(query.limit).lean(),
          Event.countDocuments(filter),
        ]);
        rawEvents = found as unknown as RawEventDoc[];
        total = count;
      }

      const eventIds = rawEvents.map((ev) => ev._id);
      const coordinatorIds = rawEvents.map((ev) => ev.coordinator);

      const [acceptedMap, savedSet, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getSavedEventIdSet(userId, eventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(userId, req.user!.role, eventIds),
      ]);

      const items = rawEvents.map((ev) =>
        formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount: acceptedMap.get(ev._id.toString()) ?? 0,
          isSaved: savedSet.has(ev._id.toString()),
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null,
        }),
      );

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        items,
        total,
        page: query.page,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/events/map
 * Returns minimal map marker data for published events that have coordinates,
 * sharing the exact same filters as GET /api/events (capped at 300, no pagination).
 */
router.get(
  '/map',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const query = listEventsQuerySchema.parse(req.query);
      const userId = req.user!.id;
      const baseFilter = await buildPublishedEventsFilter(query);

      const filter: Record<string, unknown> = {
        ...baseFilter,
        latitude: {$type: 'number'},
        longitude: {$type: 'number'},
      };

      const rawEvents = await Event.find(filter)
        .sort({date: 1, createdAt: -1})
        .limit(300)
        .select('title category date location latitude longitude coverImage volunteersNeeded')
        .lean();

      const eventIds = rawEvents.map((ev) => ev._id as Types.ObjectId);
      const [acceptedMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getVolunteerApplicationStatusMap(userId, req.user!.role, eventIds),
      ]);

      const items = rawEvents.map((ev) => {
        const idStr = ev._id.toString();
        const accepted = acceptedMap.get(idStr) ?? 0;
        const spotsLeft = Math.max(0, ev.volunteersNeeded - accepted);
        return {
          _id: idStr,
          title: ev.title,
          category: ev.category,
          date: ev.date,
          location: ev.location,
          latitude: ev.latitude as number,
          longitude: ev.longitude as number,
          coverImage: ev.coverImage ?? '',
          spotsLeft,
          applicationStatus: appStatusMap.get(idStr) ?? null,
        };
      });

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({items, total: items.length});
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/events/recommended
 * Scores upcoming published events by overlap with the volunteer's skills and interests.
 * Returns matchPercent (0-100) and matchedSkills[], sorted best first.
 */
router.get(
  '/recommended',
  requireRole('volunteer'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {limit} = recommendedQuerySchema.parse(req.query);
      const userId = req.user!.id;

      const [profile, upcomingEvents] = await Promise.all([
        VolunteerProfile.findOne({user: userId})
          .select('skills interests')
          .lean(),
        Event.find({
          status: 'published',
          date: {$gte: startOfToday()},
        })
          .sort({date: 1})
          .lean(),
      ]);

      const volunteerSkills = profile?.skills ?? [];
      const volunteerInterests = profile?.interests ?? [];
      const rawEvents = upcomingEvents as unknown as RawEventDoc[];
      const eventIds = rawEvents.map((ev) => ev._id);
      const coordinatorIds = rawEvents.map((ev) => ev.coordinator);

      const [acceptedMap, savedSet, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getSavedEventIdSet(userId, eventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(userId, req.user!.role, eventIds),
      ]);

      const scored = rawEvents
        .map((ev) => {
          const acceptedCount = acceptedMap.get(ev._id.toString()) ?? 0;
          const summary = formatEventSummary(ev, {
            organiser: organiserMap.get(ev.coordinator.toString()),
            acceptedCount,
            isSaved: savedSet.has(ev._id.toString()),
            applicationStatus: appStatusMap.get(ev._id.toString()) ?? null,
          });
          const score = computeRecommendationScore(ev, volunteerSkills, volunteerInterests);
          return {
            ...summary,
            matchPercent: score.matchPercent,
            matchedSkills: score.matchedSkills,
            skillMatch: {
              matched: score.skillMatch.matched,
              total: score.skillMatch.total,
              label: score.skillMatch.label,
            },
            interestMatched: score.interestMatched,
          };
        })
        .sort((a, b) => {
          if (b.matchPercent !== a.matchPercent) return b.matchPercent - a.matchPercent;
          const aOpen = a.spotsLeft > 0 ? 1 : 0;
          const bOpen = b.spotsLeft > 0 ? 1 : 0;
          if (bOpen !== aOpen) return bOpen - aOpen;
          return new Date(a.date).getTime() - new Date(b.date).getTime();
        });

      const items = scored.slice(0, limit);

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        items,
        total: scored.length,
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/events/:id/similar
 * Returns up to 6 published events in the same category or with shared skills.
 */
router.get(
  '/:id/similar',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = eventIdParamSchema.parse(req.params);
      const userId = req.user!.id;

      const currentEvent = await Event.findOne({_id: id, status: 'published'}).lean();
      if (!currentEvent) {
        res.status(404).json({message: 'Event not found.'});
        return;
      }

      const orConditions: Record<string, unknown>[] = [
        {category: new RegExp(`^${escapeRegex(currentEvent.category)}$`, 'i')},
      ];
      if (currentEvent.skills && currentEvent.skills.length > 0) {
        orConditions.push({
          skills: {
            $in: currentEvent.skills.map((skill) => new RegExp(`^${escapeRegex(skill)}$`, 'i')),
          },
        });
      }

      const candidates = (await Event.find({
        _id: {$ne: currentEvent._id},
        status: 'published',
        $or: orConditions,
      })
        .sort({date: 1})
        .limit(30)
        .lean()) as unknown as RawEventDoc[];

      const currentSkillsLower = new Set(
        (currentEvent.skills ?? []).map((s) => s.trim().toLowerCase()),
      );
      const currentCategoryLower = currentEvent.category.trim().toLowerCase();

      const ranked = candidates
        .map((ev) => {
          const sameCategory = ev.category.trim().toLowerCase() === currentCategoryLower;
          const sharedSkills = (ev.skills ?? []).filter((s) =>
            currentSkillsLower.has(s.trim().toLowerCase()),
          );
          const relevanceScore = (sameCategory ? 3 : 0) + sharedSkills.length;
          return {ev, sharedSkills, relevanceScore};
        })
        .sort((a, b) => {
          if (b.relevanceScore !== a.relevanceScore) return b.relevanceScore - a.relevanceScore;
          return new Date(a.ev.date).getTime() - new Date(b.ev.date).getTime();
        })
        .slice(0, 6);

      const eventIds = ranked.map((entry) => entry.ev._id);
      const coordinatorIds = ranked.map((entry) => entry.ev.coordinator);

      const [acceptedMap, savedSet, organiserMap, appStatusMap] = await Promise.all([
        getAcceptedCountsByEventIds(eventIds),
        getSavedEventIdSet(userId, eventIds),
        getOrganisersByCoordinatorIds(coordinatorIds),
        getVolunteerApplicationStatusMap(userId, req.user!.role, eventIds),
      ]);

      const items = ranked.map(({ev, sharedSkills}) => ({
        ...formatEventSummary(ev, {
          organiser: organiserMap.get(ev.coordinator.toString()),
          acceptedCount: acceptedMap.get(ev._id.toString()) ?? 0,
          isSaved: savedSet.has(ev._id.toString()),
          applicationStatus: appStatusMap.get(ev._id.toString()) ?? null,
        }),
        sharedSkills,
      }));

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({items});
    } catch (err) {
      next(err);
    }
  },
);

/**
 * GET /api/events/:id
 * Returns full event details, organiser info, spotsLeft, skill match summary for
 * the current volunteer, and up to 8 joined volunteers (Accepted applicants).
 */
router.get(
  '/:id',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = eventIdParamSchema.parse(req.params);
      const currentUser = req.user!;

      const eventDoc = (await Event.findById(id).lean()) as unknown as RawEventDoc | null;
      if (!eventDoc) {
        res.status(404).json({message: 'Event not found.'});
        return;
      }

      // Non-published events are only visible to the owning coordinator
      if (
        eventDoc.status !== 'published' &&
        eventDoc.coordinator.toString() !== currentUser.id
      ) {
        res.status(404).json({message: 'Event not found.'});
        return;
      }

      const eventObjectId = eventDoc._id as Types.ObjectId;

      const [
        acceptedMap,
        savedSet,
        organiserMap,
        acceptedApps,
        volunteerProfile,
        volunteerApplication,
      ] = await Promise.all([
        getAcceptedCountsByEventIds([eventObjectId]),
        getSavedEventIdSet(currentUser.id, [eventObjectId]),
        getOrganisersByCoordinatorIds([eventDoc.coordinator]),
        Application.find({event: eventObjectId, status: 'Accepted'})
          .sort({updatedAt: -1})
          .limit(8)
          .select('volunteer')
          .lean(),
        currentUser.role === 'volunteer'
          ? VolunteerProfile.findOne({user: currentUser.id})
              .select('skills interests')
              .lean()
          : Promise.resolve(null),
        currentUser.role === 'volunteer'
          ? Application.findOne({
              event: eventObjectId,
              volunteer: new mongoose.Types.ObjectId(currentUser.id),
            })
              .select('_id status')
              .lean()
          : Promise.resolve(null),
      ]);

      const acceptedUserIds = acceptedApps.map((app) => app.volunteer);
      let joinedVolunteers: {id: string; name: string; avatar: string}[] = [];

      if (acceptedUserIds.length > 0) {
        const [users, profiles] = await Promise.all([
          User.find({_id: {$in: acceptedUserIds}}).select('name').lean(),
          VolunteerProfile.find({user: {$in: acceptedUserIds}})
            .select('user avatar')
            .lean(),
        ]);

        const userMap = new Map<string, string>();
        for (const u of users) userMap.set(u._id.toString(), u.name);

        const avatarMap = new Map<string, string>();
        for (const p of profiles) avatarMap.set(p.user.toString(), p.avatar ?? '');

        joinedVolunteers = acceptedUserIds
          .map((uid) => {
            const key = uid.toString();
            const name = userMap.get(key);
            if (!name) return null;
            return {
              id: key,
              name,
              avatar: avatarMap.get(key) ?? '',
            };
          })
          .filter((entry): entry is {id: string; name: string; avatar: string} => entry !== null);
      }

      const acceptedCount = acceptedMap.get(eventDoc._id.toString()) ?? 0;
      const summary = formatEventSummary(eventDoc, {
        organiser: organiserMap.get(eventDoc.coordinator.toString()),
        acceptedCount,
        isSaved: savedSet.has(eventDoc._id.toString()),
      });

      const skillMatch = computeSkillMatch(
        eventDoc.skills ?? [],
        volunteerProfile?.skills ?? [],
      );
      const recommendation =
        currentUser.role === 'volunteer'
          ? computeRecommendationScore(
              eventDoc,
              volunteerProfile?.skills ?? [],
              volunteerProfile?.interests ?? [],
            )
          : null;

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        event: {
          ...summary,
          requirements: eventDoc.requirements ?? '',
          responsibilities: eventDoc.responsibilities ?? [],
          schedule: eventDoc.schedule ?? [],
          matchedSkills: skillMatch.matchedSkills,
          matchPercent: recommendation?.matchPercent ?? null,
          skillMatch: {
            matched: skillMatch.matched,
            total: skillMatch.total,
            label: skillMatch.label,
          },
          joinedCount: acceptedCount,
          joinedVolunteers,
          hasApplied: Boolean(volunteerApplication),
          applicationStatus: volunteerApplication?.status ?? null,
          applicationId: volunteerApplication?._id?.toString() ?? null,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/events/:id/save
 * Idempotently saves a published event for the authenticated user.
 */
router.post(
  '/:id/save',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = eventIdParamSchema.parse(req.params);
      const userId = req.user!.id;

      const exists = await Event.findOne({_id: id, status: 'published'}).select('_id').lean();
      if (!exists) {
        res.status(404).json({message: 'Event not found.'});
        return;
      }

      await SavedEvent.findOneAndUpdate(
        {
          user: new mongoose.Types.ObjectId(userId),
          event: new mongoose.Types.ObjectId(id),
        },
        {
          $setOnInsert: {
            user: new mongoose.Types.ObjectId(userId),
            event: new mongoose.Types.ObjectId(id),
          },
        },
        {upsert: true, new: true},
      );

      res.status(200).json({
        saved: true,
        eventId: id,
        message: 'Event saved.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * DELETE /api/events/:id/save
 * Idempotently removes a saved event for the authenticated user.
 */
router.delete(
  '/:id/save',
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = eventIdParamSchema.parse(req.params);
      const userId = req.user!.id;

      await SavedEvent.deleteOne({
        user: new mongoose.Types.ObjectId(userId),
        event: new mongoose.Types.ObjectId(id),
      });

      res.status(200).json({
        saved: false,
        eventId: id,
        message: 'Event removed from saved.',
      });
    } catch (err) {
      next(err);
    }
  },
);

/**
 * POST /api/events/:id/apply
 * Volunteer-only one-click application to a published event.
 * Enforces profile completeness, deadline, uniqueness (409), and capacity checks,
 * initializes statusHistory via pre-save hook, and notifies the coordinator.
 */
router.post(
  '/:id/apply',
  requireRole('volunteer'),
  async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!isDatabaseConnected()) {
        res.status(503).json({message: 'Database is not connected.'});
        return;
      }

      const {id} = eventIdParamSchema.parse(req.params);
      const {message} = applyToEventBodySchema.parse(req.body ?? {});
      const volunteerObjectId = new mongoose.Types.ObjectId(req.user!.id);

      const eventDoc = await Event.findById(id)
        .select('title status deadline volunteersNeeded coordinator')
        .lean();

      if (!eventDoc || eventDoc.status !== 'published') {
        res.status(404).json({message: 'Published event not found.'});
        return;
      }

      if (eventDoc.deadline) {
        const deadlineEnd = new Date(eventDoc.deadline);
        deadlineEnd.setUTCHours(23, 59, 59, 999);
        if (Date.now() > deadlineEnd.getTime()) {
          res.status(400).json({message: 'The application deadline for this event has passed.'});
          return;
        }
      }

      const profile = await VolunteerProfile.findOne({user: volunteerObjectId})
        .select('skills')
        .lean();

      if (!profile || !Array.isArray(profile.skills) || profile.skills.length === 0) {
        res.status(400).json({message: 'Complete your profile first'});
        return;
      }

      const [existingApp, acceptedCount, volunteerUser] = await Promise.all([
        Application.findOne({
          event: eventDoc._id,
          volunteer: volunteerObjectId,
        })
          .select('_id')
          .lean(),
        Application.countDocuments({
          event: eventDoc._id,
          status: 'Accepted',
        }),
        User.findById(volunteerObjectId).select('name').lean(),
      ]);

      if (existingApp) {
        res.status(409).json({message: 'You have already applied to this event.'});
        return;
      }

      if (acceptedCount >= eventDoc.volunteersNeeded) {
        res.status(400).json({message: 'This event has no spots left.'});
        return;
      }

      const application = new Application({
        event: eventDoc._id,
        volunteer: volunteerObjectId,
        message,
        status: 'Reviewing',
      });

      try {
        await application.save();
      } catch (saveErr) {
        const maybeDuplicate = saveErr as {code?: number};
        if (maybeDuplicate && maybeDuplicate.code === 11000) {
          res.status(409).json({message: 'You have already applied to this event.'});
          return;
        }
        throw saveErr;
      }

      const volunteerName = volunteerUser?.name?.trim() || 'A volunteer';
      await createNotificationIfEnabled({
        user: eventDoc.coordinator,
        type: 'application_received',
        text: `${volunteerName} applied to ${eventDoc.title}`,
        link: `/my-events/${eventDoc._id.toString()}/applicants`,
        preferenceKey: 'inAppApplicationUpdates',
      });

      res.status(201).json({
        application: {
          id: application._id.toString(),
          event: application.event.toString(),
          volunteer: application.volunteer.toString(),
          message: application.message,
          status: application.status,
          statusHistory: application.statusHistory,
          createdAt: application.createdAt,
          updatedAt: application.updatedAt,
        },
        message: 'Application submitted.',
      });
    } catch (err) {
      next(err);
    }
  },
);

export default router;
