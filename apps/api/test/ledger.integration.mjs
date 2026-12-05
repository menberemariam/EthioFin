import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const baseUrl = process.env.ETHIOFIN_API_URL ?? 'http://127.0.0.1:3000/api/v1';
const suffix = randomUUID();
const email = `ledger-${suffix}@example.test`;
const otherEmail = `ledger-other-${suffix}@example.test`;
const password = 'EthioFin-ledger-test-2026!';
const prisma = new PrismaClient();

async function request(path, { method = 'GET', token, body, key, expected } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'content-type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...(key ? { 'idempotency-key': key } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.clone().text();
  if (expected !== undefined) assert.equal(response.status, expected, `${method} ${path}: ${text}`);
  return { response, data: text ? JSON.parse(text) : null };
}

let userId;
let otherUserId;

try {
  const registered = await request('/auth/register', {
    method: 'POST', expected: 201,
    body: { email, displayName: 'Ledger Integration', password },
  });
  userId = registered.data.user.id;
  const token = registered.data.accessToken;
  const workspace = (await request('/workspaces', { token, expected: 200 })).data[0];
  const workspaceId = workspace.id;

  const cashKey = `cash-${suffix}`;
  const cashBody = { name: 'Cash Drawer', type: 'CASH', openingBalance: '10000.00' };
  const cash = await request(`/workspaces/${workspaceId}/accounts`, {
    method: 'POST', token, key: cashKey, expected: 201, body: cashBody,
  });
  assert.equal(cash.data.balance, '10000.00');
  const retriedCash = await request(`/workspaces/${workspaceId}/accounts`, {
    method: 'POST', token, key: cashKey, expected: 201, body: cashBody,
  });
  assert.equal(retriedCash.data.id, cash.data.id);
  await request(`/workspaces/${workspaceId}/accounts`, {
    method: 'POST', token, key: cashKey, expected: 409,
    body: { ...cashBody, name: 'Different account' },
  });

  const bank = (await request(`/workspaces/${workspaceId}/accounts`, {
    method: 'POST', token, key: `bank-${suffix}`, expected: 201,
    body: { name: 'Business Bank', type: 'BANK', openingBalance: '2500' },
  })).data;
  const usd = (await request(`/workspaces/${workspaceId}/accounts`, {
    method: 'POST', token, key: `usd-${suffix}`, expected: 201,
    body: { name: 'USD Wallet', type: 'MOBILE_MONEY', currency: 'USD', openingBalance: '0' },
  })).data;
  const categoryList = await request(`/workspaces/${workspaceId}/categories?kind=INCOME`, { token, expected: 200 });
  const sales = categoryList.data.find((category) => category.name === 'Sales');
  assert.ok(sales, 'global starter category should exist');
  const expenseCategories = await request(`/workspaces/${workspaceId}/categories?kind=EXPENSE`, { token, expected: 200 });
  const supplies = expenseCategories.data.find((category) => category.name === 'Supplies');
  assert.ok(supplies);

  const occurredAt = new Date().toISOString();
  const income = await request(`/workspaces/${workspaceId}/transactions/income`, {
    method: 'POST', token, key: `income-${suffix}`, expected: 201,
    body: { amount: '500.00', accountId: cash.data.id, categoryId: sales.id, description: 'Daily sales', occurredAt },
  });
  assert.equal(income.data.amount, '500');
  await request(`/workspaces/${workspaceId}/transactions/income`, {
    method: 'POST', token, key: `income-${suffix}`, expected: 201,
    body: { amount: '500.00', accountId: cash.data.id, categoryId: sales.id, description: 'Daily sales', occurredAt },
  }).then(({ data }) => assert.equal(data.id, income.data.id));
  await request(`/workspaces/${workspaceId}/transactions/income`, {
    method: 'POST', token, key: `usd-income-${suffix}`, expected: 201,
    body: { amount: '10.00', accountId: usd.id, categoryId: sales.id, description: 'USD test income', occurredAt },
  });
  await request(`/workspaces/${workspaceId}/transactions/income`, {
    method: 'POST', token, key: `mismatch-${suffix}`, expected: 400,
    body: { amount: '1.00', accountId: cash.data.id, categoryId: supplies.id, occurredAt },
  });

  const expense = await request(`/workspaces/${workspaceId}/transactions/expense`, {
    method: 'POST', token, key: `expense-${suffix}`, expected: 201,
    body: { amount: '125.75', accountId: cash.data.id, categoryId: supplies.id, description: 'Shop supplies', occurredAt },
  });
  const updated = await request(`/workspaces/${workspaceId}/transactions/${expense.data.id}`, {
    method: 'PATCH', token, expected: 200,
    body: { description: 'Office supplies', reason: 'Clarified receipt description' },
  });
  assert.equal(updated.data.description, 'Office supplies');
  const details = await request(`/workspaces/${workspaceId}/transactions/${expense.data.id}`, { token, expected: 200 });
  assert.equal(details.data.revisions.length, 1);

  const transferBody = {
    amount: '3000.00', sourceAccountId: cash.data.id, destinationAccountId: bank.id,
    description: 'Deposit to bank', occurredAt,
  };
  const transfer = await request(`/workspaces/${workspaceId}/transactions/transfers`, {
    method: 'POST', token, key: `transfer-${suffix}`, expected: 201, body: transferBody,
  });
  const transferRetry = await request(`/workspaces/${workspaceId}/transactions/transfers`, {
    method: 'POST', token, key: `transfer-${suffix}`, expected: 201, body: transferBody,
  });
  assert.equal(transferRetry.data.id, transfer.data.id);
  await request(`/workspaces/${workspaceId}/transactions/transfers`, {
    method: 'POST', token, key: `currency-${suffix}`, expected: 400,
    body: { ...transferBody, destinationAccountId: usd.id, amount: '1' },
  });
  await request(`/workspaces/${workspaceId}/transactions/transfers`, {
    method: 'POST', token, key: `insufficient-${suffix}`, expected: 400,
    body: { ...transferBody, amount: '999999' },
  });

  let summary = (await request(`/workspaces/${workspaceId}/transactions/summary`, { token, expected: 200 })).data;
  assert.equal(summary.incomeByCurrency.find((item) => item.currency === 'ETB').amount, '500.00');
  assert.equal(summary.expenseByCurrency.find((item) => item.currency === 'ETB').amount, '125.75');
  assert.equal(summary.netCashFlowByCurrency.find((item) => item.currency === 'ETB').amount, '374.25');
  const balances = new Map(summary.balancesByCurrency.map((item) => [item.currency, item.amount]));
  assert.equal(balances.get('ETB'), '12874.25');
  assert.equal(summary.incomeByCurrency.find((item) => item.currency === 'USD').amount, '10.00');
  assert.equal(balances.get('USD'), '10.00');
  const transferList = await request(`/workspaces/${workspaceId}/transactions?type=TRANSFER&accountId=${cash.data.id}`, { token, expected: 200 });
  assert.equal(transferList.data.total, 1);
  const searched = await request(`/workspaces/${workspaceId}/transactions?search=Office%20supplies`, { token, expected: 200 });
  assert.equal(searched.data.total, 1);

  const reversal = await request(`/workspaces/${workspaceId}/transactions/${expense.data.id}/reverse`, {
    method: 'POST', token, key: `reverse-expense-${suffix}`, expected: 201,
    body: { reason: 'Duplicate expense entry' },
  });
  assert.equal(reversal.data.type, 'REVERSAL');
  await request(`/workspaces/${workspaceId}/transactions/${expense.data.id}/reverse`, {
    method: 'POST', token, key: `reverse-again-${suffix}`, expected: 409,
    body: { reason: 'Second reversal attempt' },
  });
  summary = (await request(`/workspaces/${workspaceId}/transactions/summary`, { token, expected: 200 })).data;
  assert.equal(summary.expenseByCurrency.some((item) => item.currency === 'ETB'), false);
  assert.equal(summary.netCashFlowByCurrency.find((item) => item.currency === 'ETB').amount, '500.00');

  await request(`/workspaces/${workspaceId}/transactions/${transfer.data.id}/reverse`, {
    method: 'POST', token, key: `reverse-transfer-${suffix}`, expected: 201,
    body: { reason: 'Corrected account movement' },
  });

  const other = await request('/auth/register', {
    method: 'POST', expected: 201,
    body: { email: otherEmail, displayName: 'Outside User', password },
  });
  otherUserId = other.data.user.id;
  await request(`/workspaces/${workspaceId}/accounts`, { token: other.data.accessToken, expected: 403 });
  await request(`/workspaces/${workspaceId}/transactions`, { token: other.data.accessToken, expected: 403 });

  const accountList = await request(`/workspaces/${workspaceId}/accounts`, { token, expected: 200 });
  const cashBalance = accountList.data.accounts.find((account) => account.id === cash.data.id).balance;
  const bankBalance = accountList.data.accounts.find((account) => account.id === bank.id).balance;
  assert.equal(cashBalance, '10500.00');
  assert.equal(bankBalance, '2500.00');

  console.log('Account and ledger integration checks passed.');
} finally {
  if (userId || otherUserId) {
    const ids = [userId, otherUserId].filter(Boolean);
    await prisma.$transaction(async (tx) => {
      const workspaces = await tx.workspace.findMany({
        where: { createdById: { in: ids } }, select: { id: true },
      });
      const workspaceIds = workspaces.map((workspace) => workspace.id);
      const transactions = await tx.transaction.findMany({
        where: { workspaceId: { in: workspaceIds } }, select: { id: true, reversalOfId: true },
      });
      const transactionIds = transactions.map((transaction) => transaction.id);
      if (transactionIds.length) {
        await tx.transactionRevision.deleteMany({ where: { transactionId: { in: transactionIds } } });
        await tx.accountEntry.deleteMany({ where: { transactionId: { in: transactionIds } } });
        await tx.transaction.deleteMany({ where: { id: { in: transactionIds, notIn: transactions.filter((item) => item.reversalOfId === null).map((item) => item.id) } } });
        await tx.transaction.deleteMany({ where: { id: { in: transactions.filter((item) => item.reversalOfId === null).map((item) => item.id) } } });
      }
      await tx.transactionCategory.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.financialAccount.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.workspace.deleteMany({ where: { createdById: { in: ids } } });
      await tx.user.deleteMany({ where: { id: { in: ids } } });
    });
  }
  await prisma.$disconnect();
}
