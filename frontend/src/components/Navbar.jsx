import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  HiOutlineHome,
  HiOutlineCreditCard,
  HiOutlineTrendingUp,
  HiOutlineShoppingBag,
  HiOutlineCube,
  HiOutlineCurrencyDollar,
  HiOutlineLogout,
} from 'react-icons/hi';

const Navbar = ({ user }) => {
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    navigate('/login');
    toast.success('Déconnexion réussie');
  };

  const tabs = [
    { label: 'Dashboard',   path: '/dashboard',  icon: <HiOutlineHome className="w-5 h-5" /> },
    { label: 'Cotisations', path: '/cotisations', icon: <HiOutlineCreditCard className="w-5 h-5" /> },
    { label: 'Revenus',     path: '/revenus',     icon: <HiOutlineTrendingUp className="w-5 h-5" /> },
    { label: 'Dépenses',    path: '/depenses',    icon: <HiOutlineShoppingBag className="w-5 h-5" /> },
    { label: 'Stock',       path: '/storage',     icon: <HiOutlineCube className="w-5 h-5" /> },
  ];



  return (
    <nav className="sticky top-0 z-50"
      style={{
        background: 'rgba(255,255,255,0.85)',
        backdropFilter: 'blur(16px)',
        borderBottom: '1px solid rgba(135,206,250,0.3)',
        boxShadow: '0 2px 20px rgba(135,206,250,0.15)',
      }}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="relative flex items-center justify-between h-16">

          {/* Left spacer to balance logout button */}
          <div className="w-10 h-10 flex-shrink-0" />

          {/* Navigation Tabs — absolutely centered */}
          <div className="hidden md:flex absolute left-1/2 -translate-x-1/2 items-center space-x-1">
              {tabs.map(tab => {
                const isActive = location.pathname === tab.path;
                return (
                  <button
                    key={tab.path}
                    onClick={() => navigate(tab.path)}
                    className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-sm font-medium transition-all duration-200 ${
                      isActive
                        ? 'text-white shadow-md'
                        : 'text-[#1a3a5c] hover:bg-[#e6f2ff]'
                    }`}
                    style={isActive ? { background: 'linear-gradient(135deg, #87cefa 0%, #3aa0e8 100%)', boxShadow: '0 4px 12px rgba(135,206,250,0.4)' } : {}}
                  >
                    {tab.icon}
                    <span>{tab.label}</span>
                    {isActive && (
                      <span className="w-1.5 h-1.5 rounded-full bg-white/70 ml-1"></span>
                    )}
                  </button>
                );
              })}
          </div>

          {/* Right side: avatar circle + logout circle */}
          <div className="flex items-center space-x-3">

            {/* Avatar circle — first letter of username */}
            <div
              className="w-9 h-9 rounded-full flex items-center justify-center text-white text-sm font-bold shadow-md cursor-default select-none"
              style={{ background: 'linear-gradient(135deg, #87cefa 0%, #3aa0e8 100%)' }}
              title={user?.username}
            >
              {user?.username?.charAt(0).toUpperCase()}
            </div>

            {/* Logout — circle icon only, no text */}
            <button
              onClick={handleLogout}
              title="Déconnexion"
              className="w-9 h-9 rounded-full flex items-center justify-center transition-all duration-200 hover:scale-105 focus:outline-none"
              style={{
                background: 'rgba(254,226,226,0.8)',
                border: '1px solid rgba(252,165,165,0.6)',
                color: '#dc2626',
              }}
            >
              <HiOutlineLogout className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Mobile tabs */}
        <div className="md:hidden flex space-x-1 pb-2 overflow-x-auto">
          {tabs.map(tab => {
            const isActive = location.pathname === tab.path;
            return (
              <button
                key={tab.path}
                onClick={() => navigate(tab.path)}
                className={`flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-sm font-medium transition-all whitespace-nowrap ${
                  isActive
                    ? 'text-white shadow-sm'
                    : 'text-[#1a3a5c] hover:bg-[#e6f2ff]'
                }`}
                style={isActive ? { background: 'linear-gradient(135deg, #87cefa 0%, #3aa0e8 100%)' } : {}}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};

export default Navbar;
