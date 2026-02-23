import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { useAppStore } from "@/lib/store";
import { useAuth } from "@/hooks/use-auth";
import { useEffect, Suspense, lazy } from "react";
import { useDynamicTheme } from "@/hooks/use-dynamic-theme";

import Onboarding from "@/pages/Onboarding";
import Home from "@/pages/Home";
import Accounts from "@/pages/Accounts";
import Login from "@/pages/Login";
import Safety from "@/pages/Safety";
import Chat from "@/pages/Chat";
import Forum from "@/pages/Forum";
import GovServices from "@/pages/GovServices";

const Admin = lazy(() => import("@/pages/Admin"));
const AdvocateRegister = lazy(() => import("@/pages/AdvocateRegister"));
const DeedWriterRegister = lazy(() => import("@/pages/DeedWriterRegister"));
const CompleteProfile = lazy(() => import("@/pages/CompleteProfile"));
const ConnectAdvocate = lazy(() => import("@/pages/ConnectAdvocate"));
const MyWallet = lazy(() => import("@/pages/Wallet"));
const LeaderboardPage = lazy(() => import("@/pages/LeaderboardPage"));
const News = lazy(() => import("@/pages/News"));
const NotFound = lazy(() => import("@/pages/not-found"));

import AdvocateIncomingLead from "@/components/AdvocateIncomingLead";
import { PermissionGate } from "@/components/PermissionGate";
import { useSocket } from "@/hooks/use-socket";

import { Skeleton } from "@/components/ui/skeleton";

function PageLoader() {
  return (
    <div className="min-h-screen bg-[#EDE6D3] dark:bg-[#121212] p-4 flex flex-col gap-6">
      {/* Header Skeleton */}
      <div className="flex justify-between items-center pt-2">
        <Skeleton className="h-10 w-32 rounded-lg" />
        <Skeleton className="h-10 w-10 rounded-full" />
      </div>

      {/* Greeting Skeleton */}
      <div className="space-y-3 mt-4">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-8 w-64" />
      </div>

      {/* Action Cards Skeleton */}
      <div className="grid grid-cols-2 gap-4 mt-4">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-32 w-full rounded-2xl" />
      </div>

      {/* Emergency Section Skeleton */}
      <div className="mt-2">
        <Skeleton className="h-24 w-full rounded-2xl" />
      </div>

      {/* News Section Skeleton */}
      <div className="space-y-4 mt-4">
        <div className="flex justify-between items-center">
          <Skeleton className="h-6 w-28" />
          <Skeleton className="h-4 w-16" />
        </div>
        <div className="flex gap-4 overflow-hidden">
          <Skeleton className="h-40 w-32 flex-shrink-0 rounded-xl" />
          <Skeleton className="h-40 w-32 flex-shrink-0 rounded-xl" />
          <Skeleton className="h-40 w-32 flex-shrink-0 rounded-xl" />
        </div>
      </div>
    </div>
  );
}

function ThemeInitializer() {
  const { theme } = useAppStore();
  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [theme]);
  return null;
}

function DynamicThemeLoader() {
  useDynamicTheme();
  return null;
}

function ReplitAuthSync() {
  const { user: replitUser, isLoading } = useAuth();
  const { user: storeUser, loginWithOtp } = useAppStore();

  useEffect(() => {
    if (!isLoading && replitUser && !storeUser) {
      (async () => {
        try {
          const res = await fetch(`/api/user/${replitUser.id}`);
          if (res.ok) {
            const dbUser = await res.json();
            loginWithOtp(dbUser);
            useAppStore.setState({ hasSeenOnboarding: true });
          }
        } catch {}
      })();
    }
  }, [replitUser, isLoading, storeUser, loginWithOtp]);

  return null;
}

function Router() {
  const { hasSeenOnboarding } = useAppStore();

  return (
    <Suspense fallback={<PageLoader />}>
      <Switch>
        <Route path="/">
          {hasSeenOnboarding ? <Redirect to="/home" /> : <Onboarding />}
        </Route>
        
        <Route path="/home" component={Home} />
        <Route path="/accounts" component={Accounts} />
        <Route path="/login" component={Login} />
        <Route path="/safety" component={Safety} />
        <Route path="/chat" component={Chat} />
        <Route path="/chat/:roomId" component={Chat} />
        <Route path="/forum" component={Forum} />
        <Route path="/gov-services" component={GovServices} />
        <Route path="/admin" component={Admin} />
        <Route path="/advocate-register" component={AdvocateRegister} />
        <Route path="/deed-writer-register" component={DeedWriterRegister} />
        <Route path="/complete-profile" component={CompleteProfile} />
        <Route path="/connect" component={ConnectAdvocate} />
        <Route path="/wallet" component={MyWallet} />
        <Route path="/news" component={News} />
        <Route path="/leaderboard" component={LeaderboardPage} />
        
        <Route component={NotFound} />
      </Switch>
    </Suspense>
  );
}

function PrefetchPages() {
  useEffect(() => {
    const timer = setTimeout(() => {
      import("@/pages/Admin");
      import("@/pages/AdvocateRegister");
      import("@/pages/DeedWriterRegister");
      import("@/pages/CompleteProfile");
      import("@/pages/ConnectAdvocate");
      import("@/pages/Wallet");
      import("@/pages/LeaderboardPage");
      import("@/pages/not-found");
    }, 2000);
    return () => clearTimeout(timer);
  }, []);
  return null;
}

function SocketProvider() {
  useSocket();
  return null;
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeInitializer />
      <DynamicThemeLoader />
      <ReplitAuthSync />
      <SocketProvider />
      <PrefetchPages />
      <PermissionGate>
        <Router />
      </PermissionGate>
      <AdvocateIncomingLead />
      <Toaster />
    </QueryClientProvider>
  );
}

export default App;
