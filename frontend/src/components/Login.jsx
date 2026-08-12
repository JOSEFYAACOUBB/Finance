import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import axios from 'axios';
import {
  HiOutlineUser,
  HiOutlineLockClosed,
  HiOutlineRefresh,
} from 'react-icons/hi';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

const Login = () => {
  const navigate = useNavigate();
  const [formData, setFormData] = useState({
    username: '',
    password: '',
  });
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.username || !formData.password) {
      toast.error('Veuillez remplir tous les champs');
      return;
    }
    setLoading(true);

    try {
      const response = await axios.post(`${API_URL}/api/auth/login`, {
        username: formData.username,
        password: formData.password
      });

      localStorage.setItem('token', response.data.access_token);
      localStorage.setItem('user', JSON.stringify(response.data.user));

      toast.success('Connexion réussie !');
      navigate('/dashboard');
    } catch (error) {
      toast.error(error.response?.data?.error || 'Nom d\'utilisateur ou mot de passe incorrect');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen w-full flex flex-col lg:flex-row bg-white overflow-hidden">
      {/* Left side - Vector Illustration & Branding */}
      <div className="w-full lg:w-1/2 bg-white flex flex-col items-center justify-center p-8 sm:p-12 min-h-[40vh] lg:min-h-screen">
        <div className="w-full max-w-lg flex flex-col items-center">
          {/* Vector Illustration */}
          <svg
            viewBox="0 0 600 450"
            className="w-full h-auto max-w-md filter drop-shadow-sm"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Background elements */}
            <rect x="80" y="100" width="180" height="220" rx="12" fill="#F1F5F9" />
            <rect x="100" y="120" width="140" height="12" rx="4" fill="#CBD5E1" />
            <rect x="100" y="140" width="100" height="8" rx="4" fill="#E2E8F0" />
            <rect x="100" y="156" width="120" height="8" rx="4" fill="#E2E8F0" />
            <rect x="100" y="180" width="140" height="110" rx="8" fill="#DBEAFE" />
            
            {/* Screen 2 floating right */}
            <rect x="230" y="140" width="220" height="140" rx="10" fill="#93C5FD" stroke="#3B82F6" strokeWidth="4" />
            <rect x="250" y="165" width="180" height="20" rx="6" fill="#FFFFFF" opacity="0.9" />
            <rect x="250" y="195" width="180" height="20" rx="6" fill="#FFFFFF" opacity="0.9" />
            <rect x="250" y="225" width="180" height="30" rx="8" fill="#2563EB" />
            <circle cx="280" cy="175" r="4" fill="#94A3B8" />
            <circle cx="280" cy="205" r="4" fill="#94A3B8" />

            {/* Plant */}
            <path d="M420 330 L435 380 L465 380 L480 330 Z" fill="#334155" />
            <path d="M440 330 Q430 290 410 270 Q440 280 445 330 Z" fill="#22C55E" />
            <path d="M455 330 Q470 290 490 270 Q465 280 460 330 Z" fill="#16A34A" />
            <path d="M450 330 Q450 270 445 250 Q460 275 452 330 Z" fill="#15803D" />

            {/* Trash Bin */}
            <rect x="360" y="340" width="35" height="40" rx="4" fill="#94A3B8" />
            <path d="M363 345 L372 375 M377 345 L377 375 M387 345 L383 375" stroke="#F1F5F9" strokeWidth="2" strokeLinecap="round" />

            {/* Desk */}
            <rect x="120" y="320" width="280" height="12" rx="4" fill="#1E293B" />
            <rect x="140" y="332" width="12" height="60" fill="#334155" />
            <rect x="370" y="332" width="12" height="60" fill="#334155" />

            {/* Person sitting */}
            {/* Legs */}
            <path d="M190 310 L230 310 L265 390 L285 390" stroke="#2563EB" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M180 300 L220 300 L240 380 L255 380" stroke="#1D4ED8" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" />
            
            {/* Chair */}
            <rect x="150" y="270" width="40" height="50" rx="6" fill="#0284C7" />
            <path d="M165 320 L165 380 M145 380 L185 380" stroke="#0F172A" strokeWidth="6" strokeLinecap="round" />
            <circle cx="145" cy="385" r="5" fill="#0F172A" />
            <circle cx="185" cy="385" r="5" fill="#0F172A" />

            {/* Body */}
            <path d="M175 220 C190 220 210 240 210 290 L165 290 Z" fill="#1E293B" />
            {/* Head & Hair */}
            <circle cx="180" cy="195" r="16" fill="#78350F" />
            <path d="M170 185 Q180 175 195 185 Q185 195 170 185 Z" fill="#1E293B" />
            {/* Arms */}
            <path d="M190 235 L245 285 L280 285" stroke="#1E293B" strokeWidth="12" strokeLinecap="round" strokeLinejoin="round" />

            {/* Laptop on desk */}
            <path d="M260 300 L300 300 L310 320 L250 320 Z" fill="#64748B" />
            <rect x="265" y="275" width="38" height="25" rx="3" fill="#94A3B8" />

            {/* Clock on wall */}
            <circle cx="280" cy="65" r="14" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="3" />
            <path d="M280 57 L280 65 L286 65" stroke="#64748B" strokeWidth="2" strokeLinecap="round" />
          </svg>
        </div>
      </div>

      {/* Right side - Blue background & Centered Login Card */}
      <div className="w-full lg:w-1/2 bg-[#0066FF] flex items-center justify-center p-6 sm:p-12 relative min-h-[60vh] lg:min-h-screen">
        
        {/* Bottom-right decorative curved rings (matching screenshot) */}
        <div className="absolute bottom-0 right-0 pointer-events-none overflow-hidden w-96 h-96">
          <div className="absolute -bottom-20 -right-20 w-96 h-96 rounded-full border-2 border-white/20" />
          <div className="absolute -bottom-36 -right-36 w-[28rem] h-[28rem] rounded-full border-2 border-white/15" />
          <div className="absolute -bottom-52 -right-52 w-[34rem] h-[34rem] rounded-full border-2 border-white/10" />
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl p-8 sm:p-10 shadow-2xl w-full max-w-md relative z-10 animate-in fade-in zoom-in-95 duration-200">
          
          {/* Card Headers */}
          <div className="mb-8">
            <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight mb-2">
              Hello!
            </h1>
            <p className="text-gray-500 font-medium text-base">
              Connectez-vous pour commencer
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-5">
            
            {/* Username / Email field */}
            <div>
              <div className="relative flex items-center">
                <div className="absolute left-4 text-gray-400">
                  <HiOutlineUser className="w-5 h-5" />
                </div>
                <input
                  type="text"
                  name="username"
                  value={formData.username}
                  onChange={handleChange}
                  placeholder="Nom d'utilisateur"
                  required
                  className="w-full pl-12 pr-5 py-3.5 bg-white border border-gray-300 rounded-full text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/20 transition-all text-sm font-medium"
                />
              </div>
            </div>

            {/* Password field */}
            <div>
              <div className="relative flex items-center">
                <div className="absolute left-4 text-gray-400">
                  <HiOutlineLockClosed className="w-5 h-5" />
                </div>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="Mot de passe"
                  required
                  className="w-full pl-12 pr-5 py-3.5 bg-white border border-gray-300 rounded-full text-gray-800 placeholder-gray-400 focus:outline-none focus:border-[#0066FF] focus:ring-2 focus:ring-[#0066FF]/20 transition-all text-sm font-medium"
                />
              </div>
            </div>

            {/* Login Button */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3.5 px-6 bg-[#0066FF] hover:bg-[#0052cc] active:bg-[#0040a8] text-white font-bold text-base rounded-full shadow-lg shadow-blue-500/30 hover:shadow-blue-500/40 transition-all duration-200 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? (
                  <>
                    <HiOutlineRefresh className="w-5 h-5 animate-spin" />
                    <span>Connexion...</span>
                  </>
                ) : (
                  <span>Login</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Login;