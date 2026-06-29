import type { Request, Response, NextFunction } from "express";
import crypto from "crypto";
import { Analytics } from "../../models/Analytics.model.js";

// Explicit interface buat response data ke admin dashboard
interface AnalyticsStats {
  totalViews: number;
  totalUnique: number;
  chartData: Array<{ date: string; count: number }>;
}

export class AnalyticsController {
  /** POST /api/analytics/hit — Tracks valid client-side views. */
  static async trackHit(
    req: Request,
    res: Response,
    next: NextFunction,
  ): Promise<void> {
    try {
      const userAgent = req.headers["user-agent"] || "";

      // Filter bot/crawler biar database lu gak kembung sama data palsu
      if (/bot|crawler|spider|crawling/i.test(userAgent)) {
        res.sendStatus(200);
        return;
      }

      const ip = req.ip || req.headers["x-forwarded-for"] || "";
      const ipHash = crypto
        .createHash("sha256")
        .update(String(ip))
        .digest("hex");

      await Analytics.create({
        path: req.body.path,
        referrer: req.body.referrer || "Direct",
        userAgent,
        ipHash,
      });

      res.sendStatus(201);
    } catch (error) {
      next(error);
    }
  }

  /** GET /api/analytics/stats — Admin restricted analytics overview. */
  static async getStats(
    _req: Request,
    res: Response<AnalyticsStats>,
    next: NextFunction,
  ): Promise<void> {
    try {
      const totalViews = await Analytics.countDocuments();
      const uniqueVisitors = await Analytics.distinct("ipHash");

      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      // Aggregation pipeline buat data grafik 7 hari terakhir
      const rawChartData = await Analytics.aggregate([
        { $match: { date: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: "%Y-%m-%d", date: "$date" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]);

      // Map hasil agregasi biar strukturnya manis pas di-consume frontend
      const chartData = rawChartData.map((item) => ({
        date: item._id as string,
        count: item.count as number,
      }));

      res.status(200).json({
        totalViews,
        totalUnique: uniqueVisitors.length,
        chartData,
      });
    } catch (error) {
      next(error);
    }
  }
}
