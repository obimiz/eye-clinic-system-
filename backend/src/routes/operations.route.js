import { Router } from "express";
import { createDiagnostic, listDiagnostics, getDiagnostic, completeDiagnostic, createOptical, listOptical, getOptical, updateOptical, listCatalog, createCatalog, updateCatalog, printOptical } from "../controllers/operations.controller.js";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";
export const diagnosticRouter = Router();
diagnosticRouter.get("/", protect, requirePermission("diagnostic.read"), listDiagnostics);
diagnosticRouter.post("/", protect, requirePermission("diagnostic.write"), createDiagnostic);
diagnosticRouter.get("/:id", protect, requirePermission("diagnostic.read"), getDiagnostic);
diagnosticRouter.put("/:id/complete", protect, requirePermission("diagnostic.write"), completeDiagnostic);
export const opticalRouter = Router();
for (const [path, kind] of [["frames", "frame"], ["lenses", "lens"], ["accessories", "accessory"]]) { opticalRouter.get(`/${path}`, protect, requirePermission("optical.read"), listCatalog(kind)); opticalRouter.post(`/${path}`, protect, requirePermission("optical.write"), createCatalog(kind)); opticalRouter.patch(`/${path}/:id`, protect, requirePermission("optical.write"), updateCatalog(kind)); }
opticalRouter.get("/", protect, requirePermission("optical.read"), listOptical);
opticalRouter.get("/:id/print", protect, requirePermission("optical.read"), printOptical);
opticalRouter.post("/", protect, requirePermission("optical.write"), createOptical);
opticalRouter.get("/:id", protect, requirePermission("optical.read"), getOptical);
opticalRouter.put("/:id/status", protect, requirePermission("optical.write"), updateOptical);
