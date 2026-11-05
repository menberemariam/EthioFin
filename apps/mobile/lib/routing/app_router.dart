import 'package:flutter/material.dart';
import 'package:go_router/go_router.dart';

import '../features/accounts/presentation/accounts_screen.dart';
import '../features/credit/presentation/credit_screen.dart';
import '../features/dashboard/presentation/dashboard_screen.dart';
import '../features/ledger/presentation/ledger_screen.dart';
import '../features/reports/presentation/reports_screen.dart';

final appRouter = GoRouter(
  initialLocation: '/overview',
  routes: [
    ShellRoute(
      builder: (context, state, child) =>
          _MainShell(currentPath: state.uri.path, child: child),
      routes: [
        GoRoute(path: '/overview', builder: (_, __) => const DashboardScreen()),
        GoRoute(path: '/accounts', builder: (_, __) => const AccountsScreen()),
        GoRoute(path: '/ledger', builder: (_, __) => const LedgerScreen()),
        GoRoute(path: '/credit', builder: (_, __) => const CreditScreen()),
        GoRoute(path: '/reports', builder: (_, __) => const ReportsScreen()),
      ],
    ),
  ],
);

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
