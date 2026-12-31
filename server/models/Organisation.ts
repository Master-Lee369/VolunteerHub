import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export interface IOrganisation extends Document {
  user: Types.ObjectId;
  name: string;
  description: string;
  website: string;
  logo: string;
  createdAt: Date;
  updatedAt: Date;
}

const organisationSchema = new Schema<IOrganisation>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    name: {type: String, default: '', trim: true, maxlength: 140},
    description: {type: String, default: '', trim: true, maxlength: 1500},
    website: {type: String, default: '', trim: true, maxlength: 300},
    logo: {type: String, default: '', trim: true, maxlength: 280000},
  },
  {
    timestamps: true,
  },
);

export const Organisation: Model<IOrganisation> =
  mongoose.models.Organisation ||
  mongoose.model<IOrganisation>('Organisation', organisationSchema);
