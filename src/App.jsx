import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ScrollToTop from './components/ScrollToTop';
import ProtectedRoute from '@/components/ProtectedRoute';
import { ThemeProvider } from '@/lib/ThemeContext';
import { LangProvider } from '@/lib/LangContext';
import Layout from '@/components/Layout';
import Dashboard from '@/pages/Dashboard';
import Patients from '@/pages/Patients';
import Appointments from '@/pages/Appointments';
import Doctors from '@/pages/Doctors';
import Pharmacy from '@/pages/Pharmacy';
import Billing from '@/pages/Billing';
import Prescriptions from '@/pages/Prescriptions';
import Reports from '@/pages/Reports';
import Settings from '@/pages/Settings';
import DoctorDashboard from '@/pages/DoctorDashboard';
import AvailableDoctors from '@/pages/AvailableDoctors';
import BookAppointment from '@/pages/BookAppointment';
import MyAppointments from '@/pages/MyAppointments';
import CenterPublic from '@/pages/CenterPublic';
import CenterAdminDashboard from '@/pages/CenterAdminDashboard';
import CenterAdminRoute from '@/components/CenterAdminRoute';
import PaymentResult from '@/pages/PaymentResult';
// Add page imports here

const AuthenticatedApp = () => {
    const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin } = useAuth();

    // Show loading spinner while checking app public settings or auth
    if (isLoadingPublicSettings || isLoadingAuth) {
        return (
            <div className="fixed inset-0 flex items-center justify-center">
                <div className="w-8 h-8 border-4 border-slate-200 border-t-slate-800 rounded-full animate-spin"></div>
            </div>
        );
    }

    // Handle authentication errors
    if (authError) {
        if (authError.type === 'user_not_registered') {
            return <UserNotRegisteredError />;
        } else if (authError.type === 'auth_required') {
            // Redirect to login automatically
            navigateToLogin();
            return null;
        }
    }

    // Render the main app
    return (
        <ThemeProvider>
            <LangProvider>
                <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password" element={<ResetPassword />} />
                    <Route path="/center/:slug" element={<CenterPublic />} />
                    <Route path="/payment-result" element={<PaymentResult />} />
                    <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
                        <Route element={<Layout />}>
                            <Route path="/" element={<Dashboard />} />
                            <Route path="/patients" element={<Patients />} />
                            <Route path="/appointments" element={<Appointments />} />
                            <Route path="/doctors" element={<Doctors />} />
                            <Route path="/pharmacy" element={<Pharmacy />} />
                            <Route path="/billing" element={<Billing />} />
                            <Route path="/prescriptions" element={<Prescriptions />} />
                            <Route path="/reports" element={<Reports />} />
                            <Route path="/settings" element={<Settings />} />
                            <Route path="/doctor-dashboard" element={<DoctorDashboard />} />
                            <Route path="/available-doctors" element={<AvailableDoctors />} />
                            <Route path="/book" element={<BookAppointment />} />
                            <Route path="/my-appointments" element={<MyAppointments />} />
                            <Route path="/center-admin" element={<CenterAdminRoute><CenterAdminDashboard /></CenterAdminRoute>} />
                        </Route>
                    </Route>
                    <Route path="*" element={<PageNotFound />} />
                </Routes>
            </LangProvider>
        </ThemeProvider>
    );
};


function App() {

    return (
        <AuthProvider>
            <QueryClientProvider client={queryClientInstance}>
                <Router>
                    <ScrollToTop />
                    <AuthenticatedApp />
                </Router>
                <Toaster />
            </QueryClientProvider>
        </AuthProvider>
    )
}

export default App