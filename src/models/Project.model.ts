import { Schema, model, type Document, type Model } from "mongoose";

export type ProjectCategory = "web" | "mobile";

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
  card: {
    title: string;
    coverCard: string;
    shortDesc: string;
  };
  details: {
    title: string;
    images: string[];
    description: string;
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
    card: {
      title: { type: String, required: true },
      coverCard: { type: String, required: true },
      shortDesc: { type: String, required: true },
    },
    details: {
      title: { type: String, required: true },
      images: {
        type: [String],
        required: true,
        validate: {
          validator: (images: string[]) => images.length <= MAX_IMAGES,
          message: `details.images cannot have more than ${MAX_IMAGES} items.`,
        },
      },
      description: { type: String, required: true },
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
