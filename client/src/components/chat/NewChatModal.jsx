import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CHAT_KEYS, createGroup, fetchPeople, startDirect } from '@/api/chat';
import PeopleList from '@/components/chat/PeopleList';
import Button from '@/components/ui/Button';
import Modal from '@/components/ui/Modal';
import SearchInput from '@/components/ui/SearchInput';
import { useAuth } from '@/hooks/useAuth';
import { parseApiError } from '@/lib/errors';
import { cn } from '@/lib/utils';

/** Start a direct chat (chat.start-direct) or create a group (chat.create-group). Mount it only while it is open. */
export default function NewChatModal({ onClose, onOpened }) {
  const { can } = useAuth();
  const queryClient = useQueryClient();
  const canDirect = can('chat.start-direct');
  const canGroup = can('chat.create-group');

  const [tab, setTab] = useState(canDirect ? 'direct' : 'group');
  const [search, setSearch] = useState('');
  const [picked, setPicked] = useState(new Map()); // id -> person (kept while the search changes)
  const [groupName, setGroupName] = useState('');
  const [error, setError] = useState('');

  const people = useQuery({
    queryKey: CHAT_KEYS.people(search, 0),
    queryFn: () => fetchPeople({ q: search }),
    staleTime: 15_000,
  });

  const done = ({ id }) => {
    queryClient.invalidateQueries({ queryKey: CHAT_KEYS.conversations });
    onOpened(id);
  };
  const failed = (err) => setError(parseApiError(err, 'Could not start the conversation.').message);

  const direct = useMutation({ mutationFn: (person) => startDirect(person.id), onSuccess: done, onError: failed });
  const group = useMutation({
    mutationFn: () => createGroup({ name: groupName, memberIds: [...picked.keys()] }),
    onSuccess: done,
    onError: failed,
  });

  const toggle = (person) =>
    setPicked((current) => {
      const next = new Map(current);
      if (next.has(person.id)) next.delete(person.id);
      else next.set(person.id, person);
      return next;
    });

  const tabClass = (name) =>
    cn('flex-1 rounded-md px-3 py-1.5 text-sm font-semibold transition', tab === name ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800');

  return (
    <Modal
      open
      onClose={onClose}
      title="New chat"
      footer={
        tab === 'group' ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={() => group.mutate()} disabled={groupName.trim() === '' || picked.size === 0} loading={group.isPending}>
              Create group
            </Button>
          </>
        ) : null
      }
    >
      <div className="space-y-4">
        {canDirect && canGroup && (
          <div className="flex gap-1 rounded-lg bg-slate-100 p-1">
            <button type="button" className={tabClass('direct')} onClick={() => setTab('direct')}>
              Direct message
            </button>
            <button type="button" className={tabClass('group')} onClick={() => setTab('group')}>
              Group
            </button>
          </div>
        )}

        {error && <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}

        {tab === 'group' && (
          <div>
            <label htmlFor="new-group-name" className="mb-1 block text-sm font-semibold text-slate-900">
              Group name
            </label>
            <input
              id="new-group-name"
              value={groupName}
              maxLength={100}
              onChange={(event) => setGroupName(event.target.value)}
              placeholder="e.g. Packing team"
              className="h-10 w-full rounded-lg border border-slate-300 px-3 text-sm focus:border-primary-500 focus:outline-none focus:ring-2 focus:ring-primary-500/30"
            />
          </div>
        )}

        <SearchInput value={search} onCommit={setSearch} placeholder="Search people…" />

        <PeopleList
          people={people.data ?? []}
          selected={tab === 'group' ? new Set(picked.keys()) : undefined}
          onToggle={tab === 'group' ? toggle : (person) => direct.mutate(person)}
          loading={people.isLoading || direct.isPending}
        />

        {tab === 'group' && <p className="text-xs text-slate-500">{picked.size} selected. You will be the group admin.</p>}
      </div>
    </Modal>
  );
}