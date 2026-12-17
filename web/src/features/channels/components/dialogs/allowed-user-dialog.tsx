import { useQuery } from '@tanstack/react-query'
/*
Copyright (C) 2023-2026 QuantumNous

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU Affero General Public License as
published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
GNU Affero General Public License for more details.

You should have received a copy of the GNU Affero General Public License
along with this program. If not, see <https://www.gnu.org/licenses/>.

For commercial licensing, please contact support@quantumnous.com
*/
import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'

import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ScrollArea } from '@/components/ui/scroll-area'
import { getChannels } from '@/features/channels/api'
import { searchUsers } from '@/features/users/api'

type AllowedUserDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  group: string[]
  selectedUserIDs: number[]
  onApply: (userIDs: number[]) => void
}

export function AllowedUserDialog({
  open,
  onOpenChange,
  group,
  selectedUserIDs,
  onApply,
}: AllowedUserDialogProps) {
  const { t } = useTranslation()
  const [keyword, setKeyword] = useState('')
  const [draftUserIDs, setDraftUserIDs] = useState<number[]>(selectedUserIDs)

  const [page, setPage] = useState(1)
  const usersQuery = useQuery({
    queryKey: ['channel-allowed-users', keyword, page],
    queryFn: () =>
      searchUsers({ keyword, p: page, page_size: 25, status: '1' }),
    enabled: open,
  })
  const channelsQuery = useQuery({
    queryKey: ['channel-allowed-user-channels', group],
    queryFn: async () => {
      const result = []
      for (let p = 1; ; p++) {
        const { data, success, message } = await getChannels({
          p,
          page_size: 100,
          sort_by: 'id',
          sort_order: 'asc',
        })
        if (!success || !data) throw new Error(message)
        result.push(...data.items)
        if (result.length >= data.total || !data.items.length) return result
      }
    },
    enabled: open,
  })

  const users = useMemo(
    () => usersQuery.data?.data?.items ?? [],
    [usersQuery.data]
  )
  const channels = useMemo(() => {
    const groups = new Set(group)
    return (channelsQuery.data ?? []).filter((channel) =>
      channel.group
        .split(',')
        .some((channelGroup) => groups.has(channelGroup.trim()))
    )
  }, [channelsQuery.data, group])

  const boundChannelsByUser = useMemo(() => {
    const result = new Map<number, string[]>()
    for (const channel of channels) {
      for (const userID of channel.allowed_user_ids ?? []) {
        const names = result.get(userID) ?? []
        names.push(channel.name || `#${channel.id}`)
        result.set(userID, names)
      }
    }
    return result
  }, [channels])

  const failed =
    usersQuery.isError ||
    channelsQuery.isError ||
    usersQuery.data?.success === false
  const loading = usersQuery.isLoading || channelsQuery.isLoading
  const toggleUser = (userID: number, checked: boolean) => {
    setDraftUserIDs((current) => {
      if (checked) {
        return current.includes(userID) ? current : [...current, userID]
      }
      return current.filter((id) => id !== userID)
    })
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className='max-h-[90dvh] overflow-auto sm:max-w-2xl'>
        <DialogHeader>
          <DialogTitle>{t('Select allowed users')}</DialogTitle>
          <DialogDescription>
            {t(
              'Select users who can use this channel. Empty selection allows everyone.'
            )}
          </DialogDescription>
        </DialogHeader>
        <div className='relative'>
          <Search className='text-muted-foreground absolute top-1/2 left-3 size-4 -translate-y-1/2' />
          <Input
            value={keyword}
            onChange={(event) => {
              setKeyword(event.target.value)
              setPage(1)
            }}
            placeholder={t('Search by username or ID')}
            className='pl-9'
          />
        </div>
        {failed && <p role='alert'>{t('Failed to load data')}</p>}
        {!failed && loading && <p>{t('Loading...')}</p>}
        {!failed && !loading && (
          <ScrollArea className='h-80 rounded-md border'>
            <div className='divide-y'>
              {users.map((user) => {
                const boundChannels = boundChannelsByUser.get(user.id) ?? []
                return (
                  <label
                    key={user.id}
                    className='hover:bg-muted/50 flex cursor-pointer items-start gap-3 px-4 py-3'
                  >
                    <Checkbox
                      disabled={
                        draftUserIDs.length >= 500 &&
                        !draftUserIDs.includes(user.id)
                      }
                      checked={draftUserIDs.includes(user.id)}
                      onCheckedChange={(checked) =>
                        toggleUser(user.id, checked === true)
                      }
                    />
                    <span className='min-w-0 flex-1'>
                      <span className='flex flex-wrap items-center gap-x-2 gap-y-1 font-medium'>
                        <span>{user.display_name || user.username}</span>
                        <span className='text-muted-foreground text-xs'>
                          #{user.id}
                        </span>
                      </span>
                      <span className='text-muted-foreground block truncate text-xs'>
                        {user.username}
                      </span>
                      <span className='text-muted-foreground mt-1 block text-xs'>
                        {boundChannels.length > 0
                          ? `${t('Already bound')}: ${boundChannels.join(', ')}`
                          : t('No channel bound in this group')}
                      </span>
                    </span>
                  </label>
                )
              })}
              {!usersQuery.isLoading && users.length === 0 && (
                <p className='text-muted-foreground px-4 py-8 text-center text-sm'>
                  {t('No users found')}
                </p>
              )}
            </div>
          </ScrollArea>
        )}
        <div className='flex items-center justify-between'>
          <Button
            type='button'
            variant='ghost'
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            {t('Previous')}
          </Button>
          <Button
            type='button'
            variant='ghost'
            disabled={!draftUserIDs.length}
            onClick={() => setDraftUserIDs([])}
          >
            {t('Clear selection')}
          </Button>
          <Button
            type='button'
            variant='ghost'
            disabled={page * 25 >= (usersQuery.data?.data?.total ?? 0)}
            onClick={() => setPage(page + 1)}
          >
            {t('Next')}
          </Button>
        </div>
        <DialogFooter>
          <Button
            type='button'
            variant='outline'
            onClick={() => onOpenChange(false)}
          >
            {t('Cancel')}
          </Button>
          <Button
            disabled={
              usersQuery.isError ||
              channelsQuery.isError ||
              !usersQuery.data?.success ||
              !channelsQuery.data
            }
            type='button'
            onClick={() => {
              onApply([...new Set(draftUserIDs)].sort((a, b) => a - b))
              onOpenChange(false)
            }}
          >
            {t('Apply')} ({draftUserIDs.length})
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
