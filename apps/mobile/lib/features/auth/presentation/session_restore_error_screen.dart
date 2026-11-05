import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../shared/widgets/empty_state_panel.dart';
import '../presentation/auth_controller.dart';

class SessionRestoreErrorScreen extends ConsumerWidget {
  const SessionRestoreErrorScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return Scaffold(
      appBar: AppBar(title: const Text('Connection unavailable')),
      body: Center(
        child: ConstrainedBox(
          constraints: const BoxConstraints(maxWidth: 480),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.all(24),
            children: [
              const EmptyStatePanel(
                icon: Icons.cloud_off_outlined,
                title: 'We could not restore your session',
                message:
                    'Check your connection and try again. Your saved sign-in details are kept securely on this device.',
              ),
              const SizedBox(height: 16),
              FilledButton.icon(
                onPressed: () => ref.invalidate(authControllerProvider),
                icon: const Icon(Icons.refresh),
                label: const Text('Try again'),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
