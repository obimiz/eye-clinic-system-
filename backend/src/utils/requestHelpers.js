import mongoose from "mongoose";

const MAX_PAGE_LIMIT = 100;

const getPagination = (query) => {
  const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
  const requestedLimit = Number.parseInt(query.limit, 10) || 25;
  const limit = Math.min(Math.max(requestedLimit, 1), MAX_PAGE_LIMIT);
  const skip = (page - 1) * limit;

  return { page, limit, skip };
};

const escapeRegex = (value = "") => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const getDayRange = (value) => {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return null;
  }

  const start = new Date(date);
  start.setUTCHours(0, 0, 0, 0);

  const end = new Date(date);
  end.setUTCHours(23, 59, 59, 999);

  return { start, end };
};

const isValidObjectId = (value) => mongoose.Types.ObjectId.isValid(value);
const getBranchFilter = (req) => {
  if (req.user?.role === "platform_admin") {
    const filter = {};
    if (req.query.organization && isValidObjectId(req.query.organization)) filter.organization = req.query.organization;
    if (req.query.branch && isValidObjectId(req.query.branch)) filter.branch = req.query.branch;
    return filter;
  }
  const filter = { organization: req.user?.organization };
  if (req.user?.role === "admin") {
    if (req.query.branch && isValidObjectId(req.query.branch)) filter.branch = req.query.branch;
    return filter;
  }
  if (req.user?.branch) filter.branch = req.user.branch;
  return filter;
};
const getZonedNow = (timeZone = "Africa/Lagos", now = new Date()) => {
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(now).filter((part) => part.type !== "literal").map((part) => [part.type, part.value]));
  return { date: `${parts.year}-${parts.month}-${parts.day}`, time: `${parts.hour}:${parts.minute}` };
};

export { escapeRegex, getBranchFilter, getDayRange, getPagination, getZonedNow, isValidObjectId };
