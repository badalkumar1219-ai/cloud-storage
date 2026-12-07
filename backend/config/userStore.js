const fs = require("fs");
const path = require("path");

const DATA_FILE = path.join(__dirname, "../data/users.json");

function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function readUsers() {
  try {
    const users = JSON.parse(fs.readFileSync(DATA_FILE, "utf-8"));
    if (!Array.isArray(users)) {
      throw new Error("User data must be an array");
    }
    return users;
  } catch (error) {
    if (error.code === "ENOENT") {
      return [];
    }
    throw error;
  }
}

function writeUsers(users) {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  fs.writeFileSync(DATA_FILE, JSON.stringify(users, null, 2), "utf-8");
}

function toPublicUser(user) {
  if (!user) return null;
  const { id, name, email, avatar } = user;
  return { id, name, email: email || "", avatar: avatar || "" };
}

function getUserByEmail(email) {
  const normalized = normalizeEmail(email);
  if (!normalized) return null;
  return (
    readUsers().find((user) => normalizeEmail(user.email) === normalized) || null
  );
}

function getUserByCognitoSub(cognitoSub) {
  if (typeof cognitoSub !== "string" || !cognitoSub) return null;
  return (
    readUsers().find((user) => user.cognitoSub === cognitoSub) || null
  );
}

function getUserById(id) {
  return toPublicUser(readUsers().find((user) => user.id === id));
}

function getUserRecordById(id) {
  if (typeof id !== "string" || !id) return null;
  return readUsers().find((user) => user.id === id) || null;
}

function addUser(user) {
  const users = readUsers();
  const normalized = normalizeEmail(user.email);
  if (normalized && users.some((existing) => normalizeEmail(existing.email) === normalized)) {
    return false;
  }
  if (user.cognitoSub && users.some((existing) => existing.cognitoSub === user.cognitoSub)) {
    return false;
  }
  users.push({
    ...user,
    email: normalized,
  });
  writeUsers(users);
  return true;
}

function linkCognitoSub(userId, { cognitoSub, name, avatar, emailVerified }) {
  if (!userId || !cognitoSub) {
    return { ok: false, reason: "missing_params" };
  }

  const users = readUsers();
  const subOwner = users.find((user) => user.cognitoSub === cognitoSub);
  if (subOwner && subOwner.id !== userId) {
    return { ok: false, reason: "sub_already_linked" };
  }

  const index = users.findIndex((user) => user.id === userId);
  if (index === -1) {
    return { ok: false, reason: "user_not_found" };
  }

  const target = users[index];
  if (target.cognitoSub && target.cognitoSub !== cognitoSub) {
    return { ok: false, reason: "account_already_linked" };
  }

  users[index] = {
    ...target,
    cognitoSub,
    authProvider: target.passwordHash ? "hybrid" : "cognito",
    emailVerified: emailVerified === true,
    name: target.name || name || "CloudBox User",
    avatar: target.avatar || avatar || "",
    migratedAt: target.migratedAt || new Date().toISOString(),
  };

  writeUsers(users);
  return { ok: true, user: users[index] };
}

function updateCognitoUserProfile(cognitoSub, { email, name, avatar, emailVerified }) {
  const users = readUsers();
  const index = users.findIndex((user) => user.cognitoSub === cognitoSub);
  if (index === -1) return null;

  const existing = users[index];
  const normalizedEmail = normalizeEmail(email);
  const canUpdateEmail =
    normalizedEmail &&
    emailVerified === true &&
    !users.some(
      (other) =>
        other.id !== existing.id && normalizeEmail(other.email) === normalizedEmail
    );

  users[index] = {
    ...existing,
    email: canUpdateEmail ? normalizedEmail : existing.email,
    emailVerified:
      typeof emailVerified === "boolean" ? emailVerified : existing.emailVerified,
    name: name || existing.name,
    avatar: avatar || existing.avatar || "",
  };

  writeUsers(users);
  return users[index];
}

module.exports = {
  addUser,
  getUserByCognitoSub,
  getUserByEmail,
  getUserById,
  getUserRecordById,
  linkCognitoSub,
  toPublicUser,
  updateCognitoUserProfile,
};
