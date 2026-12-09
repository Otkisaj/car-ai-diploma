import { ForgotPasswordForm } from './forgot-password-form'

// серверная страница читает async searchParams (Next 16) и прокидывает email (если юзер уже вводил
// его на /login) в клиентскую форму — так обходимся без useSearchParams() + обязательного <Suspense>
export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ email?: string }>
}) {
  const { email } = await searchParams
  return <ForgotPasswordForm initialEmail={email ?? ''} />
}
