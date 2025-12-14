import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import axios from 'axios';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Eye, EyeOff, Mail, Lock, User, AlertCircle, Shield, Search, Code, Lock as LockIcon } from 'lucide-react';
import { useToast } from '@/hooks/use-toast';
import { useAuth } from '@/contexts/AuthContext';

const loginSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  password: z.string().min(1, 'Password is required'),
});

const signupSchema = z.object({
  username: z.string()
    .min(3, 'Username must be at least 3 characters')
    .max(50, 'Username must be less than 50 characters')
    .regex(/^[a-zA-Z0-9_]+$/, 'Username can only contain letters, numbers, and underscores'),
  email: z.string().email('Please enter a valid email address'),
  password: z.string()
    .min(6, 'Password must be at least 6 characters')
    .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/, 'Password must contain at least one uppercase letter, one lowercase letter, and one number'),
  repeat_password: z.string(),
}).refine((data) => data.password === data.repeat_password, {
  message: "Passwords don't match",
  path: ["repeat_password"],
});

type LoginFormData = z.infer<typeof loginSchema>;
type SignupFormData = z.infer<typeof signupSchema>;

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [showRepeatPassword, setShowRepeatPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [showAuthModal, setShowAuthModal] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  const { toast } = useToast();
  const { login } = useAuth();

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
  });

  const signupForm = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
  });

  const onLoginSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await axios.post('http://localhost:8000/auth/login', data);
      
      login(response.data.access_token, response.data.user);
      
      toast({
        title: 'Login successful!',
        description: `Welcome back, ${response.data.user.username}!`,
      });
      
      setShowAuthModal(false);
      const from = location.state?.from?.pathname || '/';
      navigate(from, { replace: true });
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || 'Login failed. Please try again.';
      setError(errorMessage);
      toast({
        title: 'Login failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const onSignupSubmit = async (data: SignupFormData) => {
    setIsLoading(true);
    setError('');

    try {
      const response = await axios.post('http://localhost:8000/auth/signup', data);
      
      login(response.data.access_token, response.data.user);
      
      toast({
        title: 'Account created successfully!',
        description: `Welcome, ${response.data.user.username}! Your account has been created.`,
      });
      
      setShowAuthModal(false);
      navigate('/');
    } catch (err: any) {
      const errorMessage = err.response?.data?.detail || 'Registration failed. Please try again.';
      setError(errorMessage);
      toast({
        title: 'Registration failed',
        description: errorMessage,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  const toggleForm = () => {
    setIsLogin(!isLogin);
    setError('');
    loginForm.reset();
    signupForm.reset();
  };

  return (
    <div className="min-h-screen flex bg-[#1A1D2D] relative">
      {/* Right Corner Auth Buttons */}
      <div className="absolute top-6 right-6 z-50 flex gap-3">
        <Button
          onClick={() => {
            setIsLogin(true);
            setShowAuthModal(true);
            setError('');
          }}
          className="bg-[#00E5FF]/20 hover:bg-[#00E5FF]/30 text-[#00E5FF] border border-[#00E5FF]/30 hover:border-[#00E5FF]/50 transition-all duration-200"
        >
          Sign In
        </Button>
        <Button
          onClick={() => {
            setIsLogin(false);
            setShowAuthModal(true);
            setError('');
          }}
          className="bg-[#00BFFF]/20 hover:bg-[#00BFFF]/30 text-[#00BFFF] border border-[#00BFFF]/30 hover:border-[#00BFFF]/50 transition-all duration-200"
        >
          Sign Up
        </Button>
      </div>

      {/* Left Side - Cyber Forensics Animation & Branding */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center p-12 relative overflow-hidden">
                 {/* Background Pattern */}
         <div className="absolute inset-0 opacity-5">
           <div className="absolute inset-0 opacity-5"></div>
         </div>
        
        {/* Main Content */}
        <div className="relative z-10 text-center max-w-lg">
          {/* Logo */}
          <div className="mb-8">
            <div className="flex flex-col items-center">
              <img 
                src="/s.png" 
                alt="CyberScreen Logo" 
                className="w-150 h-150 mb-30"
              />

            </div>
          </div>
          
        </div>
      </div>

      {/* Right Side - Authentication Forms */}
      {showAuthModal && (
        <div className="w-full lg:w-1/2 flex items-center justify-center p-8">
          <div className="w-full max-w-md">
            {/* Close Button */}
            <div className="flex justify-end mb-4">
              <Button
                onClick={() => setShowAuthModal(false)}
                variant="ghost"
                className="text-[#C0C0C0] hover:text-[#FFFFFF] hover:bg-[#00E5FF]/10"
              >
                ✕
              </Button>
            </div>
            
            {/* Form Toggle */}
            <div className="flex mb-8 bg-[#1A1D2D] border border-[#00BFFF]/20 rounded-lg p-1">
              <button
                onClick={() => setIsLogin(true)}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all duration-200 ${
                  isLogin
                    ? 'bg-[#00E5FF] text-[#1A1D2D] shadow-lg'
                    : 'text-[#C0C0C0] hover:text-[#FFFFFF]'
                }`}
              >
                Sign In
              </button>
              <button
                onClick={() => setIsLogin(false)}
                className={`flex-1 py-2 px-4 rounded-md text-sm font-medium transition-all duration-200 ${
                  !isLogin
                    ? 'bg-[#00E5FF] text-[#1A1D2D] shadow-lg'
                    : 'text-[#C0C0C0] hover:text-[#FFFFFF]'
                }`}
              >
                Sign Up
              </button>
            </div>

          {/* Login Form */}
          {isLogin && (
                         <Card className="bg-[#1A1D2D]/80 border-[#00BFFF]/30 shadow-2xl">
               <CardHeader className="space-y-1">
                 <CardTitle className="text-2xl font-bold text-center text-[#FFFFFF]">Welcome Back</CardTitle>
                 <CardDescription className="text-center text-[#C0C0C0]">
                   Sign in to your CYBERSCREEN account
                 </CardDescription>
               </CardHeader>
              <CardContent>
                <form onSubmit={loginForm.handleSubmit(onLoginSubmit)} className="space-y-4">
                  {error && (
                    <Alert variant="destructive" className="bg-red-900/50 border-red-700">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                  
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-[#C0C0C0]">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-[#C0C0C0]" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="Enter your email"
                        className="pl-10 bg-[#1A1D2D] border-[#00BFFF]/30 text-[#FFFFFF] placeholder:text-[#C0C0C0] focus:border-[#00E5FF]"
                        {...loginForm.register('email')}
                      />
                    </div>
                    {loginForm.formState.errors.email && (
                      <p className="text-sm text-red-400">{loginForm.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-[#C0C0C0]">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-[#C0C0C0]" />
                      <Input
                        id="password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        className="pl-10 pr-10 bg-[#1A1D2D] border-[#00BFFF]/30 text-[#FFFFFF] placeholder:text-[#C0C0C0] focus:border-[#00E5FF]"
                        {...loginForm.register('password')}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-[#C0C0C0]"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    {loginForm.formState.errors.password && (
                      <p className="text-sm text-red-400">{loginForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full bg-gradient-to-r from-[#00E5FF] to-[#00BFFF] hover:from-[#00E5FF]/90 hover:to-[#00BFFF]/90 text-[#1A1D2D] font-semibold py-2 px-4 rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl" 
                    disabled={isLoading}
                  >
                    {isLoading ? 'Signing in...' : 'Sign In'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {/* Signup Form */}
          {!isLogin && (
            <Card className="bg-[#1A1D2D]/80 border-[#00BFFF]/30 shadow-2xl">
              <CardHeader className="space-y-1">
                <CardTitle className="text-2xl font-bold text-center text-[#FFFFFF]">Create Account</CardTitle>
                <CardDescription className="text-center text-[#C0C0C0]">
                  Join CYBERSCREEN for advanced security analysis
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={signupForm.handleSubmit(onSignupSubmit)} className="space-y-4">
                  {error && (
                    <Alert variant="destructive" className="bg-red-900/50 border-red-700">
                      <AlertCircle className="h-4 w-4" />
                      <AlertDescription>{error}</AlertDescription>
                    </Alert>
                  )}
                  
                  <div className="space-y-2">
                    <Label htmlFor="username" className="text-[#C0C0C0]">Username</Label>
                    <div className="relative">
                      <User className="absolute left-3 top-3 h-4 w-4 text-[#C0C0C0]" />
                      <Input
                        id="username"
                        type="text"
                        placeholder="Enter your username"
                        className="pl-10 bg-[#1A1D2D] border-[#00BFFF]/30 text-[#FFFFFF] placeholder:text-[#C0C0C0] focus:border-[#00E5FF]"
                        {...signupForm.register('username')}
                      />
                    </div>
                    {signupForm.formState.errors.username && (
                      <p className="text-sm text-red-400">{signupForm.formState.errors.username.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-email" className="text-[#C0C0C0]">Email</Label>
                    <div className="relative">
                      <Mail className="absolute left-3 top-3 h-4 w-4 text-[#C0C0C0]" />
                      <Input
                        id="signup-email"
                        type="email"
                        placeholder="Enter your email"
                        className="pl-10 bg-[#1A1D2D] border-[#00BFFF]/30 text-[#FFFFFF] placeholder:text-[#C0C0C0] focus:border-[#00E5FF]"
                        {...signupForm.register('email')}
                      />
                    </div>
                    {signupForm.formState.errors.email && (
                      <p className="text-sm text-red-400">{signupForm.formState.errors.email.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="signup-password" className="text-[#C0C0C0]">Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-[#C0C0C0]" />
                      <Input
                        id="signup-password"
                        type={showPassword ? 'text' : 'password'}
                        placeholder="Enter your password"
                        className="pl-10 pr-10 bg-[#1A1D2D] border-[#00BFFF]/30 text-[#FFFFFF] placeholder:text-[#C0C0C0] focus:border-[#00E5FF]"
                        {...signupForm.register('password')}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-[#C0C0C0]"
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    {signupForm.formState.errors.password && (
                      <p className="text-sm text-red-400">{signupForm.formState.errors.password.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="repeat-password" className="text-[#C0C0C0]">Repeat Password</Label>
                    <div className="relative">
                      <Lock className="absolute left-3 top-3 h-4 w-4 text-[#C0C0C0]" />
                      <Input
                        id="repeat-password"
                        type={showRepeatPassword ? 'text' : 'password'}
                        placeholder="Repeat your password"
                        className="pl-10 pr-10 bg-[#1A1D2D] border-[#00BFFF]/30 text-[#FFFFFF] placeholder:text-[#C0C0C0] focus:border-[#00E5FF]"
                        {...signupForm.register('repeat_password')}
                      />
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="absolute right-0 top-0 h-full px-3 py-2 hover:bg-transparent text-[#C0C0C0]"
                        onClick={() => setShowRepeatPassword(!showRepeatPassword)}
                      >
                        {showRepeatPassword ? (
                          <EyeOff className="h-4 w-4" />
                        ) : (
                          <Eye className="h-4 w-4" />
                        )}
                      </Button>
                    </div>
                    {signupForm.formState.errors.repeat_password && (
                      <p className="text-sm text-red-400">{signupForm.formState.errors.repeat_password.message}</p>
                    )}
                  </div>

                  <Button 
                    type="submit" 
                    className="w-full bg-gradient-to-r from-[#00E5FF] to-[#00BFFF] hover:from-[#00E5FF]/90 hover:to-[#00BFFF]/90 text-[#1A1D2D] font-semibold py-2 px-4 rounded-lg transition-all duration-200 shadow-lg hover:shadow-xl" 
                    disabled={isLoading}
                  >
                    {isLoading ? 'Creating account...' : 'Create Account'}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
          </div>
        </div>
      )}
    </div>
  );
};

export default Auth;
