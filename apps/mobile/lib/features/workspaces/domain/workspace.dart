class Workspace {
  const Workspace({
    required this.id,
    required this.name,
    required this.type,
    required this.currency,
    required this.timezone,
    required this.role,
  });

  final String id;
  final String name;
  final String type;
  final String currency;
  final String timezone;
  final String role;

  factory Workspace.fromJson(Map<String, dynamic> json) => Workspace(
        id: json['id'] as String,
        name: json['name'] as String,
        type: json['type'] as String,
        currency: json['currency'] as String,
        timezone: json['timezone'] as String,
        role: json['role'] as String,
      );
}

class WorkspaceMember {
  const WorkspaceMember({
    required this.id,
    required this.role,
    required this.email,
    required this.displayName,
  });

  final String id;
  final String role;
  final String email;
  final String displayName;

  factory WorkspaceMember.fromJson(Map<String, dynamic> json) {
    final user = json['user'] as Map<String, dynamic>;
    return WorkspaceMember(
      id: json['id'] as String,
      role: json['role'] as String,
      email: user['email'] as String,
      displayName: user['displayName'] as String,
    );
  }
}

class WorkspaceSnapshot {
  const WorkspaceSnapshot({
    required this.workspaces,
    required this.selectedId,
  });

  const WorkspaceSnapshot.empty()
      : workspaces = const [],
        selectedId = null;

  final List<Workspace> workspaces;
  final String? selectedId;

  Workspace? get selectedWorkspace {
    for (final workspace in workspaces) {
      if (workspace.id == selectedId) return workspace;
    }
    return null;
  }

  WorkspaceSnapshot copyWith({
    List<Workspace>? workspaces,
    String? selectedId,
  }) =>
      WorkspaceSnapshot(
        workspaces: workspaces ?? this.workspaces,
        selectedId: selectedId ?? this.selectedId,
      );
}
