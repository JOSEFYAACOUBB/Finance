import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQueries } from '@tanstack/react-query';
import Navbar from './Navbar';
import { generateFinancialPdf } from '../lib/generatePdf';
import {
  HiOutlineTrendingUp,
  HiOutlineTrendingDown,
  HiOutlineCash,
  HiOutlineShoppingBag,
  HiOutlineUserGroup,
  HiOutlineCube,
  HiOutlineCreditCard,
  HiOutlineSearch,
  HiOutlineBell,
  HiOutlineCalendar,
  HiOutlineX,
  HiOutlineCheckCircle,
  HiOutlineClock,
  HiOutlineArrowRight,
  HiOutlineChevronRight,
  HiOutlineUser,
  HiOutlineSparkles,
  HiOutlineDocumentReport,
} from 'react-icons/hi';
import {
  fetchRevenus,
  fetchDepenses,
  fetchMembres,
  fetchStorage,
  fetchCotisations,
} from '../lib/api';

const MONTH_NAMES = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Juin', 'Juil', 'Août', 'Sep', 'Oct', 'Nov', 'Déc'];

// Smooth Cubic Bezier Path Generator for SVG Curve Charts
function getSmoothCurvePath(points) {
  if (!points || points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  let path = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i === 0 ? i : i - 1];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[i + 2 < points.length ? i + 2 : i + 1];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;

    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    path += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return path;
}

const Dashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(() => {
    const d = localStorage.getItem('user');
    return d ? JSON.parse(d) : null;
  });
  const [hoveredMonthIndex, setHoveredMonthIndex] = useState(null);
  const [showWelcome, setShowWelcome] = useState(() => !sessionStorage.getItem('welcomeSeen'));
  const [pdfLoading, setPdfLoading] = useState(false);

  useEffect(() => {
    if (!sessionStorage.getItem('welcomeSeen')) {
      sessionStorage.setItem('welcomeSeen', '1');
      const timer = setTimeout(() => setShowWelcome(false), 10000);
      return () => clearTimeout(timer);
    }
  }, []);

  const results = useQueries({
    queries: [
      { queryKey: ['revenus'], queryFn: fetchRevenus, staleTime: 2 * 60 * 1000 },
      { queryKey: ['depenses'], queryFn: fetchDepenses, staleTime: 2 * 60 * 1000 },
      { queryKey: ['membres'], queryFn: () => fetchMembres(), staleTime: 5 * 60 * 1000 },
      { queryKey: ['storage'], queryFn: fetchStorage, staleTime: 2 * 60 * 1000 },
      { queryKey: ['cotisations'], queryFn: () => fetchCotisations(), staleTime: 2 * 60 * 1000 },
    ],
  });

  const [revQ, depQ, memQ, stoQ, cotQ] = results;
  const loading = results.some(r => r.isLoading);

  const revenus = revQ.data ?? [];
  const depenses = depQ.data ?? [];
  const membres = memQ.data ?? [];
  const storage = stoQ.data ?? [];
  const cotisations = cotQ.data ?? [];

  if (!user) return null;

  // --- CALCULATIONS ---
  const totalRevenus = revenus.reduce((acc, r) => acc + (parseFloat(r.montant) || 0), 0);
  const totalDepenses = depenses.reduce((acc, d) => acc + (parseFloat(d.montant_total) || 0), 0);
  const soldeNet = totalRevenus - totalDepenses;

  const currentYear = new Date().getFullYear();
  const membresCotisesIds = new Set(
    cotisations
      .filter(c => c.annee === currentYear || String(c.annee) === String(currentYear))
      .map(c => c.membre_id)
  );
  const membresCotises = membresCotisesIds.size;
  const totalMembers = membres.length;
  const tauxCotisation = totalMembers > 0 ? Math.round((membresCotises / totalMembers) * 100) : 0;

  const totalValeurStock = storage.reduce((acc, s) => acc + (parseFloat(s.valeur_estimee) || 0), 0);

  // Combine Recent Transactions
  const recentRevenus = revenus.map(r => ({
    id: `rev-${r.id}`,
    name: r.provenance || r.motif || r.source || 'Entrée d\'argent',
    category: r.source || 'Revenu',
    date: r.date_revenu ? r.date_revenu.split('T')[0] : '2026',
    amount: parseFloat(r.montant) || 0,
    type: 'income',
    status: 'Effectué',
  }));

  const recentDepensesList = depenses.map(d => ({
    id: `dep-${d.id}`,
    name: d.nom_evenement || d.type_evenement || 'Dépense',
    category: d.type_evenement || 'Achat',
    date: d.date_evenement ? d.date_evenement.split('T')[0] : '2026',
    amount: parseFloat(d.montant_total) || 0,
    type: 'expense',
    status: 'Validé',
  }));

  const allTransactions = [...recentRevenus, ...recentDepensesList]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .slice(0, 5);

  // --- MONTHLY CURVE DATA ---
  const monthlyData = MONTH_NAMES.map((name, index) => {
    const monthRev = revenus.filter(r => {
      if (!r.date_revenu) return false;
      const d = new Date(r.date_revenu);
      return d.getMonth() === index && d.getFullYear() === currentYear;
    }).reduce((acc, r) => acc + (parseFloat(r.montant) || 0), 0);

    const monthDep = depenses.filter(dep => {
      if (!dep.date_evenement) return false;
      const d = new Date(dep.date_evenement);
      return d.getMonth() === index && d.getFullYear() === currentYear;
    }).reduce((acc, dep) => acc + (parseFloat(dep.montant_total) || 0), 0);

    return {
      month: name,
      revenus: monthRev,
      depenses: monthDep,
      solde: monthRev - monthDep,
    };
  });

  const maxVal = Math.max(...monthlyData.map(m => Math.max(m.revenus, m.depenses, Math.abs(m.solde))), 100);

  // SVG Chart Specs
  const svgWidth = 800;
  const svgHeight = 260;
  const padX = 45;
  const padY = 35;
  const innerW = svgWidth - padX * 2;
  const innerH = svgHeight - padY * 2;

  const getX = (i) => padX + (i / (monthlyData.length - 1)) * innerW;
  const getY = (val) => svgHeight - padY - (Math.max(0, val) / maxVal) * innerH;

  const pointsRev = monthlyData.map((d, i) => ({ x: getX(i), y: getY(d.revenus), ...d }));
  const pointsDep = monthlyData.map((d, i) => ({ x: getX(i), y: getY(d.depenses), ...d }));

  const pathRevStr = getSmoothCurvePath(pointsRev);
  const pathDepStr = getSmoothCurvePath(pointsDep);

  const areaRevStr = pointsRev.length > 0
    ? `${pathRevStr} L ${getX(monthlyData.length - 1)} ${svgHeight - padY} L ${getX(0)} ${svgHeight - padY} Z`
    : '';

  const areaDepStr = pointsDep.length > 0
    ? `${pathDepStr} L ${getX(monthlyData.length - 1)} ${svgHeight - padY} L ${getX(0)} ${svgHeight - padY} Z`
    : '';

  // KPI Cards (matching top row layout from screenshot)
  const kpiCards = [
    {
      label: 'Solde Net',
      value: `${soldeNet >= 0 ? '+' : ''}${soldeNet.toFixed(2)} TND`,
      sub: 'Trésorerie globale',
      icon: soldeNet >= 0 ? <HiOutlineTrendingUp className="w-6 h-6" /> : <HiOutlineTrendingDown className="w-6 h-6" />,
      colorBg: 'bg-[#87cefa]/15 text-[#2188d4]',
      badgeBg: soldeNet >= 0 ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700',
    },
    {
      label: 'Revenus Totaux',
      value: `${totalRevenus.toFixed(2)} TND`,
      sub: `${revenus.length} entrées`,
      icon: <HiOutlineCash className="w-6 h-6" />,
      colorBg: 'bg-emerald-50 text-emerald-600',
      badgeBg: 'bg-emerald-100 text-emerald-700',
    },
    {
      label: 'Dépenses Totales',
      value: `${totalDepenses.toFixed(2)} TND`,
      sub: `${depenses.length} achats`,
      icon: <HiOutlineShoppingBag className="w-6 h-6" />,
      colorBg: 'bg-blue-50 text-blue-600',
      badgeBg: 'bg-blue-100 text-blue-700',
    },
    {
      label: 'Cotisations',
      value: `${tauxCotisation}%`,
      sub: `${membresCotises}/${totalMembers} à jour`,
      icon: <HiOutlineUserGroup className="w-6 h-6" />,
      colorBg: 'bg-indigo-50 text-indigo-600',
      badgeBg: 'bg-indigo-100 text-indigo-700',
    },
  ];

  return (
    <div className="min-h-screen bg-[#f4f7fc] text-gray-800 pb-16 font-sans">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">

        {/* ── HEADER BAR ── */}
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-extrabold text-[#1a3a5c] tracking-tight">
              Dashboard
            </h1>
            <p className="text-sm font-medium text-gray-500 mt-0.5">
              Bonjour {user.username}, ravis de vous revoir !
            </p>
          </div>

          {/* PDF Export Button */}
          <button
            onClick={async () => {
              setPdfLoading(true);
              try {
                generateFinancialPdf({
                  revenus,
                  depenses,
                  membres,
                  storage,
                  cotisations,
                  monthlyData,
                  user,
                });
              } finally {
                setTimeout(() => setPdfLoading(false), 1500);
              }
            }}
            disabled={pdfLoading || loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1a3a5c] hover:bg-[#2188d4] text-white text-xs font-bold rounded-full shadow-md hover:shadow-lg transition-all duration-200 disabled:opacity-60 disabled:cursor-not-allowed self-start"
          >
            <HiOutlineDocumentReport className="w-4 h-4" />
            {pdfLoading ? 'Génération...' : 'Rapport PDF'}
          </button>
        </div>

        {/* ── Auto-disappearing Welcome Alert Banner (10s timer) ── */}
        {showWelcome && (
          <div className="relative overflow-hidden bg-gradient-to-r from-[#1a3a5c] via-[#15589a] to-[#2188d4] rounded-2xl shadow-md p-4 mb-6 text-white flex items-center justify-between animate-in fade-in duration-300">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-white/20 flex items-center justify-center text-white">
                <HiOutlineSparkles className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold">
                  Bienvenue sur votre Espace Financier 2026
                </h3>
                <p className="text-xs text-white/80">
                  Visualisez en un coup d'œil l'ensemble de vos cotisations, dépenses et trésorerie.
                </p>
              </div>
            </div>
            <button
              onClick={() => setShowWelcome(false)}
              className="text-white/70 hover:text-white p-1.5 rounded-lg transition-colors"
            >
              <HiOutlineX className="w-5 h-5" />
            </button>
          </div>
        )}

        {/* ── MAIN 2-COLUMN GRID (Matching Screenshot Layout) ── */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">

          {/* ════ LEFT COLUMN (8 / 12) ════ */}
          <div className="lg:col-span-8 space-y-6">

            {/* ROW 1: 4 Top KPI Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {kpiCards.map((kpi, idx) => (
                <div
                  key={idx}
                  className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex flex-col justify-between hover:shadow-md hover:border-[#87cefa]/40 transition-all duration-200"
                >
                  <div className="text-xl sm:text-2xl font-extrabold text-[#1a3a5c] tracking-tight mb-3">
                    {kpi.value}
                  </div>
                  <div className="flex items-center justify-between mt-auto">
                    <span className="text-xs font-semibold text-gray-500">
                      {kpi.label}
                    </span>
                    <div className={`p-2.5 rounded-xl ${kpi.colorBg}`}>
                      {kpi.icon}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* ROW 2: Transaction History Table */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-5">
                <div>
                  <h2 className="text-lg font-bold text-[#1a3a5c]">
                    Dernières Transactions
                  </h2>
                  <p className="text-xs text-gray-400 font-medium mt-0.5">
                    Aperçu des 5 mouvements financiers récents
                  </p>
                </div>
                <button
                  onClick={() => navigate('/revenus')}
                  className="text-xs font-semibold text-[#2188d4] hover:text-[#1a3a5c] transition-colors flex items-center gap-1"
                >
                  <span>Voir tout</span>
                  <HiOutlineChevronRight className="w-4 h-4" />
                </button>
              </div>

              {loading ? (
                <div className="py-8 flex justify-center">
                  <div className="animate-spin rounded-full h-7 w-7 border-b-2 border-[#2188d4]" />
                </div>
              ) : allTransactions.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-6">Aucune transaction récente</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-[11px] font-bold text-gray-400 uppercase tracking-wider border-b border-gray-100 pb-2">
                        <th className="pb-3 pl-2">Opération</th>
                        <th className="pb-3">Catégorie</th>
                        <th className="pb-3">Date</th>
                        <th className="pb-3">Montant</th>
                        <th className="pb-3 pr-2 text-right">Statut</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-50 text-xs">
                      {allTransactions.map(tx => (
                        <tr key={tx.id} className="hover:bg-gray-50/80 transition-colors group">
                          <td className="py-3.5 pl-2 font-semibold text-gray-800 flex items-center gap-3">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center font-bold text-xs ${tx.type === 'income' ? 'bg-emerald-100 text-emerald-700' : 'bg-blue-100 text-blue-700'}`}>
                              {tx.name.charAt(0).toUpperCase()}
                            </div>
                            <span className="truncate max-w-[160px]">{tx.name}</span>
                          </td>
                          <td className="py-3.5 text-gray-500 capitalize">{tx.category}</td>
                          <td className="py-3.5 text-gray-400">{tx.date}</td>
                          <td className={`py-3.5 font-bold ${tx.type === 'income' ? 'text-emerald-600' : 'text-gray-800'}`}>
                            {tx.type === 'income' ? '+' : '-'}{tx.amount.toFixed(2)} TND
                          </td>
                          <td className="py-3.5 pr-2 text-right">
                            <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold ${tx.type === 'income' ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-blue-50 text-blue-700 border border-blue-200'}`}>
                              {tx.status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* ROW 3: Évolution Financière 2026 (ENHANCED Bezier Curve Chart) */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                <div>
                  <h2 className="text-lg font-bold text-[#1a3a5c] flex items-center gap-2">
                    <span>Évolution Financière 2026</span>
                  </h2>
                  <p className="text-xs text-gray-400 font-medium mt-0.5">
                    Courbe lissée des revenus et dépenses mensuelles
                  </p>
                </div>

                {/* Legend Pills */}
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#10B981] shadow-sm" />
                    <span className="text-gray-600">Revenus</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded-full bg-[#3B82F6] shadow-sm" />
                    <span className="text-gray-600">Dépenses</span>
                  </div>
                </div>
              </div>

              {/* Ultra-High Quality SVG Smooth Bezier Curve Chart */}
              <div className="relative w-full overflow-hidden">
                <svg
                  viewBox={`0 0 ${svgWidth} ${svgHeight}`}
                  className="w-full h-auto overflow-visible"
                >
                  <defs>
                    {/* Gradient for Revenus (Emerald/Sky) */}
                    <linearGradient id="gradRev" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                      <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                    </linearGradient>

                    {/* Gradient for Depenses (Blue) */}
                    <linearGradient id="gradDep" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.25" />
                      <stop offset="100%" stopColor="#3B82F6" stopOpacity="0.0" />
                    </linearGradient>

                    {/* Glow filter */}
                    <filter id="glowRev" x="-10%" y="-10%" width="120%" height="120%">
                      <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#10B981" floodOpacity="0.4" />
                    </filter>
                    <filter id="glowDep" x="-10%" y="-10%" width="120%" height="120%">
                      <feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#3B82F6" floodOpacity="0.3" />
                    </filter>
                  </defs>

                  {/* Horizontal Grid lines */}
                  {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
                    const y = padY + pct * innerH;
                    const valLabel = Math.round(maxVal * (1 - pct));
                    return (
                      <g key={idx}>
                        <line
                          x1={padX}
                          y1={y}
                          x2={svgWidth - padX}
                          y2={y}
                          stroke="#E2E8F0"
                          strokeDasharray="4 4"
                          strokeWidth="1"
                        />
                        <text
                          x={padX - 8}
                          y={y + 4}
                          textAnchor="end"
                          className="text-[10px] fill-gray-400 font-medium"
                        >
                          {valLabel}
                        </text>
                      </g>
                    );
                  })}

                  {/* Area Fills */}
                  {areaDepStr && <path d={areaDepStr} fill="url(#gradDep)" />}
                  {areaRevStr && <path d={areaRevStr} fill="url(#gradRev)" />}

                  {/* Smooth Bezier Stroke Lines */}
                  {pathDepStr && (
                    <path
                      d={pathDepStr}
                      fill="none"
                      stroke="#3B82F6"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      filter="url(#glowDep)"
                    />
                  )}
                  {pathRevStr && (
                    <path
                      d={pathRevStr}
                      fill="none"
                      stroke="#10B981"
                      strokeWidth="3.5"
                      strokeLinecap="round"
                      filter="url(#glowRev)"
                    />
                  )}

                  {/* Month Dots & Hover Targets */}
                  {pointsRev.map((pt, i) => {
                    const ptDep = pointsDep[i];
                    const isHovered = hoveredMonthIndex === i;

                    return (
                      <g
                        key={i}
                        onMouseEnter={() => setHoveredMonthIndex(i)}
                        onMouseLeave={() => setHoveredMonthIndex(null)}
                        className="cursor-pointer"
                      >
                        {/* Month Label X-Axis */}
                        <text
                          x={pt.x}
                          y={svgHeight - 10}
                          textAnchor="middle"
                          className={`text-[11px] font-bold transition-all ${isHovered ? 'fill-[#1a3a5c] text-xs' : 'fill-gray-400'}`}
                        >
                          {pt.month}
                        </text>

                        {/* Vertical Indicator Bar on Hover */}
                        {isHovered && (
                          <line
                            x1={pt.x}
                            y1={padY}
                            x2={pt.x}
                            y2={svgHeight - padY}
                            stroke="#87cefa"
                            strokeWidth="2"
                            strokeDasharray="3 3"
                          />
                        )}

                        {/* Revenus Dot */}
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r={isHovered ? 6 : 4}
                          fill="#FFFFFF"
                          stroke="#10B981"
                          strokeWidth={isHovered ? 3.5 : 2.5}
                          className="transition-all duration-150"
                        />

                        {/* Dépenses Dot */}
                        <circle
                          cx={ptDep.x}
                          cy={ptDep.y}
                          r={isHovered ? 6 : 4}
                          fill="#FFFFFF"
                          stroke="#3B82F6"
                          strokeWidth={isHovered ? 3.5 : 2.5}
                          className="transition-all duration-150"
                        />
                      </g>
                    );
                  })}
                </svg>

                {/* Floating Interactive Tooltip */}
                {hoveredMonthIndex !== null && (
                  <div
                    className="absolute z-20 pointer-events-none bg-[#1a3a5c] text-white px-3.5 py-2.5 rounded-xl shadow-xl border border-white/10 text-xs transform -translate-x-1/2 -translate-y-full transition-all duration-150"
                    style={{
                      left: `${(getX(hoveredMonthIndex) / svgWidth) * 100}%`,
                      top: `${(Math.min(pointsRev[hoveredMonthIndex].y, pointsDep[hoveredMonthIndex].y) / svgHeight) * 100 - 5}%`,
                    }}
                  >
                    <p className="font-bold text-center border-b border-white/20 pb-1 mb-1.5 text-[#87cefa]">
                      {monthlyData[hoveredMonthIndex].month} 2026
                    </p>
                    <div className="space-y-1">
                      <p className="flex justify-between gap-3 text-emerald-400 font-semibold">
                        <span>Revenus:</span>
                        <span>+{monthlyData[hoveredMonthIndex].revenus.toFixed(2)} TND</span>
                      </p>
                      <p className="flex justify-between gap-3 text-blue-300 font-semibold">
                        <span>Dépenses:</span>
                        <span>-{monthlyData[hoveredMonthIndex].depenses.toFixed(2)} TND</span>
                      </p>
                      <p className="flex justify-between gap-3 text-white font-bold pt-1 border-t border-white/10">
                        <span>Solde:</span>
                        <span>{monthlyData[hoveredMonthIndex].solde.toFixed(2)} TND</span>
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>

          </div>

          {/* ════ RIGHT COLUMN (4 / 12) (Matching Screenshot Right Panel) ════ */}
          <div className="lg:col-span-4 space-y-6">

            {/* TOP RIGHT: Virtual Trésorerie Card (Credit Card look from screenshot) */}
            <div className="bg-gradient-to-br from-[#1a3a5c] via-[#15589a] to-[#2188d4] rounded-3xl text-white p-6 shadow-xl relative overflow-hidden flex flex-col justify-between h-56">
              
              {/* Card Decorative circles overlay */}
              <div className="absolute top-0 right-0 pointer-events-none translate-x-8 -translate-y-8">
                <div className="w-40 h-40 rounded-full border-4 border-white/10" />
                <div className="w-60 h-60 rounded-full border-4 border-white/5 absolute -top-10 -right-10" />
              </div>

              {/* Card Header */}
              <div className="flex items-center justify-between relative z-10">
                <div className="tracking-widest font-mono text-sm opacity-80">
                  •••• •••• •••• 2026
                </div>
                <HiOutlineCreditCard className="w-8 h-8 text-white/80" />
              </div>

              {/* Card Body */}
              <div className="relative z-10 my-auto">
                <p className="text-[11px] font-medium text-[#87cefa] uppercase tracking-wider mb-1">
                  Solde Trésorerie Disponible
                </p>
                <h3 className="text-3xl font-extrabold tracking-tight">
                  {soldeNet.toFixed(2)} <span className="text-lg font-normal text-white/80">TND</span>
                </h3>
              </div>

              {/* Card Footer */}
              <div className="flex items-center justify-between text-xs relative z-10 pt-2 border-t border-white/15">
                <div>
                  <p className="text-[10px] text-white/60 uppercase">Rôle</p>
                  <p className="font-bold tracking-wider">{user.role?.toUpperCase() || 'ADMIN'}</p>
                </div>
                <div>
                  <p className="text-[10px] text-white/60 uppercase">Année</p>
                  <p className="font-bold">2026</p>
                </div>
                <div>
                  <p className="text-[10px] text-white/60 uppercase">Statut</p>
                  <p className="font-bold text-emerald-400">ACTIF</p>
                </div>
              </div>
            </div>

            {/* MIDDLE RIGHT: Cotisations à venir / Schedule Payments */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#1a3a5c]">
                    Cotisations des Membres
                  </h3>
                  <p className="text-xs text-gray-400 font-medium">
                    Suivi rapide des adhésions
                  </p>
                </div>
                <button
                  onClick={() => navigate('/cotisations')}
                  className="text-xs font-semibold text-[#2188d4] hover:text-[#1a3a5c] transition-colors"
                >
                  Gérer
                </button>
              </div>

              {loading ? (
                <div className="py-4 flex justify-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#2188d4]" />
                </div>
              ) : membres.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">Aucun membre enregistré</p>
              ) : (
                <div className="space-y-3">
                  {membres.slice(0, 4).map(m => {
                    const isPaid = membresCotisesIds.has(m.id);
                    return (
                      <div
                        key={m.id}
                        className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 border border-gray-100 hover:bg-white transition-colors"
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-xl flex items-center justify-center font-bold text-xs ${isPaid ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                            {m.prenom?.charAt(0)}{m.nom?.charAt(0)}
                          </div>
                          <div>
                            <p className="text-xs font-bold text-gray-800">
                              {m.prenom} {m.nom}
                            </p>
                            <p className="text-[10px] text-gray-400 font-medium">
                              {m.niveau_etude || 'Membre'}
                            </p>
                          </div>
                        </div>

                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${isPaid ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'}`}>
                          {isPaid ? 'Payé' : 'En attente'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* BOTTOM RIGHT: Recent Expenses / Recent Payments */}
            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-100">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-base font-bold text-[#1a3a5c]">
                    Achats & Événements
                  </h3>
                  <p className="text-xs text-gray-400 font-medium">
                    Dernières dépenses engagées
                  </p>
                </div>
                <button
                  onClick={() => navigate('/depenses')}
                  className="text-xs font-semibold text-[#2188d4] hover:text-[#1a3a5c] transition-colors"
                >
                  Voir
                </button>
              </div>

              {loading ? (
                <div className="py-4 flex justify-center">
                  <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-[#2188d4]" />
                </div>
              ) : depenses.length === 0 ? (
                <p className="text-xs text-gray-400 text-center py-4">Aucune dépense enregistrée</p>
              ) : (
                <div className="space-y-3">
                  {depenses.slice(0, 3).map(d => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 border border-gray-100 hover:bg-white transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-600 flex items-center justify-center">
                          <HiOutlineShoppingBag className="w-5 h-5" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-gray-800 truncate max-w-[120px]">
                            {d.nom_evenement}
                          </p>
                          <p className="text-[10px] text-gray-400">
                            {d.date_evenement || '2026'}
                          </p>
                        </div>
                      </div>

                      <span className="text-xs font-extrabold text-[#1a3a5c]">
                        {parseFloat(d.montant_total || 0).toFixed(2)} TND
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

          </div>

        </div>
      </div>
    </div>
  );
};

export default Dashboard;