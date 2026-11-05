import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'routing/app_router.dart';
import 'shared/theme/ethiofin_theme.dart';

void main() {
  runApp(const ProviderScope(child: EthioFinApp()));
}

class EthioFinApp extends ConsumerWidget {
  const EthioFinApp({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return MaterialApp.router(
      title: 'EthioFin',
      debugShowCheckedModeBanner: false,
      theme: EthioFinTheme.light,
      routerConfig: ref.watch(appRouterProvider),
    );
  }
}
