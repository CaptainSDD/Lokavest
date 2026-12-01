import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode, Suspense, lazy } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { RouteErrorBoundary } from './components/RouteErrorBoundary';
import { RouteFallback } from './components/RouteFallback';
import { Onboarding } from './features/onboarding/Onboarding';
import '@fontsource-variable/geist';
import '@fontsource-variable/geist-mono';
import './styles.css?landing';
import './link-buttons.css';

// Keep the first-launch experience independent of the map and auth bundles.
const SiteLanding = lazy(() => import('./features/site/SiteLanding').then((module) => ({ default: module.SiteLanding })));
const AppRouteStyles = lazy(() =>
  import('./AppRouteStyles').then((module) => ({ default: module.AppRouteStyles })),
);
const LoginPage = lazy(() => import('./features/auth/LoginPage').then((module) => ({ default: module.LoginPage })));
const SignupPage = lazy(() => import('./features/auth/SignupPage').then((module) => ({ default: module.SignupPage })));
const ResetPasswordPage = lazy(() => import('./features/auth/AuthPage').then((module) => ({ default: module.ResetPasswordPage })));
const HomePage = lazy(() => import('./features/home/HomePage').then((module) => ({ default: module.HomePage })));
const ProfilePage = lazy(() => import('./features/account/ProfilePage').then((module) => ({ default: module.ProfilePage })));
const MembershipPage = lazy(() =>
  import('./features/membership/MembershipPage').then((module) => ({ default: module.MembershipPage })),
);
const AuthGate = lazy(() => import('./features/auth/AuthGate').then((module) => ({ default: module.AuthGate })));

const queryClient = new QueryClient({
  defaultOptions: { queries: { refetchOnWindowFocus: false } },
});

const root = document.getElementById('root');
if (root === null) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <RouteErrorBoundary>
        <Suspense fallback={<RouteFallback />}>
          <Routes>
            <Route path="/" element={<SiteLanding />} />
            <Route path="/onboarding" element={<Onboarding />} />
            <Route path="/tentang" element={<Navigate to="/" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/register" element={<SignupPage />} />
            <Route path="/lupa-sandi" element={<ResetPasswordPage />} />
            <Route path="/beranda" element={<HomePage />} />
            <Route path="/mulai" element={<HomePage entry />} />
            <Route path="/mulai/rencana" element={<HomePage publicPlan />} />
            <Route path="/mulai/rencana/:id/:step" element={<HomePage publicPlan />} />
            <Route path="/beranda/contoh" element={<HomePage />} />
            <Route path="/beranda/bandingkan" element={<HomePage />} />
            <Route path="/beranda/rencana" element={<HomePage />} />
            <Route path="/beranda/rencana/:id" element={<HomePage />} />
            <Route path="/beranda/rencana/:id/:step" element={<HomePage />} />
            <Route path="/beranda/baru" element={<HomePage />} />
            <Route path="/beranda/akun" element={<HomePage />} />
            <Route element={<AppRouteStyles />}>
              {/* Reachable at /membership but not linked from anywhere yet, by
                  request: the page exists, the navigation is the user's call. */}
              <Route path="/akun" element={<ProfilePage />} />
              <Route path="/membership" element={<MembershipPage />} />
              <Route path="/app/*" element={<AuthGate />} />
              <Route path="*" element={<AuthGate />} />
            </Route>
          </Routes>
        </Suspense>
        </RouteErrorBoundary>
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
);
