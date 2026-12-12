import { describe, it, expect } from "vitest";
import request from "supertest";
import app from "../app";
import { prisma } from "../lib/prisma";
import { makeUser, loginAs } from "../testing/helpers";

describe("GET /api/auth/session", () => {
  it("answers 200 with no user for a visitor, instead of a 401", async () => {
    const res = await request(app).get("/api/auth/session");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: null, canRefresh: false });
  });

  it("returns the logged-in user without password data", async () => {
    const user = await makeUser("STUDENT", "Session Student");
    const res = await (await loginAs(user)).get("/api/auth/session");
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ id: user.id, email: user.email, role: "STUDENT" });
    expect(res.body.user).not.toHaveProperty("passwordHash");
  });

  it("says a refresh is possible when the access token is bad but a refresh cookie exists", async () => {
    const res = await request(app)
      .get("/api/auth/session")
      .set("Cookie", ["access_token=garbage", "refresh_token=something"]);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: null, canRefresh: true });
  });

  it("returns no user for an account that was deleted after login", async () => {
    const user = await makeUser("STUDENT");
    const api = await loginAs(user);
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    const res = await api.get("/api/auth/session");
    expect(res.status).toBe(200);
    expect(res.body.user).toBeNull();
  });
});
