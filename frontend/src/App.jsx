import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import Login from './components/Login';
import Dashboard from './components/Dashboard';
import Cotisations from './components/Cotisations';
import Depenses from './components/Depenses';
import Revenus from './components/Revenus';
import Storage from './components/Storage';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  return (
    <Router>
      <div className="min-h-screen bg-gray-50">
        <Toaster
          position="top-right"
          toastOptions={{
            duration: 4000,
            style: {
              background: '#1e293b',
              color: '#f8fafc',
              borderRadius: '12px',
              fontSize: '14px',
            },
            success: {
              duration: 3000,
              style: {
                background: '#064e3b',
                color: '#ecfdf5',
              },
            },
            error: {
              duration: 4000,
              style: {
                background: '#7f1d1d',
                color: '#fef2f2',
              },
            },
          }}
        />
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/" element={<Navigate to="/dashboard" />} />
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Dashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/cotisations"
            element={
              <ProtectedRoute>
                <Cotisations />
              </ProtectedRoute>
            }
          />
          <Route
            path="/revenus"
            element={
              <ProtectedRoute>
                <Revenus />
              </ProtectedRoute>
            }
          />
          <Route
            path="/depenses"
            element={
              <ProtectedRoute>
                <Depenses />
              </ProtectedRoute>
            }
          />
          <Route
            path="/storage"
            element={
              <ProtectedRoute>
                <Storage />
              </ProtectedRoute>
            }
          />
        </Routes>
      </div>
    </Router>
  );
}

export default App;