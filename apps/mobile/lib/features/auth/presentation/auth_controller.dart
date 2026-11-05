import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/storage/session_expired.dart';
import '../data/auth_repository.dart';
import '../domain/auth_user.dart';

final authControllerProvider =
    AsyncNotifierProvider<AuthController, AuthUser?>(AuthController.new);

class AuthController extends AsyncNotifier<AuthUser?> {
  late AuthRepository _repository;

  @override
  Future<AuthUser?> build() async {
    _repository = ref.watch(authRepositoryProvider);
    return _repository.restoreSession();
  }

  Future<void> login({required String email, required String password}) async {
    final user = await _repository.login(email: email, password: password);
    ref.read(sessionExpiredProvider.notifier).state = false;
    state = AsyncData(user);
  }

  Future<void> register({
    required String displayName,
    required String email,
    required String password,
  }) async {
    final user = await _repository.register(
      displayName: displayName,
      email: email,
      password: password,
    );
    ref.read(sessionExpiredProvider.notifier).state = false;
    state = AsyncData(user);
  }

  Future<void> logout() async {
    try {
      await _repository.logout();
    } finally {
      ref.read(sessionExpiredProvider.notifier).state = false;
      state = const AsyncData(null);
    }
  }

  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {
    await _repository.changePassword(
      currentPassword: currentPassword,
      newPassword: newPassword,
    );
    state = const AsyncData(null);
  }
}
