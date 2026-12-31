import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export type ApplicationStatus = 'Reviewing' | 'Shortlisted' | 'Accepted' | 'Rejected';

export interface IStatusHistoryEntry {
  status: ApplicationStatus;
  at: Date;
}

export interface IApplication extends Document {
  event: Types.ObjectId;
  volunteer: Types.ObjectId;
  message: string;
  status: ApplicationStatus;
  statusHistory: IStatusHistoryEntry[];
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

const statusHistorySchema = new Schema<IStatusHistoryEntry>(
  {
    status: {
      type: String,
      enum: ['Reviewing', 'Shortlisted', 'Accepted', 'Rejected'],
      required: true,
    },
    at: {type: Date, required: true, default: Date.now},
  },
  {_id: false},
);

const applicationSchema = new Schema<IApplication>(
  {
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
    volunteer: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    message: {type: String, default: '', trim: true, maxlength: 1500},
    status: {
      type: String,
      enum: ['Reviewing', 'Shortlisted', 'Accepted', 'Rejected'],
      default: 'Reviewing',
      index: true,
    },
    statusHistory: {type: [statusHistorySchema], default: []},
    notes: {type: String, default: '', trim: true, maxlength: 2000},
  },
  {
    timestamps: true,
  },
);

// Record initial status and every subsequent status change in statusHistory
applicationSchema.pre('save', function () {
  if (this.isNew) {
    const lastEntry = this.statusHistory[this.statusHistory.length - 1];
    if (!lastEntry || lastEntry.status !== this.status) {
      this.statusHistory.push({status: this.status, at: new Date()});
    }
  } else if (this.isModified('status')) {
    this.statusHistory.push({status: this.status, at: new Date()});
  }
});

// Enforce one application per volunteer per event
applicationSchema.index({event: 1, volunteer: 1}, {unique: true});
// Optimize coordinator applicant filtering by event + status and volunteer history ordering
applicationSchema.index({event: 1, status: 1});
applicationSchema.index({volunteer: 1, createdAt: -1});
applicationSchema.index({volunteer: 1, status: 1, createdAt: -1});

export const Application: Model<IApplication> =
  mongoose.models.Application ||
  mongoose.model<IApplication>('Application', applicationSchema);
