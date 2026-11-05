import 'package:flutter/material.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../../shared/widgets/empty_state_panel.dart';

class LedgerScreen extends StatelessWidget {
  const LedgerScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const EthioFinAppBar(title: Text('Ledger')),
        body: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Financial activity',
                style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text('Review income, expenses, and internal transfers together.',
                style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 20),
            const EmptyStatePanel(
              icon: Icons.receipt_long_outlined,
              title: 'No transactions yet',
              message:
                  'Recorded entries will appear here with their account, date, and category.',
            ),
          ],
        ),
      );
}
