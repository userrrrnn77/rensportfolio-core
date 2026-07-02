import type { Request, Response, NextFunction } from "express";
import {
  ProjectModel,
  MAX_IMAGES,
  type ProjectDocument,
} from "../../models/Project.model.js";
import { HttpError } from "../../utils/http-error.js";
import type {
  SerializedProject,
  CreateProjectBody,
  UpdateProjectBody,
} from "../../types/project.types.js";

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

/**
 * Handles all project mutations. Split from ProjectReadController per
 * the same read/write pattern used for comments.
 *
 * Auth note: this will be called by a separate admin dashboard later.
 * No auth check is wired in here on purpose — per the brief, that
 * middleware gets added in front of these routes later, not mixed into
 * the controller logic itself.
 */
export class ProjectWriteController {
  /** POST /api/projects */
  static async create(
    req: Request<unknown, SerializedProject, CreateProjectBody>,
    res: Response<SerializedProject>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const body = req.body;

      if (!body.slug?.trim()) {
        throw new HttpError(400, "slug is required.");
      }
      if (body.details?.images && body.details.images.length > MAX_IMAGES) {
        throw new HttpError(
          400,
          `details.images cannot have more than ${MAX_IMAGES} items.`,
        );
      }

      const normalizedSlug = body.slug.trim().toLowerCase();
      const existing = await ProjectModel.findOne({ slug: normalizedSlug });
      if (existing) {
        throw new HttpError(
          409,
          `A project with slug "${normalizedSlug}" already exists.`,
        );
      }

      // pins defaults to false at the schema level if omitted — no
      // special-casing needed here, Mongoose handles it.
      const created = await ProjectModel.create({
        ...body,
        slug: normalizedSlug,
      });

      res.status(201).json(serialize(created));
    } catch (error) {
      next(error);
    }
  }

  /** PATCH /api/projects/:slug — partial update. */
  static async update(
    req: Request<{ slug: string }, SerializedProject, UpdateProjectBody>,
    res: Response<SerializedProject>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { slug } = req.params;
      const updates = req.body;

      if (
        updates.details?.images &&
        updates.details.images.length > MAX_IMAGES
      ) {
        throw new HttpError(
          400,
          `details.images cannot have more than ${MAX_IMAGES} items.`,
        );
      }

      const existing = await ProjectModel.findOne({ slug: slug.toLowerCase() });
      if (!existing) {
        throw new HttpError(404, "Project not found.");
      }

      // If the slug itself is being changed, make sure the *new* slug
      // isn't already taken by a *different* project.
      if (updates.slug) {
        const normalizedNewSlug = updates.slug.trim().toLowerCase();
        if (normalizedNewSlug !== existing.slug) {
          const conflict = await ProjectModel.findOne({
            slug: normalizedNewSlug,
            _id: { $ne: existing._id },
          });
          if (conflict) {
            throw new HttpError(
              409,
              `A project with slug "${normalizedNewSlug}" already exists.`,
            );
          }
          existing.slug = normalizedNewSlug;
        }
      }

      if (updates.category) existing.category = updates.category;
      if (typeof updates.private === "boolean")
        existing.private = updates.private;
      // Multiple projects are allowed to be pinned at once — this is a
      // plain flag toggle, no "unpin the others" side effect.
      if (typeof updates.pins === "boolean") existing.pins = updates.pins;
      if (updates.card) {
        existing.card = { ...existing.card, ...updates.card };
      }
      if (updates.details) {
        existing.details = { ...existing.details, ...updates.details };
      }

      await existing.save();

      res.status(200).json(serialize(existing));
    } catch (error) {
      next(error);
    }
  }

  /** DELETE /api/projects/:slug */
  static async remove(
    req: Request<{ slug: string }>,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const { slug } = req.params;
      const existing = await ProjectModel.findOne({ slug: slug.toLowerCase() });

      if (!existing) {
        throw new HttpError(404, "Project not found.");
      }

      await existing.deleteOne();

      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
}
