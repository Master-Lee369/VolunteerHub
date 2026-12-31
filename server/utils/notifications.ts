import type {Types} from 'mongoose';
import {
  DEFAULT_NOTIFICATION_SETTINGS,
  Notification,
  User,
  type INotificationSettings,
  type ProfileVisibility,
} from '../models/index.ts';

export type NotificationPreferenceKey = keyof INotificationSettings;

export interface NotificationPayload {
  user: Types.ObjectId | string;
  type: string;
  text: string;
  link: string;
  preferenceKey?: NotificationPreferenceKey;
}

function resolvePreferenceKey(type: string, explicit?: NotificationPreferenceKey): NotificationPreferenceKey {
  if (explicit) return explicit;
  if (type === 'message') return 'inAppMessages';
  if (type.startsWith('application')) return 'inAppApplicationUpdates';
  if (type.startsWith('event')) return 'eventReminders';
  return 'inAppApplicationUpdates';
}

function truncateText(text: string, max = 500): string {
  const clean = text.trim();
  return clean.length > max ? `${clean.slice(0, max - 3)}...` : clean;
}

export function normalizeNotificationSettings(
  raw?: Partial<INotificationSettings> | null,
): INotificationSettings {
  return {
    emailApplicationUpdates:
      raw?.emailApplicationUpdates ?? DEFAULT_NOTIFICATION_SETTINGS.emailApplicationUpdates,
    inAppApplicationUpdates:
      raw?.inAppApplicationUpdates ?? DEFAULT_NOTIFICATION_SETTINGS.inAppApplicationUpdates,
    inAppMessages: raw?.inAppMessages ?? DEFAULT_NOTIFICATION_SETTINGS.inAppMessages,
    eventReminders: raw?.eventReminders ?? DEFAULT_NOTIFICATION_SETTINGS.eventReminders,
  };
}

/**
 * Checks whether a coordinator is allowed to view a volunteer's profile based on
 * the volunteer's privacy preference. Coordinators reviewing an application from
 * that volunteer always keep access to the applicant's profile.
 */
export function canCoordinatorViewVolunteerProfile(
  visibility: ProfileVisibility | undefined,
  hasApplicationWithCoordinator: boolean,
): boolean {
  if (hasApplicationWithCoordinator) return true;
  const effective: ProfileVisibility = visibility ?? 'everyone';
  return effective === 'everyone' || effective === 'coordinators';
}

/**
 * Creates a single in-app notification if the recipient's notification preferences allow it.
 * Never throws so notification delivery issues cannot fail the primary API action.
 */
export async function createNotificationIfEnabled(
  payload: NotificationPayload,
): Promise<boolean> {
  try {
    const userDoc = await User.findById(payload.user)
      .select('notificationSettings')
      .lean();
    if (!userDoc) return false;

    const settings = normalizeNotificationSettings(userDoc.notificationSettings);
    const prefKey = resolvePreferenceKey(payload.type, payload.preferenceKey);
    if (!settings[prefKey]) return false;

    await Notification.create({
      user: payload.user,
      type: payload.type,
      text: truncateText(payload.text),
      read: false,
      link: payload.link.slice(0, 300),
    });
    return true;
  } catch (err) {
    console.error(
      '[VolunteerHub] Notification creation error:',
      err instanceof Error ? err.message : err,
    );
    return false;
  }
}

/**
 * Batch-creates in-app notifications while respecting each recipient's preferences.
 * Never throws.
 */
export async function createNotificationsBulkIfEnabled(
  payloads: NotificationPayload[],
): Promise<number> {
  if (payloads.length === 0) return 0;
  try {
    const uniqueUserIds = Array.from(
      new Set(payloads.map((p) => p.user.toString())),
    );
    const users = await User.find({_id: {$in: uniqueUserIds}})
      .select('notificationSettings')
      .lean();

    const settingsByUser = new Map<string, INotificationSettings>();
    for (const u of users) {
      settingsByUser.set(
        u._id.toString(),
        normalizeNotificationSettings(u.notificationSettings),
      );
    }

    const docs = payloads
      .filter((p) => {
        const settings = settingsByUser.get(p.user.toString());
        if (!settings) return false;
        const prefKey = resolvePreferenceKey(p.type, p.preferenceKey);
        return settings[prefKey];
      })
      .map((p) => ({
        user: p.user,
        type: p.type,
        text: truncateText(p.text),
        read: false,
        link: p.link.slice(0, 300),
      }));

    if (docs.length === 0) return 0;
    await Notification.insertMany(docs);
    return docs.length;
  } catch (err) {
    console.error(
      '[VolunteerHub] Bulk notification error:',
      err instanceof Error ? err.message : err,
    );
    return 0;
  }
}
