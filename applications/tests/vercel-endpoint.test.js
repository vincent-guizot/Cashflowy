import { generateKeyPairSync } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import endpoint from "../api/cashflowyCommand.js";

const configKey = "CASHFLOWY_FIREBASE_SERVICE_ACCOUNT_JSON";
const request = (headers = {}) =>
  new Request("https://cashflowy.example/api/cashflowyCommand", {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({
      data: { action: "initialize", requestId: "request-1", expectedUid: "owner" },
    }),
  });

beforeEach(() => {
  vi.stubEnv(configKey, undefined);
  vi.stubEnv("FIREBASE_AUTH_EMULATOR_HOST", undefined);
  vi.stubEnv("FIRESTORE_EMULATOR_HOST", undefined);
});

afterEach(() => vi.unstubAllEnvs());

describe("Vercel command handler", () => {
  it.each([undefined, "{", '{"type":"service_account","project_id":"other"}'])(
    "returns a no-store 503 when server config is invalid (%s)",
    async (config) => {
      vi.stubEnv(configKey, config);
      const response = await endpoint.fetch(request());

      expect(response.status).toBe(503);
      expect(response.headers.get("cache-control")).toBe("no-store");
      expect((await response.json()).error.status).toBe("UNAVAILABLE");
    },
  );

  it("rejects missing and malformed Firebase ID tokens after initializing Admin", async () => {
    const { privateKey } = generateKeyPairSync("rsa", {
      modulusLength: 2048,
      privateKeyEncoding: { type: "pkcs8", format: "pem" },
      publicKeyEncoding: { type: "spki", format: "pem" },
    });
    vi.stubEnv(configKey, JSON.stringify({
      type: "service_account",
      project_id: "privatestack-prod",
      client_email: "cashflowy-test-fixture@example.invalid",
      private_key: privateKey,
    }));

    const missing = await endpoint.fetch(request());
    const invalid = await endpoint.fetch(request({ Authorization: "Bearer not-a-jwt" }));

    expect(missing.status).toBe(401);
    expect(invalid.status).toBe(401);
    expect((await invalid.json()).error.status).toBe("UNAUTHENTICATED");
  });
});
