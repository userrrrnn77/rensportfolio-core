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
    card: {
      title: doc.card.title,
      coverCard: doc.card.coverCard,
      shortDesc: doc.card.shortDesc,
    },
    details: {
      title: doc.details.title,
      images: doc.details.images,
      description: doc.details.description,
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

/**
 * Handles read-only access to projects. Split from
 * ProjectWriteController per the same read/write separation used for
 * comments — the frontend's Projects page currently filters client-side,
 * but the `category` query param is supported here too in case that
 * changes (or the admin dashboard wants server-side filtering later).
 */
export class ProjectReadController {
  /** GET /api/projects?category=web|mobile (category optional) */
  static async list(
    req: Request<unknown, SerializedProject[], unknown, { category?: string }>,
    res: Response<SerializedProject[]>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { category } = req.query;

      if (category && !VALID_CATEGORIES.includes(category as ProjectCategory)) {
        throw new HttpError(
          400,
          `category must be one of: ${VALID_CATEGORIES.join(", ")}.`,
        );
      }

      const filter = category ? { category } : {};
      const projects = await ProjectModel.find(filter).sort({ createdAt: -1 });

      res.status(200).json(projects.map(serialize));
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/projects/:slug */
  static async getBySlug(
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
