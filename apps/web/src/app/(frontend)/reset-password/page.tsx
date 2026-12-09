import { ResetPasswordForm } from './reset-password-form'

// серверная страница читает async searchParams (Next 16) и прокидывает токен в клиентскую форму —
// так обходимся без useSearchParams() + обязательного <Suspense>
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; code?: string }>
}) {
  const { token, code } = await searchParams
  return <ResetPasswordForm token={token ?? ''} code={code} />
}
