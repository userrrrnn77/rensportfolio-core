import type { Request, Response, NextFunction } from "express";
import {
  ProjectModel,
  type ProjectDocument,
  type ProjectCategory,
} from "../../models/Project.model.js";
import { HttpError } from "../../utils/http-error.js";
import type { SerializedProject } from "../../types/project.types.js";

function serialize(doc: ProjectDocument): SerializedProject {
  return {
    id: doc._id.toString(),
    slug: doc.slug,
    category: doc.category,
    private: doc.private,
    pins: doc.pins,
    engagement: doc.engagement,
    // Pre-P2 documents may not have these in Mongo yet.
    status: doc.status ?? "live",
    problem: doc.problem,
    order: doc.order ?? 0,
    card: {
      title: doc.card.title,
      coverCard: doc.card.coverCard,
      shortDesc: doc.card.shortDesc,
      shortDescEn: doc.card.shortDescEn,
    },
    details: {
      title: doc.details.title,
      titleEn: doc.details.titleEn,
      images: doc.details.images,
      description: doc.details.description,
      descriptionEn: doc.details.descriptionEn,
      demo: doc.details.demo
        ? { icon: doc.details.demo.icon, href: doc.details.demo.href }
        : null,
      repo: doc.details.repo
        ? { icon: doc.details.repo.icon, href: doc.details.repo.href }
        : null,
      techStack: doc.details.techStack.map((t) => ({
        name: t.name,
        icon: t.icon,
      })),
    },
  };
}

const VALID_CATEGORIES: ProjectCategory[] = ["web", "mobile"];

function parseCategory(category?: string): ProjectCategory | undefined {
  if (category && !VALID_CATEGORIES.includes(category as ProjectCategory)) {
    throw new HttpError(
      400,
      `category must be one of: ${VALID_CATEGORIES.join(", ")}.`,
    );
  }
  return category as ProjectCategory | undefined;
}

/**
 * Handles read-only access to projects. Split from
 * ProjectWriteController per the same read/write separation used for
 * comments.
 *
 * Visibility: `private: true` means internal-only. The public list and
 * public detail endpoints only ever return `private: false` projects —
 * an internal project's slug answers 404, exactly as if it did not
 * exist. The admin variants (behind requireAuth, used by the
 * dashboard) return everything.
 */
export class ProjectReadController {
  /** GET /api/projects?category=web|mobile (category optional) — public only */
  static async list(
    req: Request<unknown, SerializedProject[], unknown, { category?: string }>,
    res: Response<SerializedProject[]>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const category = parseCategory(req.query.category);

      const filter = category
        ? { category, private: false }
        : { private: false };
      const projects = await ProjectModel.find(filter).sort({ order: 1, createdAt: -1 });

      res.status(200).json(projects.map(serialize));
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/projects/:slug — public only; internal projects 404 */
  static async getBySlug(
    req: Request<{ slug: string }>,
    res: Response<SerializedProject>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { slug } = req.params;
      const project = await ProjectModel.findOne({
        slug: slug.toLowerCase(),
        private: false,
      });

      if (!project) {
        throw new HttpError(404, "Project not found.");
      }

      res.status(200).json(serialize(project));
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/projects/admin?category=web|mobile — admin only, all projects */
  static async adminList(
    req: Request<unknown, SerializedProject[], unknown, { category?: string }>,
    res: Response<SerializedProject[]>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const category = parseCategory(req.query.category);

      const filter = category ? { category } : {};
      const projects = await ProjectModel.find(filter).sort({ order: 1, createdAt: -1 });

      res.status(200).json(projects.map(serialize));
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/projects/admin/:slug — admin only, includes internal projects */
  static async adminGetBySlug(
    req: Request<{ slug: string }>,
    res: Response<SerializedProject>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { slug } = req.params;
      const project = await ProjectModel.findOne({ slug: slug.toLowerCase() });

      if (!project) {
        throw new HttpError(404, "Project not found.");
      }

      res.status(200).json(serialize(project));
    } catch (error) {
      next(error);
    }
  }
}
