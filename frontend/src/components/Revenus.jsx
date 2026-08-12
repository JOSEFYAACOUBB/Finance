import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Navbar from './Navbar';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import toast from 'react-hot-toast';
import { fetchRevenus, fetchMembres, createRevenu, updateRevenu, deleteRevenu } from '../lib/api';
import {
  HiOutlineTrendingUp,
  HiOutlineCash,
  HiOutlineChartBar,
  HiOutlineUserGroup,
  HiOutlineLightningBolt,
  HiOutlineSearch,
  HiOutlineCalendar,
  HiOutlineOfficeBuilding,
  HiOutlineCreditCard,
  HiOutlineUser,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlinePlus,
  HiOutlineX
} from 'react-icons/hi';

const REVENUE_SOURCES = [
  { key: 'cotisation', label: 'Cotisation', color: 'bg-emerald-100 text-emerald-800 border-emerald-200', badgeColor: 'bg-emerald-500' },
  { key: 'don', label: 'Don', color: 'bg-blue-100 text-blue-800 border-blue-200', badgeColor: 'bg-blue-500' },
  { key: 'sponsoring', label: 'Sponsoring', color: 'bg-purple-100 text-purple-800 border-purple-200', badgeColor: 'bg-purple-500' },
  { key: 'vente', label: 'Vente', color: 'bg-amber-100 text-amber-800 border-amber-200', badgeColor: 'bg-amber-500' },
  { key: 'evenement', label: 'Événement', color: 'bg-indigo-100 text-indigo-800 border-indigo-200', badgeColor: 'bg-indigo-500' },
  { key: 'autre', label: 'Autre', color: 'bg-gray-100 text-gray-800 border-gray-200', badgeColor: 'bg-gray-500' }
];

const REVENUE_TYPES = [
  { key: 'mensuel', label: 'Mensuel' },
  { key: 'trimestriel', label: 'Trimestriel' },
  { key: 'annuel', label: 'Annuel' },
  { key: 'ponctuel', label: 'Ponctuel' }
];

const PAYMENT_MODES = [
  { key: 'especes', label: 'Espèces' },
  { key: 'carte', label: 'Carte bancaire' },
  { key: 'virement', label: 'Virement bancaire' },
  { key: 'mobile', label: 'Mobile Payment' },
  { key: 'cheque', label: 'Chèque' }
];

const Revenus = () => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : null;
  });

  const { data: revenus = [], isLoading: loadingRevenus } = useQuery({
    queryKey: ['revenus'],
    queryFn: fetchRevenus,
  });

  const { data: membres = [] } = useQuery({
    queryKey: ['membres'],
    queryFn: () => fetchMembres(),
  });

  const loading = loadingRevenus;
  const [selectedSource, setSelectedSource] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingRevenu, setEditingRevenu] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    montant: '',
    source: 'cotisation',
    type: 'ponctuel',
    provenance: '',
    mode_paiement: 'especes',
    moyen: '',
    motif: '',
    description: '',
    reference: '',
    reçu_par: '',
    reçu_par_nom: '',
    date_revenu: new Date().toISOString().split('T')[0]
  });

  const saveMutation = useMutation({
    mutationFn: (data) => editingRevenu ? updateRevenu({ id: editingRevenu.id, ...data }) : createRevenu(data),
    onSuccess: () => {
      toast.success(editingRevenu ? 'Revenu mis à jour' : 'Nouveau revenu ajouté');
      queryClient.invalidateQueries({ queryKey: ['revenus'] });
      setIsModalOpen(false);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de l\'enregistrement');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteRevenu(id),
    onSuccess: () => {
      toast.success('Revenu supprimé avec succès');
      queryClient.invalidateQueries({ queryKey: ['revenus'] });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de la suppression');
    }
  });

  const isSubmitting = saveMutation.isPending;
  const isDeleting = deleteMutation.isPending;

  const handleOpenModal = (revenu = null) => {
    if (revenu) {
      setEditingRevenu(revenu);
      setForm({
        montant: revenu.montant || '',
        source: revenu.source || 'cotisation',
        type: revenu.type || 'ponctuel',
        provenance: revenu.provenance || '',
        mode_paiement: revenu.mode_paiement || 'especes',
        moyen: revenu.moyen || '',
        motif: revenu.motif || '',
        description: revenu.description || '',
        reference: revenu.reference || '',
        reçu_par: revenu.reçu_par || '',
        reçu_par_nom: revenu.reçu_par_nom || '',
        date_revenu: revenu.date_revenu ? revenu.date_revenu.split('T')[0] : new Date().toISOString().split('T')[0]
      });
    } else {
      setEditingRevenu(null);
      setForm({
        montant: '',
        source: 'cotisation',
        type: 'ponctuel',
        provenance: '',
        mode_paiement: 'especes',
        moyen: '',
        motif: '',
        description: '',
        reference: '',
        reçu_par: '',
        reçu_par_nom: user?.username || '',
        date_revenu: new Date().toISOString().split('T')[0]
      });
    }
    setIsModalOpen(true);
  };

  const handleRecuParMemberChange = (e) => {
    const mid = e.target.value;
    if (!mid) {
      setForm(prev => ({ ...prev, reçu_par: '', reçu_par_nom: user?.username || '' }));
      return;
    }
    const member = membres.find(m => m.id === mid);
    if (member) {
      setForm(prev => ({
        ...prev,
        reçu_par: member.id,
        reçu_par_nom: `${member.prenom} ${member.nom}`
      }));
    }
  };

  const handleSaveRevenu = (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!form.montant || !form.source) {
      toast.error('Veuillez renseigner au moins le montant et la source');
      return;
    }

    saveMutation.mutate({
      ...form,
      montant: parseFloat(form.montant) || 0
    });
  };

  const handleDeleteRevenu = (id, motif) => {
    setDeleteTarget({ id, motif });
  };

  const handleConfirmDeleteRevenu = () => {
    if (!deleteTarget || isDeleting) return;
    deleteMutation.mutate(deleteTarget.id);
  };

  // Filter logic
  const filteredRevenus = revenus.filter(r => {
    const matchesSource = selectedSource === 'all' || r.source === selectedSource;
    const matchesType = selectedType === 'all' || r.type === selectedType;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = term === '' ||
      (r.motif && r.motif.toLowerCase().includes(term)) ||
      (r.provenance && r.provenance.toLowerCase().includes(term)) ||
      (r.reference && r.reference.toLowerCase().includes(term)) ||
      (r.reçu_par_nom && r.reçu_par_nom.toLowerCase().includes(term));

    return matchesSource && matchesType && matchesSearch;
  });

  const totalMontantGlobal = revenus.reduce((acc, r) => acc + (parseFloat(r.montant) || 0), 0);
  const maxRevenue = revenus.length > 0 ? Math.max(...revenus.map(r => parseFloat(r.montant) || 0)) : 0;
  const countCotisations = revenus.filter(r => r.source === 'cotisation').length;

  const getSourceBadge = (sourceKey) => {
    const srcObj = REVENUE_SOURCES.find(s => s.key === sourceKey) || REVENUE_SOURCES[5];
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${srcObj.color}`}>
        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${srcObj.badgeColor}`}></span>
        {srcObj.label}
      </span>
    );
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header Title */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
              <span className="p-2.5 bg-[#87cefa] text-[#1a3a5c] rounded-xl shadow-md">
                <HiOutlineTrendingUp className="w-6 h-6" />
              </span>
              Gestion des Revenus & Entrées
            </h1>
          </div>

          {user.role === 'admin' && (
            <button
              onClick={() => handleOpenModal()}
              className="mt-4 md:mt-0 inline-flex items-center justify-center px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-xl shadow-md hover:shadow-lg transition-all duration-200 group"
            >
              <HiOutlinePlus className="w-5 h-5 mr-2 group-hover:rotate-90 transition-transform duration-200" />
              Nouveau Revenu
            </button>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineCash className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Revenus</p>
              <h3 className="text-2xl font-bold text-gray-900">{totalMontantGlobal.toFixed(2)} <span className="text-sm font-normal text-gray-500">TND</span></h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineChartBar className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Nombre d'Entrées</p>
              <h3 className="text-2xl font-bold text-gray-900">{revenus.length}</h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineUserGroup className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Cotisations Enregistrées</p>
              <h3 className="text-2xl font-bold text-gray-900">{countCotisations}</h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineLightningBolt className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Plus Grand Revenu</p>
              <h3 className="text-2xl font-bold text-gray-900">{maxRevenue.toFixed(2)} <span className="text-sm font-normal text-gray-500">TND</span></h3>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white rounded-2xl p-4 mb-6 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 justify-between items-center">
          {/* Source Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
            <button
              onClick={() => setSelectedSource('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                selectedSource === 'all'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Toutes les sources ({revenus.length})
            </button>
            {REVENUE_SOURCES.map(source => {
              const count = revenus.filter(r => r.source === source.key).length;
              return (
                <button
                  key={source.key}
                  onClick={() => setSelectedSource(source.key)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    selectedSource === source.key
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {source.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Search Field */}
          <div className="relative w-full md:w-64">
            <input
              type="text"
              placeholder="Rechercher motif, donateur, réf..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all"
            />
            <svg className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Revenues Table */}
        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-600 mx-auto"></div>
            <p className="mt-4 text-sm text-gray-500">Chargement des revenus...</p>
          </div>
        ) : filteredRevenus.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <HiOutlineSearch className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-bold text-gray-800">Aucun revenu trouvé</h3>
            <p className="text-sm text-gray-500 mt-1">
              {searchTerm || selectedSource !== 'all' 
                ? 'Essayez de modifier vos critères de recherche.'
                : 'Commencez par ajouter un nouveau revenu.'}
            </p>
            {user.role === 'admin' && (
              <button
                onClick={() => handleOpenModal()}
                className="mt-4 inline-flex items-center px-4 py-2 bg-emerald-600 text-white rounded-xl text-sm font-semibold shadow hover:bg-emerald-700 transition-colors"
              >
                + Ajouter un revenu
              </button>
            )}
          </div>
        ) : (
          <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                  <tr>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Motif / Description</th>
                    <th className="py-3.5 px-4">Source</th>
                    <th className="py-3.5 px-4">Provenance</th>
                    <th className="py-3.5 px-4 text-right">Montant</th>
                    <th className="py-3.5 px-4">Paiement</th>
                    <th className="py-3.5 px-4">Reçu Par</th>
                    {user.role === 'admin' && <th className="py-3.5 px-4 text-center">Actions</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-gray-700">
                  {filteredRevenus.map((rev) => (
                    <tr key={rev.id} className="hover:bg-gray-50/80 transition-colors">
                      <td className="py-3.5 px-4 whitespace-nowrap text-gray-500 text-xs">
                        <span className="flex items-center gap-1"><HiOutlineCalendar className="w-3.5 h-3.5 text-gray-400" /> {rev.date_revenu ? new Date(rev.date_revenu).toLocaleDateString('fr-FR') : '-'}</span>
                      </td>

                      <td className="py-3.5 px-4">
                        <span className="font-bold text-gray-900 block">{rev.motif || 'Revenu sans motif'}</span>
                        {rev.reference && (
                          <span className="text-[11px] font-mono text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded">
                            Réf: {rev.reference}
                          </span>
                        )}
                        {rev.description && (
                          <p className="text-xs text-gray-500 mt-0.5">{rev.description}</p>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {getSourceBadge(rev.source)}
                        <span className="block text-[11px] text-gray-400 mt-0.5 capitalize">{rev.type || 'ponctuel'}</span>
                      </td>

                      <td className="py-3.5 px-4 font-medium text-gray-800">
                        {rev.provenance ? (
                          <span className="flex items-center gap-1"><HiOutlineOfficeBuilding className="w-3.5 h-3.5 text-gray-400" /> {rev.provenance}</span>
                        ) : (
                          <span className="text-gray-400 italic">Non précisé</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 text-right whitespace-nowrap font-extrabold text-emerald-600 text-base">
                        +{parseFloat(rev.montant || 0).toFixed(2)}{' '}
                        <span className="text-xs font-semibold text-gray-500">TND</span>
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className="inline-flex items-center gap-1 bg-gray-100 text-gray-700 px-2 py-0.5 rounded text-xs font-medium capitalize">
                          <HiOutlineCreditCard className="w-3.5 h-3.5" /> {rev.mode_paiement || 'Espèces'}
                        </span>
                        {rev.moyen && (
                          <span className="block text-[11px] text-gray-400 mt-0.5">{rev.moyen}</span>
                        )}
                      </td>

                      <td className="py-3.5 px-4 whitespace-nowrap">
                        {rev.reçu_par_nom ? (
                          <span className="inline-flex items-center gap-1 text-xs text-gray-700 bg-slate-100 px-2 py-0.5 rounded-full font-medium">
                            <HiOutlineUser className="w-3.5 h-3.5" /> {rev.reçu_par_nom}
                          </span>
                        ) : (
                          <span className="text-gray-400 italic">Système</span>
                        )}
                      </td>

                      {user.role === 'admin' && (
                        <td className="py-3.5 px-4 text-center whitespace-nowrap">
                          <div className="flex items-center justify-center space-x-1">
                            <button
                              onClick={() => handleOpenModal(rev)}
                              title="Modifier"
                              className="p-1.5 text-gray-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-colors"
                            >
                              <HiOutlinePencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleDeleteRevenu(rev.id, rev.motif)}
                              title="Supprimer"
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <HiOutlineTrash className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* --- MODAL CREATION / EDITION REVENU --- */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4" style={{ background: 'rgba(15,23,42,0.55)', backdropFilter: 'blur(8px)' }}>
          <div
            className="bg-white w-full rounded-3xl shadow-2xl overflow-hidden flex flex-col"
            style={{ maxWidth: 620, maxHeight: '92vh' }}
          >
            {/* ── Header banner ── */}
            <div className="relative px-7 pt-7 pb-5 flex-shrink-0" style={{ background: 'linear-gradient(135deg, #0f766e 0%, #059669 60%, #34d399 100%)' }}>
              <div className="absolute inset-0 opacity-10" style={{ backgroundImage: 'radial-gradient(circle at 80% 20%, #fff 0%, transparent 60%)' }} />
              <div className="flex items-start justify-between relative z-10">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-8 h-8 bg-white/20 rounded-xl flex items-center justify-center">
                      {editingRevenu
                        ? <HiOutlinePencil className="w-4 h-4 text-white" />
                        : <HiOutlinePlus className="w-4 h-4 text-white" />}
                    </div>
                    <span className="text-white/70 text-sm font-medium">
                      {editingRevenu ? 'Modifier un revenu' : 'Nouveau revenu'}
                    </span>
                  </div>
                  <h2 className="text-2xl font-bold text-white tracking-tight">
                    {editingRevenu ? editingRevenu.motif || 'Modifier' : 'Enregistrer un revenu'}
                  </h2>
                  {!editingRevenu && (
                    <p className="text-white/60 text-xs mt-1">Remplissez les informations du revenu ci-dessous</p>
                  )}
                </div>
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="w-8 h-8 rounded-xl bg-white/10 hover:bg-white/25 flex items-center justify-center text-white transition-colors"
                >
                  <HiOutlineX className="w-4 h-4" />
                </button>
              </div>

              {/* Amount preview pill */}
              {form.montant && (
                <div className="mt-4 inline-flex items-center gap-2 bg-white/15 border border-white/25 rounded-2xl px-4 py-2">
                  <HiOutlineCash className="w-4 h-4 text-white" />
                  <span className="text-white font-bold text-lg">{parseFloat(form.montant || 0).toFixed(2)}</span>
                  <span className="text-white/70 text-sm">TND</span>
                </div>
              )}
            </div>

            {/* ── Scrollable body ── */}
            <div className="overflow-y-auto flex-1 px-7 py-6 space-y-5">
              <form id="revenu-form" onSubmit={handleSaveRevenu}>

                {/* Section: Informations principales */}
                <div className="mb-2">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-5 h-0.5 bg-emerald-500 rounded-full" />
                    <span className="text-xs font-bold text-emerald-700 uppercase tracking-widest">Informations principales</span>
                  </div>

                  {/* Source selector cards */}
                  <div className="mb-4">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">Source *</label>
                    <div className="grid grid-cols-3 gap-2">
                      {REVENUE_SOURCES.map((s) => {
                        const active = form.source === s.key;
                        const colorMap = {
                          cotisation: { bg: active ? '#059669' : '#f0fdf4', border: active ? '#059669' : '#bbf7d0', text: active ? '#fff' : '#065f46', dot: '#059669' },
                          don:        { bg: active ? '#2563eb' : '#eff6ff', border: active ? '#2563eb' : '#bfdbfe', text: active ? '#fff' : '#1e3a8a', dot: '#2563eb' },
                          sponsoring: { bg: active ? '#7c3aed' : '#f5f3ff', border: active ? '#7c3aed' : '#ddd6fe', text: active ? '#fff' : '#4c1d95', dot: '#7c3aed' },
                          vente:      { bg: active ? '#d97706' : '#fffbeb', border: active ? '#d97706' : '#fde68a', text: active ? '#fff' : '#78350f', dot: '#d97706' },
                          evenement:  { bg: active ? '#4f46e5' : '#eef2ff', border: active ? '#4f46e5' : '#c7d2fe', text: active ? '#fff' : '#312e81', dot: '#4f46e5' },
                          autre:      { bg: active ? '#6b7280' : '#f9fafb', border: active ? '#6b7280' : '#e5e7eb', text: active ? '#fff' : '#374151', dot: '#6b7280' },
                        };
                        const c = colorMap[s.key] || colorMap.autre;
                        return (
                          <button
                            key={s.key}
                            type="button"
                            onClick={() => setForm({ ...form, source: s.key })}
                            className="flex items-center gap-2 px-3 py-2.5 rounded-xl border-2 text-xs font-semibold transition-all duration-150"
                            style={{ background: c.bg, borderColor: c.border, color: c.text }}
                          >
                            <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: c.dot }} />
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Motif */}
                  <div className="mb-4">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Motif / Titre *</label>
                    <input
                      type="text"
                      required
                      placeholder="ex: Cotisation semestrielle, Don de M. Ahmed…"
                      value={form.motif}
                      onChange={(e) => setForm({ ...form, motif: e.target.value })}
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-emerald-400 focus:outline-none transition-colors bg-gray-50 focus:bg-white"
                    />
                  </div>

                  {/* Montant + Date */}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Montant (TND) *</label>
                      <div className="relative">
                        <HiOutlineCash className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />
                        <input
                          type="number"
                          step="0.01"
                          min="0.01"
                          required
                          placeholder="0.00"
                          value={form.montant}
                          onChange={(e) => setForm({ ...form, montant: e.target.value })}
                          className="w-full pl-9 pr-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-emerald-400 focus:outline-none transition-colors bg-gray-50 focus:bg-white font-bold"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Date *</label>
                      <div className="relative">
                        <HiOutlineCalendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-emerald-500" />
                        <input
                          type="date"
                          required
                          value={form.date_revenu}
                          onChange={(e) => setForm({ ...form, date_revenu: e.target.value })}
                          className="w-full pl-9 pr-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-emerald-400 focus:outline-none transition-colors bg-gray-50 focus:bg-white"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-dashed border-gray-200 my-5" />

                {/* Section: Paiement */}
                <div className="mb-2">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-5 h-0.5 bg-blue-400 rounded-full" />
                    <span className="text-xs font-bold text-blue-600 uppercase tracking-widest">Paiement</span>
                  </div>

                  <div className="grid grid-cols-2 gap-3 mb-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Mode de paiement</label>
                      <select
                        value={form.mode_paiement}
                        onChange={(e) => setForm({ ...form, mode_paiement: e.target.value })}
                        className="w-full px-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-blue-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors"
                      >
                        {PAYMENT_MODES.map((m) => (
                          <option key={m.key} value={m.key}>{m.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Type de régularité</label>
                      <select
                        value={form.type}
                        onChange={(e) => setForm({ ...form, type: e.target.value })}
                        className="w-full px-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-blue-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors"
                      >
                        {REVENUE_TYPES.map((t) => (
                          <option key={t.key} value={t.key}>{t.label}</option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Moyen spécifique</label>
                      <input
                        type="text"
                        placeholder="Orange Money, Flouci, Wave…"
                        value={form.moyen}
                        onChange={(e) => setForm({ ...form, moyen: e.target.value })}
                        className="w-full px-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-blue-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Référence</label>
                      <input
                        type="text"
                        placeholder="N° de reçu / transaction"
                        value={form.reference}
                        onChange={(e) => setForm({ ...form, reference: e.target.value })}
                        className="w-full px-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-blue-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-dashed border-gray-200 my-5" />

                {/* Section: Parties concernées */}
                <div className="mb-2">
                  <div className="flex items-center gap-2 mb-4">
                    <div className="w-5 h-0.5 bg-violet-400 rounded-full" />
                    <span className="text-xs font-bold text-violet-600 uppercase tracking-widest">Parties concernées</span>
                  </div>

                  <div className="mb-3">
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Provenance (Origine)</label>
                    <div className="relative">
                      <HiOutlineOfficeBuilding className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-violet-400" />
                      <input
                        type="text"
                        placeholder="Nom de la personne ou organisation"
                        value={form.provenance}
                        onChange={(e) => setForm({ ...form, provenance: e.target.value })}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-violet-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Reçu par</label>
                    <div className="relative mb-2">
                      <HiOutlineUser className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-violet-400" />
                      <select
                        value={form.reçu_par}
                        onChange={handleRecuParMemberChange}
                        className="w-full pl-9 pr-3 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-violet-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors appearance-none"
                      >
                        <option value="">— Sélectionner un membre —</option>
                        {membres.map((m) => (
                          <option key={m.id} value={m.id}>{m.prenom} {m.nom}</option>
                        ))}
                      </select>
                    </div>
                    <input
                      type="text"
                      placeholder="ou saisir manuellement le nom du récepteur…"
                      value={form.reçu_par_nom}
                      onChange={(e) => setForm({ ...form, reçu_par_nom: e.target.value, reçu_par: '' })}
                      className="w-full px-4 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-violet-400 focus:outline-none bg-gray-50 focus:bg-white transition-colors"
                    />
                  </div>
                </div>

                {/* Divider */}
                <div className="border-t border-dashed border-gray-200 my-5" />

                {/* Section: Description */}
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">Description / Remarques</label>
                  <textarea
                    rows={3}
                    placeholder="Détails supplémentaires, contexte, notes internes…"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    className="w-full px-4 py-2.5 text-sm border-2 border-gray-100 rounded-xl focus:border-gray-300 focus:outline-none bg-gray-50 focus:bg-white transition-colors resize-none"
                  />
                </div>

              </form>
            </div>

            {/* ── Footer ── */}
            <div className="px-7 py-4 border-t border-gray-100 bg-gray-50/80 flex items-center justify-between gap-3 flex-shrink-0">
              <div className="text-xs text-gray-400">
                {form.montant && form.motif
                  ? <span className="text-emerald-600 font-medium">✓ Prêt à enregistrer</span>
                  : 'Montant et motif requis'}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-5 py-2.5 text-sm font-semibold text-gray-600 hover:bg-gray-200 rounded-xl transition-colors"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  form="revenu-form"
                  disabled={isSubmitting}
                  className="px-6 py-2.5 text-sm font-bold text-white rounded-xl shadow-lg transition-all hover:shadow-emerald-200 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0 flex items-center gap-2"
                  style={{ background: 'linear-gradient(135deg, #059669 0%, #0d9488 100%)' }}
                >
                  {isSubmitting && (
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                    </svg>
                  )}
                  {isSubmitting ? 'Enregistrement…' : editingRevenu ? 'Enregistrer les modifications' : 'Ajouter le revenu'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* --- CONFIRM DELETE MODAL --- */}
      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDeleteRevenu}
        title="Supprimer ce revenu"
        message="Êtes-vous sûr de vouloir supprimer cette ligne de revenu ? Les totaux financiers seront recalculés."
        itemName={deleteTarget?.motif}
        loading={isDeleting}
      />

    </div>
  );
};

export default Revenus;
