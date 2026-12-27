export type ProjectCategory = "web" | "mobile";

export type ProjectEngagement =
  | "client"
  | "academic"
  | "family"
  | "prototype"
  | "own-product";

export type ProjectStatus = "live" | "in-development" | "archived";

type SerializedProjectLink = {
  icon: string;
  href: string | null;
};

export type TechStackItem = {
  name: string;
  icon: string;
};

export type SerializedProject = {
  id: string;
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
    demo: SerializedProjectLink | null;
    repo: SerializedProjectLink | null;
    techStack: TechStackItem[];
  };
};

export type CreateProjectBody = {
  slug: string;
  category: ProjectCategory;
  private?: boolean;
  /** Optional on create — defaults to false at the schema level. */
  pins?: boolean;
  engagement?: ProjectEngagement;
  /** Optional on create — defaults to "live" at the schema level. */
  status?: ProjectStatus;
  problem?: string;
  /** Optional on create — defaults to 0 at the schema level. */
  order?: number;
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
    demo?: SerializedProjectLink | null;
    repo?: SerializedProjectLink | null;
    techStack?: TechStackItem[];
  };
};

export type UpdateProjectBody = Partial<{
  slug: string;
  category: ProjectCategory;
  private: boolean;
  pins: boolean;
  engagement: ProjectEngagement;
  status: ProjectStatus;
  problem: string;
  order: number;
  card: Partial<CreateProjectBody["card"]>;
  details: Partial<CreateProjectBody["details"]>;
}>;
