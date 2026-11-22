import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../core/storage/session_expired.dart';
import '../features/auth/presentation/auth_controller.dart';
import '../features/auth/presentation/auth_form_screen.dart';
import '../features/auth/presentation/session_restore_error_screen.dart';
import '../features/accounts/presentation/accounts_screen.dart';
import '../features/accounts/presentation/account_details_screen.dart';
import '../features/credit/presentation/credit_screen.dart';
import '../features/dashboard/presentation/dashboard_screen.dart';
import '../features/ledger/presentation/ledger_screen.dart';
import '../features/reports/presentation/reports_screen.dart';
import '../features/workspaces/presentation/workspaces_screen.dart';

final appRouterProvider = Provider<GoRouter>((ref) {
  final refresh = _RouterRefresh();
  ref.listen(authControllerProvider, (_, __) => refresh.refresh());
  ref.listen(sessionExpiredProvider, (_, __) => refresh.refresh());

  final router = GoRouter(
    initialLocation: '/loading',
    refreshListenable: refresh,
    redirect: (context, state) {
      final path = state.uri.path;
      final auth = ref.read(authControllerProvider);
      if (auth.isLoading) return path == '/loading' ? null : '/loading';
      if (auth.hasError) {
        return path == '/session-error' ? null : '/session-error';
      }

      final user = auth.valueOrNull;
      final expired = ref.read(sessionExpiredProvider);
      if (user == null || expired) {
        if (path == '/login' || path == '/register') return null;
        return '/login';
      }
      if (path == '/loading' ||
          path == '/session-error' ||
          path == '/login' ||
          path == '/register') {
        return '/overview';
      }
      return null;
    },
    routes: [
      GoRoute(
        path: '/loading',
        builder: (_, __) => const _SessionLoadingScreen(),
      ),
      GoRoute(path: '/login', builder: (_, __) => const AuthFormScreen.login()),
      GoRoute(
        path: '/register',
        builder: (_, __) => const AuthFormScreen.register(),
      ),
      GoRoute(
        path: '/session-error',
        builder: (_, __) => const SessionRestoreErrorScreen(),
      ),
      GoRoute(
        path: '/workspaces',
        builder: (_, __) => const WorkspacesScreen(),
      ),
      ShellRoute(
        builder: (context, state, child) =>
            _MainShell(currentPath: state.uri.path, child: child),
        routes: [
          GoRoute(
              path: '/overview', builder: (_, __) => const DashboardScreen()),
          GoRoute(
              path: '/accounts', builder: (_, __) => const AccountsScreen()),
          GoRoute(
            path: '/accounts/:accountId',
            builder: (_, state) => AccountDetailsScreen(
              accountId: state.pathParameters['accountId']!,
            ),
          ),
          GoRoute(path: '/ledger', builder: (_, __) => const LedgerScreen()),
          GoRoute(path: '/credit', builder: (_, __) => const CreditScreen()),
          GoRoute(path: '/reports', builder: (_, __) => const ReportsScreen()),
        ],
      ),
    ],
  );
  ref.onDispose(() {
    router.dispose();
    refresh.dispose();
  });
  return router;
});

class _RouterRefresh extends ChangeNotifier {
  void refresh() => notifyListeners();
}

class _SessionLoadingScreen extends StatelessWidget {
  const _SessionLoadingScreen();

  @override
  Widget build(BuildContext context) => const Scaffold(
        body: Center(child: CircularProgressIndicator()),
      );
}

class _MainShell extends StatelessWidget {
  const _MainShell({required this.child, required this.currentPath});

  final Widget child;
  final String currentPath;

  static const _destinations = [
    (label: 'Overview', path: '/overview', icon: Icons.home_outlined),
    (
      label: 'Accounts',
      path: '/accounts',
      icon: Icons.account_balance_wallet_outlined
    ),
    (label: 'Ledger', path: '/ledger', icon: Icons.receipt_long_outlined),
    (label: 'Credit', path: '/credit', icon: Icons.people_outline),
    (label: 'Reports', path: '/reports', icon: Icons.bar_chart_outlined),
  ];

  @override
  Widget build(BuildContext context) {
    final selectedIndex =
        _destinations.indexWhere((item) => item.path == currentPath);

    return Scaffold(
      body: child,
      bottomNavigationBar: NavigationBar(
        selectedIndex: selectedIndex < 0 ? 0 : selectedIndex,
        destinations: [
          for (final item in _destinations)
            NavigationDestination(icon: Icon(item.icon), label: item.label),
        ],
        onDestinationSelected: (index) => context.go(_destinations[index].path),
      ),
    );
  }
}
