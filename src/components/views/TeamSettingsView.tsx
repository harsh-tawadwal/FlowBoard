import React, { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Plus, Trash2 } from 'lucide-react';
import { apiRequest, ApiError } from '../../lib/api';
import { ROLE_LABEL } from '../../lib/format';
import { useUiStore } from '../../stores/uiStore';
import {
  OrganizationRole,
  type Label,
  type Member,
  type Organization,
} from '../../types';
import { Avatar } from '../ui/Primitives';

const LABEL_COLORS = ['#2563EB', '#0F766E', '#6D28D9', '#B91C1C', '#B45309', '#475569'];

export function TeamSettingsView({
  org,
  members,
  labels,
  currentUserId,
}: {
  org: Organization;
  members: Member[];
  labels: Label[];
  currentUserId: string;
}) {
  const queryClient = useQueryClient();
  const pushToast = useUiStore((s) => s.pushToast);

  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<OrganizationRole>(OrganizationRole.MEMBER);

  const [labelName, setLabelName] = useState('');
  const [labelColor, setLabelColor] = useState(LABEL_COLORS[0]);

  const canManage = org.role === OrganizationRole.OWNER || org.role === OrganizationRole.ADMIN;

  const inviteMutation = useMutation({
    mutationFn: () =>
      apiRequest<Member>(`/api/v1/organizations/${org.id}/members`, {
        method: 'POST',
        body: JSON.stringify({
          name: inviteName.trim() || undefined,
          email: inviteEmail.trim(),
          role: inviteRole,
        }),
      }),
    onSuccess: (member) => {
      queryClient.invalidateQueries({ queryKey: ['members', org.id] });
      queryClient.invalidateQueries({ queryKey: ['dashboard', org.id] });
      setInviteName('');
      setInviteEmail('');
      pushToast(`Added ${member.user.name} to workspace`, 'success');
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Unable to add member', 'error');
    },
  });

  const roleMutation = useMutation({
    mutationFn: (vars: { userId: string; role: OrganizationRole }) =>
      apiRequest<Member>(`/api/v1/organizations/${org.id}/members/${vars.userId}`, {
        method: 'PATCH',
        body: JSON.stringify({ role: vars.role }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['members', org.id] });
      pushToast('Member role updated', 'success');
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Could not update role', 'error');
    },
  });

  const createLabelMutation = useMutation({
    mutationFn: () =>
      apiRequest<Label>(`/api/v1/organizations/${org.id}/labels`, {
        method: 'POST',
        body: JSON.stringify({ name: labelName.trim(), color: labelColor }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels', org.id] });
      setLabelName('');
      pushToast('Label created', 'success');
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Could not create label', 'error');
    },
  });

  const deleteLabelMutation = useMutation({
    mutationFn: (labelId: string) =>
      apiRequest<void>(`/api/v1/organizations/${org.id}/labels/${labelId}`, {
        method: 'DELETE',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['labels', org.id] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
    onError: (err) => {
      pushToast(err instanceof ApiError ? err.message : 'Could not delete label', 'error');
    },
  });

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-7 space-y-8 animate-fb-fade">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] dark:text-[#F1F5F9]">
          Team & workspace access
        </h1>
        <p className="text-sm text-[#5B6472] dark:text-[#94A3B8] mt-1">
          {org.name} · <span className="font-mono text-xs">{org.slug}</span> · Role-based tenant isolation is enforced on every API route.
        </p>
      </div>

      {/* Members table */}
      <section className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-[#ECEEF2] dark:border-[#1E2430] flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            Members
          </h2>
          <span className="font-mono text-xs text-[#7C8798] tabular-nums">
            {members.length}
          </span>
        </div>

        <div className="divide-y divide-[#F1F3F6] dark:divide-[#1B202B]">
          {members.map((m) => (
            <div key={m.membershipId} className="px-5 py-3 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar user={m.user} size="md" />
                <div className="min-w-0">
                  <div className="text-sm font-medium text-[#0F172A] dark:text-[#F1F5F9] truncate">
                    {m.user.name}
                    {m.userId === currentUserId && (
                      <span className="ml-2 text-[11px] font-normal text-[#7C8798]">You</span>
                    )}
                  </div>
                  <div className="text-xs text-[#6B7280] dark:text-[#8692A6] truncate">
                    {m.user.email}
                  </div>
                </div>
              </div>

              <div className="shrink-0">
                {canManage ? (
                  <select
                    aria-label={`Role for ${m.user.name}`}
                    value={m.role}
                    onChange={(e) =>
                      roleMutation.mutate({
                        userId: m.userId,
                        role: e.target.value as OrganizationRole,
                      })
                    }
                    className="h-8 px-2.5 text-xs rounded-lg border border-[#E2E5EB] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] text-[#0F172A] dark:text-[#F1F5F9] focus:outline-none focus:border-[#3142C7]"
                  >
                    <option value={OrganizationRole.OWNER}>Owner</option>
                    <option value={OrganizationRole.ADMIN}>Admin</option>
                    <option value={OrganizationRole.MEMBER}>Member</option>
                  </select>
                ) : (
                  <span className="text-xs text-[#5B6472] dark:text-[#94A3B8]">
                    {ROLE_LABEL[m.role]}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>

        {canManage && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!inviteEmail.trim()) return;
              inviteMutation.mutate();
            }}
            className="px-5 py-4 bg-[#FAFAFA] dark:bg-[#0F131A] border-t border-[#ECEEF2] dark:border-[#1E2430] flex flex-wrap gap-2.5 items-center"
          >
            <input
              type="text"
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="Name"
              className="h-9 px-3 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] flex-1 min-w-[130px] focus:outline-none focus:border-[#3142C7]"
            />
            <input
              type="email"
              required
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@company.com"
              className="h-9 px-3 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] flex-[1.4] min-w-[180px] focus:outline-none focus:border-[#3142C7]"
            />
            <select
              aria-label="Invite role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as OrganizationRole)}
              className="h-9 px-2.5 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#0D1016]"
            >
              <option value={OrganizationRole.MEMBER}>Member</option>
              <option value={OrganizationRole.ADMIN}>Admin</option>
              {org.role === OrganizationRole.OWNER && (
                <option value={OrganizationRole.OWNER}>Owner</option>
              )}
            </select>
            <button
              type="submit"
              disabled={inviteMutation.isPending}
              className="h-9 px-3.5 inline-flex items-center gap-1.5 rounded-lg bg-[#3142C7] hover:bg-[#2837AD] text-white text-xs font-medium disabled:opacity-60 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add member</span>
            </button>
          </form>
        )}
      </section>

      {/* Workspace labels */}
      <section className="bg-white dark:bg-[#12161E] border border-[#E6E8EC] dark:border-[#222734] rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-sm font-semibold text-[#0F172A] dark:text-[#F1F5F9]">
            Workspace labels
          </h2>
          <span className="font-mono text-xs text-[#7C8798] tabular-nums">{labels.length}</span>
        </div>

        <div className="divide-y divide-[#F1F3F6] dark:divide-[#1B202B]">
          {labels.map((label) => (
            <div key={label.id} className="py-2.5 flex items-center justify-between text-sm">
              <span className="inline-flex items-center gap-2.5">
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: label.color }}
                />
                <span className="text-[#0F172A] dark:text-[#F1F5F9]">{label.name}</span>
              </span>
              {canManage && (
                <button
                  type="button"
                  onClick={() => deleteLabelMutation.mutate(label.id)}
                  className="p-1 text-[#94A3B8] hover:text-red-600 dark:hover:text-red-400 transition-colors"
                  aria-label={`Delete label ${label.name}`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!labelName.trim()) return;
            createLabelMutation.mutate();
          }}
          className="pt-3 border-t border-[#ECEEF2] dark:border-[#1E2430] flex flex-wrap items-center gap-2.5"
        >
          <input
            type="text"
            value={labelName}
            onChange={(e) => setLabelName(e.target.value)}
            placeholder="New label name (e.g. Security)"
            className="h-9 px-3 text-xs rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] bg-white dark:bg-[#0D1016] flex-1 min-w-[180px] focus:outline-none focus:border-[#3142C7]"
          />
          <div className="flex items-center gap-1.5">
            {LABEL_COLORS.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => setLabelColor(hex)}
                className={`w-5 h-5 rounded-full transition-transform ${
                  labelColor === hex ? 'scale-110 ring-2 ring-offset-2 ring-[#3142C7] dark:ring-offset-[#12161E]' : ''
                }`}
                style={{ backgroundColor: hex }}
                aria-label={`Select color ${hex}`}
              />
            ))}
          </div>
          <button
            type="submit"
            disabled={createLabelMutation.isPending || !labelName.trim()}
            className="h-9 px-3.5 rounded-lg border border-[#DCE0E6] dark:border-[#262D3B] hover:bg-[#F7F8FA] dark:hover:bg-[#191E28] text-xs font-medium text-[#0F172A] dark:text-[#F1F5F9] disabled:opacity-50"
          >
            Add label
          </button>
        </form>
      </section>
    </div>
  );
}
