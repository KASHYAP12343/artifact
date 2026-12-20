import { supabase, IS_DEMO_MODE } from './supabase';
import { DEMO_GROUPS } from './demoData';
import type { AccountGroup, GroupMember } from '../types';

export interface GroupWithMembers extends AccountGroup {
  member_ids: string[];
}

/**
 * Fetch all groups with member counts and member account IDs.
 */
export async function fetchGroups(): Promise<GroupWithMembers[]> {
  if (IS_DEMO_MODE) {
    return DEMO_GROUPS.map((g) => ({ ...g, member_ids: [...g.member_ids] }));
  }
  const { data: groups, error: gError } = await supabase
    .from('account_groups')
    .select('*')
    .order('created_at', { ascending: true });

  if (gError) throw gError;

  const { data: members, error: mError } = await supabase
    .from('account_group_members')
    .select('group_id, account_id');

  if (mError) throw mError;

  const membersByGroup = new Map<string, string[]>();
  for (const m of members || []) {
    const list = membersByGroup.get(m.group_id) || [];
    list.push(m.account_id);
    membersByGroup.set(m.group_id, list);
  }

  return (groups || []).map((g: any) => {
    const member_ids = membersByGroup.get(g.id) || [];
    return {
      id: g.id,
      name: g.name,
      created_at: g.created_at,
      member_count: member_ids.length,
      member_ids,
    };
  });
}

/**
 * Create a new account group with initial members.
 */
export async function createGroup(name: string, accountIds: string[]): Promise<GroupWithMembers> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Group name cannot be empty');

  // Insert group
  const { data: group, error: gError } = await supabase
    .from('account_groups')
    .insert({ name: cleanName })
    .select()
    .single();

  if (gError) {
    if (gError.code === '23505') {
      throw new Error(`Group "${cleanName}" already exists`);
    }
    throw gError;
  }

  // Insert members if any
  if (accountIds.length > 0) {
    const memberRows = Array.from(new Set(accountIds)).map((accId) => ({
      group_id: group.id,
      account_id: accId,
    }));

    const { error: mError } = await supabase
      .from('account_group_members')
      .insert(memberRows);

    if (mError) throw mError;
  }

  return {
    id: group.id,
    name: group.name,
    created_at: group.created_at,
    member_count: accountIds.length,
    member_ids: accountIds,
  };
}

/**
 * Update group name and/or member list.
 */
export async function updateGroup(
  groupId: string,
  name: string,
  accountIds: string[],
): Promise<void> {
  const cleanName = name.trim();
  if (!cleanName) throw new Error('Group name cannot be empty');

  // Update name
  const { error: gError } = await supabase
    .from('account_groups')
    .update({ name: cleanName })
    .eq('id', groupId);

  if (gError) throw gError;

  // Sync members: delete removed, insert new
  const { data: currentMembers, error: fetchErr } = await supabase
    .from('account_group_members')
    .select('account_id')
    .eq('group_id', groupId);

  if (fetchErr) throw fetchErr;

  const currentSet = new Set((currentMembers || []).map((m: any) => m.account_id));
  const newSet = new Set(accountIds);

  const toAdd = accountIds.filter((id) => !currentSet.has(id));
  const toRemove = Array.from(currentSet).filter((id) => !newSet.has(id));

  if (toRemove.length > 0) {
    const { error: delErr } = await supabase
      .from('account_group_members')
      .delete()
      .eq('group_id', groupId)
      .in('account_id', toRemove);

    if (delErr) throw delErr;
  }

  if (toAdd.length > 0) {
    const rows = toAdd.map((accId) => ({
      group_id: groupId,
      account_id: accId,
    }));
    const { error: insErr } = await supabase
      .from('account_group_members')
      .insert(rows);

    if (insErr) throw insErr;
  }
}

/**
 * Delete a group (memberships cascade-delete; accounts and bids remain untouched).
 */
export async function deleteGroup(groupId: string): Promise<void> {
  const { error } = await supabase
    .from('account_groups')
    .delete()
    .eq('id', groupId);

  if (error) throw error;
}

/**
 * Helper to resolve a mix of group IDs and individual account IDs to unique account IDs.
 */
export function resolveAccountIds(
  groupIds: string[],
  individualAccountIds: string[],
  groupMembers: GroupMember[],
): string[] {
  const set = new Set<string>(individualAccountIds);
  groupMembers
    .filter((m) => groupIds.includes(m.group_id))
    .forEach((m) => set.add(m.account_id));
  return Array.from(set);
}

