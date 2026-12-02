// DEPRECATED: Legacy User.platform_admin seed script.
// Platform administration has been consolidated onto the dedicated PlatformUser model.
// Use `npm run seed:platform-owner` (src/seed/platformOwner.seed.js) instead.
// ============================================================

import "../config/env.js";

console.error("DEPRECATED: `npm run seed:admin` creates a legacy User.platform_admin account.");
console.error("Platform administration now uses the dedicated PlatformUser architecture.");
console.error("Run `npm run seed:platform-owner` to bootstrap the initial PLATFORM_OWNER account.");
process.exit(1);
