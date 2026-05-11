import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { useSelector } from "react-redux";

import Login from "../pages/Auth/Login";
import Verify from "../pages/Auth/Verify";
import Dashboard from "../pages/Dashboard/Dashboard";
import Download from "../pages/Download/Download";
import Explore from "../pages/Explore/Explore";
import Support from "../pages/Support/Support";
import Upload from "../pages/Upload/Upload";
import Profile from "../pages/Profile/Profile";
import Upgrade from "../pages/Upgrade/Upgrade";
import Checkout from "../pages/Checkout/Checkout";
import PaymentSuccess from "../pages/Checkout/PaymentSuccess";
import PaymentError from "../pages/Checkout/PaymentError";
import Share from "../pages/Explore/Share";

/**
 * FRONTEND-ONLY BYPASS
 * Ignoring auth state temporarily to allow the user to see the full UI design.
 */
function ProtectedRoute({ children }) {
  const { user, loading } = useSelector((state) => state.auth);
  
  if (loading) return (
    <div className="bg-black min-h-screen flex items-center justify-center">
      <div className="w-12 h-12 border-2 border-primary/20 border-t-primary rounded-full animate-spin"></div>
    </div>
  );

  if (!user) return <Navigate to="/" />;
  
  return children; 
}

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Login />} />
        <Route path="/verify" element={<ProtectedRoute><Verify /></ProtectedRoute>} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/download" element={<ProtectedRoute><Download /></ProtectedRoute>} />
        <Route path="/explore" element={<ProtectedRoute><Explore /></ProtectedRoute>} />
        <Route path="/upload" element={<ProtectedRoute><Upload /></ProtectedRoute>} />
        <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
        <Route path="/upgrade" element={<ProtectedRoute><Upgrade /></ProtectedRoute>} />
        <Route path="/checkout" element={<ProtectedRoute><Checkout /></ProtectedRoute>} />
        <Route path="/payment-success" element={<ProtectedRoute><PaymentSuccess /></ProtectedRoute>} />
        <Route path="/payment-error" element={<ProtectedRoute><PaymentError /></ProtectedRoute>} />
        <Route path="/support" element={<ProtectedRoute><Support /></ProtectedRoute>} />
        <Route path="/share/:id" element={<Share />} />
      </Routes>
    </BrowserRouter>
  );
}
