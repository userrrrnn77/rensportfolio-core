import { Schema, model, type Document, type Model } from "mongoose";

export type ProjectCategory = "web" | "mobile";

export const PROJECT_ENGAGEMENTS = [
  "client",
  "academic",
  "family",
  "prototype",
  "own-product",
] as const;
export type ProjectEngagement = (typeof PROJECT_ENGAGEMENTS)[number];

export const PROJECT_STATUSES = ["live", "in-development", "archived"] as const;
export type ProjectStatus = (typeof PROJECT_STATUSES)[number];

type ProjectLink = {
  icon: string;
  href: string | null;
};

type TechStackItem = {
  name: string;
  icon: string; // nama komponen react-icons, cth: "SiReact", "SiNodedotjs"
};

export interface ProjectDocument extends Document {
  slug: string;
  category: ProjectCategory;
  private: boolean;
  pins: boolean;
  engagement?: ProjectEngagement;
  status: ProjectStatus;
  problem?: string;
  order: number;
  card: {
    title: string;
    coverCard: string;
    shortDesc: string;
    shortDescEn?: string;
  };
  details: {
    title: string;
    titleEn?: string;
    images: string[];
    description: string;
    descriptionEn?: string;
    demo: ProjectLink | null;
    repo: ProjectLink | null;
    techStack: TechStackItem[];
  };
  createdAt: Date;
  updatedAt: Date;
}

export const MAX_IMAGES = 10;

const projectLinkSchema = new Schema<ProjectLink>(
  {
    icon: { type: String, required: true },
    href: { type: String, default: null },
  },
  { _id: false },
);

const techStackSchema = new Schema<TechStackItem>(
  {
    name: { type: String, required: true, trim: true },
    icon: { type: String, required: true, trim: true },
  },
  { _id: false },
);

const projectSchema = new Schema<ProjectDocument>(
  {
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    category: {
      type: String,
      enum: ["web", "mobile"],
      required: true,
    },
    private: {
      type: Boolean,
      required: true,
      default: false,
    },
    pins: {
      type: Boolean,
      required: true,
      default: false,
    },
    // Optional on purpose: projects created before P2 have none of
    // these fields, and they must keep loading/saving as-is.
    engagement: {
      type: String,
      enum: [...PROJECT_ENGAGEMENTS],
    },
    status: {
      type: String,
      enum: [...PROJECT_STATUSES],
      default: "live",
    },
    problem: {
      type: String,
    },
    order: {
      type: Number,
      default: 0,
    },
    card: {
      title: { type: String, required: true },
      coverCard: { type: String, required: true },
      shortDesc: { type: String, required: true },
      shortDescEn: { type: String },
    },
    details: {
      title: { type: String, required: true },
      titleEn: { type: String },
      images: {
        type: [String],
        required: true,
        validate: {
          validator: (images: string[]) => images.length <= MAX_IMAGES,
          message: `details.images cannot have more than ${MAX_IMAGES} items.`,
        },
      },
      description: { type: String, required: true },
      descriptionEn: { type: String },
      demo: { type: projectLinkSchema, default: null },
      repo: { type: projectLinkSchema, default: null },
      techStack: {
        type: [techStackSchema],
        default: [],
      },
    },
  },
  {
    timestamps: true,
  },
);

export const ProjectModel: Model<ProjectDocument> = model<ProjectDocument>(
  "Project",
  projectSchema,
);
