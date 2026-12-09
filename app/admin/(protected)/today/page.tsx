import { redirect } from 'next/navigation'

// The 今天 workbench was retired; keep old bookmarks working.
export default function TodayRedirect() {
  redirect('/admin/posts')
}
