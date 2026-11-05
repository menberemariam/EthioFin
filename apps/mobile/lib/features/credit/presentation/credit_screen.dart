import 'package:flutter/material.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../../shared/widgets/empty_state_panel.dart';

class CreditScreen extends StatelessWidget {
  const CreditScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const EthioFinAppBar(title: Text('Credit')),
        body: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Customer and supplier balances',
                style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text('Track money customers owe and obligations owed to suppliers.',
                style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 20),
            const EmptyStatePanel(
              icon: Icons.people_outline,
              title: 'No credit records yet',
              message:
                  'Receivables and payables will be listed separately from account balances.',
            ),
          ],
        ),
      );
}
