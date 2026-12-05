// Copyright (c) 2026 Mai Hữu Lợi. Licensed under PolyForm Strict 1.0.0.
declare const brand: unique symbol

export type Brand<T, K extends string> = T & { readonly [brand]: K }

export type SessionId = Brand<string, 'SessionId'>
export type ProjectId = Brand<string, 'ProjectId'>
export type GroupId = Brand<string, 'GroupId'>
export type WorkspaceId = Brand<string, 'WorkspaceId'>
export type AgentSessionId = Brand<string, 'AgentSessionId'>

export const asSessionId = (raw: string): SessionId => raw as SessionId
export const asProjectId = (raw: string): ProjectId => raw as ProjectId
export const asGroupId = (raw: string): GroupId => raw as GroupId
export const asWorkspaceId = (raw: string): WorkspaceId => raw as WorkspaceId
export const asAgentSessionId = (raw: string): AgentSessionId => raw as AgentSessionId
