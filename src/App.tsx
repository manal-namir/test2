import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import Index from "./pages/Index.tsx";
import NotFound from "./pages/NotFound.tsx";
import Auth from "./pages/Auth.tsx";
import Marketplace from "./pages/Marketplace.tsx";
import ProviderDetail from "./pages/ProviderDetail.tsx";
import Profile from "./pages/Profile.tsx";
import Notifications from "./pages/Notifications.tsx";
import Favorites from "./pages/Favorites.tsx";
import Parties from "./pages/Parties.tsx";
import EventDetail from "./pages/EventDetail.tsx";
import MyTickets from "./pages/MyTickets.tsx";
import ProviderDashboard from "./pages/ProviderDashboard.tsx";
import TicketingDashboard from "./pages/TicketingDashboard.tsx";
import Checkout from "./pages/Checkout.tsx";
import EventCreate from "./pages/EventCreate.tsx";
import EventWizard from "./pages/EventWizard.tsx";
import ResetPassword from "./pages/ResetPassword.tsx";
import VerifyEmail from "./pages/VerifyEmail.tsx";
import InstallApp from "./pages/InstallApp.tsx";
import Messages from "./pages/Messages.tsx";
import Settings from "./pages/Settings.tsx";
import AdminLayout from "./pages/admin/AdminLayout.tsx";
import AdminDashboard from "./pages/admin/AdminDashboard.tsx";
import AdminUsers from "./pages/admin/AdminUsers.tsx";
import AdminEvents from "./pages/admin/AdminEvents.tsx";
import AdminProviders from "./pages/admin/AdminProviders.tsx";
import AdminPayments from "./pages/admin/AdminPayments.tsx";
import AdminModeration from "./pages/admin/AdminModeration.tsx";
import AdminAuditLog from "./pages/admin/AdminAuditLog.tsx";
import AdminAds from "./pages/admin/AdminAds.tsx";
import AdminTickets from "./pages/admin/AdminTickets.tsx";

import { SplashScreen } from "./components/SplashScreen";
import { PWAUpdateBanner } from "./components/PWAUpdateBanner";
import { AuthProvider } from "./hooks/useAuth";
import { ThemeProvider } from "./components/ThemeProvider";
import ScrollToTop from "./components/ScrollToTop";
import ChooseRole from "./pages/ChooseRole.tsx";
import { RoleGuard } from "./components/RoleGuard";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <ThemeProvider attribute="class" defaultTheme="light" enableSystem>
    <TooltipProvider>
      <SplashScreen />
      <Toaster />
      <Sonner />
      
      <BrowserRouter>
        <ScrollToTop />
        <AuthProvider>
          <RoleGuard />
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/choisir-role" element={<ChooseRole />} />
            <Route path="/marketplace" element={<Marketplace />} />
            <Route path="/marketplace/:id" element={<ProviderDetail />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/provider-dashboard" element={<ProviderDashboard />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/favoris" element={<Favorites />} />
            <Route path="/soirees" element={<Parties />} />
            <Route path="/soirees/:id" element={<EventDetail />} />
            <Route path="/soirees/nouveau" element={<EventCreate />} />
            <Route path="/soirees/wizard" element={<EventWizard />} />
            <Route path="/soirees/wizard/:id" element={<EventWizard />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/verifier-email" element={<VerifyEmail />} />
            <Route path="/billets" element={<MyTickets />} />
            <Route path="/billetterie" element={<TicketingDashboard />} />
            <Route path="/paiement/:ticketId" element={<Checkout />} />
            <Route path="/installer" element={<InstallApp />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/parametres" element={<Settings />} />
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<AdminDashboard />} />
              <Route path="users" element={<AdminUsers />} />
              <Route path="events" element={<AdminEvents />} />
              <Route path="providers" element={<AdminProviders />} />
              <Route path="moderation" element={<AdminModeration />} />
              <Route path="payments" element={<AdminPayments />} />
              <Route path="audit" element={<AdminAuditLog />} />
              <Route path="ads" element={<AdminAds />} />
              <Route path="tickets" element={<AdminTickets />} />
            </Route>
            {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          
        </AuthProvider>
      </BrowserRouter>
    </TooltipProvider>
    </ThemeProvider>
  </QueryClientProvider>
);

export default App;
