import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export type EventStatus = 'draft' | 'published' | 'closed';

export interface IScheduleItem {
  time: string;
  activity: string;
}

export interface IEventRole {
  name: string;
  count: number;
  responsibilities: string;
}

export interface IEvent extends Document {
  coordinator: Types.ObjectId;
  slug?: string;
  title: string;
  description: string;
  category: string;
  coverImage: string;
  date: Date;
  startTime: string;
  endTime: string;
  location: string;
  latitude?: number;
  longitude?: number;
  isOnline: boolean;
  onlineLink: string;
  volunteersNeeded: number;
  roles: string[];
  roleDetails: IEventRole[];
  skills: string[];
  requirements: string;
  responsibilities: string[];
  schedule: IScheduleItem[];
  deadline?: Date;
  perks: string;
  whatToBring: string;
  applicantQuestion: string;
  status: EventStatus;
  createdAt: Date;
  updatedAt: Date;
}

const scheduleItemSchema = new Schema<IScheduleItem>(
  {
    time: {type: String, required: true, trim: true, maxlength: 40},
    activity: {type: String, required: true, trim: true, maxlength: 200},
  },
  {_id: false},
);

const eventRoleSchema = new Schema<IEventRole>(
  {
    name: {type: String, required: true, trim: true, maxlength: 100},
    count: {type: Number, required: true, min: 1, max: 5000, default: 1},
    responsibilities: {type: String, default: '', trim: true, maxlength: 600},
  },
  {_id: false},
);

const eventSchema = new Schema<IEvent>(
  {
    coordinator: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      maxlength: 180,
      sparse: true,
      unique: true,
    },
    title: {type: String, required: true, trim: true, maxlength: 160},
    description: {type: String, required: true, trim: true, maxlength: 4000},
    category: {type: String, required: true, trim: true, maxlength: 60, index: true},
    coverImage: {type: String, default: '', trim: true, maxlength: 420000},
    date: {type: Date, required: true, index: true},
    startTime: {type: String, required: true, trim: true, maxlength: 20},
    endTime: {type: String, required: true, trim: true, maxlength: 20},
    location: {type: String, required: true, trim: true, maxlength: 200},
    latitude: {type: Number, min: -90, max: 90},
    longitude: {type: Number, min: -180, max: 180},
    isOnline: {type: Boolean, default: false},
    onlineLink: {type: String, default: '', trim: true, maxlength: 500},
    volunteersNeeded: {type: Number, required: true, min: 1, max: 5000},
    roles: {type: [String], default: []},
    roleDetails: {type: [eventRoleSchema], default: []},
    skills: {type: [String], default: [], index: true},
    requirements: {type: String, default: '', trim: true, maxlength: 1500},
    responsibilities: {type: [String], default: []},
    schedule: {type: [scheduleItemSchema], default: []},
    deadline: {type: Date},
    perks: {type: String, default: '', trim: true, maxlength: 1000},
    whatToBring: {type: String, default: '', trim: true, maxlength: 1000},
    applicantQuestion: {type: String, default: '', trim: true, maxlength: 500},
    status: {
      type: String,
      enum: ['draft', 'published', 'closed'],
      default: 'draft',
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

// Compound indexes for listing published events and coordinator event views
eventSchema.index({status: 1, date: 1});
eventSchema.index({coordinator: 1, status: 1, date: -1});
eventSchema.index({title: 'text', description: 'text', location: 'text', category: 'text'});

export const Event: Model<IEvent> =
  mongoose.models.Event || mongoose.model<IEvent>('Event', eventSchema);
