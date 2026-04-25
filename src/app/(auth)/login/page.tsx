'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { login } from '../actions'

export default function LoginPage() {
  const [state, formAction, pending] = useActionState(login, { error: '' })

  return (
    <div className="w-full max-w-[440px] mx-auto px-4">
      <div className="mb-8 text-center">
        <h1 className="text-4xl font-bold text-zinc-900 mb-2 tracking-tight">Welcome back!</h1>
      </div>

      <form action={formAction} className="space-y-5">
        {/* ... email and password inputs ... */}
        <div>
          <label htmlFor="email" className="block text-sm font-semibold text-zinc-900 mb-1.5">
            Email
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
            </div>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="Type your email address"
              required
              className="w-full h-12 pl-11 pr-4 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] transition-all"
              data-testid="login-email"
            />
          </div>
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-semibold text-zinc-900 mb-1.5">
            Password
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none">
              <svg className="h-5 w-5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Type your password"
              required
              className="w-full h-12 pl-11 pr-11 rounded-xl border border-zinc-200 bg-white text-sm text-zinc-900 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-[#EF5A35]/20 focus:border-[#EF5A35] transition-all"
              data-testid="login-password"
            />
          </div>
        </div>

        {state?.error && (
          <div className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg p-3">
            {state.error}
          </div>
        )}

        <button
          type="submit"
          disabled={pending}
          className="w-full h-12 mt-2 rounded-xl bg-zinc-900 text-white text-sm font-semibold hover:bg-zinc-800 transition-colors disabled:opacity-50 disabled:bg-zinc-200 disabled:text-zinc-400"
          data-testid="login-submit"
        >
          {pending ? 'Signing in...' : 'Sign In'}
        </button>
      </form>


      <div className="mt-10 text-center text-xs text-zinc-500">
        By clicking Sign in, you agree to accept Wiga&apos;s <a href="#" className="font-semibold text-zinc-800 hover:underline">Terms of Service</a>
      </div>
    </div>
  )
}
