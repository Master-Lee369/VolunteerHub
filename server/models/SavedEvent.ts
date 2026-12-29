import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export interface ISavedEvent extends Document {
  user: Types.ObjectId;
  event: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const savedEventSchema = new Schema<ISavedEvent>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    event: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
      required: true,
      index: true,
    },
  },
  {
    timestamps: true,
  },
);

// Prevent saving the same event twice for one user
savedEventSchema.index({user: 1, event: 1}, {unique: true});

export const SavedEvent: Model<ISavedEvent> =
  mongoose.models.SavedEvent ||
  mongoose.model<ISavedEvent>('SavedEvent', savedEventSchema);
