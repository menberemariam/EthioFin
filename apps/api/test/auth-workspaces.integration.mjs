import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const baseUrl = process.env.ETHIOFIN_API_URL ?? 'http://127.0.0.1:3000/api/v1';
const suffix = randomUUID();
const email = `phase2-${suffix}@example.test`;
const otherEmail = `phase2-other-${suffix}@example.test`;
const password = 'EthioFin-test-password-2026!';
const prisma = new PrismaClient();

async function request(path, { method = 'GET', token, body, expected } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  if (expected !== undefined) {
    assert.equal(response.status, expected, `${method} ${path}: ${await response.clone().text()}`);
  }
  return { response, data: response.status === 204 ? null : await response.json() };
}

let userId;
let otherUserId;

try {
  const registration = await request('/auth/register', {
    method: 'POST', expected: 201,
    body: { email, displayName: 'Phase Two Test', password },
  });
  userId = registration.data.user.id;
  assert.equal(registration.data.user.email, email);
  assert.equal('passwordHash' in registration.data.user, false);
  assert.ok(registration.data.accessToken && registration.data.refreshToken);

  const me = await request('/auth/me', { token: registration.data.accessToken, expected: 200 });
  assert.equal(me.data.id, userId);

  const workspaces = await request('/workspaces', { token: registration.data.accessToken, expected: 200 });
  assert.equal(workspaces.data.length, 1);
  assert.equal(workspaces.data[0].type, 'PERSONAL');
  assert.equal(workspaces.data[0].role, 'OWNER');

  const created = await request('/workspaces', {
    method: 'POST', token: registration.data.accessToken, expected: 201,
    body: { name: 'Phase Two Business', type: 'BUSINESS' },
  });
  const workspaceId = created.data.id;
  const members = await request(`/workspaces/${workspaceId}/members`, {
    token: registration.data.accessToken, expected: 200,
  });
  assert.equal(members.data.length, 1);
  assert.equal(members.data[0].role, 'OWNER');

  const other = await request('/auth/register', {
    method: 'POST', expected: 201,
    body: { email: otherEmail, displayName: 'Other User', password },
  });
  otherUserId = other.data.user.id;
  const invitation = await request(`/workspaces/${workspaceId}/invitations`, {
    method: 'POST', token: registration.data.accessToken, expected: 201,
    body: { email: otherEmail, role: 'CASHIER' },
  });
  const accepted = await request('/invitations/accept', {
    method: 'POST', token: other.data.accessToken, expected: 201,
    body: { token: invitation.data.token },
  });
  assert.equal(accepted.data.role, 'CASHIER');
  await request('/invitations/accept', {
    method: 'POST', token: other.data.accessToken, expected: 404,
    body: { token: invitation.data.token },
  });
  const changedRole = await request(`/workspaces/${workspaceId}/members/${accepted.data.id}`, {
    method: 'PATCH', token: registration.data.accessToken, expected: 200,
    body: { role: 'ACCOUNTANT' },
  });
  assert.equal(changedRole.data.role, 'ACCOUNTANT');
  await request(`/workspaces/${workspaceId}/invitations`, {
    method: 'POST', token: other.data.accessToken, expected: 403,
    body: { email: `denied-${suffix}@example.test`, role: 'VIEWER' },
  });
  await request(`/workspaces/${workspaceId}/members/${accepted.data.id}`, {
    method: 'DELETE', token: registration.data.accessToken, expected: 200,
  });
  await request(`/workspaces/${workspaceId}`, { token: other.data.accessToken, expected: 403 });

  const rotated = await request('/auth/refresh', {
    method: 'POST', expected: 200, body: { refreshToken: registration.data.refreshToken },
  });
  await request('/auth/refresh', {
    method: 'POST', expected: 401, body: { refreshToken: registration.data.refreshToken },
  });
  await request('/auth/logout', {
    method: 'POST', expected: 200, body: { refreshToken: rotated.data.refreshToken },
  });
  await request('/auth/refresh', {
    method: 'POST', expected: 401, body: { refreshToken: rotated.data.refreshToken },
  });

  await request('/auth/change-password', {
    method: 'POST', token: registration.data.accessToken, expected: 204,
    body: { currentPassword: password, newPassword: 'EthioFin-new-password-2026!' },
  });
  await request('/auth/login', {
    method: 'POST', expected: 401, body: { email, password },
  });
  await request('/auth/login', {
    method: 'POST', expected: 200,
    body: { email, password: 'EthioFin-new-password-2026!' },
  });

  console.log('Auth and workspace integration checks passed.');
} finally {
  if (userId || otherUserId) {
    const userIds = [userId, otherUserId].filter(Boolean);
    await prisma.$transaction(async (tx) => {
      await tx.workspace.deleteMany({ where: { createdById: { in: userIds } } });
      await tx.user.deleteMany({ where: { id: { in: userIds } } });
    });
  }
  await prisma.$disconnect();
}
