import type { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

export function requireAuth(req: Request, res: Response, next: NextFunction) {
    const [type, token] = (req.headers.authorization ?? "").split(" ");

    if (type !== "Bearer" || !token) {
        res.status(401).json({ message: "Token Required" });
        return;
    }

    try {
        const payload = jwt.verify(token, process.env.JWT_SECRET!) as { userId: string };
        res.locals.userId = payload.userId;
        next();
    } catch {
        res.status(401).json({ message: "Invalid or Expired Token" });
    }

}