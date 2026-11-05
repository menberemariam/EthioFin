import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../../core/errors/api_error_message.dart';
import '../../../shared/widgets/empty_state_panel.dart';
import '../../../shared/widgets/ethiofin_app_bar.dart';
import '../data/workspace_repository.dart';
import '../domain/workspace.dart';
import 'workspace_controller.dart';

class WorkspacesScreen extends ConsumerWidget {
  const WorkspacesScreen({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final workspaces = ref.watch(workspaceControllerProvider);
    return Scaffold(
      appBar: const EthioFinAppBar(
        title: Text('Workspaces'),
        showWorkspaceSwitcher: false,
      ),
      body: ListView(
        padding: const EdgeInsets.all(20),
        children: [
          Text('Your workspaces',
              style: Theme.of(context).textTheme.headlineSmall),
          const SizedBox(height: 8),
          Text(
            'Keep personal and business records in separate workspaces.',
            style: Theme.of(context).textTheme.bodyMedium,
          ),
          const SizedBox(height: 18),
          workspaces.when(
            loading: () => const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            ),
            error: (error, _) => Column(
              children: [
                EmptyStatePanel(
                  icon: Icons.cloud_off_outlined,
                  title: 'Workspaces could not load',
                  message: apiErrorMessage(error),
                ),
                TextButton.icon(
                  onPressed: () =>
                      ref.read(workspaceControllerProvider.notifier).reload(),
                  icon: const Icon(Icons.refresh),
                  label: const Text('Try again'),
                ),
              ],
            ),
            data: (snapshot) => _WorkspaceList(snapshot: snapshot),
          ),
          const SizedBox(height: 16),
          FilledButton.icon(
            onPressed: () => _showCreateWorkspaceDialog(context, ref),
            icon: const Icon(Icons.add_business_outlined),
            label: const Text('Create business workspace'),
            style: FilledButton.styleFrom(
              minimumSize: const Size.fromHeight(50),
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(
            onPressed: () => _showAcceptInvitationDialog(context, ref),
            icon: const Icon(Icons.mark_email_read_outlined),
            label: const Text('Accept a workspace invitation'),
            style: OutlinedButton.styleFrom(
              minimumSize: const Size.fromHeight(50),
            ),
          ),
        ],
      ),
    );
  }

  Future<void> _showCreateWorkspaceDialog(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final nameController = TextEditingController();
    var busy = false;
    String? errorMessage;
    await showDialog<void>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
        builder: (dialogContext, setDialogState) {
          return AlertDialog(
            title: const Text('New business workspace'),
            content: TextField(
              controller: nameController,
              autofocus: true,
              textCapitalization: TextCapitalization.words,
              textInputAction: TextInputAction.done,
              decoration: InputDecoration(
                labelText: 'Business name',
                hintText: 'For example, Aster Trading',
                errorText: errorMessage,
                border: const OutlineInputBorder(),
              ),
            ),
            actions: [
              TextButton(
                onPressed: busy ? null : () => Navigator.pop(dialogContext),
                child: const Text('Cancel'),
              ),
              FilledButton(
                onPressed: busy
                    ? null
                    : () async {
                        final name = nameController.text.trim();
                        if (name.length < 2) {
                          setDialogState(
                              () => errorMessage = 'Enter a business name');
                          return;
                        }
                        setDialogState(() {
                          busy = true;
                          errorMessage = null;
                        });
                        try {
                          await ref
                              .read(workspaceControllerProvider.notifier)
                              .createBusinessWorkspace(name);
                          if (dialogContext.mounted) {
                            Navigator.pop(dialogContext);
                          }
                        } catch (error) {
                          setDialogState(() {
                            busy = false;
                            errorMessage = apiErrorMessage(error);
                          });
                        }
                      },
                child: busy
                    ? const SizedBox.square(
                        dimension: 18,
                        child: CircularProgressIndicator(strokeWidth: 2),
                      )
                    : const Text('Create'),
              ),
            ],
          );
        },
      ),
    );
    nameController.dispose();
  }

  Future<void> _showAcceptInvitationDialog(
    BuildContext context,
    WidgetRef ref,
  ) async {
    final tokenController = TextEditingController();
    final token = await showDialog<String>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: const Text('Accept invitation'),
        content: TextField(
          controller: tokenController,
          minLines: 2,
          maxLines: 4,
          decoration: const InputDecoration(
            labelText: 'Invitation token',
            border: OutlineInputBorder(),
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(dialogContext),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.pop(dialogContext, tokenController.text),
            child: const Text('Accept'),
          ),
        ],
      ),
    );
    tokenController.dispose();
    if (token == null || !context.mounted || token.trim().isEmpty) return;
    try {
      await ref
          .read(workspaceControllerProvider.notifier)
          .acceptInvitation(token);
    } catch (error) {
      if (context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(apiErrorMessage(error))),
        );
      }
    }
  }
}

class _WorkspaceList extends ConsumerWidget {
  const _WorkspaceList({required this.snapshot});

  final WorkspaceSnapshot snapshot;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    if (snapshot.workspaces.isEmpty) {
      return const EmptyStatePanel(
        icon: Icons.workspaces_outlined,
        title: 'No workspaces available',
        message: 'Create a business workspace to organize those records.',
      );
    }

    return Column(
      children: [
        for (final workspace in snapshot.workspaces)
          Card(
            child: ListTile(
              leading: CircleAvatar(
                backgroundColor:
                    Theme.of(context).colorScheme.secondaryContainer,
                child: Icon(workspace.type == 'PERSONAL'
                    ? Icons.person_outline
                    : Icons.storefront_outlined),
              ),
              title: Text(workspace.name),
              subtitle: Text(
                '${workspace.type == 'PERSONAL' ? 'Personal' : 'Business'} · ${workspace.role.toLowerCase()} · ${workspace.currency}',
              ),
              trailing: workspace.id == snapshot.selectedId
                  ? Row(mainAxisSize: MainAxisSize.min, children: [
                      if (workspace.type == 'BUSINESS' &&
                          const ['OWNER', 'MANAGER', 'ACCOUNTANT', 'VIEWER']
                              .contains(workspace.role))
                        IconButton(
                          tooltip: 'Manage workspace members',
                          onPressed: () => _showMembers(context, workspace),
                          icon: const Icon(Icons.group_outlined),
                        ),
                      Icon(Icons.check_circle,
                          color: Theme.of(context).colorScheme.secondary),
                    ])
                  : const Icon(Icons.chevron_right),
              onTap: () async {
                try {
                  await ref
                      .read(workspaceControllerProvider.notifier)
                      .selectWorkspace(workspace.id);
                } catch (error) {
                  if (context.mounted) {
                    ScaffoldMessenger.of(context).showSnackBar(
                      SnackBar(content: Text(apiErrorMessage(error))),
                    );
                  }
                }
              },
            ),
          ),
      ],
    );
  }

  void _showMembers(BuildContext context, Workspace workspace) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      builder: (_) => _WorkspaceMembersSheet(workspace: workspace),
    );
  }
}

class _WorkspaceMembersSheet extends ConsumerStatefulWidget {
  const _WorkspaceMembersSheet({required this.workspace});

  final Workspace workspace;

  @override
  ConsumerState<_WorkspaceMembersSheet> createState() =>
      _WorkspaceMembersSheetState();
}

class _WorkspaceMembersSheetState
    extends ConsumerState<_WorkspaceMembersSheet> {
  late Future<List<WorkspaceMember>> _members;
  bool _busy = false;

  WorkspaceRepository get _repository => ref.read(workspaceRepositoryProvider);

  @override
  void initState() {
    super.initState();
    _members = _repository.listMembers(widget.workspace.id);
  }

  void _reload() =>
      setState(() => _members = _repository.listMembers(widget.workspace.id));

  @override
  Widget build(BuildContext context) {
    final canManage = widget.workspace.role == 'OWNER';
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
            20, 20, 20, 20 + MediaQuery.viewInsetsOf(context).bottom),
        child: SizedBox(
          height: MediaQuery.sizeOf(context).height * .72,
          child:
              Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
            Row(children: [
              Expanded(
                  child: Text('Members · ${widget.workspace.name}',
                      style: Theme.of(context).textTheme.titleLarge)),
              if (canManage)
                FilledButton.icon(
                    onPressed: _busy ? null : _invite,
                    icon: const Icon(Icons.person_add_alt_1),
                    label: const Text('Invite')),
            ]),
            const SizedBox(height: 16),
            Expanded(
                child: FutureBuilder<List<WorkspaceMember>>(
              future: _members,
              builder: (context, snapshot) {
                if (snapshot.connectionState != ConnectionState.done) {
                  return const Center(child: CircularProgressIndicator());
                }
                if (snapshot.hasError) {
                  return Center(child: Text(apiErrorMessage(snapshot.error!)));
                }
                final members = snapshot.data ?? const <WorkspaceMember>[];
                if (members.isEmpty) {
                  return const Center(child: Text('No members yet'));
                }
                return ListView.builder(
                  itemCount: members.length,
                  itemBuilder: (context, index) {
                    final member = members[index];
                    return ListTile(
                      contentPadding: EdgeInsets.zero,
                      leading:
                          const CircleAvatar(child: Icon(Icons.person_outline)),
                      title: Text(member.displayName),
                      subtitle: Text(member.email),
                      trailing: canManage && member.role != 'OWNER'
                          ? PopupMenuButton<String>(
                              tooltip: 'Member actions',
                              onSelected: (value) => value == 'REMOVE'
                                  ? _remove(member)
                                  : _changeRole(member, value),
                              itemBuilder: (_) => [
                                for (final role in const [
                                  'MANAGER',
                                  'CASHIER',
                                  'ACCOUNTANT',
                                  'VIEWER'
                                ])
                                  PopupMenuItem(
                                      value: role,
                                      child: Text('Set ${role.toLowerCase()}')),
                                const PopupMenuDivider(),
                                const PopupMenuItem(
                                    value: 'REMOVE',
                                    child: Text('Remove member')),
                              ],
                              child:
                                  Chip(label: Text(member.role.toLowerCase())),
                            )
                          : Chip(label: Text(member.role.toLowerCase())),
                    );
                  },
                );
              },
            )),
          ]),
        ),
      ),
    );
  }

  Future<void> _invite() async {
    final emailController = TextEditingController();
    var role = 'CASHIER';
    final invitation = await showDialog<Map<String, String>>(
      context: context,
      builder: (dialogContext) => StatefulBuilder(
          builder: (context, setDialogState) => AlertDialog(
                title: const Text('Invite a member'),
                content: Column(mainAxisSize: MainAxisSize.min, children: [
                  TextField(
                      controller: emailController,
                      keyboardType: TextInputType.emailAddress,
                      decoration:
                          const InputDecoration(labelText: 'Email address')),
                  const SizedBox(height: 12),
                  DropdownButtonFormField<String>(
                      initialValue: role,
                      items: const [
                        DropdownMenuItem(
                            value: 'MANAGER', child: Text('Manager')),
                        DropdownMenuItem(
                            value: 'CASHIER', child: Text('Cashier')),
                        DropdownMenuItem(
                            value: 'ACCOUNTANT', child: Text('Accountant')),
                        DropdownMenuItem(
                            value: 'VIEWER', child: Text('Viewer')),
                      ],
                      onChanged: (value) =>
                          setDialogState(() => role = value ?? role),
                      decoration:
                          const InputDecoration(labelText: 'Workspace role')),
                ]),
                actions: [
                  TextButton(
                      onPressed: () => Navigator.pop(dialogContext),
                      child: const Text('Cancel')),
                  FilledButton(
                      onPressed: () => Navigator.pop(dialogContext,
                          {'email': emailController.text.trim(), 'role': role}),
                      child: const Text('Create invite'))
                ],
              )),
    );
    emailController.dispose();
    if (invitation == null || !mounted) return;
    setState(() => _busy = true);
    try {
      final result = await _repository.inviteMember(
          widget.workspace.id, invitation['email']!, invitation['role']!);
      if (!mounted) return;
      await showDialog<void>(
          context: context,
          builder: (context) => AlertDialog(
                title: const Text('Invitation created'),
                content: SelectableText(
                    'Share this one-time invitation token with ${result['email']}. It expires in 7 days.\n\n${result['token']}'),
                actions: [
                  TextButton(
                      onPressed: () => Navigator.pop(context),
                      child: const Text('Done'))
                ],
              ));
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiErrorMessage(error))));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _changeRole(WorkspaceMember member, String role) async {
    setState(() => _busy = true);
    try {
      await _repository.updateMemberRole(widget.workspace.id, member.id, role);
      _reload();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiErrorMessage(error))));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _remove(WorkspaceMember member) async {
    final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
              title: const Text('Remove workspace member?'),
              content: Text(
                  '${member.displayName} will lose access to this workspace.'),
              actions: [
                TextButton(
                    onPressed: () => Navigator.pop(context, false),
                    child: const Text('Cancel')),
                FilledButton(
                    onPressed: () => Navigator.pop(context, true),
                    child: const Text('Remove'))
              ],
            ));
    if (confirmed != true || !mounted) return;
    setState(() => _busy = true);
    try {
      await _repository.removeMember(widget.workspace.id, member.id);
      _reload();
    } catch (error) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(apiErrorMessage(error))));
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }
}
