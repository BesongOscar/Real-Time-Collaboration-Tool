import { api } from './api';
import { unwrap } from './api-utils';
import type { ApiEnvelope } from './auth-types';
import type { JoinWorkspaceResult, WorkspaceMember, WorkspaceSummary } from './workspace-types';

export function listWorkspaces(): Promise<WorkspaceSummary[]> {  // This function sends a GET request to the '/workspaces' endpoint of the API to retrieve a list of workspaces. It uses the unwrap function to handle the response and return an array of WorkspaceSummary objects. The unwrap function extracts the data from the ApiEnvelope returned by the API.
  return unwrap<{ workspaces: WorkspaceSummary[] }>(
    api.get<ApiEnvelope<{ workspaces: WorkspaceSummary[] }>>('/workspaces'),
  ).then((data) => data.workspaces);
}

export function createWorkspace(input: { name: string; description?: string }): Promise<WorkspaceSummary> {  // This function takes an input object containing the name and optional description of a new workspace. It sends a POST request to the '/workspaces' endpoint of the API to create the workspace. The unwrap function is used to handle the response and return the WorkspaceSummary data from the ApiEnvelope returned by the API.
  return unwrap(api.post<ApiEnvelope<WorkspaceSummary>>('/workspaces', input));
}

export function getWorkspace(workspaceId: string): Promise<WorkspaceSummary> {  // This function takes a workspaceId as an argument and sends a GET request to the '/workspaces/{workspaceId}' endpoint of the API to retrieve the details of the specified workspace. The unwrap function is used to handle the response and return the WorkspaceSummary data from the ApiEnvelope returned by the API.
  return unwrap(api.get<ApiEnvelope<WorkspaceSummary>>(`/workspaces/${workspaceId}`));
}

export function regenerateInvite(workspaceId: string): Promise<WorkspaceSummary> {  // This function takes a workspaceId as an argument and sends a POST request to the '/workspaces/{workspaceId}/invite/regenerate' endpoint of the API to regenerate the invite code for the specified workspace. The unwrap function is used to handle the response and return the WorkspaceSummary data from the ApiEnvelope returned by the API.
  return unwrap(api.post<ApiEnvelope<WorkspaceSummary>>(`/workspaces/${workspaceId}/invite/regenerate`));
}

export function joinWorkspace(inviteCode: string): Promise<JoinWorkspaceResult> {  // This function takes an inviteCode as an argument and sends a POST request to the '/workspaces/join/{inviteCode}' endpoint of the API to join a workspace using the provided invite code. The unwrap function is used to handle the response and return the JoinWorkspaceResult data from the ApiEnvelope returned by the API.
  return unwrap(api.post<ApiEnvelope<JoinWorkspaceResult>>(`/workspaces/join/${inviteCode}`));
}

export function listMembers(workspaceId: string): Promise<WorkspaceMember[]> {  // This function takes a workspaceId as an argument and sends a GET request to the '/workspaces/{workspaceId}/members' endpoint of the API to retrieve a list of members in the specified workspace. The unwrap function is used to handle the response and return an array of WorkspaceMember objects from the ApiEnvelope returned by the API.
  return unwrap<{ members: WorkspaceMember[] }>(
    api.get<ApiEnvelope<{ members: WorkspaceMember[] }>>(`/workspaces/${workspaceId}/members`),
  ).then((data) => data.members);
}

export function updateMemberRole(
  workspaceId: string,
  userId: string,
  role: 'ADMIN' | 'MEMBER',
): Promise<WorkspaceMember> {
  return unwrap(
    api.patch<ApiEnvelope<WorkspaceMember>>(`/workspaces/${workspaceId}/members/${userId}`, { role }),
  );
}

export function removeMember(workspaceId: string, userId: string): Promise<void> {
  return unwrap(api.delete<ApiEnvelope<void>>(`/workspaces/${workspaceId}/members/${userId}`));
}