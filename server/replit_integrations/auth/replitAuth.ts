import type { Express, RequestHandler } from "express";
import { createClient } from "@supabase/supabase-js";

const supabaseUrl = process.env.SUPABASE_URL || "";
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY || "";

export async function setupAuth(app: Express) {
  app.set("trust proxy", 1);

  if (!supabaseUrl || !supabaseAnonKey) {
    console.warn("SUPABASE_URL or SUPABASE_ANON_KEY not set. Auth will not work.");
  }
}

export const isAuthenticated: RequestHandler = async (req: any, res, next) => {
  if (!supabaseUrl || !supabaseAnonKey) {
    return res.status(500).json({ message: "Auth not configured" });
  }

  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return res.status(401).json({ message: "Unauthorized" });
  }

  const token = authHeader.split(" ")[1];

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const { data: { user }, error } = await supabase.auth.getUser(token);

    if (error || !user) {
      return res.status(401).json({ message: "Unauthorized" });
    }

    req.user = {
      claims: {
        sub: user.id,
        email: user.email,
      },
    };

    next();
  } catch (error) {
    return res.status(401).json({ message: "Unauthorized" });
  }
};
