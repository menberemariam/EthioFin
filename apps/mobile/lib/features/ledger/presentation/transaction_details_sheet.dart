import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:intl/intl.dart';

import '../../../core/errors/api_error_message.dart';
import '../data/financial_repository.dart';
import '../domain/financial_models.dart';
import 'financial_providers.dart';

Future<void> showTransactionDetails(
  BuildContext context,
  WidgetRef ref, {
  required String workspaceId,
  required TransactionRecord transaction,
}) async {
  await showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    builder: (sheetContext) => _TransactionDetailsSheet(
      workspaceId: workspaceId,
      transaction: transaction,
    ),
  );
}

class _TransactionDetailsSheet extends ConsumerStatefulWidget {
  const _TransactionDetailsSheet({
    required this.workspaceId,
    required this.transaction,
  });

  final String workspaceId;
  final TransactionRecord transaction;

  @override
  ConsumerState<_TransactionDetailsSheet> createState() =>
      _TransactionDetailsSheetState();
}

class _TransactionDetailsSheetState
    extends ConsumerState<_TransactionDetailsSheet> {
  bool _busy = false;
  String? _error;

  @override
  Widget build(BuildContext context) {
    final transaction = widget.transaction;
    final canEdit = transaction.type != 'REVERSAL' &&
        transaction.type != 'OPENING_BALANCE' &&
        transaction.reversedBy == null;
    final canReverse =
        transaction.type != 'REVERSAL' && transaction.reversedBy == null;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
            20, 20, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .7,
          child: ListView(
            children: [
              Row(children: [
                Expanded(
                  child: Text(
                    transaction.type.replaceAll('_', ' '),
                    style: Theme.of(context).textTheme.titleLarge,
                  ),
                ),
                IconButton(
                    onPressed: _busy ? null : () => Navigator.pop(context),
                    icon: const Icon(Icons.close)),
              ]),
              const SizedBox(height: 12),
              Text(
                formatMoney(transaction.currency, transaction.amount),
                style: Theme.of(context).textTheme.headlineSmall,
              ),
              const SizedBox(height: 16),
              _detail(
                  'Date',
                  DateFormat('EEE, MMM d, yyyy · h:mm a')
                      .format(transaction.occurredAt)),
              _detail('Account', transaction.primaryLabel),
              if (transaction.category case final category?)
                _detail('Category', category['name'] as String? ?? '—'),
              if (transaction.reference?.isNotEmpty == true)
                _detail('Reference', transaction.reference!),
              if (transaction.description?.isNotEmpty == true)
                _detail('Description', transaction.description!),
              if (transaction.reversalOf case final original?)
                _detail('Reverses',
                    original['id'] as String? ?? 'Original transaction'),
              if (transaction.reversedBy != null)
                const Padding(
                  padding: EdgeInsets.only(top: 12),
                  child:
                      Chip(label: Text('This transaction has been reversed')),
                ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text(_error!,
                      style: TextStyle(
                          color: Theme.of(context).colorScheme.error)),
                ),
              const SizedBox(height: 20),
              if (canEdit)
                OutlinedButton.icon(
                  onPressed: _busy ? null : _edit,
                  icon: const Icon(Icons.edit_outlined),
                  label: const Text('Edit details'),
                ),
              if (canReverse)
                FilledButton.tonalIcon(
                  onPressed: _busy ? null : _reverse,
                  icon: const Icon(Icons.undo),
                  label: const Text('Reverse transaction'),
                ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _detail(String label, String value) => Padding(
        padding: const EdgeInsets.only(bottom: 12),
        child: Row(crossAxisAlignment: CrossAxisAlignment.start, children: [
          SizedBox(
              width: 100,
              child:
                  Text(label, style: Theme.of(context).textTheme.bodyMedium)),
          Expanded(
              child: Text(value, style: Theme.of(context).textTheme.bodyLarge)),
        ]),
      );

  Future<void> _edit() async {
    final transaction = widget.transaction;
    final description =
        TextEditingController(text: transaction.description ?? '');
    final reason = TextEditingController();
    final result = await showDialog<String?>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Edit transaction details'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          TextField(
              controller: description,
              maxLength: 500,
              decoration: const InputDecoration(labelText: 'Description')),
          const SizedBox(height: 8),
          TextField(
              controller: reason,
              maxLength: 300,
              decoration:
                  const InputDecoration(labelText: 'Reason for this edit')),
          const SizedBox(height: 8),
          const Text(
              'Amount and account are kept as posted. Reverse and re-enter to correct them.'),
        ]),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.pop(
                  dialogContext, '${description.text}\n${reason.text}'),
              child: const Text('Save')),
        ],
      ),
    );
    final descriptionValue = description.text;
    final reasonValue = reason.text.trim();
    description.dispose();
    reason.dispose();
    if (result == null || !mounted) return;
    if (reasonValue.length < 3) {
      setState(() => _error = 'Enter a reason for the edit');
      return;
    }
    await _run(() async {
      await ref.read(financialRepositoryProvider).updateTransaction(
            widget.workspaceId,
            transaction.id,
            description: descriptionValue,
            reason: reasonValue,
          );
    });
  }

  Future<void> _reverse() async {
    final reason = TextEditingController();
    final confirmedReason = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Reverse this transaction?'),
        content: Column(mainAxisSize: MainAxisSize.min, children: [
          const Text(
              'A correcting entry will be added. The original record remains in the ledger.'),
          const SizedBox(height: 10),
          TextField(
              controller: reason,
              maxLength: 300,
              decoration: const InputDecoration(labelText: 'Reason')),
        ]),
        actions: [
          TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Cancel')),
          FilledButton(
              onPressed: () => Navigator.pop(dialogContext, reason.text.trim()),
              child: const Text('Reverse')),
        ],
      ),
    );
    reason.dispose();
    if (confirmedReason == null || !mounted) return;
    if (confirmedReason.length < 3) {
      setState(() => _error = 'Enter a reason for the reversal');
      return;
    }
    await _run(() async {
      await ref.read(financialRepositoryProvider).reverseTransaction(
            widget.workspaceId,
            widget.transaction.id,
            confirmedReason,
          );
    });
  }

  Future<void> _run(Future<void> Function() action) async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await action();
      refreshFinancialData(ref);
      if (mounted) Navigator.pop(context);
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
