import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app";

// These requests are rejected quickly (no body, no cookie), so many of them cost almost nothing.
describe("rate limits on sign-up and refresh", () => {
  it("blocks the 61st sign-up attempt from one address", async () => {
    for (let i = 0; i < 60; i++) {
      const res = await request(app).post("/api/auth/register").send({});
      expect(res.status).toBe(400);
    }
    const blocked = await request(app).post("/api/auth/register").send({});
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");
  });

  it("blocks the 121st refresh attempt from one address", async () => {
    for (let i = 0; i < 120; i++) {
      const res = await request(app).post("/api/auth/refresh");
      expect(res.status).toBe(401);
    }
    const blocked = await request(app).post("/api/auth/refresh");
    expect(blocked.status).toBe(429);
    expect(blocked.body.error.code).toBe("TOO_MANY_ATTEMPTS");
  });
});
