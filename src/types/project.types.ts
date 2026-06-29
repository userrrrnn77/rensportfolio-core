export type ProjectCategory = "web" | "mobile";

type ProjectLinkPayload = {
  icon: string;
  href: string | null;
};

/**
 * Serialized shape returned to the frontend — same fields as the
 * frontend's `Project` type, plus a serialized `id` (mirrors the
 * `id`-not-`_id` pattern used for comments, per project convention).
 */
export type SerializedProject = {
  id: string;
  slug: string;
  category: ProjectCategory;
  private: boolean;
  card: {
    title: string;
    coverCard: string;
    shortDesc: string;
  };
  details: {
    title: string;
    images: string[];
    description: string;
    demo: ProjectLinkPayload | null;
    repo: ProjectLinkPayload | null;
  };
};

/** Body for POST /api/projects — same shape as Project, minus timestamps. */
export type CreateProjectBody = {
  slug: string;
  category: ProjectCategory;
  private: boolean;
  card: {
    title: string;
    coverCard: string;
    shortDesc: string;
  };
  details: {
    title: string;
    images: string[];
    description: string;
    demo: ProjectLinkPayload | null;
    repo: ProjectLinkPayload | null;
  };
};

/** Body for PATCH /api/projects/:slug — any subset of CreateProjectBody. */
export type UpdateProjectBody = Partial<CreateProjectBody>;
