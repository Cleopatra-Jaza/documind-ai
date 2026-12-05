import { createServerClient, type CookieOptions } from "@supabase/ssr"
import { cookies } from "next/headers"

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) => {
              const store = cookieStore as unknown as { set?: (name: string, value: string, options?: CookieOptions) => void }
              store.set?.(name, value, options)
            })
          } catch {
            // `setAll` may be called during Server Component render; ignore here
          }
        },
      },
    }
  )
}
