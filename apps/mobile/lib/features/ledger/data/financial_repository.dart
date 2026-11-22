import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/network/api_client.dart';
import '../../../core/utils/idempotency_key.dart';
import '../domain/financial_models.dart';

abstract interface class FinancialRepository {
  Future<AccountCollection> listAccounts(String workspaceId);
  Future<FinancialAccount> getAccount(String workspaceId, String accountId);
  Future<FinancialAccount> createAccount(
    String workspaceId, {
    required String name,
    required String type,
    required String openingBalance,
    required String currency,
  });
  Future<void> updateAccount(String workspaceId, String accountId,
      {String? name, String? institution});
  Future<void> archiveAccount(String workspaceId, String accountId);
  Future<List<FinancialCategory>> categories(String workspaceId, String kind);
  Future<FinancialCategory> createCategory(
      String workspaceId, String kind, String name);
  Future<TransactionPage> transactions(String workspaceId,
      {int page,
      int limit,
      String? type,
      String? accountId,
      String? categoryId,
      DateTime? from,
      DateTime? to,
      String? search});
  Future<TransactionRecord> createIncomeExpense(String workspaceId,
      {required bool income,
      required String amount,
      required String accountId,
      required String categoryId,
      required DateTime occurredAt,
      String? description,
      String? reference});
  Future<TransactionRecord> createTransfer(String workspaceId,
      {required String amount,
      required String sourceAccountId,
      required String destinationAccountId,
      required DateTime occurredAt,
      String? description,
      String? reference});
  Future<TransactionRecord> updateTransaction(
      String workspaceId, String transactionId,
      {String? description,
      String? reference,
      String? categoryId,
      DateTime? occurredAt,
      required String reason});
  Future<TransactionRecord> reverseTransaction(
      String workspaceId, String transactionId, String reason);
  Future<FinancialSummary> summary(String workspaceId,
      {required DateTime from, required DateTime to});
}

final financialRepositoryProvider = Provider<FinancialRepository>((ref) {
  return ApiFinancialRepository(ref.watch(apiClientProvider));
});

class ApiFinancialRepository implements FinancialRepository {
  const ApiFinancialRepository(this._dio);

  final Dio _dio;

  @override
  Future<AccountCollection> listAccounts(String workspaceId) async {
    final response = await _dio
        .get<Map<String, dynamic>>('/workspaces/$workspaceId/accounts');
    return AccountCollection.fromJson(response.data!);
  }

  @override
  Future<FinancialAccount> getAccount(
      String workspaceId, String accountId) async {
    final response = await _dio.get<Map<String, dynamic>>(
        '/workspaces/$workspaceId/accounts/$accountId');
    return FinancialAccount.fromJson(response.data!);
  }

  @override
  Future<FinancialAccount> createAccount(String workspaceId,
      {required String name,
      required String type,
      required String openingBalance,
      required String currency}) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/workspaces/$workspaceId/accounts',
      options: Options(headers: {'Idempotency-Key': newIdempotencyKey()}),
      data: {
        'name': name.trim(),
        'type': type,
        'openingBalance': openingBalance,
        'currency': currency.trim().toUpperCase(),
      },
    );
    return FinancialAccount.fromJson(response.data!);
  }

  @override
  Future<void> updateAccount(String workspaceId, String accountId,
      {String? name, String? institution}) async {
    await _dio.patch('/workspaces/$workspaceId/accounts/$accountId', data: {
      if (name != null) 'name': name,
      if (institution != null) 'institution': institution,
    });
  }

  @override
  Future<void> archiveAccount(String workspaceId, String accountId) async {
    await _dio.post('/workspaces/$workspaceId/accounts/$accountId/archive');
  }

  @override
  Future<List<FinancialCategory>> categories(
      String workspaceId, String kind) async {
    final response = await _dio.get<List<dynamic>>(
      '/workspaces/$workspaceId/categories',
      queryParameters: {'kind': kind},
    );
    return response.data!
        .map((item) => FinancialCategory.fromJson(item as Map<String, dynamic>))
        .toList(growable: false);
  }

  @override
  Future<FinancialCategory> createCategory(
      String workspaceId, String kind, String name) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/workspaces/$workspaceId/categories',
      data: {'kind': kind, 'name': name.trim()},
    );
    return FinancialCategory.fromJson(response.data!);
  }

  @override
  Future<TransactionPage> transactions(String workspaceId,
      {int page = 1,
      int limit = 25,
      String? type,
      String? accountId,
      String? categoryId,
      DateTime? from,
      DateTime? to,
      String? search}) async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/workspaces/$workspaceId/transactions',
      queryParameters: {
        'page': page,
        'limit': limit,
        if (type != null) 'type': type,
        if (accountId != null) 'accountId': accountId,
        if (categoryId != null) 'categoryId': categoryId,
        if (from != null) 'from': from.toUtc().toIso8601String(),
        if (to != null) 'to': to.toUtc().toIso8601String(),
        if (search?.trim().isNotEmpty ?? false) 'search': search!.trim(),
      },
    );
    return TransactionPage.fromJson(response.data!);
  }

  @override
  Future<TransactionRecord> createIncomeExpense(String workspaceId,
      {required bool income,
      required String amount,
      required String accountId,
      required String categoryId,
      required DateTime occurredAt,
      String? description,
      String? reference}) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/workspaces/$workspaceId/transactions/${income ? 'income' : 'expense'}',
      options: Options(headers: {'Idempotency-Key': newIdempotencyKey()}),
      data: {
        'amount': amount,
        'accountId': accountId,
        'categoryId': categoryId,
        'occurredAt': occurredAt.toUtc().toIso8601String(),
        if (description?.trim().isNotEmpty ?? false)
          'description': description!.trim(),
        if (reference?.trim().isNotEmpty ?? false)
          'reference': reference!.trim(),
      },
    );
    return TransactionRecord.fromJson(response.data!);
  }

  @override
  Future<TransactionRecord> createTransfer(String workspaceId,
      {required String amount,
      required String sourceAccountId,
      required String destinationAccountId,
      required DateTime occurredAt,
      String? description,
      String? reference}) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/workspaces/$workspaceId/transactions/transfers',
      options: Options(headers: {'Idempotency-Key': newIdempotencyKey()}),
      data: {
        'amount': amount,
        'sourceAccountId': sourceAccountId,
        'destinationAccountId': destinationAccountId,
        'occurredAt': occurredAt.toUtc().toIso8601String(),
        if (description?.trim().isNotEmpty ?? false)
          'description': description!.trim(),
        if (reference?.trim().isNotEmpty ?? false)
          'reference': reference!.trim(),
      },
    );
    return TransactionRecord.fromJson(response.data!);
  }

  @override
  Future<TransactionRecord> updateTransaction(
      String workspaceId, String transactionId,
      {String? description,
      String? reference,
      String? categoryId,
      DateTime? occurredAt,
      required String reason}) async {
    final response = await _dio.patch<Map<String, dynamic>>(
      '/workspaces/$workspaceId/transactions/$transactionId',
      data: {
        if (description != null) 'description': description,
        if (reference != null) 'reference': reference,
        if (categoryId != null) 'categoryId': categoryId,
        if (occurredAt != null)
          'occurredAt': occurredAt.toUtc().toIso8601String(),
        'reason': reason,
      },
    );
    return TransactionRecord.fromJson(response.data!);
  }

  @override
  Future<TransactionRecord> reverseTransaction(
      String workspaceId, String transactionId, String reason) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/workspaces/$workspaceId/transactions/$transactionId/reverse',
      options: Options(headers: {'Idempotency-Key': newIdempotencyKey()}),
      data: {'reason': reason.trim()},
    );
    return TransactionRecord.fromJson(response.data!);
  }

  @override
  Future<FinancialSummary> summary(String workspaceId,
      {required DateTime from, required DateTime to}) async {
    final response = await _dio.get<Map<String, dynamic>>(
      '/workspaces/$workspaceId/transactions/summary',
      queryParameters: {
        'from': from.toUtc().toIso8601String(),
        'to': to.toUtc().toIso8601String(),
      },
    );
    return FinancialSummary.fromJson(response.data!);
  }
}
