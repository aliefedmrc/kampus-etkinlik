import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { User } from "../src/models/user-model.js";
import { Event } from "../src/models/event-model.js";
import { auth } from "../src/middleware/auth.js";
import { updateEvent, deleteEvent } from "../src/controllers/event-controller.js";

const secret = randomBytes(48).toString("hex");
process.env.JWT_SECRET = secret;
const owner = new mongoose.Types.ObjectId();
const otherUser = new mongoose.Types.ObjectId();

function response() {
  return {
    statusCode: 200,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("Kullanıcı JSON yanıtı, hash seçilmiş olsa bile yalnızca genel alanları içerir", async () => {
  const user = new User({ name: "  Ayşe  ", email: "  AYSE@ORNEK.COM  ", passwordHash: "test-hash" });
  await user.validate();
  assert.deepEqual(JSON.parse(JSON.stringify(user)), { _id: String(user._id), name: "Ayşe", email: "ayse@ornek.com" });
  assert.ok(user.passwordHash);
});

test("Auth bozuk, eksik, süresi dolmuş ve farklı anahtarla imzalanmış token'ları reddeder", async (t) => {
  const valid = jwt.sign({ sub: String(owner) }, secret, { expiresIn: "1h" });
  const expired = jwt.sign({ sub: String(owner) }, secret, { expiresIn: -1 });
  const wrongKey = jwt.sign({ sub: String(owner) }, randomBytes(48).toString("hex"), { expiresIn: "1h" });
  const wrongAlgorithm = jwt.sign({ sub: String(owner) }, secret, { algorithm: "HS384", expiresIn: "1h" });
  const noExpiry = jwt.sign({ sub: String(owner) }, secret);
  const invalidSubject = jwt.sign({ sub: "yok" }, secret, { expiresIn: "1h" });
  const exists = t.mock.method(User, "exists", async () => ({ _id: owner }));
  for (const header of [undefined, valid, "Bearer", "Bearer ", "Basic " + valid,
    "Bearer broken", "Bearer " + expired, "Bearer " + wrongKey, "Bearer " + wrongAlgorithm,
    "Bearer " + noExpiry, "Bearer " + invalidSubject, "Bearer " + valid + " extra"]) {
    const res = response();
    await auth({ headers: { authorization: header } }, res, () => assert.fail("Yetkisiz istek controller'a ulaşmamalı"));
    assert.equal(res.statusCode, 401);
    assert.equal(typeof res.body.error.message, "string");
  }
  assert.equal(exists.mock.callCount(), 0);
});

test("Auth geçerli token'ın sub bilgisini kullanır; silinmiş kullanıcıyı reddeder", async (t) => {
  const exists = t.mock.method(User, "exists", async () => ({ _id: owner }));
  const req = { headers: { authorization: "Bearer " + jwt.sign({ sub: String(owner) }, secret, { expiresIn: "1h" }) } };
  let passed = false;
  await auth(req, response(), () => { passed = true; });
  assert.ok(passed);
  assert.deepEqual(req.user, { id: String(owner) });
  exists.mock.mockImplementation(async () => null);
  const res = response();
  await auth(req, res, () => assert.fail("Silinmiş kullanıcı kabul edilmemeli"));
  assert.equal(res.statusCode, 401);
});

test("Başkasının etkinliğinde PATCH ve DELETE veritabanını değiştirmez", async (t) => {
  const event = new Event({ owner });
  t.mock.method(Event, "findById", async () => event);
  const update = t.mock.method(Event, "findOneAndUpdate");
  const remove = t.mock.method(Event, "findOneAndDelete");
  for (const controller of [updateEvent, deleteEvent]) {
    const res = response();
    await controller({ params: { id: String(event._id) }, user: { id: String(otherUser) }, body: { capacity: 90 } }, res, assert.ifError);
    assert.equal(res.statusCode, 403);
  }
  assert.equal(update.mock.callCount(), 0);
  assert.equal(remove.mock.callCount(), 0);
});

test("PATCH owner ve korunan alanları operatörle de değiştiremez", async (t) => {
  const event = new Event({ owner });
  t.mock.method(Event, "findById", async () => event);
  const update = t.mock.method(Event, "findOneAndUpdate");
  for (const body of [{ owner: String(otherUser) }, { $set: { owner: String(otherUser) } },
    { $unset: { owner: 1 } }, { "owner.id": String(otherUser) }, { _id: String(otherUser) }]) {
    const res = response();
    await updateEvent({ params: { id: String(event._id) }, user: { id: String(owner) }, body }, res, assert.ifError);
    assert.equal(res.statusCode, 400);
  }
  assert.equal(update.mock.callCount(), 0);
});

test("Olmayan etkinlikte sahiplik veya body hatasından önce 404 döner", async (t) => {
  t.mock.method(Event, "findById", async () => null);
  for (const controller of [updateEvent, deleteEvent]) {
    const res = response();
    await controller({ params: { id: String(new mongoose.Types.ObjectId()) }, user: { id: String(owner) }, body: {} }, res, assert.ifError);
    assert.equal(res.statusCode, 404);
  }
});
