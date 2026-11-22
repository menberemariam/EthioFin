import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../shared/theme/ethiofin_theme.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../../shared/widgets/empty_state_panel.dart';
import '../../ledger/domain/financial_models.dart';
import '../../ledger/presentation/financial_providers.dart';
import '../../ledger/presentation/transaction_details_sheet.dart';
import '../../ledger/presentation/transaction_entry_sheet.dart';
import '../../ledger/presentation/transaction_list_item.dart';
import '../../workspaces/presentation/workspace_controller.dart';

class DashboardScreen extends ConsumerWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final workspaceId =
        ref.watch(workspaceControllerProvider).valueOrNull?.selectedId;
    if (workspaceId == null) {
      return const Scaffold(
        appBar: EthioFinAppBar(
          title: Text('EthioFin'),
          toolbarHeight: 68,
        ),
        body: EmptyStatePanel(
          icon: Icons.workspaces_outlined,
          title: 'Choose a workspace',
          message:
              'Select or create a workspace to see its financial overview.',
        ),
      );
    }
    final summary = ref.watch(financialSummaryProvider(workspaceId));
    return Scaffold(
      appBar: const EthioFinAppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text('EthioFin', style: TextStyle(fontWeight: FontWeight.w700)),
            Text(
              'Personal finance & bookkeeping',
              style: TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w400,
                color: EthioFinTheme.secondaryInk,
              ),
            ),
          ],
        ),
        toolbarHeight: 68,
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
          children: [
            Text('Overview', style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 6),
            Text('A clear view of the records you keep.',
                style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 20),
            summary.when(
              loading: () => const Card(
                  child: SizedBox(
                      height: 130,
                      child: Center(child: CircularProgressIndicator()))),
              error: (error, _) => Card(
                  child: ListTile(
                leading: const Icon(Icons.cloud_off_outlined),
                title: const Text('Overview could not load'),
                subtitle: Text(error.toString()),
                trailing: IconButton(
                    onPressed: () =>
                        ref.invalidate(financialSummaryProvider(workspaceId)),
                    icon: const Icon(Icons.refresh)),
              )),
              data: (data) => Column(children: [
                Card(
                  color: EthioFinTheme.navy,
                  child: Padding(
                    padding: const EdgeInsets.all(20),
                    child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          const Row(children: [
                            Icon(Icons.account_balance_wallet_outlined,
                                color: Colors.white70, size: 20),
                            SizedBox(width: 8),
                            Text('Recorded account balance',
                                style: TextStyle(
                                    color: Colors.white70, fontSize: 13))
                          ]),
                          const SizedBox(height: 12),
                          if (data.balancesByCurrency.isEmpty)
                            const Text('No accounts yet',
                                style: TextStyle(
                                    color: Colors.white,
                                    fontSize: 22,
                                    fontWeight: FontWeight.w700))
                          else
                            for (final balance in data.balancesByCurrency)
                              Padding(
                                padding: const EdgeInsets.only(bottom: 3),
                                child: Text(
                                    formatMoney(
                                        balance.currency, balance.amount),
                                    style: Theme.of(context)
                                        .textTheme
                                        .titleLarge
                                        ?.copyWith(
                                            color: Colors.white, fontSize: 23)),
                              ),
                          const SizedBox(height: 6),
                          const Text(
                              'Manual balances across recorded accounts; receivables and payables are separate.',
                              style: TextStyle(
                                  color: Colors.white70, height: 1.4)),
                        ]),
                  ),
                ),
                const SizedBox(height: 12),
                Row(children: [
                  Expanded(
                      child: _MonthlyMetric(
                          title: 'Income this month',
                          entries: data.incomeByCurrency,
                          positive: true)),
                  const SizedBox(width: 10),
                  Expanded(
                      child: _MonthlyMetric(
                          title: 'Expenses this month',
                          entries: data.expenseByCurrency,
                          positive: false)),
                ]),
                const SizedBox(height: 8),
                Align(
                  alignment: Alignment.centerLeft,
                  child: Wrap(
                    spacing: 12,
                    children: [
                      for (final flow in data.netCashFlowByCurrency)
                        Text(
                            'Net cash flow ${flow.currency} · ${formatMoney(flow.currency, flow.amount)}',
                            style: Theme.of(context).textTheme.bodySmall),
                      if (data.netCashFlowByCurrency.isEmpty)
                        Text('No cash flow this month',
                            style: Theme.of(context).textTheme.bodySmall),
                    ],
                  ),
                ),
              ]),
            ),
            const SizedBox(height: 20),
            Row(children: [
              Expanded(
                  child: Text('Quick record',
                      style: Theme.of(context).textTheme.titleLarge)),
              TextButton(
                  onPressed: () => context.go('/ledger'),
                  child: const Text('Open ledger')),
            ]),
            Wrap(spacing: 8, children: [
              _QuickAction(
                  label: 'Income',
                  icon: Icons.add_circle_outline,
                  onTap: () => _record(context, workspaceId, 'INCOME')),
              _QuickAction(
                  label: 'Expense',
                  icon: Icons.remove_circle_outline,
                  onTap: () => _record(context, workspaceId, 'EXPENSE')),
              _QuickAction(
                  label: 'Transfer',
                  icon: Icons.swap_horiz,
                  onTap: () => _record(context, workspaceId, 'TRANSFER')),
            ]),
            const SizedBox(height: 20),
            Text('Your activity',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            summary.when(
              loading: () => const Center(child: CircularProgressIndicator()),
              error: (_, __) => const EmptyStatePanel(
                  icon: Icons.error_outline,
                  title: 'Activity unavailable',
                  message: 'Refresh the overview to try again.'),
              data: (data) => data.recentTransactions.isEmpty
                  ? const EmptyStatePanel(
                      icon: Icons.receipt_long_outlined,
                      title: 'Your ledger is ready',
                      message:
                          'Income, expenses, and transfers will appear here after they are recorded.')
                  : Column(children: [
                      for (final transaction in data.recentTransactions)
                        TransactionListItem(
                            transaction: transaction,
                            onTap: () => showTransactionDetails(context, ref,
                                workspaceId: workspaceId,
                                transaction: transaction)),
                    ]),
            ),
            const SizedBox(height: 20),
            Text('Keep in view', style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            const _InsightCard(
              icon: Icons.people_outline,
              title: 'Customer balances',
              message:
                  'Receivables are tracked separately from account balances.',
            ),
            const SizedBox(height: 10),
            const _InsightCard(
              icon: Icons.account_balance_outlined,
              title: 'Supplier obligations',
              message:
                  'Payables are tracked separately from money already paid.',
            ),
          ],
        ),
      ),
    );
  }
}

Future<void> _record(
    BuildContext context, String workspaceId, String type) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (_) =>
        TransactionEntrySheet(workspaceId: workspaceId, initialType: type),
  );
}

class _MonthlyMetric extends StatelessWidget {
  const _MonthlyMetric(
      {required this.title, required this.entries, required this.positive});
  final String title;
  final List<AccountTotals> entries;
  final bool positive;

  @override
  Widget build(BuildContext context) => Card(
        child: Padding(
          padding: const EdgeInsets.all(14),
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Text(title, style: Theme.of(context).textTheme.bodySmall),
            const SizedBox(height: 6),
            if (entries.isEmpty)
              Text(formatMoney('ETB', '0.00'),
                  style: Theme.of(context).textTheme.titleMedium?.copyWith(
                      color: positive
                          ? EthioFinTheme.emerald
                          : Theme.of(context).colorScheme.error))
            else
              for (final entry in entries)
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: Text(formatMoney(entry.currency, entry.amount),
                      style: Theme.of(context).textTheme.titleMedium?.copyWith(
                          color: positive
                              ? EthioFinTheme.emerald
                              : Theme.of(context).colorScheme.error)),
                ),
          ]),
        ),
      );
}

class _QuickAction extends StatelessWidget {
  const _QuickAction(
      {required this.label, required this.icon, required this.onTap});
  final String label;
  final IconData icon;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) => ActionChip(
      avatar: Icon(icon, size: 18), label: Text(label), onPressed: onTap);
}

class _InsightCard extends StatelessWidget {
  const _InsightCard({
    required this.icon,
    required this.title,
    required this.message,
  });

  final IconData icon;
  final String title;
  final String message;

  @override
  Widget build(BuildContext context) {
    return Card(
      child: ListTile(
        contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
        leading: Icon(icon, color: EthioFinTheme.emerald),
        title: Text(title),
        subtitle: Padding(
          padding: const EdgeInsets.only(top: 4),
          child: Text(message),
        ),
      ),
    );
  }
}
