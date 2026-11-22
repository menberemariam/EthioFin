class FinancialAccount {
  const FinancialAccount({
    required this.id,
    required this.name,
    required this.type,
    required this.currency,
    required this.balance,
    required this.isArchived,
    this.institution,
  });

  final String id;
  final String name;
  final String type;
  final String currency;
  final String balance;
  final bool isArchived;
  final String? institution;

  factory FinancialAccount.fromJson(Map<String, dynamic> json) =>
      FinancialAccount(
        id: json['id'] as String,
        name: json['name'] as String,
        type: json['type'] as String,
        currency: (json['currency'] as String).trim(),
        balance: json['balance'] as String,
        isArchived: json['archivedAt'] != null,
        institution: json['institution'] as String?,
      );
}

class AccountTotals {
  const AccountTotals({required this.currency, required this.amount});

  final String currency;
  final String amount;

  factory AccountTotals.fromJson(Map<String, dynamic> json) => AccountTotals(
        currency: (json['currency'] as String).trim(),
        amount: json['amount'] as String,
      );
}

class AccountCollection {
  const AccountCollection({required this.accounts, required this.totals});

  final List<FinancialAccount> accounts;
  final List<AccountTotals> totals;

  factory AccountCollection.fromJson(Map<String, dynamic> json) =>
      AccountCollection(
        accounts: (json['accounts'] as List<dynamic>)
            .map((item) =>
                FinancialAccount.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
        totals: (json['totalsByCurrency'] as List<dynamic>)
            .map((item) => AccountTotals.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
      );
}

class FinancialCategory {
  const FinancialCategory({
    required this.id,
    required this.name,
    required this.kind,
    required this.isSystem,
  });

  final String id;
  final String name;
  final String kind;
  final bool isSystem;

  factory FinancialCategory.fromJson(Map<String, dynamic> json) =>
      FinancialCategory(
        id: json['id'] as String,
        name: json['name'] as String,
        kind: json['kind'] as String,
        isSystem: json['isSystem'] as bool,
      );
}

class TransactionRecord {
  const TransactionRecord({
    required this.id,
    required this.type,
    required this.amount,
    required this.currency,
    required this.occurredAt,
    required this.entries,
    this.description,
    this.reference,
    this.category,
    this.account,
    this.sourceAccount,
    this.destinationAccount,
    this.reversalOf,
    this.reversedBy,
  });

  final String id;
  final String type;
  final String amount;
  final String currency;
  final DateTime occurredAt;
  final String? description;
  final String? reference;
  final Map<String, dynamic>? category;
  final Map<String, dynamic>? account;
  final Map<String, dynamic>? sourceAccount;
  final Map<String, dynamic>? destinationAccount;
  final Map<String, dynamic>? reversalOf;
  final Map<String, dynamic>? reversedBy;
  final List<Map<String, dynamic>> entries;

  factory TransactionRecord.fromJson(Map<String, dynamic> json) =>
      TransactionRecord(
        id: json['id'] as String,
        type: json['type'] as String,
        amount: json['amount'] as String,
        currency: (json['currency'] as String).trim(),
        occurredAt: DateTime.parse(json['occurredAt'] as String).toLocal(),
        description: json['description'] as String?,
        reference: json['reference'] as String?,
        category: json['category'] as Map<String, dynamic>?,
        account: json['account'] as Map<String, dynamic>?,
        sourceAccount: json['sourceAccount'] as Map<String, dynamic>?,
        destinationAccount: json['destinationAccount'] as Map<String, dynamic>?,
        reversalOf: json['reversalOf'] as Map<String, dynamic>?,
        reversedBy: json['reversedBy'] as Map<String, dynamic>?,
        entries: (json['entries'] as List<dynamic>? ?? const [])
            .map((item) => item as Map<String, dynamic>)
            .toList(growable: false),
      );

  String get primaryLabel {
    if (type == 'TRANSFER') {
      return '${sourceAccount?['name'] ?? 'Account'} → ${destinationAccount?['name'] ?? 'Account'}';
    }
    return (account?['name'] as String?) ?? 'Account';
  }
}

class TransactionPage {
  const TransactionPage({
    required this.items,
    required this.page,
    required this.limit,
    required this.total,
    required this.hasMore,
  });

  final List<TransactionRecord> items;
  final int page;
  final int limit;
  final int total;
  final bool hasMore;

  factory TransactionPage.fromJson(Map<String, dynamic> json) =>
      TransactionPage(
        items: (json['items'] as List<dynamic>)
            .map((item) =>
                TransactionRecord.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
        page: json['page'] as int,
        limit: json['limit'] as int,
        total: json['total'] as int,
        hasMore: json['hasMore'] as bool,
      );
}

class FinancialSummary {
  const FinancialSummary({
    required this.balancesByCurrency,
    required this.incomeByCurrency,
    required this.expenseByCurrency,
    required this.netCashFlowByCurrency,
    required this.recentTransactions,
  });

  final List<AccountTotals> balancesByCurrency;
  final List<AccountTotals> incomeByCurrency;
  final List<AccountTotals> expenseByCurrency;
  final List<AccountTotals> netCashFlowByCurrency;
  final List<TransactionRecord> recentTransactions;

  factory FinancialSummary.fromJson(Map<String, dynamic> json) =>
      FinancialSummary(
        balancesByCurrency: (json['balancesByCurrency'] as List<dynamic>)
            .map((item) => AccountTotals.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
        incomeByCurrency: (json['incomeByCurrency'] as List<dynamic>)
            .map((item) => AccountTotals.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
        expenseByCurrency: (json['expenseByCurrency'] as List<dynamic>)
            .map((item) => AccountTotals.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
        netCashFlowByCurrency: (json['netCashFlowByCurrency'] as List<dynamic>)
            .map((item) => AccountTotals.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
        recentTransactions: (json['recentTransactions'] as List<dynamic>)
            .map((item) =>
                TransactionRecord.fromJson(item as Map<String, dynamic>))
            .toList(growable: false),
      );
}
