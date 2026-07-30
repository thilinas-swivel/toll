import { Link } from 'react-router-dom'
import { useAppStore } from '@/store/useAppStore'
import { can } from '@/lib/permissions'
import { Button, Card, EmptyState } from '@/components/ui'

/**
 * Also used as the access-denied surface, so the way back has to lead somewhere
 * the reader can actually go: a site manager has no estate-wide reporting, and
 * being offered "Back to reporting" pointed them at a page they cannot see.
 */
export default function NotFound({
  title = 'That page does not exist',
  description = 'Check the address, or return to where you started.',
}: {
  title?: string
  description?: string
}) {
  const user = useAppStore((state) => state.currentUser)
  const ownSite = !can(user, 'view-reporting') && user?.siteId ? `/sites/${user.siteId}` : null

  return (
    <Card className="mt-8">
      <EmptyState
        title={title}
        description={description}
        action={
          <Link to={ownSite ?? '/'}>
            <Button variant="primary">{ownSite ? 'Back to my site' : 'Back to reporting'}</Button>
          </Link>
        }
      />
    </Card>
  )
}
