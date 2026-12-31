import mongoose, {Schema, type Document, type Model} from 'mongoose';

export type UserRole = 'volunteer' | 'coordinator';

export type ProfileVisibility = 'everyone' | 'coordinators' | 'applicants_only';

export interface INotificationSettings {
  emailApplicationUpdates: boolean;
  inAppApplicationUpdates: boolean;
  inAppMessages: boolean;
  eventReminders: boolean;
}

export const DEFAULT_NOTIFICATION_SETTINGS: INotificationSettings = {
  emailApplicationUpdates: true,
  inAppApplicationUpdates: true,
  inAppMessages: true,
  eventReminders: true,
};

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  notificationSettings: INotificationSettings;
  profileVisibility: ProfileVisibility;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSettingsSchema = new Schema<INotificationSettings>(
  {
    emailApplicationUpdates: {type: Boolean, default: true},
    inAppApplicationUpdates: {type: Boolean, default: true},
    inAppMessages: {type: Boolean, default: true},
    eventReminders: {type: Boolean, default: true},
  },
  {_id: false},
);

const userSchema = new Schema<IUser>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 160,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ['volunteer', 'coordinator'],
      required: true,
      index: true,
    },
    notificationSettings: {
      type: notificationSettingsSchema,
      default: () => ({...DEFAULT_NOTIFICATION_SETTINGS}),
    },
    profileVisibility: {
      type: String,
      enum: ['everyone', 'coordinators', 'applicants_only'],
      default: 'everyone',
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret: Record<string, unknown>) {
        ret.id = ret._id;
        delete ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  },
);

export const User: Model<IUser> =
  mongoose.models.User || mongoose.model<IUser>('User', userSchema);
