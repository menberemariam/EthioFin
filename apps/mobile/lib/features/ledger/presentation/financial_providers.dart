import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../data/financial_repository.dart';
import '../domain/financial_models.dart';

final financialRevisionProvider = StateProvider<int>((ref) => 0);

final accountsProvider =
    FutureProvider.family<AccountCollection, String>((ref, workspaceId) {
  ref.watch(financialRevisionProvider);
  return ref.watch(financialRepositoryProvider).listAccounts(workspaceId);
});

typedef AccountKey = ({String workspaceId, String accountId});

final accountDetailProvider =
    FutureProvider.family<FinancialAccount, AccountKey>((ref, key) {
  ref.watch(financialRevisionProvider);
  return ref
      .watch(financialRepositoryProvider)
      .getAccount(key.workspaceId, key.accountId);
});

typedef CategoryFilter = ({String workspaceId, String kind});

final categoriesProvider =
    FutureProvider.family<List<FinancialCategory>, CategoryFilter>(
        (ref, filter) {
  ref.watch(financialRevisionProvider);
  return ref
      .watch(financialRepositoryProvider)
      .categories(filter.workspaceId, filter.kind);
});

class LedgerFilter {
  const LedgerFilter({
    required this.workspaceId,
    this.page = 1,
    this.limit = 25,
    this.type,
    this.accountId,
    this.categoryId,
    this.from,
    this.to,
    this.search,
  });

  final String workspaceId;
  final int page;
  final int limit;
  final String? type;
  final String? accountId;
  final String? categoryId;
  final DateTime? from;
  final DateTime? to;
  final String? search;

  @override
  bool operator ==(Object other) =>
      other is LedgerFilter &&
      other.workspaceId == workspaceId &&
      other.page == page &&
      other.limit == limit &&
      other.type == type &&
      other.accountId == accountId &&
      other.categoryId == categoryId &&
      other.from == from &&
      other.to == to &&
      other.search == search;

  @override
  int get hashCode => Object.hash(
        workspaceId,
        page,
        limit,
        type,
        accountId,
        categoryId,
        from,
        to,
        search,
      );
}

final transactionsProvider =
    FutureProvider.family<TransactionPage, LedgerFilter>((ref, filter) {
  ref.watch(financialRevisionProvider);
  return ref.watch(financialRepositoryProvider).transactions(
        filter.workspaceId,
        page: filter.page,
        limit: filter.limit,
        type: filter.type,
        accountId: filter.accountId,
        categoryId: filter.categoryId,
        from: filter.from,
        to: filter.to,
        search: filter.search,
      );
});

final financialSummaryProvider =
    FutureProvider.family<FinancialSummary, String>((ref, workspaceId) {
  ref.watch(financialRevisionProvider);
  final now = DateTime.now();
  final from = DateTime(now.year, now.month);
  final to = DateTime(now.year, now.month + 1)
      .subtract(const Duration(microseconds: 1));
  return ref
      .watch(financialRepositoryProvider)
      .summary(workspaceId, from: from, to: to);
});

void refreshFinancialData(WidgetRef ref) {
  ref.read(financialRevisionProvider.notifier).state++;
}

String formatMoney(String currency, String amount) {
  final trimmed = amount.trim();
  final negative = trimmed.startsWith('-');
  final unsigned = negative ? trimmed.substring(1) : trimmed;
  final pieces = unsigned.split('.');
  final integer = pieces.first.replaceAllMapped(
    RegExp(r'\B(?=(\d{3})+(?!\d))'),
    (_) => ',',
  );
  final fraction = pieces.length > 1 ? pieces[1].padRight(2, '0') : '00';
  return '${negative ? '-' : ''}$currency $integer.${fraction.substring(0, 2)}';
}
