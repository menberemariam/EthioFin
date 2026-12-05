import 'dotenv/config';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { PrismaClient } from '@prisma/client';

const baseUrl = process.env.ETHIOFIN_API_URL ?? 'http://127.0.0.1:3000/api/v1';
const suffix = randomUUID();
const email = `credit-${suffix}@example.test`;
const otherEmail = `credit-other-${suffix}@example.test`;
const password = 'EthioFin-credit-test-2026!';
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
    body: { email, displayName: 'Credit Integration', password },
  });
  userId = registered.data.user.id;
  const token = registered.data.accessToken;
  const workspace = (await request('/workspaces', { token, expected: 200 })).data[0];
  const workspaceId = workspace.id;

  const cash = (await request(`/workspaces/${workspaceId}/accounts`, {
    method: 'POST', token, key: `credit-cash-${suffix}`, expected: 201,
    body: { name: 'Credit Cash', type: 'CASH', openingBalance: '1000.00' },
  })).data;

  const customer = (await request(`/workspaces/${workspaceId}/customers`, {
    method: 'POST', token, expected: 201,
    body: { name: 'Abebe Trading', phone: '+251900000001' },
  })).data;
  assert.equal(customer.workspaceId, workspaceId);
  const supplier = (await request(`/workspaces/${workspaceId}/suppliers`, {
    method: 'POST', token, expected: 201,
    body: { name: 'Kality Wholesale' },
  })).data;

  const customerList = (await request(`/workspaces/${workspaceId}/customers?search=Abebe`, { token, expected: 200 })).data;
  assert.equal(customerList.length, 1);
  const updatedCustomer = (await request(`/workspaces/${workspaceId}/customers/${customer.id}`, {
    method: 'PATCH', token, expected: 200, body: { notes: 'Pays monthly' },
  })).data;
  assert.equal(updatedCustomer.notes, 'Pays monthly');

  const saleDate = new Date().toISOString();
  const receivableBody = {
    customerId: customer.id,
    amount: '500.00',
    saleDate,
    description: 'Wholesale order',
    initialPayment: { accountId: cash.id, amount: '100.00', occurredAt: saleDate },
  };
  const receivableKey = `receivable-${suffix}`;
  const receivable = (await request(`/workspaces/${workspaceId}/receivables`, {
    method: 'POST', token, key: receivableKey, expected: 201, body: receivableBody,
  })).data;
  assert.equal(receivable.status, 'PARTIAL');
  assert.equal(receivable.outstanding, '400.00');
  assert.equal(receivable.payments.length, 1);
  const receivableRetry = (await request(`/workspaces/${workspaceId}/receivables`, {
    method: 'POST', token, key: receivableKey, expected: 201, body: receivableBody,
  })).data;
  assert.equal(receivableRetry.id, receivable.id);
  assert.equal(receivableRetry.payments.length, 1);
  await request(`/workspaces/${workspaceId}/receivables`, {
    method: 'POST', token, key: receivableKey, expected: 409,
    body: { ...receivableBody, amount: '501.00' },
  });
  await request(`/workspaces/${workspaceId}/receivables`, {
    method: 'POST', token, key: `bad-initial-${suffix}`, expected: 400,
    body: { ...receivableBody, initialPayment: { accountId: cash.id, amount: '501.00', occurredAt: saleDate } },
  });

  const paymentKey = `receivable-payment-${suffix}`;
  const paymentBody = { accountId: cash.id, amount: '400.00', occurredAt: new Date().toISOString() };
  const settled = (await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments`, {
    method: 'POST', token, key: paymentKey, expected: 201, body: paymentBody,
  })).data;
  assert.equal(settled.status, 'SETTLED');
  assert.equal(settled.outstanding, '0.00');
  assert.equal(settled.payments.length, 2);
  const settledRetry = (await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments`, {
    method: 'POST', token, key: paymentKey, expected: 201, body: paymentBody,
  })).data;
  assert.equal(settledRetry.payments.length, 2);
  await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments`, {
    method: 'POST', token, key: `overpay-${suffix}`, expected: 400,
    body: { ...paymentBody, amount: '1.00' },
  });
  await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments`, {
    method: 'POST', token, key: paymentKey, expected: 409,
    body: { ...paymentBody, amount: '399.00' },
  });

  const payment = settled.payments.find((item) => item.amount === '400');
  assert.ok(payment);
  const reverseKey = `reverse-receipt-${suffix}`;
  const reversed = (await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments/${payment.id}/reverse`, {
    method: 'POST', token, key: reverseKey, expected: 201, body: { reason: 'Receipt reversed in test' },
  })).data;
  assert.equal(reversed.status, 'PARTIAL');
  assert.equal(reversed.outstanding, '400.00');
  const reversedRetry = (await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments/${payment.id}/reverse`, {
    method: 'POST', token, key: reverseKey, expected: 201, body: { reason: 'Receipt reversed in test' },
  })).data;
  assert.equal(reversedRetry.status, 'PARTIAL');
  assert.equal(reversedRetry.payments.find((item) => item.id === payment.id).status, 'REVERSED');
  await request(`/workspaces/${workspaceId}/receivables/${receivable.id}/payments/${payment.id}/reverse`, {
    method: 'POST', token, key: `reverse-receipt-again-${suffix}`, expected: 409,
    body: { reason: 'Second reversal attempt' },
  });
  await request(`/workspaces/${workspaceId}/transactions/${payment.transactionId}/reverse`, {
    method: 'POST', token, key: `generic-reverse-${suffix}`, expected: 400,
    body: { reason: 'Should be blocked' },
  });

  const payable = (await request(`/workspaces/${workspaceId}/payables`, {
    method: 'POST', token, key: `payable-${suffix}`, expected: 201,
    body: {
      supplierId: supplier.id, amount: '300.00', obligationDate: saleDate,
      description: 'Stock purchase',
      initialPayment: { accountId: cash.id, amount: '50.00', occurredAt: saleDate },
    },
  })).data;
  assert.equal(payable.status, 'PARTIAL');
  assert.equal(payable.outstanding, '250.00');
  const payableSettled = (await request(`/workspaces/${workspaceId}/payables/${payable.id}/payments`, {
    method: 'POST', token, key: `payable-payment-${suffix}`, expected: 201,
    body: { accountId: cash.id, amount: '250.00', occurredAt: new Date().toISOString() },
  })).data;
  assert.equal(payableSettled.status, 'SETTLED');
  await request(`/workspaces/${workspaceId}/payables/${payable.id}/payments`, {
    method: 'POST', token, key: `payable-overpay-${suffix}`, expected: 400,
    body: { accountId: cash.id, amount: '1.00', occurredAt: new Date().toISOString() },
  });

  const pending = (await request(`/workspaces/${workspaceId}/receivables`, {
    method: 'POST', token, key: `pending-receivable-${suffix}`, expected: 201,
    body: {
      customerId: customer.id, amount: '75.00', saleDate,
      dueDate: new Date(Date.now() + 86400000).toISOString(),
    },
  })).data;
  assert.equal(pending.status, 'OPEN');

  let summary = (await request(`/workspaces/${workspaceId}/credit/summary`, { token, expected: 200 })).data;
  assert.equal(summary.receivables.outstandingByCurrency.find((row) => row.currency === 'ETB').amount, '475.00');
  assert.equal(summary.payables.outstandingByCurrency.length, 0);
  assert.equal(summary.receivables.openCount, 2);
  assert.equal(summary.receivables.overdueCount, 0);

  const cancelled = (await request(`/workspaces/${workspaceId}/receivables/${pending.id}/cancel`, {
    method: 'POST', token, expected: 201, body: { reason: 'Customer cancelled order' },
  })).data;
  assert.equal(cancelled.status, 'CANCELLED');
  await request(`/workspaces/${workspaceId}/receivables/${pending.id}/payments`, {
    method: 'POST', token, key: `cancelled-payment-${suffix}`, expected: 409,
    body: { accountId: cash.id, amount: '10.00', occurredAt: new Date().toISOString() },
  });
  const openList = (await request(`/workspaces/${workspaceId}/receivables?status=OPEN`, { token, expected: 200 })).data;
  assert.equal(openList.items.some((item) => item.id === pending.id), false);
  const cancelledList = (await request(`/workspaces/${workspaceId}/receivables?includeCancelled=true`, { token, expected: 200 })).data;
  assert.equal(cancelledList.items.find((item) => item.id === pending.id).status, 'CANCELLED');

  summary = (await request(`/workspaces/${workspaceId}/credit/summary`, { token, expected: 200 })).data;
  assert.equal(summary.receivables.outstandingByCurrency.find((row) => row.currency === 'ETB').amount, '400.00');
  assert.equal(summary.receivables.openCount, 1);

  const ledgerSummary = (await request(`/workspaces/${workspaceId}/transactions/summary`, { token, expected: 200 })).data;
  assert.equal(ledgerSummary.creditReceiptsByCurrency.find((row) => row.currency === 'ETB').amount, '100.00');
  assert.equal(ledgerSummary.supplierPaymentsByCurrency.find((row) => row.currency === 'ETB').amount, '300.00');
  assert.equal(ledgerSummary.netCashFlowByCurrency.find((row) => row.currency === 'ETB').amount, '-200.00');

  const other = await request('/auth/register', {
    method: 'POST', expected: 201,
    body: { email: otherEmail, displayName: 'Outside Credit User', password },
  });
  otherUserId = other.data.user.id;
  await request(`/workspaces/${workspaceId}/customers`, { token: other.data.accessToken, expected: 403 });
  await request(`/workspaces/${workspaceId}/receivables`, { token: other.data.accessToken, expected: 403 });
  await request(`/workspaces/${workspaceId}/credit/summary`, { token: other.data.accessToken, expected: 403 });

  console.log('Credit integration checks passed.');
} finally {
  if (userId || otherUserId) {
    const ids = [userId, otherUserId].filter(Boolean);
    await prisma.$transaction(async (tx) => {
      const workspaces = await tx.workspace.findMany({
        where: { createdById: { in: ids } }, select: { id: true },
      });
      const workspaceIds = workspaces.map((workspace) => workspace.id);
      await tx.receivablePayment.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.payablePayment.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.receivable.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.payable.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.customer.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      await tx.supplier.deleteMany({ where: { workspaceId: { in: workspaceIds } } });
      const transactions = await tx.transaction.findMany({
        where: { workspaceId: { in: workspaceIds } }, select: { id: true, reversalOfId: true },
      });
      const transactionIds = transactions.map((transaction) => transaction.id);
      if (transactionIds.length) {
        await tx.transactionRevision.deleteMany({ where: { transactionId: { in: transactionIds } } });
        await tx.accountEntry.deleteMany({ where: { transactionId: { in: transactionIds } } });
        await tx.transaction.deleteMany({ where: { id: { in: transactions.filter((item) => item.reversalOfId !== null).map((item) => item.id) } } });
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
