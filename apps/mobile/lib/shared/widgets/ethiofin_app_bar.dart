import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:go_router/go_router.dart';

import '../../features/workspaces/presentation/workspace_controller.dart';

class EthioFinAppBar extends ConsumerWidget implements PreferredSizeWidget {
  const EthioFinAppBar({
    required this.title,
    this.showWorkspaceSwitcher = true,
    this.toolbarHeight = kToolbarHeight,
    super.key,
  });

  final Widget title;
  final bool showWorkspaceSwitcher;
  final double toolbarHeight;

  @override
  Size get preferredSize => Size.fromHeight(toolbarHeight);

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    return AppBar(
      title: title,
      toolbarHeight: toolbarHeight,
      actions: showWorkspaceSwitcher ? [_workspaceAction(context, ref)] : null,
    );
  }

  Widget _workspaceAction(BuildContext context, WidgetRef ref) {
    final workspaceState = ref.watch(workspaceControllerProvider);
    return workspaceState.when(
      loading: () => const Padding(
        padding: EdgeInsets.symmetric(horizontal: 18),
        child: Center(
          child: SizedBox.square(
            dimension: 18,
            child: CircularProgressIndicator(strokeWidth: 2),
          ),
        ),
      ),
      error: (_, __) => IconButton(
        tooltip: 'Manage workspaces',
        onPressed: () => context.go('/workspaces'),
        icon: const Icon(Icons.workspaces_outlined),
      ),
      data: (snapshot) {
        final selected = snapshot.selectedWorkspace;
        if (snapshot.workspaces.isEmpty) {
          return IconButton(
            tooltip: 'Manage workspaces',
            onPressed: () => context.go('/workspaces'),
            icon: const Icon(Icons.workspaces_outlined),
          );
        }
        return PopupMenuButton<String>(
          tooltip: selected?.name ?? 'Choose workspace',
          onSelected: (value) async {
            if (value == _manageWorkspaces) {
              context.go('/workspaces');
              return;
            }
            try {
              await ref
                  .read(workspaceControllerProvider.notifier)
                  .selectWorkspace(value);
            } catch (error) {
              if (context.mounted) {
                ScaffoldMessenger.of(context).showSnackBar(
                  SnackBar(content: Text(error.toString())),
                );
              }
            }
          },
          itemBuilder: (context) => [
            for (final workspace in snapshot.workspaces)
              PopupMenuItem<String>(
                value: workspace.id,
                child: Row(
                  children: [
                    Icon(
                      workspace.id == snapshot.selectedId
                          ? Icons.check_circle
                          : Icons.circle_outlined,
                      size: 18,
                    ),
                    const SizedBox(width: 10),
                    Flexible(child: Text(workspace.name)),
                  ],
                ),
              ),
            const PopupMenuDivider(),
            const PopupMenuItem<String>(
              value: _manageWorkspaces,
              child: ListTile(
                dense: true,
                contentPadding: EdgeInsets.zero,
                leading: Icon(Icons.settings_outlined),
                title: Text('Manage workspaces'),
              ),
            ),
          ],
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 150),
            child: Padding(
              padding: const EdgeInsets.symmetric(horizontal: 8),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Flexible(
                    child: Text(
                      selected?.name ?? 'Workspace',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: Theme.of(context).textTheme.labelLarge,
                    ),
                  ),
                  const Icon(Icons.expand_more, size: 20),
                ],
              ),
            ),
          ),
        );
      },
    );
  }
}

const _manageWorkspaces = '__manage_workspaces__';
