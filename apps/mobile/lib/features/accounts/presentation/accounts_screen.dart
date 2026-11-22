import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../../core/errors/api_error_message.dart';
import '../../../shared/widgets/empty_state_panel.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../ledger/data/financial_repository.dart';
import '../../ledger/presentation/financial_providers.dart';
import '../../workspaces/presentation/workspace_controller.dart';

class AccountsScreen extends ConsumerWidget {
  const AccountsScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final workspaceId =
        ref.watch(workspaceControllerProvider).valueOrNull?.selectedId;
    if (workspaceId == null) {
      return const Scaffold(
        appBar: EthioFinAppBar(title: Text('Accounts')),
        body: EmptyStatePanel(
          icon: Icons.workspaces_outlined,
          title: 'Choose a workspace',
          message: 'Select or create a workspace to manage financial accounts.',
        ),
      );
    }
    final accountsState = ref.watch(accountsProvider(workspaceId));
    return Scaffold(
      appBar: const EthioFinAppBar(title: Text('Accounts')),
      body: RefreshIndicator(
        onRefresh: () async => ref.invalidate(accountsProvider(workspaceId)),
        child: ListView(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 28),
          children: [
            Text('Your money, organized',
                style: Theme.of(context).textTheme.headlineSmall),
            const SizedBox(height: 6),
            Text('Manually recorded cash, bank, and mobile-money accounts.',
                style: Theme.of(context).textTheme.bodyMedium),
            const SizedBox(height: 18),
            accountsState.when(
              loading: () => const Padding(
                  padding: EdgeInsets.all(36),
                  child: Center(child: CircularProgressIndicator())),
              error: (error, _) => Column(children: [
                EmptyStatePanel(
                    icon: Icons.cloud_off_outlined,
                    title: 'Accounts could not load',
                    message: apiErrorMessage(error)),
                TextButton.icon(
                    onPressed: () =>
                        ref.invalidate(accountsProvider(workspaceId)),
                    icon: const Icon(Icons.refresh),
                    label: const Text('Try again')),
              ]),
              data: (collection) => Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    if (collection.totals.isNotEmpty)
                      Card(
                        color: Theme.of(context).colorScheme.primary,
                        child: Padding(
                          padding: const EdgeInsets.all(18),
                          child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                const Text('Recorded balance',
                                    style: TextStyle(color: Colors.white70)),
                                const SizedBox(height: 8),
                                for (final total in collection.totals)
                                  Text(
                                      formatMoney(total.currency, total.amount),
                                      style: Theme.of(context)
                                          .textTheme
                                          .headlineSmall
                                          ?.copyWith(color: Colors.white)),
                                const SizedBox(height: 4),
                                const Text(
                                    'Includes archived accounts with remaining balances.',
                                    style: TextStyle(
                                        color: Colors.white70, fontSize: 12)),
                              ]),
                        ),
                      ),
                    const SizedBox(height: 14),
                    Row(children: [
                      Expanded(
                          child: Text('Accounts',
                              style: Theme.of(context).textTheme.titleLarge)),
                      Text('${collection.accounts.length}',
                          style: Theme.of(context).textTheme.labelLarge),
                    ]),
                    const SizedBox(height: 10),
                    if (collection.accounts.isEmpty)
                      const EmptyStatePanel(
                        icon: Icons.account_balance_wallet_outlined,
                        title: 'No accounts yet',
                        message:
                            'Add a cash, bank, or mobile-money account to begin recording activity.',
                      )
                    else
                      for (final account in collection.accounts)
                        Card(
                          child: ListTile(
                            onTap: () => context.push('/accounts/${account.id}',
                                extra: account),
                            leading: CircleAvatar(
                                child: Icon(_accountIcon(account.type))),
                            title: Text(account.name),
                            subtitle: Text(
                                '${_accountTypeLabel(account.type)}${account.institution == null ? '' : ' · ${account.institution}'}'),
                            trailing: Column(
                                mainAxisAlignment: MainAxisAlignment.center,
                                crossAxisAlignment: CrossAxisAlignment.end,
                                children: [
                                  Text(
                                      formatMoney(
                                          account.currency, account.balance),
                                      style: Theme.of(context)
                                          .textTheme
                                          .titleSmall
                                          ?.copyWith(
                                              fontWeight: FontWeight.w700)),
                                  const Icon(Icons.chevron_right, size: 18),
                                ]),
                          ),
                        ),
                  ]),
            ),
            const SizedBox(height: 14),
            FilledButton.icon(
              onPressed: () => showModalBottomSheet<bool>(
                context: context,
                isScrollControlled: true,
                builder: (_) => _CreateAccountSheet(workspaceId: workspaceId),
              ).then((created) {
                if (created == true) refreshFinancialData(ref);
              }),
              icon: const Icon(Icons.add),
              label: const Text('Add account'),
              style: FilledButton.styleFrom(
                  minimumSize: const Size.fromHeight(50)),
            ),
          ],
        ),
      ),
    );
  }
}

class _CreateAccountSheet extends ConsumerStatefulWidget {
  const _CreateAccountSheet({required this.workspaceId});
  final String workspaceId;

  @override
  ConsumerState<_CreateAccountSheet> createState() =>
      _CreateAccountSheetState();
}

class _CreateAccountSheetState extends ConsumerState<_CreateAccountSheet> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _openingBalance = TextEditingController(text: '0.00');
  String _type = 'CASH';
  String _currency = 'ETB';
  bool _busy = false;
  String? _error;

  @override
  void dispose() {
    _name.dispose();
    _openingBalance.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => SafeArea(
        child: Padding(
          padding: EdgeInsets.fromLTRB(
              20, 20, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
          child: Form(
            key: _formKey,
            child: ListView(shrinkWrap: true, children: [
              Text('Add financial account',
                  style: Theme.of(context).textTheme.titleLarge),
              const SizedBox(height: 16),
              if (_error != null)
                Padding(
                    padding: const EdgeInsets.only(bottom: 10),
                    child: Text(_error!,
                        style: TextStyle(
                            color: Theme.of(context).colorScheme.error))),
              TextFormField(
                controller: _name,
                enabled: !_busy,
                autofocus: true,
                textCapitalization: TextCapitalization.words,
                decoration: const InputDecoration(
                    labelText: 'Account name',
                    hintText: 'For example, Main cash drawer',
                    border: OutlineInputBorder()),
                validator: (value) => (value?.trim().length ?? 0) < 2
                    ? 'Enter an account name'
                    : null,
              ),
              const SizedBox(height: 14),
              DropdownButtonFormField<String>(
                initialValue: _type,
                decoration: const InputDecoration(
                    labelText: 'Account type', border: OutlineInputBorder()),
                items: const [
                  DropdownMenuItem(value: 'CASH', child: Text('Physical cash')),
                  DropdownMenuItem(value: 'BANK', child: Text('Bank account')),
                  DropdownMenuItem(
                      value: 'MOBILE_MONEY', child: Text('Mobile money')),
                ],
                onChanged: _busy
                    ? null
                    : (value) => setState(() => _type = value ?? _type),
              ),
              const SizedBox(height: 14),
              DropdownButtonFormField<String>(
                initialValue: _currency,
                decoration: const InputDecoration(
                    labelText: 'Currency', border: OutlineInputBorder()),
                items: const [
                  DropdownMenuItem(
                      value: 'ETB', child: Text('ETB · Ethiopian birr')),
                  DropdownMenuItem(value: 'USD', child: Text('USD · US dollar'))
                ],
                onChanged: _busy
                    ? null
                    : (value) => setState(() => _currency = value ?? _currency),
              ),
              const SizedBox(height: 14),
              TextFormField(
                controller: _openingBalance,
                enabled: !_busy,
                keyboardType: const TextInputType.numberWithOptions(
                    decimal: true, signed: true),
                decoration: const InputDecoration(
                    labelText: 'Opening balance',
                    helperText:
                        'Use the amount you are recording when you start.',
                    border: OutlineInputBorder()),
                validator: (value) =>
                    RegExp(r'^-?(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$')
                            .hasMatch(value?.trim() ?? '')
                        ? null
                        : 'Enter a valid amount with up to 2 decimal places',
              ),
              const SizedBox(height: 18),
              FilledButton(
                onPressed: _busy ? null : _submit,
                style: FilledButton.styleFrom(
                    minimumSize: const Size.fromHeight(50)),
                child: _busy
                    ? const SizedBox.square(
                        dimension: 20,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : const Text('Save account'),
              ),
            ]),
          ),
        ),
      );

  Future<void> _submit() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await ref.read(financialRepositoryProvider).createAccount(
            widget.workspaceId,
            name: _name.text.trim(),
            type: _type,
            openingBalance: _openingBalance.text.trim(),
            currency: _currency,
          );
      refreshFinancialData(ref);
      if (mounted) Navigator.pop(context, true);
    } catch (error) {
      if (mounted) {
        setState(() {
          _busy = false;
          _error = apiErrorMessage(error);
        });
      }
    }
  }
}

IconData _accountIcon(String type) => switch (type) {
      'BANK' => Icons.account_balance_outlined,
      'MOBILE_MONEY' => Icons.phone_android,
      _ => Icons.payments_outlined,
    };

String _accountTypeLabel(String type) => switch (type) {
      'BANK' => 'Bank account',
      'MOBILE_MONEY' => 'Mobile money',
      _ => 'Physical cash',
    };
