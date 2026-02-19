import type { Express } from "express";
import { authStorage } from "./storage";
import { isAuthenticated } from "./replitAuth";

const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";

export function registerAuthRoutes(app: Express): void {
  app.get("/api/auth/config", (_req, res) => {
    res.json({
      url: supabaseUrl,
      anonKey: supabaseAnonKey,
    });
  });

  app.get("/api/auth/user", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const email = req.user.claims.email;
      let user = await authStorage.getUser(userId);

      if (!user) {
        user = await authStorage.upsertUser({
          id: userId,
          email: email || null,
          firstName: null,
          lastName: null,
          profileImageUrl: null,
        });
      }

      res.json(user);
    } catch (error) {
      console.error("Error fetching user:", error);
      res.status(500).json({ message: "Failed to fetch user" });
    }
  });

  app.post("/api/auth/sync", isAuthenticated, async (req: any, res) => {
    try {
      const userId = req.user.claims.sub;
      const email = req.user.claims.email;
      const { firstName, lastName } = req.body;

      const user = await authStorage.upsertUser({
        id: userId,
        email: email || null,
        firstName: firstName || null,
        lastName: lastName || null,
        profileImageUrl: null,
      });

      res.json(user);
    } catch (error) {
      console.error("Error syncing user:", error);
      res.status(500).json({ message: "Failed to sync user" });
    }
  });

  app.post("/api/auth/logout", async (_req, res) => {
    res.json({ message: "Logged out successfully" });
  });
}
