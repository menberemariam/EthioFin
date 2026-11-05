import 'package:dio/dio.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../../../core/network/api_client.dart';
import '../domain/workspace.dart';

abstract interface class WorkspaceRepository {
  Future<List<Workspace>> list();
  Future<Workspace> createBusiness(String name);
  Future<List<WorkspaceMember>> listMembers(String workspaceId);
  Future<Map<String, dynamic>> inviteMember(
      String workspaceId, String email, String role);
  Future<String> acceptInvitation(String token);
  Future<void> updateMemberRole(
      String workspaceId, String memberId, String role);
  Future<void> removeMember(String workspaceId, String memberId);
  Future<String?> getSelectedId();
  Future<void> saveSelectedId(String id);
}

final workspaceRepositoryProvider = Provider<WorkspaceRepository>((ref) {
  return ApiWorkspaceRepository(ref.watch(apiClientProvider));
});

class ApiWorkspaceRepository implements WorkspaceRepository {
  const ApiWorkspaceRepository(this._dio);

  final Dio _dio;
  static const _selectedWorkspaceKey = 'selected_workspace_id';

  @override
  Future<List<Workspace>> list() async {
    final response = await _dio.get<List<dynamic>>('/workspaces');
    return response.data!
        .map((item) => Workspace.fromJson(item as Map<String, dynamic>))
        .toList(growable: false);
  }

  @override
  Future<Workspace> createBusiness(String name) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/workspaces',
      data: {'name': name.trim(), 'type': 'BUSINESS'},
    );
    return Workspace.fromJson(response.data!);
  }

  @override
  Future<List<WorkspaceMember>> listMembers(String workspaceId) async {
    final response =
        await _dio.get<List<dynamic>>('/workspaces/$workspaceId/members');
    return response.data!
        .map((item) => WorkspaceMember.fromJson(item as Map<String, dynamic>))
        .toList(growable: false);
  }

  @override
  Future<Map<String, dynamic>> inviteMember(
      String workspaceId, String email, String role) async {
    final response = await _dio.post<Map<String, dynamic>>(
        '/workspaces/$workspaceId/invitations',
        data: {'email': email, 'role': role});
    return response.data!;
  }

  @override
  Future<String> acceptInvitation(String token) async {
    final response = await _dio.post<Map<String, dynamic>>(
      '/invitations/accept',
      data: {'token': token.trim()},
    );
    return response.data!['workspaceId'] as String;
  }

  @override
  Future<void> updateMemberRole(
      String workspaceId, String memberId, String role) async {
    await _dio.patch('/workspaces/$workspaceId/members/$memberId',
        data: {'role': role});
  }

  @override
  Future<void> removeMember(String workspaceId, String memberId) async {
    await _dio.delete('/workspaces/$workspaceId/members/$memberId');
  }

  @override
  Future<String?> getSelectedId() async {
    final preferences = await SharedPreferences.getInstance();
    return preferences.getString(_selectedWorkspaceKey);
  }

  @override
  Future<void> saveSelectedId(String id) async {
    final preferences = await SharedPreferences.getInstance();
    await preferences.setString(_selectedWorkspaceKey, id);
  }
}
