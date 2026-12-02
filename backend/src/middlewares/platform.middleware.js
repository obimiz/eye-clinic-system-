import jwt from "jsonwebtoken";
import PlatformUser from "../models/platformUser.model.js";
import { getPlatformTokenSecret } from "../utils/generateToken.js";
import { parseCookies } from "../utils/cookies.js";

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const platformProtect = async (req, res, next) => {
  try {
    let token = "";
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ")) {
      token = authHeader.slice(7).trim();
    }

    const cookies = parseCookies(req.headers.cookie);
    const usesCookie = !token && Boolean(cookies.platformAccessToken);
    if (!token) {
      token = cookies.platformAccessToken || "";
    }

    if (!token) {
      return res.status(401).json({ message: "Platform authentication required" });
    }

    if (
      usesCookie &&
      MUTATING_METHODS.has(req.method) &&
      (!cookies.platformCsrfToken || req.get("x-csrf-token") !== cookies.platformCsrfToken)
    ) {
      return res.status(403).json({ message: "Invalid platform CSRF token" });
    }

    const decoded = jwt.verify(token, getPlatformTokenSecret());
    if (decoded.scope !== "PLATFORM") {
      return res.status(403).json({ message: "Platform access required" });
    }

    const user = await PlatformUser.findById(decoded.id);
    if (!user || user.status !== "ACTIVE") {
      return res.status(401).json({ message: "Platform account is inactive" });
    }

    req.platformUser = user;
    return next();
  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({ message: "Platform session expired. Please sign in again." });
    }
    return res.status(401).json({ message: "Invalid platform session" });
  }
};

export const requirePlatformRole = (...roles) => (req, res, next) => {
  if (roles.includes(req.platformUser?.role)) {
    return next();
  }
  return res.status(403).json({ message: "Insufficient platform privileges" });
};
