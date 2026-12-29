import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { canAccessPath, getHomePath } from './config/specialties';
import Layout from './layouts/Layout';
import Login from './pages/Login';
import RegisterClinic from './pages/RegisterClinic';
import SuperAdminDashboard from './pages/SuperAdminDashboard';
import SuperAdminPayments from './pages/SuperAdminPayments';
import SuperAdminPricing from './pages/SuperAdminPricing';
import SuperAdminSettings from './pages/SuperAdminSettings';
import ServicePrices from './pages/ServicePrices';
import Subscription from './pages/Subscription';
import Dashboard from './pages/Dashboard';
import Patients from './pages/Patients';
import PatientForm from './pages/PatientForm';
import Visits from './pages/Visits';
import Triage from './pages/Triage';
import Consultations from './pages/Consultations';
import Appointments from './pages/Appointments';
import Laboratory from './pages/Laboratory';
import LabRequestForm from './pages/LabRequestForm';
import Radiology from './pages/Radiology';
import Pharmacy from './pages/Pharmacy';
import PharmacyPOS from './pages/PharmacyPOS';
import PharmacyPurchases from './pages/PharmacyPurchases';
import StockManagement from './pages/StockManagement';
import Prescriptions from './pages/Prescriptions';
import Billing from './pages/Billing';
import HmoNhia from './pages/HmoNhia';
import Admissions from './pages/Admissions';
import EyeClinic from './pages/EyeClinic';
import EyeOpticalAndSurgery from './pages/EyeOpticalAndSurgery';
import ENTClinic from './pages/ENTClinic';
import DentalClinic from './pages/DentalClinic';
import DentalWorkspace from './pages/DentalWorkspace';
import Physiotherapy from './pages/Physiotherapy';
import Psychiatry from './pages/Psychiatry';
import Cardiology from './pages/Cardiology';
import Radiotherapy from './pages/Radiotherapy';
import Queues from './pages/Queues';
import Reports from './pages/Reports';
import Settings from './pages/Settings';
import StaffMessaging from './pages/StaffMessaging';
import AuditLogs from './pages/AuditLogs';
import Users from './pages/Users';
import NotFound from './pages/NotFound';

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }
  return <Navigate to={user ? getHomePath(user) : '/login'} replace />;
}

function SpecialtyRoute({ path, children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center" style={{ minHeight: '60vh' }}>
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (!canAccessPath(user, path)) {
    return <Navigate to={getHomePath(user)} replace />;
  }
  return children;
}

export default function Main() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<RegisterClinic />} />
          <Route path="/" element={<Layout />}>
            <Route index element={<HomeRedirect />} />
            <Route path="dashboard" element={<SpecialtyRoute path="/dashboard"><Dashboard /></SpecialtyRoute>} />
            <Route path="subscription" element={<Subscription />} />
            <Route path="super-admin" element={<SpecialtyRoute path="/super-admin"><SuperAdminDashboard /></SpecialtyRoute>} />
            <Route path="super-admin/pricing" element={<SpecialtyRoute path="/super-admin/pricing"><SuperAdminPricing /></SpecialtyRoute>} />
            <Route path="super-admin/settings" element={<SpecialtyRoute path="/super-admin/settings"><SuperAdminSettings /></SpecialtyRoute>} />
            <Route path="super-admin/payments" element={<SpecialtyRoute path="/super-admin/payments"><SuperAdminPayments /></SpecialtyRoute>} />
            <Route path="patients" element={<Patients />} />
            <Route path="patients/create" element={<PatientForm />} />
            <Route path="patients/:id/edit" element={<PatientForm />} />
            <Route path="visits" element={<SpecialtyRoute path="/visits"><Visits /></SpecialtyRoute>} />
            <Route path="triage" element={<SpecialtyRoute path="/triage"><Triage /></SpecialtyRoute>} />
            <Route path="consultations" element={<SpecialtyRoute path="/consultations"><Consultations /></SpecialtyRoute>} />
            <Route path="appointments" element={<SpecialtyRoute path="/appointments"><Appointments /></SpecialtyRoute>} />
            <Route path="laboratory" element={<SpecialtyRoute path="/laboratory"><Laboratory /></SpecialtyRoute>} />
            <Route path="laboratory/requests/create" element={<SpecialtyRoute path="/laboratory/requests/create"><LabRequestForm /></SpecialtyRoute>} />
            <Route path="laboratory/requests/:id/edit" element={<SpecialtyRoute path="/laboratory/requests/edit"><LabRequestForm /></SpecialtyRoute>} />
            <Route path="radiology" element={<SpecialtyRoute path="/radiology"><Radiology /></SpecialtyRoute>} />
            <Route path="pharmacy" element={<SpecialtyRoute path="/pharmacy"><Pharmacy /></SpecialtyRoute>} />
            <Route path="pharmacy/pos" element={<SpecialtyRoute path="/pharmacy/pos"><PharmacyPOS /></SpecialtyRoute>} />
            <Route path="pharmacy/purchases" element={<SpecialtyRoute path="/pharmacy/purchases"><PharmacyPurchases /></SpecialtyRoute>} />
            <Route path="stock-management" element={<SpecialtyRoute path="/stock-management"><StockManagement /></SpecialtyRoute>} />
            <Route path="prescriptions" element={<SpecialtyRoute path="/prescriptions"><Prescriptions /></SpecialtyRoute>} />
            <Route path="billing" element={<SpecialtyRoute path="/billing"><Billing /></SpecialtyRoute>} />
            <Route path="hmo-nhia" element={<SpecialtyRoute path="/hmo-nhia"><HmoNhia /></SpecialtyRoute>} />
            <Route path="service-prices" element={<SpecialtyRoute path="/service-prices"><ServicePrices /></SpecialtyRoute>} />
            <Route path="admissions" element={<SpecialtyRoute path="/admissions"><Admissions /></SpecialtyRoute>} />
            <Route path="eye-clinic" element={<SpecialtyRoute path="/eye-clinic"><EyeClinic /></SpecialtyRoute>} />
            <Route path="eye-clinic/optical-surgery" element={<SpecialtyRoute path="/eye-clinic/optical-surgery"><EyeOpticalAndSurgery /></SpecialtyRoute>} />
            <Route path="ent-clinic" element={<SpecialtyRoute path="/ent-clinic"><ENTClinic /></SpecialtyRoute>} />
            <Route path="dental-clinic" element={<SpecialtyRoute path="/dental-clinic"><DentalClinic /></SpecialtyRoute>} />
            <Route path="dental-clinic/workspace" element={<SpecialtyRoute path="/dental-clinic/workspace"><DentalWorkspace /></SpecialtyRoute>} />
            <Route path="physiotherapy" element={<SpecialtyRoute path="/physiotherapy"><Physiotherapy /></SpecialtyRoute>} />
            <Route path="psychiatry" element={<SpecialtyRoute path="/psychiatry"><Psychiatry /></SpecialtyRoute>} />
            <Route path="cardiology" element={<SpecialtyRoute path="/cardiology"><Cardiology /></SpecialtyRoute>} />
            <Route path="radiotherapy" element={<SpecialtyRoute path="/radiotherapy"><Radiotherapy /></SpecialtyRoute>} />
            <Route path="queues" element={<SpecialtyRoute path="/queues"><Queues /></SpecialtyRoute>} />
            <Route path="reports" element={<SpecialtyRoute path="/reports"><Reports /></SpecialtyRoute>} />
            <Route path="messages" element={<StaffMessaging />} />
            <Route path="audit-logs" element={<SpecialtyRoute path="/audit-logs"><AuditLogs /></SpecialtyRoute>} />
            <Route path="settings" element={<SpecialtyRoute path="/settings"><Settings /></SpecialtyRoute>} />
            <Route path="users" element={<SpecialtyRoute path="/users"><Users /></SpecialtyRoute>} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </ThemeProvider>
    </AuthProvider>
  );
}
