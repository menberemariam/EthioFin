# Accounting and financial rules

## Meaning of balances

Recorded account balance is the total of the user's manually recorded financial accounts. It is not necessarily total assets, net worth, or profit. Receivables and payables remain separate from account cash. Savings goals are planning records and never change account balances by themselves.

## Income, sales, and receipts

Cash income increases the selected account and is included in income reporting. A credit sale records the sale classification once and creates a receivable for the unpaid amount. Only any amount actually collected increases the selected account. Later customer repayments reduce receivable and increase the receiving account; they are not new revenue.

## Supplier obligations and payments

An obligation records the payable and its expense/purchase classification once. A supplier payment decreases the selected account and the payable. It does not create another expense. Reports must state and consistently apply the chosen recognition basis; the initial implementation should recognize the expense/purchase at obligation creation and separately report cash settlement.

## Transfers

A transfer requires distinct source and destination accounts in the same workspace. In one database transaction, debit source and credit destination by the same positive amount. The combined recorded balance is unchanged. Transfers do not count as income or expenses.

## Numeric safety and corrections

Use decimal-safe values end-to-end; never use JavaScript or Dart binary floating point for financial arithmetic. Server-side operations are authoritative. Validate positive amounts, currency compatibility, account ownership, remaining receivable/payable, and settlement bounds inside the same transaction. Preserve audit history; transaction correction/reversal policy must avoid silently rewriting financial history.

## Implemented ledger behavior (Phase 3)

Account balance is calculated from signed ledger entries, grouped by currency. Opening balances are ledger transactions. Income increases the selected account and contributes to the period's recorded cash-income summary. Expenses reduce the selected account and contribute to recorded cash-expense summary. These are cash-basis activity totals; they are not yet accrual revenue, profit/loss, or a full cash-flow statement. Transfers create equal opposite entries and are excluded from income/expense summaries. A reversal appends an opposite entry and links to the original; each original can be reversed once. Metadata changes require a reason and write an audit revision, while amount/account correction requires reversal and re-entry. Idempotency keys make account creation and posting retries safe. Summaries are separated by currency; unlike currencies are never added together.

Credit sales, customer receipts, supplier obligations/payments, accrual recognition, and their reports are not implemented yet. Those workflows must follow the rules above when added, including preserving separate cash and outstanding balances.

## Required test cases

- Credit sale ETB 2,000, initial receipt ETB 800 => receivable ETB 1,200; later receipt ETB 500 => outstanding ETB 700.
- Supplier obligation ETB 5,000, initial payment ETB 2,000 => payable ETB 3,000; later payment ETB 1,000 => outstanding ETB 2,000.
- Transfers preserve combined balances and do not alter income or expense totals.
- Account balances, income, expense, cash flow, and profit/loss aggregation use the documented recognition semantics and decimal arithmetic.
