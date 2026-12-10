import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { BellOff, Bell, LogOut, UserMinus } from 'lucide-react';
import { CHAT_KEYS, addMembers, fetchMembers, fetchPeople, leaveGroup, removeMember, renameGroup, toggleMute } from '@/api/chat';
import PeopleList from '@/components/chat/PeopleList';
import Avatar from '@/components/ui/Avatar';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import SearchInput from '@/components/ui/SearchInput';
import { parseApiError } from '@/lib/errors';

/** Mute for every conversation; rename, members and leave for groups (managing needs group admin or chat.manage-groups). */
export default function ConversationSettingsModal({ open, onClose, conversation, onLeft }) {
  const queryClient = useQueryClient();
  const isGroup = conversation.is_group;

  const [name, setName] = useState(conversation.name);
  const [search, setSearch] = useState('');
  const [adding, setAdding] = useState(new Map()); // id -> person
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const members = useQuery({
    queryKey: CHAT_KEYS.members(conversation.id),
    queryFn: () => fetchMembers(conversation.id),
    enabled: open && isGroup,
  });
  const canManage = Boolean(members.data?.can_manage);

  const people = useQuery({
    queryKey: CHAT_KEYS.people(search, conversation.id),
    queryFn: () => fetchPeople({ q: search, conversationId: conversation.id }),
    enabled: open && canManage,
    staleTime: 15_000,
  });

  const run = useMutation({
    mutationFn: (action) => action(),
    onMutate: () => {
      setError('');
      setNotice('');
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.members(conversation.id) });
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.messages(conversation.id) });
      queryClient.invalidateQueries({ queryKey: CHAT_KEYS.conversations });
      queryClient.invalidateQueries({ queryKey: ['chat', 'people'] });
    },
    onError: (err) => setError(parseApiError(err).message),
  });

  const togglePerson = (person) =>
    setAdding((current) => {
      const next = new Map(current);
      if (next.has(person.id)) next.delete(person.id);
      else next.set(person.id, person);
      return next;
    });

  const addSelected = () =>
    run.mutate(async () => {
      const { added } = await addMembers(conversation.id, [...adding.keys()]);
      setAdding(new Map());
      setNotice(added > 0 ? `${added} ${added === 1 ? 'person' : 'people'} added.` : 'No one new was added.');
    });

  return (
    <Modal open={open} onClose={onClose} title={isGroup ? 'Group settings' : 'Conversation settings'} size="md">
      <div className="space-y-5">
        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {notice && <p className="rounded-md bg-green-50 px-3 py-2 text-sm text-green-700">{notice}</p>}

        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-slate-900">Mute notifications</p>
            <p className="text-xs text-slate-500">Muted chats send no push alerts. Mentions still do.</p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            loading={run.isPending}
            onClick={() => run.mutate(() => toggleMute(conversation.id))}
          >
            {conversation.is_muted ? <Bell className="size-4" aria-hidden="true" /> : <BellOff className="size-4" aria-hidden="true" />}
            {conversation.is_muted ? 'Unmute' : 'Mute'}
          </Button>
        </div>

        {isGroup && (
          <>
            {canManage && (
              <div>
                <label htmlFor="group-name" className="mb-1 block text-sm font-semibold text-slate-900">
                  Group name
                </label>
                <div className="flex gap-2">
                  <input
                    id="group-name"
                    value={name}
                    maxLength={100}
                    onChange={(event) => setName(event.target.value)}
                    className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
                  />
                  <Button
                    variant="secondary"
                    disabled={name.trim() === '' || name.trim() === conversation.name}
                    onClick={() => run.mutate(() => renameGroup(conversation.id, name))}
                  >
                    Save
                  </Button>
                </div>
              </div>
            )}

            <div>
              <p className="mb-2 text-sm font-semibold text-slate-900">Members ({members.data?.members.length ?? conversation.members_count})</p>
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200">
                {(members.data?.members ?? []).map((member) => (
                  <li key={`${member.id}-${member.name}`} className="flex items-center gap-3 px-3 py-2">
                    <Avatar name={member.name} size="sm" />
                    <span className="min-w-0 flex-1 truncate text-sm font-medium text-slate-800">
                      {member.name}
                      {member.is_me && <span className="ml-1 text-xs font-normal text-slate-400">(you)</span>}
                    </span>
                    {member.role === 'admin' && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">Admin</span>}
                    {canManage && !member.is_me && (
                      <button
                        type="button"
                        onClick={() => run.mutate(() => removeMember(conversation.id, member.id))}
                        aria-label={`Remove ${member.name}`}
                        className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                      >
                        <UserMinus className="size-4" />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            {canManage && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-slate-900">Add people</p>
                <SearchInput value={search} onCommit={setSearch} placeholder="Search people…" />
                <PeopleList people={people.data ?? []} selected={new Set(adding.keys())} onToggle={togglePerson} loading={people.isLoading} />
                <Button size="sm" disabled={adding.size === 0} loading={run.isPending} onClick={addSelected}>
                  Add {adding.size > 0 ? adding.size : ''} selected
                </Button>
              </div>
            )}

            <div className="border-t border-slate-100 pt-4">
              <Button
                variant="danger"
                size="sm"
                loading={run.isPending}
                onClick={() =>
                  run.mutate(async () => {
                    await leaveGroup(conversation.id);
                    onClose();
                    onLeft();
                  })
                }
              >
                <LogOut className="size-4" aria-hidden="true" />
                Leave group
              </Button>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}