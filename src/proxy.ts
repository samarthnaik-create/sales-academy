import { withAuth } from 'next-auth/middleware'

export const proxy = withAuth({
  pages: { signIn: '/login' },
})

export const config = {
  matcher: ['/dashboard/:path*', '/chapter/:path*', '/quiz/:path*', '/qna/:path*', '/recordings/:path*', '/admin/:path*'],
}
