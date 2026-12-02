import { Router } from "express";
import { protect, requirePermission } from "../middlewares/auth.middleware.js";
import { list, detail, resource, loginActivity, overview } from "../controllers/audit.controller.js";
const router=Router(); router.get("/overview",protect,requirePermission("audit.read"),overview); router.get("/login-activity",protect,requirePermission("audit.read"),loginActivity); router.get("/resource/:resourceType/:resourceId",protect,requirePermission("audit.read"),resource); router.get("/:id",protect,requirePermission("audit.read"),detail); router.get("/",protect,requirePermission("audit.read"),list); export default router;
