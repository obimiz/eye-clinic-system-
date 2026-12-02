import test from "node:test";
import assert from "node:assert/strict";
import crypto from "crypto";
import { createPayloadHash, verifyWebhookSignature } from "../src/utils/flutterwave.js";

test("Flutterwave webhook signatures accept current HMAC format",()=>{const previous=process.env.FLW_SECRET_HASH;process.env.FLW_SECRET_HASH="test-webhook-secret";const raw='{"type":"charge.completed"}';const signature=crypto.createHmac("sha256",process.env.FLW_SECRET_HASH).update(raw).digest("base64");assert.equal(verifyWebhookSignature(raw,{"flutterwave-signature":signature}),true);assert.equal(verifyWebhookSignature(raw,{"flutterwave-signature":"invalid"}),false);if(previous===undefined)delete process.env.FLW_SECRET_HASH;else process.env.FLW_SECRET_HASH=previous});
test("Flutterwave webhook signatures support v3 verif-hash",()=>{const previous=process.env.FLW_SECRET_HASH;process.env.FLW_SECRET_HASH="legacy-secret";assert.equal(verifyWebhookSignature("{}",{"verif-hash":"legacy-secret"}),true);assert.equal(verifyWebhookSignature("{}",{"verif-hash":"wrong"}),false);if(previous===undefined)delete process.env.FLW_SECRET_HASH;else process.env.FLW_SECRET_HASH=previous});
test("Flutterwave checkout checksum is deterministic",()=>{const previous=process.env.FLW_SECRET_KEY;process.env.FLW_SECRET_KEY="FLWSECK_TEST";const input={amount:"15000.00",currency:"NGN",email:"clinic@example.com",txRef:"EYE-123"};assert.equal(createPayloadHash(input),createPayloadHash(input));if(previous===undefined)delete process.env.FLW_SECRET_KEY;else process.env.FLW_SECRET_KEY=previous});
