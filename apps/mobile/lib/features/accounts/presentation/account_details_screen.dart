import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/errors/api_error_message.dart';
import '../../../shared/widgets/empty_state_panel.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../ledger/data/financial_repository.dart';
import '../../ledger/presentation/financial_providers.dart';
import '../../ledger/presentation/transaction_details_sheet.dart';
import '../../ledger/presentation/transaction_entry_sheet.dart';
import '../../ledger/presentation/transaction_list_item.dart';
import '../../workspaces/presentation/workspace_controller.dart';

class AccountDetailsScreen extends ConsumerWidget {
  const AccountDetailsScreen({required this.accountId, super.key});

  final String accountId;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final workspaceId =
        ref.watch(workspaceControllerProvider).valueOrNull?.selectedId;
    if (workspaceId == null) {
      return const Scaffold(
        appBar: EthioFinAppBar(title: Text('Account')),
        body: EmptyStatePanel(
          icon: Icons.workspaces_outlined,
          title: 'Choose a workspace',
          message: 'Select a workspace to view this account.',
        ),
      );
    }
    final accountAsync = ref.watch(accountDetailProvider(
        (workspaceId: workspaceId, accountId: accountId)));
    final transactionsAsync = ref.watch(transactionsProvider(LedgerFilter(
      workspaceId: workspaceId,
      accountId: accountId,
      limit: 50,
    )));

    return Scaffold(
      appBar: accountAsync.when(
        loading: () => const EthioFinAppBar(title: Text('Account')),
        error: (_, __) => const EthioFinAppBar(title: Text('Account')),
        data: (account) => EthioFinAppBar(title: Text(account.name)),
      ),
      body: accountAsync.when(
        loading: () => const Center(child: CircularProgressIndicator()),
        error: (error, _) => Column(children: [
          const SizedBox(height: 40),
          EmptyStatePanel(
              icon: Icons.error_outline,
              title: 'Account could not load',
              message: apiErrorMessage(error)),
          TextButton.icon(
              onPressed: () => ref.invalidate(accountDetailProvider(
                  (workspaceId: workspaceId, accountId: accountId))),
              icon: const Icon(Icons.refresh),
              label: const Text('Try again')),
        ]),
        data: (account) => ListView(
          padding: const EdgeInsets.fromLTRB(20, 12, 20, 28),
          children: [
            Card(
              color: Theme.of(context).colorScheme.primary,
              child: Padding(
                padding: const EdgeInsets.all(20),
                child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(account.type.replaceAll('_', ' ').toLowerCase(),
                          style: const TextStyle(color: Colors.white70)),
                      const SizedBox(height: 10),
                      Text(formatMoney(account.currency, account.balance),
                          style: Theme.of(context)
                              .textTheme
                              .headlineSmall
                              ?.copyWith(color: Colors.white)),
                      if (account.institution != null) ...[
                        const SizedBox(height: 6),
                        Text(account.institution!,
                            style: const TextStyle(color: Colors.white70)),
                      ],
                      if (account.isArchived) ...[
                        const SizedBox(height: 10),
                        const Chip(label: Text('Archived')),
                      ],
                    ]),
              ),
            ),
            if (!account.isArchived)
              Row(children: [
                Expanded(
                    child: OutlinedButton.icon(
                        onPressed: () => _edit(context, ref, workspaceId,
                            account.id, account.name),
                        icon: const Icon(Icons.edit_outlined),
                        label: const Text('Edit'))),
                const SizedBox(width: 10),
                Expanded(
                    child: OutlinedButton.icon(
                        onPressed: () =>
                            _archive(context, ref, workspaceId, account.id),
                        icon: const Icon(Icons.archive_outlined),
                        label: const Text('Archive'))),
              ]),
            const SizedBox(height: 12),
            Text('Account activity',
                style: Theme.of(context).textTheme.titleLarge),
            const SizedBox(height: 10),
            transactionsAsync.when(
              loading: () => const Padding(
                  padding: EdgeInsets.all(28),
                  child: Center(child: CircularProgressIndicator())),
              error: (error, _) => Text(apiErrorMessage(error)),
              data: (page) => page.items.isEmpty
                  ? const EmptyStatePanel(
                      icon: Icons.receipt_long_outlined,
                      title: 'No activity yet',
                      message:
                          'Transactions recorded in this account will appear here.')
                  : Column(children: [
                      for (final transaction in page.items)
                        TransactionListItem(
                          transaction: transaction,
                          onTap: () => showTransactionDetails(context, ref,
                              workspaceId: workspaceId,
                              transaction: transaction),
                        ),
                      if (page.hasMore)
                        const Padding(
                            padding: EdgeInsets.all(12),
                            child: Text('Showing the latest 50 records')),
                    ]),
            ),
          ],
        ),
      ),
      floatingActionButton: accountAsync.valueOrNull != null &&
              !accountAsync.valueOrNull!.isArchived
          ? FloatingActionButton.extended(
              onPressed: () => showModalBottomSheet<bool>(
                context: context,
                isScrollControlled: true,
                builder: (_) => TransactionEntrySheet(
                  workspaceId: workspaceId,
                  initialAccountId: accountAsync.valueOrNull!.id,
                ),
              ),
              icon: const Icon(Icons.add),
              label: const Text('Record activity'),
            )
          : null,
    );
  }

  Future<void> _edit(BuildContext context, WidgetRef ref, String workspaceId,
      String accountId, String currentName) async {
    final controller = TextEditingController(text: currentName);
    final name = await showDialog<String>(
        context: context,
        builder: (context) => AlertDialog(
              title: const Text('Edit account'),
              content: TextField(
                  controller: controller,
                  textCapitalization: TextCapitalization.words,
                  decoration: const InputDecoration(labelText: 'Account name')),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context),
                    child: const Text('Cancel')),
                FilledButton(
                    onPressed: () =>
                        Navigator.pop(context, controller.text.trim()),
                    child: const Text('Save'))
              ],
            ));
    controller.dispose();
    if (name == null || name.length < 2 || !context.mounted) return;
    try {
      await ref
          .read(financialRepositoryProvider)
          .updateAccount(workspaceId, accountId, name: name);
      refreshFinancialData(ref);
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiErrorMessage(error))));
      }
    }
  }

  Future<void> _archive(BuildContext context, WidgetRef ref, String workspaceId,
      String accountId) async {
    final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
              title: const Text('Archive this account?'),
              content: const Text(
                  'The account and its history remain available. New transactions cannot be posted to it.'),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context, false),
                    child: const Text('Cancel')),
                FilledButton(
                    onPressed: () => Navigator.pop(context, true),
                    child: const Text('Archive'))
              ],
            ));
    if (confirmed != true) return;
    try {
      await ref
          .read(financialRepositoryProvider)
          .archiveAccount(workspaceId, accountId);
      refreshFinancialData(ref);
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiErrorMessage(error))));
      }
    }
  }
}
