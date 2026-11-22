import 'package:ethiofin/main.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';

import 'package:ethiofin/features/auth/data/auth_repository.dart';
import 'package:ethiofin/features/auth/domain/auth_user.dart';
import 'package:ethiofin/features/workspaces/data/workspace_repository.dart';
import 'package:ethiofin/features/workspaces/domain/workspace.dart';

void main() {
  testWidgets('bottom navigation opens each primary destination',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(
            _FakeAuthRepository(user: _testUser),
          ),
          workspaceRepositoryProvider
              .overrideWithValue(_FakeWorkspaceRepository()),
        ],
        child: const EthioFinApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Overview'), findsWidgets);
    expect(find.text('Choose a workspace'), findsOneWidget);

    await tester.tap(find.text('Accounts').last);
    await tester.pumpAndSettle();
    expect(find.text('Choose a workspace'), findsOneWidget);

    await tester.tap(find.text('Ledger').last);
    await tester.pumpAndSettle();
    expect(find.text('Choose a workspace'), findsOneWidget);

    await tester.tap(find.text('Credit').last);
    await tester.pumpAndSettle();
    expect(find.text('No credit records yet'), findsOneWidget);

    await tester.tap(find.text('Reports').last);
    await tester.pumpAndSettle();
    expect(find.text('Reports will appear here'), findsOneWidget);
  });

  testWidgets('signed-out users can reach registration and receive form errors',
      (tester) async {
    await tester.pumpWidget(
      ProviderScope(
        overrides: [
          authRepositoryProvider.overrideWithValue(
            _FakeAuthRepository(user: null),
          ),
          workspaceRepositoryProvider
              .overrideWithValue(_FakeWorkspaceRepository()),
        ],
        child: const EthioFinApp(),
      ),
    );
    await tester.pumpAndSettle();

    expect(find.text('Sign in'), findsOneWidget);
    await tester.tap(find.text('New to EthioFin? Create an account'));
    await tester.pumpAndSettle();
    expect(find.text('Create account'), findsOneWidget);

    await tester.ensureVisible(find.text('Create account').last);
    await tester.tap(find.text('Create account').last);
    await tester.pumpAndSettle();
    expect(find.text('Enter your name'), findsOneWidget);
    expect(find.text('Enter a valid email address'), findsOneWidget);
  });
}

final _testUser = AuthUser(
  id: '10000000-0000-4000-8000-000000000001',
  email: 'test@example.com',
  displayName: 'Test User',
  createdAt: DateTime.utc(2026, 1, 1),
);

class _FakeAuthRepository implements AuthRepository {
  _FakeAuthRepository({required this.user});
  final AuthUser? user;

  @override
  Future<void> changePassword({
    required String currentPassword,
    required String newPassword,
  }) async {}

  @override
  Future<AuthUser> login(
          {required String email, required String password}) async =>
      _testUser;

  @override
  Future<void> logout() async {}

  @override
  Future<AuthUser> register({
    required String displayName,
    required String email,
    required String password,
  }) async =>
      _testUser;

  @override
  Future<AuthUser?> restoreSession() async => user;
}

class _FakeWorkspaceRepository implements WorkspaceRepository {
  @override
  Future<Workspace> createBusiness(String name) async => const Workspace(
        id: '20000000-0000-4000-8000-000000000001',
        name: 'Test Business',
        type: 'BUSINESS',
        currency: 'ETB',
        timezone: 'Africa/Addis_Ababa',
        role: 'OWNER',
      );

  @override
  Future<Map<String, dynamic>> inviteMember(
          String workspaceId, String email, String role) async =>
      {};

  @override
  Future<String> acceptInvitation(String token) async => 'workspace-id';

  @override
  Future<List<WorkspaceMember>> listMembers(String workspaceId) async =>
      const [];

  @override
  Future<void> removeMember(String workspaceId, String memberId) async {}

  @override
  Future<void> updateMemberRole(
      String workspaceId, String memberId, String role) async {}

  @override
  Future<String?> getSelectedId() async => null;

  @override
  Future<List<Workspace>> list() async => const [];

  @override
  Future<void> saveSelectedId(String id) async {}
}
