import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Navbar from './Navbar';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import toast from 'react-hot-toast';
import {
  fetchDepenses,
  fetchMembres,
  createDepense,
  updateDepense,
  deleteDepense,
  createItem,
  updateItem,
  deleteItem
} from '../lib/api';
import {
  HiOutlineShoppingBag,
  HiOutlineCash,
  HiOutlineCalendar,
  HiOutlineShoppingCart,
  HiOutlineLightningBolt,
  HiOutlineSearch,
  HiOutlineCube,
  HiOutlineClipboardList,
  HiOutlineUser,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlinePlus,
  HiOutlineX,
  HiOutlineChevronDown
} from 'react-icons/hi';

const EVENT_TYPES = [
  { key: 'reunion', label: 'Réunion', color: 'bg-emerald-100 text-emerald-800 border-emerald-200', badgeColor: 'bg-emerald-500' },
  { key: 'formation', label: 'Formation', color: 'bg-blue-100 text-blue-800 border-blue-200', badgeColor: 'bg-blue-500' },
  { key: 'soiree', label: 'Soirée', color: 'bg-purple-100 text-purple-800 border-purple-200', badgeColor: 'bg-purple-500' },
  { key: 'voyage', label: 'Voyage', color: 'bg-amber-100 text-amber-800 border-amber-200', badgeColor: 'bg-amber-500' },
  { key: 'autre', label: 'Autre', color: 'bg-gray-100 text-gray-800 border-gray-200', badgeColor: 'bg-gray-500' }
];

const Depenses = () => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : null;
  });

  const { data: depenses = [], isLoading: loadingDepenses } = useQuery({
    queryKey: ['depenses'],
    queryFn: fetchDepenses,
  });

  const { data: membres = [] } = useQuery({
    queryKey: ['membres'],
    queryFn: () => fetchMembres(),
  });

  const loading = loadingDepenses;
  const [selectedType, setSelectedType] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [expandedDepenseId, setExpandedDepenseId] = useState(null);

  // Modal states for Expense Event
  const [isExpenseModalOpen, setIsExpenseModalOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [expenseForm, setExpenseForm] = useState({
    nom_evenement: '',
    type_evenement: 'reunion',
    date_evenement: new Date().toISOString().split('T')[0],
    description: ''
  });

  // Modal states for Item
  const [isItemModalOpen, setIsItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [targetDepenseId, setTargetDepenseId] = useState(null);
  const [itemForm, setItemForm] = useState({
    nom_item: '',
    quantite: 1,
    prix_unitaire: '',
    acheteur_id: '',
    acheteur_nom: '',
    date_achat: new Date().toISOString().split('T')[0],
    description: ''
  });

  // Delete Modal states
  const [deleteTarget, setDeleteTarget] = useState(null);

  // --- MUTATIONS ---
  const saveExpenseMutation = useMutation({
    mutationFn: (data) => editingExpense ? updateDepense({ id: editingExpense.id, ...data }) : createDepense(data),
    onSuccess: () => {
      toast.success(editingExpense ? 'Dépense mise à jour' : 'Dépense ajoutée avec succès');
      queryClient.invalidateQueries({ queryKey: ['depenses'] });
      setIsExpenseModalOpen(false);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de l\'enregistrement');
    }
  });

  const saveItemMutation = useMutation({
    mutationFn: (data) => editingItem ? updateItem({ id: editingItem.id, ...data }) : createItem({ depenseId: targetDepenseId, ...data }),
    onSuccess: () => {
      toast.success(editingItem ? 'Article mis à jour' : 'Article ajouté à la dépense');
      queryClient.invalidateQueries({ queryKey: ['depenses'] });
      setIsItemModalOpen(false);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de l\'enregistrement article');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: ({ type, id }) => type === 'expense' ? deleteDepense(id) : deleteItem(id),
    onSuccess: (_, variables) => {
      toast.success(variables.type === 'expense' ? 'Événement supprimé avec succès' : 'Article supprimé avec succès');
      queryClient.invalidateQueries({ queryKey: ['depenses'] });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de la suppression');
    }
  });

  const isSubmittingExpense = saveExpenseMutation.isPending;
  const isSubmittingItem = saveItemMutation.isPending;
  const isDeleting = deleteMutation.isPending;

  // --- EXPENSE CRUD ---
  const handleOpenExpenseModal = (expense = null) => {
    if (expense) {
      setEditingExpense(expense);
      setExpenseForm({
        nom_evenement: expense.nom_evenement || '',
        type_evenement: expense.type_evenement || 'reunion',
        date_evenement: expense.date_evenement || new Date().toISOString().split('T')[0],
        description: expense.description || ''
      });
    } else {
      setEditingExpense(null);
      setExpenseForm({
        nom_evenement: '',
        type_evenement: 'reunion',
        date_evenement: new Date().toISOString().split('T')[0],
        description: ''
      });
    }
    setIsExpenseModalOpen(true);
  };

  const handleSaveExpense = (e) => {
    e.preventDefault();
    if (isSubmittingExpense) return;
    if (!expenseForm.nom_evenement || !expenseForm.date_evenement) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    saveExpenseMutation.mutate(expenseForm);
  };

  const handleDeleteExpense = (depenseId, nom) => {
    setDeleteTarget({ type: 'expense', id: depenseId, name: nom });
  };

  // --- ITEM CRUD ---
  const handleOpenItemModal = (depenseId, item = null, defaultDate = '') => {
    setTargetDepenseId(depenseId);
    if (item) {
      setEditingItem(item);
      setItemForm({
        nom_item: item.nom_item || '',
        quantite: item.quantite || 1,
        prix_unitaire: item.prix_unitaire || '',
        acheteur_id: item.acheteur_id || '',
        acheteur_nom: item.acheteur_nom || '',
        date_achat: item.date_achat || new Date().toISOString().split('T')[0],
        description: item.description || ''
      });
    } else {
      setEditingItem(null);
      setItemForm({
        nom_item: '',
        quantite: 1,
        prix_unitaire: '',
        acheteur_id: '',
        acheteur_nom: '',
        date_achat: defaultDate || new Date().toISOString().split('T')[0],
        description: ''
      });
    }
    setIsItemModalOpen(true);
  };

  const handleAcheteurChange = (e) => {
    const selectedId = e.target.value;
    if (!selectedId) {
      setItemForm(prev => ({ ...prev, acheteur_id: '', acheteur_nom: '' }));
      return;
    }

    const member = membres.find(m => m.id === selectedId);
    if (member) {
      setItemForm(prev => ({
        ...prev,
        acheteur_id: member.id,
        acheteur_nom: `${member.prenom} ${member.nom}`
      }));
    }
  };

  const handleSaveItem = (e) => {
    e.preventDefault();
    if (isSubmittingItem) return;
    if (!itemForm.nom_item || !itemForm.prix_unitaire || !itemForm.date_achat) {
      toast.error('Veuillez remplir tous les champs obligatoires de l\'article');
      return;
    }

    saveItemMutation.mutate({
      ...itemForm,
      quantite: parseInt(itemForm.quantite) || 1,
      prix_unitaire: parseFloat(itemForm.prix_unitaire) || 0
    });
  };

  const handleDeleteItem = (itemId, itemNom) => {
    setDeleteTarget({ type: 'item', id: itemId, name: itemNom || 'cet article' });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget || isDeleting) return;
    deleteMutation.mutate({ type: deleteTarget.type, id: deleteTarget.id });
  };

  // --- CALCULATED STATS & FILTERS ---
  const filteredDepenses = depenses.filter(d => {
    const matchesType = selectedType === 'all' || d.type_evenement === selectedType;
    const matchesSearch = searchTerm.trim() === '' || 
      d.nom_evenement.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (d.description && d.description.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (d.items && d.items.some(i => i.nom_item.toLowerCase().includes(searchTerm.toLowerCase())));
    return matchesType && matchesSearch;
  });

  const totalMontantGlobal = depenses.reduce((acc, d) => acc + (parseFloat(d.montant_total) || 0), 0);
  const totalItemsGlobal = depenses.reduce((acc, d) => acc + (d.items ? d.items.length : 0), 0);
  const maxExpense = depenses.length > 0 
    ? Math.max(...depenses.map(d => parseFloat(d.montant_total) || 0))
    : 0;

  const getTypeBadge = (typeKey) => {
    const typeObj = EVENT_TYPES.find(t => t.key === typeKey) || EVENT_TYPES[4];
    return (
      <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${typeObj.color}`}>
        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${typeObj.badgeColor}`}></span>
        {typeObj.label}
      </span>
    );
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-gray-50 pb-12">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        
        {/* Header Title Section */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between mb-8">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 flex items-center gap-3">
              <span className="p-2.5 bg-[#87cefa] text-[#1a3a5c] rounded-xl shadow-md">
                <HiOutlineShoppingBag className="w-6 h-6" />
              </span>
              Gestion des Dépenses & Achats
            </h1>
          </div>

          {user.role === 'admin' && (
            <button
              onClick={() => handleOpenExpenseModal()}
              className="mt-4 md:mt-0 inline-flex items-center justify-center px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold rounded-xl shadow-md hover:shadow-lg transition-all duration-200 group"
            >
              <HiOutlinePlus className="w-5 h-5 mr-2 group-hover:rotate-90 transition-transform duration-200" />
              Nouvelle Dépense
            </button>
          )}
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 mb-8">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineCash className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Total Dépenses</p>
              <h3 className="text-2xl font-bold text-gray-900">{totalMontantGlobal.toFixed(2)} <span className="text-sm font-normal text-gray-500">TND</span></h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineCalendar className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Événements</p>
              <h3 className="text-2xl font-bold text-gray-900">{depenses.length}</h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineShoppingCart className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Articles Achetés</p>
              <h3 className="text-2xl font-bold text-gray-900">{totalItemsGlobal}</h3>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-gray-100 flex items-center space-x-4">
            <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center text-xl font-bold">
              <HiOutlineLightningBolt className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Plus Haute Dépense</p>
              <h3 className="text-2xl font-bold text-gray-900">{maxExpense.toFixed(2)} <span className="text-sm font-normal text-gray-500">TND</span></h3>
            </div>
          </div>
        </div>

        {/* Filter and Search Bar */}
        <div className="bg-white rounded-2xl p-4 mb-6 shadow-sm border border-gray-100 flex flex-col md:flex-row gap-4 justify-between items-center">
          {/* Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full md:w-auto pb-2 md:pb-0 scrollbar-none">
            <button
              onClick={() => setSelectedType('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                selectedType === 'all'
                  ? 'bg-gray-900 text-white shadow-sm'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              Tous ({depenses.length})
            </button>
            {EVENT_TYPES.map(type => {
              const count = depenses.filter(d => d.type_evenement === type.key).length;
              return (
                <button
                  key={type.key}
                  onClick={() => setSelectedType(type.key)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap ${
                    selectedType === type.key
                      ? 'bg-indigo-600 text-white shadow-sm'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {type.label} ({count})
                </button>
              );
            })}
          </div>

          {/* Search Field */}
          <div className="relative w-full md:w-64">
            <input
              type="text"
              placeholder="Rechercher événement/article..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 focus:bg-white transition-all"
            />
            <svg className="w-4 h-4 text-gray-400 absolute left-3 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>
        </div>

        {/* Expenses List */}
        {loading ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600 mx-auto"></div>
            <p className="mt-4 text-sm text-gray-500">Chargement des dépenses...</p>
          </div>
        ) : filteredDepenses.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center shadow-sm border border-gray-100">
            <div className="w-16 h-16 bg-gray-100 text-gray-400 rounded-full flex items-center justify-center mx-auto mb-4">
              <HiOutlineSearch className="w-8 h-8 text-gray-400" />
            </div>
            <h3 className="text-lg font-bold text-gray-800">Aucune dépense trouvée</h3>
            <p className="text-sm text-gray-500 mt-1">
              {searchTerm || selectedType !== 'all' 
                ? 'Essayez de modifier vos filtres ou termes de recherche.'
                : 'Commencez par ajouter un nouvel événement de dépense.'}
            </p>
            {user.role === 'admin' && (
              <button
                onClick={() => handleOpenExpenseModal()}
                className="mt-4 inline-flex items-center px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm font-semibold shadow hover:bg-indigo-700 transition-colors"
              >
                + Ajouter une dépense
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {filteredDepenses.map((depense) => {
              const isExpanded = expandedDepenseId === depense.id;
              const itemsCount = depense.items ? depense.items.length : 0;

              return (
                <div
                  key={depense.id}
                  className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden transition-all duration-200 hover:shadow-md"
                >
                  {/* Expense Main Row */}
                  <div className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start space-x-4">
                      <div className="p-3 bg-indigo-50 text-indigo-600 rounded-xl hidden sm:block">
                        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
                        </svg>
                      </div>
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="text-lg font-bold text-gray-900">{depense.nom_evenement}</h3>
                          {getTypeBadge(depense.type_evenement)}
                        </div>
                        <p className="text-xs text-gray-400 mt-1 flex items-center gap-2">
                          <span className="flex items-center gap-1"><HiOutlineCalendar className="w-3.5 h-3.5 text-gray-400" /> {new Date(depense.date_evenement).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
                          <span>•</span>
                          <span className="flex items-center gap-1"><HiOutlineCube className="w-3.5 h-3.5 text-gray-400" /> {itemsCount} article{itemsCount > 1 ? 's' : ''}</span>
                        </p>
                        {depense.description && (
                          <p className="text-sm text-gray-600 mt-2 bg-gray-50 p-2 rounded-lg border border-gray-100">
                            {depense.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between md:justify-end gap-4 border-t md:border-t-0 pt-3 md:pt-0">
                      <div className="text-left md:text-right">
                        <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider block">Montant Total</span>
                        <span className="text-xl font-extrabold text-gray-900">
                          {parseFloat(depense.montant_total || 0).toFixed(2)}{' '}
                          <span className="text-xs font-medium text-gray-500">TND</span>
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {user.role === 'admin' && (
                          <>
                            <button
                              onClick={() => handleOpenItemModal(depense.id, null, depense.date_evenement)}
                              title="Ajouter un article"
                              className="px-3 py-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                            >
                              <HiOutlinePlus className="w-3.5 h-3.5" />
                              <span>Article</span>
                            </button>

                            <button
                              onClick={() => handleOpenExpenseModal(depense)}
                              title="Modifier la dépense"
                              className="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-colors"
                            >
                              <HiOutlinePencil className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => handleDeleteExpense(depense.id, depense.nom_evenement)}
                              title="Supprimer la dépense"
                              className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                            >
                              <HiOutlineTrash className="w-4 h-4" />
                            </button>
                          </>
                        )}

                        <button
                          onClick={() => setExpandedDepenseId(isExpanded ? null : depense.id)}
                          className="px-3 py-1.5 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1"
                        >
                          <span>{isExpanded ? 'Masquer' : 'Articles'}</span>
                          <HiOutlineChevronDown className={`w-4 h-4 transition-transform duration-200 ${isExpanded ? 'rotate-180' : ''}`} />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Expanded Items Table */}
                  {isExpanded && (
                    <div className="bg-slate-50 border-t border-gray-100 p-4 sm:p-6">
                      <div className="flex items-center justify-between mb-3">
                        <h4 className="text-sm font-bold text-gray-800 flex items-center gap-2">
                          <HiOutlineClipboardList className="w-4 h-4 text-indigo-600" />
                          <span>Articles Achetés pour cet événement</span>
                        </h4>
                        {user.role === 'admin' && (
                          <button
                            onClick={() => handleOpenItemModal(depense.id, null, depense.date_evenement)}
                            className="text-xs text-indigo-600 font-semibold hover:underline"
                          >
                            + Ajouter un article
                          </button>
                        )}
                      </div>

                      {itemsCount === 0 ? (
                        <div className="text-center py-6 text-xs text-gray-400 bg-white rounded-xl border border-dashed border-gray-200">
                          Aucun article saisi pour cette dépense.
                        </div>
                      ) : (
                        <div className="overflow-x-auto rounded-xl border border-gray-200 bg-white shadow-sm">
                          <table className="w-full text-left text-xs">
                            <thead className="bg-gray-50 text-gray-500 font-semibold border-b border-gray-200">
                              <tr>
                                <th className="py-3 px-4">Article</th>
                                <th className="py-3 px-4">Acheteur (Membre)</th>
                                <th className="py-3 px-4">Date d'achat</th>
                                <th className="py-3 px-4 text-center">Qté</th>
                                <th className="py-3 px-4 text-right">Prix Unitaire</th>
                                <th className="py-3 px-4 text-right">Prix Total</th>
                                {user.role === 'admin' && <th className="py-3 px-4 text-center">Actions</th>}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-gray-700">
                              {depense.items.map((item) => (
                                <tr key={item.id} className="hover:bg-gray-50/80 transition-colors">
                                  <td className="py-3 px-4 font-medium text-gray-900">
                                    {item.nom_item}
                                    {item.description && (
                                      <span className="block text-[11px] text-gray-400 font-normal">{item.description}</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4">
                                    {item.acheteur_nom ? (
                                      <span className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded text-[11px] font-medium">
                                        <HiOutlineUser className="w-3.5 h-3.5" /> {item.acheteur_nom}
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 italic">Non spécifié</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-gray-500">
                                    {new Date(item.date_achat).toLocaleDateString('fr-FR')}
                                  </td>
                                  <td className="py-3 px-4 text-center font-semibold text-gray-800">
                                    {item.quantite}
                                  </td>
                                  <td className="py-3 px-4 text-right font-medium">
                                    {parseFloat(item.prix_unitaire).toFixed(2)} TND
                                  </td>
                                  <td className="py-3 px-4 text-right font-bold text-gray-900">
                                    {parseFloat(item.prix_total).toFixed(2)} TND
                                  </td>
                                  {user.role === 'admin' && (
                                    <td className="py-3 px-4 text-center">
                                      <div className="flex items-center justify-center space-x-1">
                                        <button
                                          onClick={() => handleOpenItemModal(depense.id, item)}
                                          className="p-1 text-gray-400 hover:text-indigo-600 rounded"
                                        >
                                          <HiOutlinePencil className="w-3.5 h-3.5" />
                                        </button>
                                        <button
                                          onClick={() => handleDeleteItem(item.id, item.nom_item)}
                                          className="p-1 text-gray-400 hover:text-red-600 rounded"
                                        >
                                          <HiOutlineTrash className="w-3.5 h-3.5" />
                                        </button>
                                      </div>
                                    </td>
                                  )}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* --- MODAL CREATION / EDITION EXPENSE EVENT --- */}
      {isExpenseModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 transform transition-all">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <span>{editingExpense ? <HiOutlinePencil className="w-5 h-5 text-indigo-600" /> : <HiOutlinePlus className="w-5 h-5 text-indigo-600" />}</span>
                <span>{editingExpense ? 'Modifier l\'Événement' : 'Nouvel Événement de Dépense'}</span>
              </h2>
              <button
                onClick={() => setIsExpenseModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <HiOutlineX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveExpense} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Nom de l'événement *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Soirée d'intégration, Formation React..."
                  value={expenseForm.nom_evenement}
                  onChange={(e) => setExpenseForm({ ...expenseForm, nom_evenement: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Type d'événement *
                  </label>
                  <select
                    value={expenseForm.type_evenement}
                    onChange={(e) => setExpenseForm({ ...expenseForm, type_evenement: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white"
                  >
                    {EVENT_TYPES.map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={expenseForm.date_evenement}
                    onChange={(e) => setExpenseForm({ ...expenseForm, date_evenement: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Description
                </label>
                <textarea
                  rows={3}
                  placeholder="Notes ou contexte additionnel..."
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsExpenseModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingExpense}
                  className="px-5 py-2 text-sm font-semibold bg-indigo-600 text-white rounded-xl shadow-md hover:bg-indigo-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSubmittingExpense && (
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                    </svg>
                  )}
                  {isSubmittingExpense ? 'Enregistrement…' : editingExpense ? 'Enregistrer' : 'Créer l\'événement'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- MODAL CREATION / EDITION ITEM --- */}
      {isItemModalOpen && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/40 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-100 transform transition-all">
            <div className="flex justify-between items-center mb-5 pb-3 border-b border-gray-100">
              <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
                <span><HiOutlineCube className="w-5 h-5 text-indigo-600" /></span>
                <span>{editingItem ? 'Modifier l\'Article' : 'Ajouter un Article Acheté'}</span>
              </h2>
              <button
                onClick={() => setIsItemModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 p-1 rounded-lg"
              >
                <HiOutlineX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Nom de l'article *
                </label>
                <input
                  type="text"
                  required
                  placeholder="ex: Jus d'orange, Gâteaux, Banderole..."
                  value={itemForm.nom_item}
                  onChange={(e) => setItemForm({ ...itemForm, nom_item: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Quantité *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={itemForm.quantite}
                    onChange={(e) => setItemForm({ ...itemForm, quantite: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                    Prix Unitaire (TND) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    placeholder="0.00"
                    value={itemForm.prix_unitaire}
                    onChange={(e) => setItemForm({ ...itemForm, prix_unitaire: e.target.value })}
                    className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Total Preview */}
              <div className="bg-indigo-50/70 p-3 rounded-xl flex items-center justify-between text-xs text-indigo-900 font-semibold border border-indigo-100">
                <span>Calcul Total Article :</span>
                <span className="text-base font-bold text-indigo-700">
                  {((parseFloat(itemForm.quantite) || 0) * (parseFloat(itemForm.prix_unitaire) || 0)).toFixed(2)} TND
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Acheteur (Membre)
                </label>
                <select
                  value={itemForm.acheteur_id}
                  onChange={handleAcheteurChange}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none bg-white mb-2"
                >
                  <option value="">-- Sélectionner un membre inscrit --</option>
                  {membres.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.prenom} {m.nom} ({m.niveau_etude})
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  placeholder="Ou saisir manuellement le nom de l'acheteur..."
                  value={itemForm.acheteur_nom}
                  onChange={(e) => setItemForm({ ...itemForm, acheteur_nom: e.target.value, acheteur_id: '' })}
                  className="w-full px-3.5 py-2 text-xs border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Date d'achat *
                </label>
                <input
                  type="date"
                  required
                  value={itemForm.date_achat}
                  onChange={(e) => setItemForm({ ...itemForm, date_achat: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Description / Remarques
                </label>
                <input
                  type="text"
                  placeholder="Détails sur l'achat ou lieu..."
                  value={itemForm.description}
                  onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                  className="w-full px-3.5 py-2 text-sm border border-gray-200 rounded-xl focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsItemModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-gray-600 hover:bg-gray-100 rounded-xl"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingItem}
                  className="px-5 py-2 text-sm font-semibold bg-emerald-600 text-white rounded-xl shadow-md hover:bg-emerald-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {isSubmittingItem && (
                    <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                    </svg>
                  )}
                  {isSubmittingItem ? 'Enregistrement…' : editingItem ? 'Enregistrer' : 'Ajouter l\'article'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- CONFIRM DELETE MODAL --- */}
      <ConfirmDeleteModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
        title={deleteTarget?.type === 'expense' ? 'Supprimer cet événement' : 'Supprimer cet article'}
        message={deleteTarget?.type === 'expense'
          ? 'Êtes-vous sûr de vouloir supprimer cet événement de dépense et tous les articles associés ?'
          : 'Êtes-vous sûr de vouloir supprimer cet article de la dépense ?'
        }
        itemName={deleteTarget?.name}
        loading={isDeleting}
      />

    </div>
  );
};

export default Depenses;
