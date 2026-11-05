import 'package:flutter/material.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../../shared/widgets/empty_state_panel.dart';

class AccountsScreen extends StatelessWidget {
  const AccountsScreen({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
        appBar: const EthioFinAppBar(title: Text('Accounts')),
        body: ListView(
          padding: const EdgeInsets.all(20),
          children: [
            Text('Your money, organized',
                style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 8),
            Text(
              'Keep manually recorded cash, bank, and mobile-money accounts in one place.',
              style: Theme.of(context).textTheme.bodyMedium,
            ),
            const SizedBox(height: 20),
            const EmptyStatePanel(
              icon: Icons.account_balance_wallet_outlined,
              title: 'No accounts to show',
              message:
                  'Your account list and recorded balances will appear here once account records are available.',
            ),
          ],
        ),
      );
}
