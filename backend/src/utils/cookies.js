import crypto from "crypto";

const parseCookies = (header = "") => Object.fromEntries(
  header.split(";").map((part) => part.trim()).filter(Boolean).map((part) => {
    const index = part.indexOf("=");
    return [decodeURIComponent(part.slice(0, index)), decodeURIComponent(part.slice(index + 1))];
  })
);

const cookieOptions = (maxAge) => {
  const secure = process.env.COOKIE_SECURE === "true" || (process.env.COOKIE_SECURE !== "false" && process.env.NODE_ENV === "production");
  return ({
  httpOnly: true,
  secure,
  sameSite: process.env.COOKIE_SAME_SITE || (secure ? "none" : "lax"),
  ...(process.env.COOKIE_DOMAIN ? { domain: process.env.COOKIE_DOMAIN } : {}),
  maxAge,
  path: "/",
  });
};

const setAuthCookies = (res, accessToken, refreshToken) => {
  res.cookie("accessToken", accessToken, cookieOptions(15 * 60 * 1000));
  res.cookie("refreshToken", refreshToken, cookieOptions(30 * 24 * 60 * 60 * 1000));
  res.cookie("csrfToken", crypto.randomBytes(24).toString("hex"), { ...cookieOptions(30 * 24 * 60 * 60 * 1000), httpOnly: false });
};

const clearAuthCookies = (res) => {
  const options = cookieOptions(0);
  res.clearCookie("accessToken", options);
  res.clearCookie("refreshToken", options);
  res.clearCookie("csrfToken", { ...options, httpOnly: false });
};

const setPlatformAuthCookies = (res, platformToken) => {
  const eightHours = 8 * 60 * 60 * 1000;
  res.cookie("platformAccessToken", platformToken, cookieOptions(eightHours));
  res.cookie("platformCsrfToken", crypto.randomBytes(24).toString("hex"), { ...cookieOptions(eightHours), httpOnly: false });
};

const clearPlatformAuthCookies = (res) => {
  const options = cookieOptions(0);
  res.clearCookie("platformAccessToken", options);
  res.clearCookie("platformCsrfToken", { ...options, httpOnly: false });
};

export {
  clearAuthCookies,
  clearPlatformAuthCookies,
  cookieOptions,
  parseCookies,
  setAuthCookies,
  setPlatformAuthCookies,
};
