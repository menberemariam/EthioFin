import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../auth/presentation/auth_controller.dart';
import '../data/workspace_repository.dart';
import '../domain/workspace.dart';

final workspaceControllerProvider =
    AsyncNotifierProvider<WorkspaceController, WorkspaceSnapshot>(
        WorkspaceController.new);

class WorkspaceController extends AsyncNotifier<WorkspaceSnapshot> {
  late WorkspaceRepository _repository;

  @override
  Future<WorkspaceSnapshot> build() async {
    _repository = ref.watch(workspaceRepositoryProvider);
    final user = ref.watch(authControllerProvider).valueOrNull;
    if (user == null) return const WorkspaceSnapshot.empty();

    final workspaces = await _repository.list();
    if (workspaces.isEmpty) return const WorkspaceSnapshot.empty();

    final storedSelection = await _repository.getSelectedId();
    final hasStoredSelection =
        workspaces.any((workspace) => workspace.id == storedSelection);
    final selectedId =
        hasStoredSelection ? storedSelection! : workspaces.first.id;
    if (!hasStoredSelection) await _repository.saveSelectedId(selectedId);
    return WorkspaceSnapshot(workspaces: workspaces, selectedId: selectedId);
  }

  Future<void> selectWorkspace(String id) async {
    final current = state.valueOrNull;
    if (current == null ||
        !current.workspaces.any((workspace) => workspace.id == id)) {
      throw StateError('This workspace is not available to your account.');
    }
    await _repository.saveSelectedId(id);
    state = AsyncData(current.copyWith(selectedId: id));
  }

  Future<void> createBusinessWorkspace(String name) async {
    final current = state.valueOrNull ?? const WorkspaceSnapshot.empty();
    final workspace = await _repository.createBusiness(name);
    await _repository.saveSelectedId(workspace.id);
    state = AsyncData(
      WorkspaceSnapshot(
        workspaces: [...current.workspaces, workspace],
        selectedId: workspace.id,
      ),
    );
  }

  Future<void> acceptInvitation(String token) async {
    final workspaceId = await _repository.acceptInvitation(token);
    final workspaces = await _repository.list();
    await _repository.saveSelectedId(workspaceId);
    state = AsyncData(
      WorkspaceSnapshot(workspaces: workspaces, selectedId: workspaceId),
    );
  }

  void reload() => ref.invalidateSelf();
}
