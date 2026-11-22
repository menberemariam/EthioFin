import 'package:flutter/material.dart';
import 'package:intl/intl.dart';

import '../domain/financial_models.dart';
import 'financial_providers.dart';

class TransactionListItem extends StatelessWidget {
  const TransactionListItem({
    required this.transaction,
    this.onTap,
    super.key,
  });

  final TransactionRecord transaction;
  final VoidCallback? onTap;

  @override
  Widget build(BuildContext context) {
    final theme = Theme.of(context);
    final isIncome = transaction.type == 'INCOME';
    final isExpense = transaction.type == 'EXPENSE';
    final isTransfer = transaction.type == 'TRANSFER';
    final icon = switch (transaction.type) {
      'INCOME' => Icons.south_west,
      'EXPENSE' => Icons.north_east,
      'TRANSFER' => Icons.swap_horiz,
      'OPENING_BALANCE' => Icons.account_balance_wallet_outlined,
      _ => Icons.undo,
    };
    final foreground = isIncome
        ? const Color(0xFF168568)
        : isExpense
            ? theme.colorScheme.error
            : theme.colorScheme.primary;
    final sign = isIncome
        ? '+'
        : isExpense
            ? '−'
            : '';
    final title = transaction.description?.isNotEmpty == true
        ? transaction.description!
        : transaction.type.replaceAll('_', ' ').toLowerCase();
    final categoryName = transaction.category?['name'] as String?;

    return Card(
      margin: const EdgeInsets.only(bottom: 8),
      child: ListTile(
        onTap: onTap,
        contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 5),
        leading: CircleAvatar(
          backgroundColor: foreground.withValues(alpha: .1),
          foregroundColor: foreground,
          child: Icon(icon, size: 20),
        ),
        title: Text(title, maxLines: 1, overflow: TextOverflow.ellipsis),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Text(
            [
              transaction.primaryLabel,
              if (categoryName != null) categoryName,
              DateFormat('MMM d · h:mm a').format(transaction.occurredAt),
              if (transaction.reversedBy != null) 'Reversed',
            ].join(' · '),
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
          ),
        ),
        trailing: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          crossAxisAlignment: CrossAxisAlignment.end,
          children: [
            Text(
              '$sign${formatMoney(transaction.currency, transaction.amount)}',
              style: theme.textTheme.titleSmall?.copyWith(
                color: foreground,
                fontWeight: FontWeight.w700,
              ),
            ),
            if (isTransfer) Text('Transfer', style: theme.textTheme.labelSmall),
          ],
        ),
      ),
    );
  }
}
