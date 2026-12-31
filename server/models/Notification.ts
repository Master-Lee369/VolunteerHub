import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export interface INotification extends Document {
  user: Types.ObjectId;
  type: string;
  text: string;
  read: boolean;
  link: string;
  createdAt: Date;
  updatedAt: Date;
}

const notificationSchema = new Schema<INotification>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {type: String, required: true, trim: true, maxlength: 60},
    text: {type: String, required: true, trim: true, maxlength: 500},
    read: {type: Boolean, default: false, index: true},
    link: {type: String, default: '', trim: true, maxlength: 300},
  },
  {
    timestamps: true,
  },
);

notificationSchema.index({user: 1, read: 1, createdAt: -1});
notificationSchema.index({user: 1, createdAt: -1});
notificationSchema.index({user: 1, type: 1, createdAt: -1});

export const Notification: Model<INotification> =
  mongoose.models.Notification ||
  mongoose.model<INotification>('Notification', notificationSchema);
