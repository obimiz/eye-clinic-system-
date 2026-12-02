import test from "node:test";
import assert from "node:assert/strict";
import { clearAuthCookies, parseCookies, setAuthCookies } from "../src/utils/cookies.js";

test("cookie parser handles multiple encoded cookies", () => {
  assert.deepEqual(parseCookies("accessToken=abc; displayName=Eye%20Clinic"), { accessToken: "abc", displayName: "Eye Clinic" });
});

test("cookie parser handles an empty header", () => assert.deepEqual(parseCookies(), {}));
test("auth cookies include http-only tokens and a readable CSRF token", () => {
  const written=[];const cleared=[];const res={cookie:(name,value,options)=>written.push({name,value,options}),clearCookie:(name,options)=>cleared.push({name,options})};
  setAuthCookies(res,"access","refresh");
  assert.equal(written.find(({name})=>name==="accessToken").options.httpOnly,true);
  assert.equal(written.find(({name})=>name==="refreshToken").options.httpOnly,true);
  assert.equal(written.find(({name})=>name==="csrfToken").options.httpOnly,false);
  clearAuthCookies(res);assert.deepEqual(cleared.map(({name})=>name),["accessToken","refreshToken","csrfToken"]);
});
