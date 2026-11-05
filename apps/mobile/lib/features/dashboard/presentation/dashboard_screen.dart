import 'package:flutter/material.dart';

import '../../../shared/theme/ethiofin_theme.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../../shared/widgets/empty_state_panel.dart';

class DashboardScreen extends StatelessWidget {
  const DashboardScreen({super.key});

  @override
  Widget build(BuildContext context) {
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
            const _BalanceOverviewCard(),
            const SizedBox(height: 20),
            Text('Your activity',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 12),
            const EmptyStatePanel(
              icon: Icons.receipt_long_outlined,
              title: 'Your ledger is ready',
              message:
                  'Income, expenses, and transfers will appear here after they are recorded.',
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

class _BalanceOverviewCard extends StatelessWidget {
  const _BalanceOverviewCard();

  @override
  Widget build(BuildContext context) {
    return Card(
      color: EthioFinTheme.navy,
      child: Padding(
        padding: const EdgeInsets.all(20),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Row(
              children: [
                Icon(Icons.account_balance_wallet_outlined,
                    color: Colors.white70, size: 20),
                SizedBox(width: 8),
                Text('Recorded account balance',
                    style: TextStyle(color: Colors.white70, fontSize: 13)),
              ],
            ),
            const SizedBox(height: 12),
            Text(
              'No accounts yet',
              style: Theme.of(context)
                  .textTheme
                  .titleLarge
                  ?.copyWith(color: Colors.white, fontSize: 22),
            ),
            const SizedBox(height: 6),
            const Text(
              'Account totals will appear when account records are available.',
              style: TextStyle(color: Colors.white70, height: 1.4),
            ),
          ],
        ),
      ),
    );
  }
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
