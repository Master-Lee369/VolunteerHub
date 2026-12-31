import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export interface IMessage extends Document {
  application: Types.ObjectId;
  from: Types.ObjectId;
  to: Types.ObjectId;
  text: string;
  read: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const messageSchema = new Schema<IMessage>(
  {
    application: {
      type: Schema.Types.ObjectId,
      ref: 'Application',
      required: true,
      index: true,
    },
    from: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    to: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    text: {type: String, required: true, trim: true, maxlength: 2000},
    read: {type: Boolean, default: false, index: true},
  },
  {
    timestamps: true,
  },
);

messageSchema.index({application: 1, createdAt: 1});
messageSchema.index({to: 1, read: 1, application: 1});

export const Message: Model<IMessage> =
  mongoose.models.Message || mongoose.model<IMessage>('Message', messageSchema);
