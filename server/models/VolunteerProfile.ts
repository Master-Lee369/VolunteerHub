import mongoose, {Schema, type Document, type Model, type Types} from 'mongoose';

export interface IExperienceItem {
  role: string;
  organisation: string;
  year: string;
  description?: string;
}

export interface IVolunteerProfile extends Document {
  user: Types.ObjectId;
  bio: string;
  city: string;
  phone: string;
  avatar: string;
  skills: string[];
  interests: string[];
  availability: string[];
  experience: IExperienceItem[];
  createdAt: Date;
  updatedAt: Date;
}

const experienceSchema = new Schema<IExperienceItem>(
  {
    role: {type: String, required: true, trim: true, maxlength: 100},
    organisation: {type: String, required: true, trim: true, maxlength: 120},
    year: {type: String, required: true, trim: true, maxlength: 60},
    description: {type: String, default: '', trim: true, maxlength: 500},
  },
  {_id: false},
);

const volunteerProfileSchema = new Schema<IVolunteerProfile>(
  {
    user: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      unique: true,
      index: true,
    },
    bio: {type: String, default: '', trim: true, maxlength: 1000},
    city: {type: String, default: '', trim: true, maxlength: 80, index: true},
    phone: {type: String, default: '', trim: true, maxlength: 30},
    avatar: {type: String, default: '', trim: true, maxlength: 280000},
    skills: {type: [String], default: [], index: true},
    interests: {type: [String], default: []},
    availability: {type: [String], default: []},
    experience: {type: [experienceSchema], default: []},
  },
  {
    timestamps: true,
  },
);

export const VolunteerProfile: Model<IVolunteerProfile> =
  mongoose.models.VolunteerProfile ||
  mongoose.model<IVolunteerProfile>('VolunteerProfile', volunteerProfileSchema);
