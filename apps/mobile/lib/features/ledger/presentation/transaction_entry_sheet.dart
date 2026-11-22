import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/errors/api_error_message.dart';
import '../data/financial_repository.dart';
import '../domain/financial_models.dart';
import 'financial_providers.dart';

class TransactionEntrySheet extends ConsumerStatefulWidget {
  const TransactionEntrySheet({
    required this.workspaceId,
    this.initialType = 'INCOME',
    this.initialAccountId,
    super.key,
  });

  final String workspaceId;
  final String initialType;
  final String? initialAccountId;

  @override
  ConsumerState<TransactionEntrySheet> createState() =>
      _TransactionEntrySheetState();
}

class _TransactionEntrySheetState extends ConsumerState<TransactionEntrySheet> {
  final _formKey = GlobalKey<FormState>();
  final _amountController = TextEditingController();
  final _descriptionController = TextEditingController();
  final _referenceController = TextEditingController();
  String? _accountId;
  String? _sourceAccountId;
  String? _destinationAccountId;
  String? _categoryId;
  String _type = 'INCOME';
  DateTime _occurredAt = DateTime.now();
  bool _busy = false;
  String? _error;

  bool get _isTransfer => _type == 'TRANSFER';
  String get _categoryKind => _type == 'INCOME' ? 'INCOME' : 'EXPENSE';

  @override
  void initState() {
    super.initState();
    _type = widget.initialType;
    _accountId = widget.initialAccountId;
    _sourceAccountId = widget.initialAccountId;
  }

  @override
  void dispose() {
    _amountController.dispose();
    _descriptionController.dispose();
    _referenceController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final accountsState = ref.watch(accountsProvider(widget.workspaceId));
    final categoryState = _isTransfer
        ? null
        : ref.watch(categoriesProvider(
            (workspaceId: widget.workspaceId, kind: _categoryKind),
          ));

    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          20,
          20,
          20 + MediaQuery.viewInsetsOf(context).bottom,
        ),
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .86,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Text('Record activity',
                        style: Theme.of(context).textTheme.titleLarge),
                  ),
                  IconButton(
                    tooltip: 'Close',
                    onPressed: _busy ? null : () => Navigator.pop(context),
                    icon: const Icon(Icons.close),
                  ),
                ],
              ),
              const SizedBox(height: 14),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(
                      value: 'INCOME',
                      label: Text('Income'),
                      icon: Icon(Icons.south_west)),
                  ButtonSegment(
                      value: 'EXPENSE',
                      label: Text('Expense'),
                      icon: Icon(Icons.north_east)),
                  ButtonSegment(
                      value: 'TRANSFER',
                      label: Text('Transfer'),
                      icon: Icon(Icons.swap_horiz)),
                ],
                selected: {_type},
                onSelectionChanged: _busy
                    ? null
                    : (selection) => setState(() {
                          _type = selection.first;
                          _categoryId = null;
                          _error = null;
                        }),
              ),
              const SizedBox(height: 12),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(_error!,
                      style: TextStyle(
                          color: Theme.of(context).colorScheme.error)),
                ),
              Expanded(
                child: accountsState.when(
                  loading: () =>
                      const Center(child: CircularProgressIndicator()),
                  error: (error, _) =>
                      Center(child: Text(apiErrorMessage(error))),
                  data: (accountCollection) {
                    final accounts = accountCollection.accounts;
                    if (accounts.isEmpty) {
                      return const Center(
                        child: Text(
                            'Create a financial account before recording activity.'),
                      );
                    }
                    final amountAccountId =
                        _isTransfer ? _sourceAccountId : _accountId;
                    final amountCurrency = accounts
                            .where((item) => item.id == amountAccountId)
                            .firstOrNull
                            ?.currency ??
                        'ETB';
                    return Form(
                      key: _formKey,
                      child: ListView(
                        keyboardDismissBehavior:
                            ScrollViewKeyboardDismissBehavior.onDrag,
                        children: [
                          TextFormField(
                            controller: _amountController,
                            enabled: !_busy,
                            autofocus: true,
                            keyboardType: const TextInputType.numberWithOptions(
                                decimal: true),
                            inputFormatters: [
                              FilteringTextInputFormatter.allow(
                                  RegExp(r'^\d*\.?\d{0,2}')),
                            ],
                            decoration: InputDecoration(
                              labelText: 'Amount',
                              prefixText: '$amountCurrency ',
                              border: const OutlineInputBorder(),
                            ),
                            validator: (value) {
                              final amount = value?.trim() ?? '';
                              if (!RegExp(r'^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$')
                                      .hasMatch(amount) ||
                                  amount
                                      .replaceAll(RegExp(r'[.0]'), '')
                                      .isEmpty) {
                                return 'Enter an amount greater than zero';
                              }
                              return null;
                            },
                          ),
                          const SizedBox(height: 14),
                          if (_isTransfer) ...[
                            _accountDropdown(
                              accounts,
                              label: 'From account',
                              selectedId: _sourceAccountId,
                              onChanged: (value) =>
                                  setState(() => _sourceAccountId = value),
                            ),
                            const SizedBox(height: 14),
                            _accountDropdown(
                              accounts,
                              label: 'To account',
                              selectedId: _destinationAccountId,
                              onChanged: (value) =>
                                  setState(() => _destinationAccountId = value),
                            ),
                            const SizedBox(height: 8),
                            Text(
                                'Transfers require matching currencies and available source balance.',
                                style: Theme.of(context).textTheme.bodySmall),
                          ] else ...[
                            _accountDropdown(
                              accounts,
                              label: 'Account',
                              selectedId: _accountId,
                              onChanged: (value) =>
                                  setState(() => _accountId = value),
                            ),
                            const SizedBox(height: 14),
                            categoryState!.when(
                              loading: () => const LinearProgressIndicator(),
                              error: (error, _) => Text(apiErrorMessage(error)),
                              data: (categories) => Row(
                                children: [
                                  Expanded(
                                    child: DropdownButtonFormField<String>(
                                      initialValue: categories.any(
                                              (item) => item.id == _categoryId)
                                          ? _categoryId
                                          : null,
                                      decoration: const InputDecoration(
                                          labelText: 'Category',
                                          border: OutlineInputBorder()),
                                      items: [
                                        for (final category in categories)
                                          DropdownMenuItem(
                                            value: category.id,
                                            child: Text(category.name),
                                          ),
                                      ],
                                      onChanged: _busy
                                          ? null
                                          : (value) => setState(
                                              () => _categoryId = value),
                                      validator: (value) => value == null
                                          ? 'Choose a category'
                                          : null,
                                    ),
                                  ),
                                  IconButton(
                                    tooltip: 'Add category',
                                    onPressed: _busy ? null : _addCategory,
                                    icon: const Icon(Icons.add_circle_outline),
                                  ),
                                ],
                              ),
                            ),
                          ],
                          const SizedBox(height: 14),
                          TextFormField(
                            controller: _descriptionController,
                            enabled: !_busy,
                            maxLength: 500,
                            decoration: const InputDecoration(
                              labelText: 'Description (optional)',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          TextFormField(
                            controller: _referenceController,
                            enabled: !_busy,
                            maxLength: 100,
                            decoration: const InputDecoration(
                              labelText: 'Reference (optional)',
                              border: OutlineInputBorder(),
                            ),
                          ),
                          const SizedBox(height: 8),
                          OutlinedButton.icon(
                            onPressed: _busy ? null : _pickDate,
                            icon: const Icon(Icons.calendar_today_outlined),
                            label: Text(DateFormat('EEE, MMM d, yyyy')
                                .format(_occurredAt)),
                          ),
                          const SizedBox(height: 14),
                          FilledButton(
                            onPressed: _busy ? null : () => _submit(accounts),
                            style: FilledButton.styleFrom(
                                minimumSize: const Size.fromHeight(52)),
                            child: _busy
                                ? const SizedBox.square(
                                    dimension: 20,
                                    child: CircularProgressIndicator(
                                        strokeWidth: 2),
                                  )
                                : Text('Save ${_type.toLowerCase()}'),
                          ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _accountDropdown(
    List<FinancialAccount> accounts, {
    required String label,
    required String? selectedId,
    required ValueChanged<String?> onChanged,
  }) {
    final validId =
        accounts.any((account) => account.id == selectedId) ? selectedId : null;
    return DropdownButtonFormField<String>(
      initialValue: validId,
      decoration:
          InputDecoration(labelText: label, border: const OutlineInputBorder()),
      items: [
        for (final account in accounts)
          DropdownMenuItem(
            value: account.id,
            child: Text(
                '${account.name} · ${account.currency} ${account.balance}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis),
          ),
      ],
      onChanged: _busy ? null : onChanged,
      validator: (value) => value == null ? 'Choose an account' : null,
    );
  }

  Future<void> _pickDate() async {
    final selected = await showDatePicker(
      context: context,
      initialDate: _occurredAt,
      firstDate: DateTime(2000),
      lastDate: DateTime.now(),
    );
    if (selected != null) {
      setState(() => _occurredAt = DateTime(
            selected.year,
            selected.month,
            selected.day,
            _occurredAt.hour,
            _occurredAt.minute,
          ));
    }
  }

  Future<void> _addCategory() async {
    final controller = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: Text('New ${_categoryKind.toLowerCase()} category'),
        content: TextField(
          controller: controller,
          autofocus: true,
          textCapitalization: TextCapitalization.words,
          decoration: const InputDecoration(labelText: 'Category name'),
        ),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(context),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.pop(context, controller.text.trim()),
              child: const Text('Add')),
        ],
      ),
    );
    controller.dispose();
    if (name == null || name.trim().length < 2 || !mounted) return;
    try {
      final category =
          await ref.read(financialRepositoryProvider).createCategory(
                widget.workspaceId,
                _categoryKind,
                name.trim(),
              );
      ref.invalidate(categoriesProvider(
          (workspaceId: widget.workspaceId, kind: _categoryKind)));
      setState(() => _categoryId = category.id);
    } catch (error) {
      setState(() => _error = apiErrorMessage(error));
    }
  }

  Future<void> _submit(List<FinancialAccount> accounts) async {
    if (!_formKey.currentState!.validate()) return;
    if (_isTransfer) {
      if (_sourceAccountId == _destinationAccountId) {
        setState(() => _error = 'Choose two different accounts');
        return;
      }
      FinancialAccount? source;
      FinancialAccount? destination;
      for (final account in accounts) {
        if (account.id == _sourceAccountId) source = account;
        if (account.id == _destinationAccountId) destination = account;
      }
      if (source == null || destination == null) {
        setState(() => _error = 'Choose both accounts');
        return;
      }
      if (source.currency != destination.currency) {
        setState(() => _error = 'Choose accounts with the same currency');
        return;
      }
    }

    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final repository = ref.read(financialRepositoryProvider);
      if (_isTransfer) {
        await repository.createTransfer(
          widget.workspaceId,
          amount: _amountController.text.trim(),
          sourceAccountId: _sourceAccountId!,
          destinationAccountId: _destinationAccountId!,
          occurredAt: _occurredAt,
          description: _descriptionController.text,
          reference: _referenceController.text,
        );
      } else {
        await repository.createIncomeExpense(
          widget.workspaceId,
          income: _type == 'INCOME',
          amount: _amountController.text.trim(),
          accountId: _accountId!,
          categoryId: _categoryId!,
          occurredAt: _occurredAt,
          description: _descriptionController.text,
          reference: _referenceController.text,
        );
      }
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
