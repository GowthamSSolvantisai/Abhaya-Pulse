'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { Eye, EyeOff, Hexagon, Loader2 } from 'lucide-react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { login } from '@/lib/auth';
import { useAuthStore } from '@/store/auth-store';

export default function LoginPage() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!email || !password) {
      toast.error('Please enter email and password');
      return;
    }

    setIsLoading(true);

    try {
      const response = await login(email, password);
      setUser(response.user);
      toast.success('Welcome back!');

      const redirectPath =
        response.user.role === 'ASSOCIATE' ? '/dashboard/tasks' : '/dashboard';
      router.push(redirectPath);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Login failed');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-gradient-to-br from-[#E8EAF6] via-[#F0F2F8] to-[#E3E7F0] dark:from-[#0C1225] dark:via-[#1A2550] dark:to-[#0E1A35]">
      {/* ── Left branding panel (desktop) ── */}
      <div className="hidden lg:flex flex-1 flex-col items-center justify-center gap-8 p-16 relative">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex flex-col items-center gap-8"
        >
          <div className="flex items-center gap-3">
            <Hexagon className="h-10 w-10 text-[#E8941A] dark:text-[#F5A623] stroke-[2.5]" />
            <span className="font-inter text-[28px] font-bold tracking-[2px] text-[#0C1225] dark:text-white">
              ABHAYA PULSE
            </span>
          </div>
          <p className="font-inter text-base font-normal text-[#4A5568] dark:text-[#A0AECB]">
            Organization Management Platform
          </p>
        </motion.div>

        <p className="absolute bottom-8 font-inter text-xs font-normal text-[#666666] dark:text-[#B8B9B6] text-center">
          © 2026 Solvantis AI. All rights reserved.
        </p>
      </div>

      {/* ── Mobile branding ── */}
      <div className="flex lg:hidden flex-col items-center gap-2 pt-16 pb-4 px-6">
        <div className="flex items-center gap-2.5">
          <Hexagon className="h-8 w-8 text-[#E8941A] dark:text-[#F5A623] stroke-[2.5]" />
          <span className="font-inter text-[22px] font-bold tracking-[2px] text-[#0C1225] dark:text-white">
            ABHAYA PULSE
          </span>
        </div>
        <p className="font-inter text-xs font-normal text-[#4A5568] dark:text-[#A0AECB]">
          Organization Management Platform
        </p>
      </div>

      {/* ── Login card ── */}
      <div className="flex flex-1 items-center justify-center p-6 lg:p-0 lg:max-w-[440px]">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="w-full lg:h-full"
        >
          <div
            className={
              'w-full lg:h-full flex flex-col justify-center ' +
              'rounded-xl lg:rounded-none ' +
              'bg-white dark:bg-[#1A1A1A] ' +
              'border border-[#CBCCC9] dark:border-[#2E2E2E] lg:border-0 lg:border-l ' +
              'shadow-[0_8px_24px_rgba(0,0,0,0.07)] dark:shadow-[0_8px_24px_rgba(0,0,0,0.2)] ' +
              'px-6 py-8 sm:px-9 sm:py-10 lg:px-9 lg:py-0 ' +
              'gap-7 lg:gap-7'
            }
          >
            {/* Header — Web: JetBrains Mono 26px / Mobile: Inter 24px */}
            <div className="flex flex-col gap-2 lg:gap-2">
              <h2 className="font-inter text-2xl font-bold text-foreground tracking-tight lg:text-[26px]">
                Sign In
              </h2>
              <p className="font-geist text-[13px] font-normal text-muted-foreground lg:text-sm">
                Sign in with your organization email to continue.
              </p>
            </div>

            <Separator className="bg-[#CBCCC9] dark:bg-[#2E2E2E]" />

            {/* Form */}
            <form onSubmit={handleSubmit} className="flex flex-col gap-7">
              <div className="flex flex-col gap-5">
                {/* Email Address */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="email">
                    Work email
                  </Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="name@organization.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    autoComplete="email"
                    className="h-10"
                  />
                </div>

                {/* Password */}
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="password">
                    Password
                  </Label>
                  <div className="relative">
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      placeholder="••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      disabled={isLoading}
                      autoComplete="current-password"
                      className="h-10 pr-10"
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="absolute right-0 top-0 h-full px-3 hover:bg-transparent"
                      onClick={() => setShowPassword(!showPassword)}
                      tabIndex={-1}
                    >
                      {showPassword ? (
                        <EyeOff className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <Eye className="h-4 w-4 text-muted-foreground" />
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Remember / Forgot — Geist 13px on desktop, Inter 13px on mobile */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Checkbox
                    id="remember"
                    checked={rememberMe}
                    onCheckedChange={(v) => setRememberMe(v === true)}
                  />
                  <label
                    htmlFor="remember"
                    className="font-geist text-[13px] font-normal text-[#666666] dark:text-[#B8B9B6] cursor-pointer select-none"
                  >
                    Remember me
                  </label>
                </div>
                <button
                  type="button"
                  className="font-geist text-[13px] font-semibold text-[#E8941A] dark:text-[#F5A623] hover:underline"
                >
                  Forgot password?
                </button>
              </div>

              <Separator className="bg-[#CBCCC9] dark:bg-[#2E2E2E]" />

              {/* Sign In button */}
              <Button
                type="submit"
                size="lg"
                className="w-full h-12 rounded-full bg-primary hover:bg-primary/90 text-primary-foreground font-inter font-semibold text-sm"
                disabled={isLoading}
              >
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign In
              </Button>
            </form>
          </div>
        </motion.div>
      </div>

      {/* Mobile footer */}
      <p className="lg:hidden pb-6 text-center font-inter text-[11px] font-normal text-[#666666] dark:text-[#B8B9B6]">
        © 2026 Solvantis AI. All rights reserved.
      </p>
    </div>
  );
}
