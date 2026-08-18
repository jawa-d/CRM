"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { loginAction } from "@/app/login/actions";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(loginAction, {});
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={formAction} className="space-y-3">
      {state.error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm font-semibold text-rose-700">
          {state.error}
        </div>
      )}
      <label className="block text-sm font-semibold">
        Email
        <input name="email" type="email" autoComplete="email" required className="mt-1 h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 outline-none focus:border-[#C29B4F]" />
      </label>
      <label className="block text-sm font-semibold">
        Password
        <span className="relative mt-1 block">
          <input name="password" type={showPassword ? "text" : "password"} autoComplete="current-password" required className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 pl-11 outline-none focus:border-[#C29B4F]" />
          <button type="button" aria-label="Show or hide password" className="absolute left-2 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-lg text-slate-500 hover:bg-slate-100" onClick={() => setShowPassword(!showPassword)}>
            {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </span>
      </label>
      <div className="flex items-center justify-between text-sm">
        <label className="flex items-center gap-2"><input name="remember" type="checkbox" />Remember Me</label>
        <Link className="font-bold text-[#9a7431]" href="/forgot-password">Forgot Password</Link>
      </div>
      <Button className="w-full" variant="gold" disabled={pending}>
        {pending && <Loader2 className="h-4 w-4 animate-spin" />}
        Login
      </Button>
      <button type="button" className="w-full text-sm font-bold text-[#25364A]">Arabic / English</button>
    </form>
  );
}
