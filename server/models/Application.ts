import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export type ApplicationStatus = 'Reviewing' | 'Shortlisted' | 'Accepted' | 'Rejected';

export interface IApplication extends Document {
  event: Types.ObjectId;
  volunteer: Types.ObjectId;
  message: string;
  status: ApplicationStatus;
  notes: string;
  createdAt: Date;
  updatedAt: Date;
}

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
    notes: {type: String, default: '', trim: true, maxlength: 2000},
  },
  {
    timestamps: true,
  },
);

// Enforce one application per volunteer per event
applicationSchema.index({event: 1, volunteer: 1}, {unique: true});

export const Application: Model<IApplication> =
  mongoose.models.Application ||
  mongoose.model<IApplication>('Application', applicationSchema);
