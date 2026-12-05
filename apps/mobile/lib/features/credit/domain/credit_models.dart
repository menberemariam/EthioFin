class CreditParty {
  const CreditParty({
    required this.id,
    required this.name,
    this.phone,
    this.email,
    this.isArchived = false,
  });

  final String id;
  final String name;
  final String? phone;
  final String? email;
  final bool isArchived;

  factory CreditParty.fromJson(Map<String, dynamic> json) => CreditParty(
        id: json['id'] as String,
        name: json['name'] as String,
        phone: json['phone'] as String?,
        email: json['email'] as String?,
        isArchived: json['archivedAt'] != null,
      );
}

class CreditPayment {
  const CreditPayment({
    required this.id,
    required this.amount,
    required this.occurredAt,
    required this.status,
    this.accountName,
    this.reversalReason,
  });

  final String id;
  final String amount;
  final DateTime occurredAt;
  final String status;
  final String? accountName;
  final String? reversalReason;

  bool get isReversed => status == 'REVERSED';

  factory CreditPayment.fromJson(Map<String, dynamic> json) {
    final account = json['account'] as Map<String, dynamic>?;
    return CreditPayment(
      id: json['id'] as String,
      amount: json['amount'] as String,
      occurredAt: DateTime.parse(json['occurredAt'] as String).toLocal(),
      status: json['status'] as String? ??
          (json['reversedAt'] != null ? 'REVERSED' : 'POSTED'),
      accountName: account?['name'] as String?,
      reversalReason: json['reversalReason'] as String?,
    );
  }
}

class CreditRecord {
  const CreditRecord({
    required this.id,
    required this.kind,
    required this.partyId,
    required this.partyName,
    required this.amount,
    required this.amountSettled,
    required this.outstanding,
    required this.currency,
    required this.status,
    required this.date,
    required this.payments,
    this.dueDate,
    this.description,
    this.reference,
  });

  final String id;
  final String kind;
  final String partyId;
  final String partyName;
  final String amount;
  final String amountSettled;
  final String outstanding;
  final String currency;
  final String status;
  final DateTime date;
  final DateTime? dueDate;
  final String? description;
  final String? reference;
  final List<CreditPayment> payments;

  bool get isReceivable => kind == 'receivable';
  bool get isSettled => status == 'SETTLED';
  bool get isCancelled => status == 'CANCELLED';
  bool get isOverdue => status == 'OVERDUE';
  bool get canPay => !isSettled && !isCancelled;
  bool get canCancel => status == 'OPEN' && payments.isEmpty;

  factory CreditRecord.fromJson(Map<String, dynamic> json, String kind) {
    final party = (json['customer'] ?? json['supplier'])
        as Map<String, dynamic>?;
    final dateValue = json[kind == 'receivable' ? 'saleDate' : 'obligationDate'];
    return CreditRecord(
      id: json['id'] as String,
      kind: kind,
      partyId: party?['id'] as String? ?? '',
      partyName: party?['name'] as String? ?? 'Unknown party',
      amount: json['amount'] as String,
      amountSettled: json['amountSettled'] as String? ?? '0',
      outstanding: json['outstanding'] as String,
      currency: (json['currency'] as String).trim(),
      status: json['status'] as String,
      date: DateTime.parse(dateValue as String).toLocal(),
      dueDate: json['dueDate'] == null
          ? null
          : DateTime.parse(json['dueDate'] as String).toLocal(),
      description: json['description'] as String?,
      reference: json['reference'] as String?,
      payments: (json['payments'] as List<dynamic>? ?? const [])
          .map((item) => CreditPayment.fromJson(item as Map<String, dynamic>))
          .toList(growable: false),
    );
  }
}

class CreditPage {
  const CreditPage({
    required this.items,
    required this.page,
    required this.limit,
    required this.total,
    required this.hasMore,
  });

  final List<CreditRecord> items;
  final int page;
  final int limit;
  final int total;
  final bool hasMore;

  factory CreditPage.fromJson(Map<String, dynamic> json, String kind) =>
      CreditPage(
        items: (json['items'] as List<dynamic>)
            .map((item) =>
                CreditRecord.fromJson(item as Map<String, dynamic>, kind))
            .toList(growable: false),
        page: json['page'] as int,
        limit: json['limit'] as int,
        total: json['total'] as int,
        hasMore: json['hasMore'] as bool,
      );
}

class CreditTotal {
  const CreditTotal({required this.currency, required this.amount});

  final String currency;
  final String amount;

  factory CreditTotal.fromJson(Map<String, dynamic> json) => CreditTotal(
        currency: (json['currency'] as String).trim(),
        amount: json['amount'] as String,
      );
}

class CreditNet {
  const CreditNet({
    required this.currency,
    required this.receivableOutstanding,
    required this.payableOutstanding,
    required this.net,
  });

  final String currency;
  final String receivableOutstanding;
  final String payableOutstanding;
  final String net;

  factory CreditNet.fromJson(Map<String, dynamic> json) => CreditNet(
        currency: (json['currency'] as String).trim(),
        receivableOutstanding: json['receivableOutstanding'] as String,
        payableOutstanding: json['payableOutstanding'] as String,
        net: json['net'] as String,
      );
}

class CreditSummary {
  const CreditSummary({
    required this.asOf,
    required this.receivableOutstanding,
    required this.receivableOverdue,
    required this.receivableOpenCount,
    required this.receivableOverdueCount,
    required this.payableOutstanding,
    required this.payableOverdue,
    required this.payableOpenCount,
    required this.payableOverdueCount,
    required this.netByCurrency,
  });

  final DateTime asOf;
  final List<CreditTotal> receivableOutstanding;
  final List<CreditTotal> receivableOverdue;
  final int receivableOpenCount;
  final int receivableOverdueCount;
  final List<CreditTotal> payableOutstanding;
  final List<CreditTotal> payableOverdue;
  final int payableOpenCount;
  final int payableOverdueCount;
  final List<CreditNet> netByCurrency;

  static List<CreditTotal> _totals(dynamic value) =>
      (value as List<dynamic>)
          .map((item) => CreditTotal.fromJson(item as Map<String, dynamic>))
          .toList(growable: false);

  factory CreditSummary.fromJson(Map<String, dynamic> json) {
    final receivables = json['receivables'] as Map<String, dynamic>;
    final payables = json['payables'] as Map<String, dynamic>;
    return CreditSummary(
      asOf: DateTime.parse(json['asOf'] as String).toLocal(),
      receivableOutstanding:
          _totals(receivables['outstandingByCurrency'] as List<dynamic>),
      receivableOverdue:
          _totals(receivables['overdueByCurrency'] as List<dynamic>),
      receivableOpenCount: receivables['openCount'] as int,
      receivableOverdueCount: receivables['overdueCount'] as int,
      payableOutstanding:
          _totals(payables['outstandingByCurrency'] as List<dynamic>),
      payableOverdue:
          _totals(payables['overdueByCurrency'] as List<dynamic>),
      payableOpenCount: payables['openCount'] as int,
      payableOverdueCount: payables['overdueCount'] as int,
      netByCurrency: (json['netByCurrency'] as List<dynamic>)
          .map((item) => CreditNet.fromJson(item as Map<String, dynamic>))
          .toList(growable: false),
    );
  }
}
