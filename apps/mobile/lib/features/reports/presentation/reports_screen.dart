import 'package:flutter/material.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../../shared/widgets/empty_state_panel.dart';

class ReportsScreen extends StatelessWidget {
  const ReportsScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const EthioFinAppBar(title: Text('Reports')),
        body: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Understand your records',
                style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text(
              'Income, expenses, cash flow, and balances will be summarized from your records.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 20),
            const EmptyStatePanel(
              icon: Icons.bar_chart_outlined,
              title: 'Reports will appear here',
              message:
                  'Add recorded financial activity to build useful period-based reports.',
            ),
          ],
        ),
      );
}
