import assert from "node:assert/strict";
import {readdir} from "node:fs/promises";
import {after, before, mock, test} from "node:test";
import bcrypt from "bcryptjs";
import {v2 as cloudinary} from "cloudinary";

Object.assign(process.env, {
  ACCESS_TOKEN_SECRET: "test-access",
  ACCESS_TOKEN_EXPIRY: "5m",
  REFRESH_TOKEN_SECRET: "test-refresh",
  REFRESH_TOKEN_EXPIRY: "1d",
});

const {app} = await import("../src/app.js");
const {User} = await import("../src/models/user.model.js");

const account = {
  fullName: "Test User",
  email: "Test@Example.com",
  username: "Tester",
  password: "correct-horse",
};

// Database stub: real User documents, kept in an array.
const users = [];
const matches = (user, query) =>
  query.$or
    ? query.$or.some((part) => matches(user, part))
    : Object.entries(query).every(([k, v]) => user[k] === v);

let server, base;

before(async () => {
  mock.method(cloudinary.uploader, "upload", async () => ({
    url: "https://img.test/a.png",
  }));
  mock.method(User, "findOne", async (q) => users.find((u) => matches(u, q)));
  mock.method(User, "findById", async (id) => users.find((u) => u.id === id));
  mock.method(User, "create", async (data) => {
    const user = new User(data);
    await user.validate();
    user.password = await bcrypt.hash(data.password, 4);
    user.save = async () => user;
    users.push(user);
    return user;
  });
  mock.method(User, "updateOne", async ({_id}) => {
    users.find((u) => u.id === String(_id)).refreshToken = undefined;
  });

  await new Promise((resolve) => {
    server = app.listen(0, "127.0.0.1", resolve);
  });
  base = `http://127.0.0.1:${server.address().port}/api/v1/users`;
});

after(() => server.close());

const call = async (method, path, {json, form, token} = {}) => {
  const res = await fetch(base + path, {
    method,
    headers: {
      ...(json && {"Content-Type": "application/json"}),
      ...(token && {Authorization: `Bearer ${token}`}),
    },
    body: json ? JSON.stringify(json) : form,
  });
  return {status: res.status, body: await res.json()};
};

const form = ({avatar = true, ...fields} = {}) => {
  const data = new FormData();
  for (const [k, v] of Object.entries({...account, ...fields})) data.set(k, v);
  if (avatar) data.set("avatar", new Blob(["x"]), "a.png");
  return data;
};

const login = () =>
  call("POST", "/login", {
    json: {email: account.email, password: account.password},
  });

const assertNoPrivateFields = (user) => {
  assert.equal("password" in user, false);
  assert.equal("refreshToken" in user, false);
};

test("register needs an avatar", async () => {
  const res = await call("POST", "/register", {form: form({avatar: false})});
  assert.equal(res.status, 400);
});

test("register works without a cover image and hides private fields", async () => {
  const res = await call("POST", "/register", {form: form()});
  assert.equal(res.status, 201);
  assert.equal(res.body.data.email, "test@example.com");
  assertNoPrivateFields(res.body.data);
});

test("register refuses a duplicate in any letter case and removes its upload", async () => {
  const before = await readdir("public/temp");
  const res = await call("POST", "/register", {
    form: form({email: "TEST@example.com"}),
  });
  assert.equal(res.status, 409);
  assert.deepEqual(await readdir("public/temp"), before);
});

test("login gives one answer for a wrong password and an unknown user", async () => {
  const attempt = (email) =>
    call("POST", "/login", {json: {email, password: "nope"}});
  const wrong = await attempt(account.email);
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong, await attempt("nobody@example.com"));
});

test("login refuses values that are not text", async () => {
  const res = await call("POST", "/login", {
    json: {email: {$ne: null}, password: "nope"},
  });
  assert.equal(res.status, 400);
});

test("login by username hides private fields", async () => {
  const res = await call("POST", "/login", {
    json: {username: "tester", password: account.password},
  });
  assert.equal(res.status, 200);
  assertNoPrivateFields(res.body.data.user);
});

test("current user needs a valid token", async () => {
  assert.equal((await call("GET", "/me")).status, 401);
  assert.equal((await call("GET", "/me", {token: "bad"})).status, 401);
  const token = (await login()).body.data.accessToken;
  const res = await call("GET", "/me", {token});
  assert.equal(res.status, 200);
  assert.equal(res.body.data.username, "tester");
});

test("a refresh token works once", async () => {
  const {refreshToken} = (await login()).body.data;
  const refresh = () => call("POST", "/refresh-token", {json: {refreshToken}});
  assert.equal((await refresh()).status, 200);
  assert.equal((await refresh()).status, 401);
});

test("logout revokes the refresh token", async () => {
  const {accessToken, refreshToken} = (await login()).body.data;
  const out = await call("POST", "/logout", {token: accessToken});
  assert.equal(out.status, 200);
  const res = await call("POST", "/refresh-token", {json: {refreshToken}});
  assert.equal(res.status, 401);
});
