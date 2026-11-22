import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/errors/api_error_message.dart';
import '../../../shared/widgets/empty_state_panel.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../../workspaces/presentation/workspace_controller.dart';
import '../domain/financial_models.dart';
import 'financial_providers.dart';
import 'transaction_details_sheet.dart';
import 'transaction_entry_sheet.dart';
import 'transaction_list_item.dart';

class LedgerScreen extends ConsumerStatefulWidget {
  const LedgerScreen({super.key});

  @override
  ConsumerState<LedgerScreen> createState() => _LedgerScreenState();
}

class _LedgerScreenState extends ConsumerState<LedgerScreen> {
  final _searchController = TextEditingController();
  Timer? _searchTimer;
  int _page = 1;
  String? _type;
  String? _accountId;
  String? _categoryId;
  DateTime? _from;
  DateTime? _to;
  String? _search;

  @override
  void dispose() {
    _searchTimer?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final workspaceId =
        ref.watch(workspaceControllerProvider).valueOrNull?.selectedId;
    if (workspaceId == null) {
      return const Scaffold(
        appBar: EthioFinAppBar(title: Text('Ledger')),
        body: EmptyStatePanel(
          icon: Icons.workspaces_outlined,
          title: 'Choose a workspace',
          message: 'Select a workspace before viewing financial activity.',
        ),
      );
    }

    final filter = LedgerFilter(
      workspaceId: workspaceId,
      page: _page,
      type: _type,
      accountId: _accountId,
      categoryId: _categoryId,
      from: _from,
      to: _to,
      search: _search,
    );
    final transactions = ref.watch(transactionsProvider(filter));
    final accounts =
        ref.watch(accountsProvider(workspaceId)).valueOrNull?.accounts ??
            const <FinancialAccount>[];
    final incomeCategories = ref
            .watch(
                categoriesProvider((workspaceId: workspaceId, kind: 'INCOME')))
            .valueOrNull ??
        const <FinancialCategory>[];
    final expenseCategories = ref
            .watch(
                categoriesProvider((workspaceId: workspaceId, kind: 'EXPENSE')))
            .valueOrNull ??
        const <FinancialCategory>[];
    final categories = [...incomeCategories, ...expenseCategories];

    return Scaffold(
      appBar: const EthioFinAppBar(title: Text('Ledger')),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () => showModalBottomSheet<bool>(
          context: context,
          isScrollControlled: true,
          builder: (_) => TransactionEntrySheet(workspaceId: workspaceId),
        ).then((_) {}),
        icon: const Icon(Icons.add),
        label: const Text('Record'),
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 8),
            child: Column(children: [
              TextField(
                controller: _searchController,
                textInputAction: TextInputAction.search,
                onChanged: (value) {
                  _searchTimer?.cancel();
                  _searchTimer = Timer(const Duration(milliseconds: 350), () {
                    if (mounted) {
                      setState(() {
                        _search = value.trim().isEmpty ? null : value.trim();
                        _page = 1;
                      });
                    }
                  });
                },
                decoration: InputDecoration(
                  hintText: 'Search description or reference',
                  prefixIcon: const Icon(Icons.search),
                  suffixIcon: _searchController.text.isEmpty
                      ? null
                      : IconButton(
                          onPressed: () {
                            _searchController.clear();
                            setState(() {
                              _search = null;
                              _page = 1;
                            });
                          },
                          icon: const Icon(Icons.close),
                        ),
                  border: OutlineInputBorder(
                      borderRadius: BorderRadius.circular(16)),
                  filled: true,
                  fillColor: Colors.white,
                ),
              ),
              const SizedBox(height: 8),
              SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(children: [
                  for (final option in const [
                    (null, 'All'),
                    ('INCOME', 'Income'),
                    ('EXPENSE', 'Expense'),
                    ('TRANSFER', 'Transfer'),
                    ('OPENING_BALANCE', 'Opening')
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: FilterChip(
                        label: Text(option.$2),
                        selected: _type == option.$1,
                        onSelected: (_) => setState(() {
                          _type = option.$1;
                          _categoryId = null;
                          _page = 1;
                        }),
                      ),
                    ),
                ]),
              ),
              Row(children: [
                Expanded(
                    child: DropdownButtonFormField<String?>(
                  initialValue: _accountId,
                  isExpanded: true,
                  decoration: const InputDecoration(
                      labelText: 'Account', isDense: true),
                  items: [
                    const DropdownMenuItem<String?>(
                        value: null, child: Text('All accounts')),
                    for (final account in accounts)
                      DropdownMenuItem<String?>(
                          value: account.id,
                          child: Text(account.name,
                              overflow: TextOverflow.ellipsis)),
                  ],
                  onChanged: (value) => setState(() {
                    _accountId = value;
                    _page = 1;
                  }),
                )),
                const SizedBox(width: 10),
                Expanded(
                    child: DropdownButtonFormField<String?>(
                  initialValue: _categoryId,
                  isExpanded: true,
                  decoration: const InputDecoration(
                      labelText: 'Category', isDense: true),
                  items: [
                    const DropdownMenuItem<String?>(
                        value: null, child: Text('All categories')),
                    for (final category in categories)
                      DropdownMenuItem<String?>(
                          value: category.id,
                          child: Text(category.name,
                              overflow: TextOverflow.ellipsis)),
                  ],
                  onChanged: (value) => setState(() {
                    _categoryId = value;
                    _page = 1;
                  }),
                )),
              ]),
              const SizedBox(height: 6),
              Row(children: [
                Expanded(
                    child: Text(
                        _from == null
                            ? 'Any date'
                            : '${_date(_from!)} – ${_date(_to!)}',
                        style: Theme.of(context).textTheme.bodySmall)),
                TextButton.icon(
                    onPressed: _pickDateRange,
                    icon: const Icon(Icons.date_range),
                    label: const Text('Dates')),
                if (_from != null)
                  IconButton(
                      tooltip: 'Clear dates',
                      onPressed: () => setState(() {
                            _from = null;
                            _to = null;
                            _page = 1;
                          }),
                      icon: const Icon(Icons.close)),
              ]),
            ]),
          ),
          Expanded(
            child: RefreshIndicator(
              onRefresh: () async => refreshFinancialData(ref),
              child: transactions.when(
                loading: () => const Center(child: CircularProgressIndicator()),
                error: (error, _) => ListView(children: [
                  const SizedBox(height: 50),
                  EmptyStatePanel(
                      icon: Icons.cloud_off_outlined,
                      title: 'Activity could not load',
                      message: apiErrorMessage(error)),
                  Center(
                      child: TextButton.icon(
                          onPressed: () => refreshFinancialData(ref),
                          icon: const Icon(Icons.refresh),
                          label: const Text('Try again'))),
                ]),
                data: (page) => page.items.isEmpty
                    ? ListView(children: const [
                        SizedBox(height: 50),
                        EmptyStatePanel(
                            icon: Icons.receipt_long_outlined,
                            title: 'No matching activity',
                            message:
                                'Recorded income, expenses, transfers, and opening balances will appear here.')
                      ])
                    : ListView.builder(
                        padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
                        itemCount: page.items.length +
                            (page.hasMore || _page > 1 ? 1 : 0),
                        itemBuilder: (context, index) {
                          if (index == page.items.length) {
                            return Row(
                                mainAxisAlignment: MainAxisAlignment.center,
                                children: [
                                  if (_page > 1)
                                    TextButton(
                                        onPressed: () =>
                                            setState(() => _page--),
                                        child: const Text('Previous')),
                                  Text(
                                      'Page ${page.page} · ${page.total} records'),
                                  if (page.hasMore)
                                    TextButton(
                                        onPressed: () =>
                                            setState(() => _page++),
                                        child: const Text('Next')),
                                ]);
                          }
                          final transaction = page.items[index];
                          return TransactionListItem(
                            transaction: transaction,
                            onTap: () => showTransactionDetails(context, ref,
                                workspaceId: workspaceId,
                                transaction: transaction),
                          );
                        },
                      ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _pickDateRange() async {
    final range = await showDateRangePicker(
      context: context,
      firstDate: DateTime(2000),
      lastDate: DateTime.now(),
      initialDateRange: _from != null && _to != null
          ? DateTimeRange(start: _from!, end: _to!)
          : null,
    );
    if (range != null) {
      setState(() {
        _from = DateTime(range.start.year, range.start.month, range.start.day);
        _to = DateTime(
            range.end.year, range.end.month, range.end.day, 23, 59, 59, 999);
        _page = 1;
      });
    }
  }

  String _date(DateTime value) => '${value.month}/${value.day}/${value.year}';
}
