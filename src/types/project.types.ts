export type ProjectCategory = "web" | "mobile";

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
  card: {
    title: string;
    coverCard: string;
    shortDesc: string;
  };
  details: {
    title: string;
    images: string[];
    description: string;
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
  card: {
    title: string;
    coverCard: string;
    shortDesc: string;
  };
  details: {
    title: string;
    images: string[];
    description: string;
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
  card: Partial<CreateProjectBody["card"]>;
  details: Partial<CreateProjectBody["details"]>;
}>;
