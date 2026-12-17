import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { useAuth } from '../context/AuthContext.tsx';
import { PublicLayout } from '../layouts/PublicLayout.tsx';
import { apiRequest } from '../services/api.ts';

type AuthMode = 'login' | 'register' | 'forgot' | 'reset' | 'verify';

export const AuthPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialMode = (searchParams.get('mode') as AuthMode) || 'login';
  const initialRole = searchParams.get('role') === 'student' ? 'student' : 'donor';

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [role, setRole] = useState<'student' | 'donor'>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [institutionName, setInstitutionName] = useState('');
  const [course, setCourse] = useState('');
  const [department, setDepartment] = useState('');
  const [academicYear, setAcademicYear] = useState('3rd Year');
  const [studentIdNumber, setStudentIdNumber] = useState('');
  const [city, setCity] = useState('');
  const [donorType, setDonorType] = useState<'individual' | 'alumni' | 'organization'>('individual');
  const [almaMater, setAlmaMater] = useState('');

  const [tokenInput, setTokenInput] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const { loginWithEmail, registerWithEmail, loginWithGoogle } = useAuth();
  const navigate = useNavigate();

  const redirectByRole = (userRole: string) => {
    if (userRole === 'admin') navigate('/admin');
    else if (userRole === 'student') navigate('/student');
    else navigate('/donor');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      const p = await loginWithEmail(email, password);
      redirectByRole(p.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setStatusMsg('');
    setSubmitting(true);
    try {
      const res = await registerWithEmail({
        fullName,
        email,
        password,
        role,
        institutionName,
        course,
        department,
        academicYear,
        studentIdNumber,
        city,
        donorType,
        almaMater,
      });
      if (res.verificationToken) {
        setTokenInput(res.verificationToken);
        setStatusMsg(
          `Account created! Email verification token generated for preview: ${res.verificationToken}`,
        );
      }
      redirectByRole(res.profile.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSubmitting(true);
    try {
      const p = await loginWithGoogle(role);
      redirectByRole(p.role);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Google sign-in was cancelled or failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string; previewResetToken?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email }),
        },
      );
      if (res.previewResetToken) {
        setTokenInput(res.previewResetToken);
        setStatusMsg(`${res.message} Token: ${res.previewResetToken}`);
        setMode('reset');
      } else {
        setStatusMsg(res.message);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Request failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ token: tokenInput, newPassword }),
      });
      setStatusMsg(res.message);
      setMode('login');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Reset failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSubmitting(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/verify-email', {
        method: 'POST',
        body: JSON.stringify({ token: tokenInput }),
      });
      setStatusMsg(res.message);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Verification failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PublicLayout>
      <div className="max-w-xl mx-auto px-4 py-14">
        <div className="bg-white border border-[#DED5C5] rounded-xl p-7 sm:p-10 space-y-6">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#183D32]">CampusCause Account Access</p>
            <h1 className="font-editorial text-3xl font-bold text-[#292D29]">
              {mode === 'login' && 'Sign In to CampusCause'}
              {mode === 'register' && 'Create Your Account'}
              {mode === 'forgot' && 'Recover Your Password'}
              {mode === 'reset' && 'Set a New Password'}
              {mode === 'verify' && 'Verify Email Address'}
            </h1>
          </div>

          {/* Mode Tabs */}
          {(mode === 'login' || mode === 'register') && (
            <div className="flex gap-1 p-1 bg-[#F5F1E8] rounded-lg border border-[#DED5C5]">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'login' ? 'bg-white text-[#183D32] shadow-sm' : 'text-[#292D29]/70'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setErrorMsg('');
                }}
                className={`flex-1 py-2 text-sm font-medium rounded-md transition-colors cursor-pointer ${
                  mode === 'register' ? 'bg-white text-[#183D32] shadow-sm' : 'text-[#292D29]/70'
                }`}
              >
                Create Account
              </button>
            </div>
          )}

          {errorMsg && (
            <div className="p-3.5 bg-[#D77B4A]/10 border border-[#D77B4A]/40 rounded-lg text-sm text-[#292D29] flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-[#D77B4A] shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          {statusMsg && (
            <div className="p-3.5 bg-[#183D32]/10 border border-[#183D32]/30 rounded-lg text-sm text-[#183D32] flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span className="break-all">{statusMsg}</span>
            </div>
          )}

          {/* Role Selector for Registration & Google Sign-In */}
          {(mode === 'login' || mode === 'register') && (
            <div className="space-y-3">
              <div>
                <div className="text-xs font-medium text-[#292D29]/70 mb-1.5">
                  {mode === 'register' ? 'I am joining as a:' : 'New Google Sign-In account role:'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('student')}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      role === 'student'
                        ? 'bg-[#183D32] text-white border-[#183D32]'
                        : 'bg-[#F5F1E8] text-[#292D29] border-[#DED5C5]'
                    }`}
                  >
                    Student Fundraising
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('donor')}
                    className={`py-2 px-3 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                      role === 'donor'
                        ? 'bg-[#183D32] text-white border-[#183D32]'
                        : 'bg-[#F5F1E8] text-[#292D29] border-[#DED5C5]'
                    }`}
                  >
                    Donor / Alumni
                  </button>
                </div>
              </div>

              <button
                type="button"
                disabled={submitting}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 bg-white hover:bg-[#F5F1E8] border border-[#DED5C5] rounded-lg text-sm font-medium text-[#292D29] flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <span className="font-bold text-[#183D32]">G</span>
                <span>Continue with Google</span>
              </button>

              <div className="relative py-2">
                <div className="border-t border-[#DED5C5]" />
                <span className="absolute left-1/2 -translate-x-1/2 -top-0.5 bg-white px-3 text-xs text-[#292D29]/55">
                  or with email
                </span>
              </div>
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg focus:outline-none focus:border-[#183D32]"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#183D32] hover:bg-[#112C24] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Signing In...' : 'Sign In'}
              </button>
              <div className="flex justify-between text-xs text-[#183D32]">
                <button
                  type="button"
                  onClick={() => setMode('forgot')}
                  className="hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
                <button
                  type="button"
                  onClick={() => setMode('verify')}
                  className="hover:underline cursor-pointer"
                >
                  Verify email token
                </button>
              </div>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                    Email Address
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#292D29]/75 mb-1">
                  Password (min 8 characters)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                />
              </div>

              {role === 'student' ? (
                <div className="space-y-3 pt-2 border-t border-[#DED5C5]/70">
                  <div className="text-xs font-semibold text-[#183D32]">
                    Academic Verification Details
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      placeholder="College / University"
                      value={institutionName}
                      onChange={(e) => setInstitutionName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Course (e.g. B.Tech ECE)"
                      value={course}
                      onChange={(e) => setCourse(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Department"
                      value={department}
                      onChange={(e) => setDepartment(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                    <input
                      type="text"
                      required
                      placeholder="Student ID Number"
                      value={studentIdNumber}
                      onChange={(e) => setStudentIdNumber(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="Academic Year (e.g. 3rd Year)"
                      value={academicYear}
                      onChange={(e) => setAcademicYear(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                    <input
                      type="text"
                      placeholder="City"
                      value={city}
                      onChange={(e) => setCity(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                  </div>
                </div>
              ) : (
                <div className="space-y-3 pt-2 border-t border-[#DED5C5]/70">
                  <div className="text-xs font-semibold text-[#183D32]">Supporter Profile</div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <select
                      value={donorType}
                      onChange={(e) =>
                        setDonorType(e.target.value as 'individual' | 'alumni' | 'organization')
                      }
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg bg-white"
                    >
                      <option value="individual">Individual Supporter</option>
                      <option value="alumni">University Alumni</option>
                      <option value="organization">Organization / Foundation</option>
                    </select>
                    <input
                      type="text"
                      placeholder="Alma Mater / Organization (Optional)"
                      value={almaMater}
                      onChange={(e) => setAlmaMater(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm border border-[#DED5C5] rounded-lg"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#183D32] hover:bg-[#112C24] text-white text-sm font-semibold rounded-lg transition-colors cursor-pointer"
              >
                {submitting ? 'Creating Account...' : 'Create Account'}
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="space-y-4">
              <input
                type="email"
                required
                placeholder="Enter your account email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Generate Reset Token
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-xs text-[#183D32] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}

          {mode === 'reset' && (
            <form onSubmit={handleResetPassword} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Reset token"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg font-mono"
              />
              <input
                type="password"
                required
                minLength={8}
                placeholder="New password (min 8 characters)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Update Password
              </button>
            </form>
          )}

          {mode === 'verify' && (
            <form onSubmit={handleVerifyEmail} className="space-y-4">
              <input
                type="text"
                required
                placeholder="Enter verification token"
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm border border-[#DED5C5] rounded-lg font-mono"
              />
              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 bg-[#183D32] text-white text-sm font-semibold rounded-lg cursor-pointer"
              >
                Verify Email
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-xs text-[#183D32] hover:underline cursor-pointer"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    </PublicLayout>
  );
};
