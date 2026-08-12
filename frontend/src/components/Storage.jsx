import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import Navbar from './Navbar';
import ConfirmDeleteModal from './ConfirmDeleteModal';
import toast from 'react-hot-toast';
import {
  fetchStorage,
  fetchMembres,
  fetchDepenses,
  createStorageItem,
  updateStorageItem,
  deleteStorageItem
} from '../lib/api';
import {
  HiOutlineCube,
  HiOutlineDesktopComputer,
  HiOutlineSparkles,
  HiOutlineColorSwatch,
  HiOutlineDocumentText,
  HiOutlineSearch,
  HiOutlineUser,
  HiOutlineCalendar,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlinePlus,
  HiOutlineX,
  HiOutlineOfficeBuilding,
  HiOutlineChevronDown,
  HiOutlineChevronUp,
  HiOutlineCheck,
  HiOutlineChevronRight,
  HiOutlinePhotograph,
  HiOutlineTag,
  HiOutlineLocationMarker,
} from 'react-icons/hi';

const ELEMENT_TYPES = [
  { key: 'mobilier', label: 'Mobilier', icon: <HiOutlineOfficeBuilding className="w-4 h-4" />, color: 'bg-blue-100 text-blue-800 border-blue-200' },
  { key: 'electronique', label: 'Électronique', icon: <HiOutlineDesktopComputer className="w-4 h-4" />, color: 'bg-purple-100 text-purple-800 border-purple-200' },
  { key: 'vaisselle', label: 'Vaisselle', icon: <HiOutlineSparkles className="w-4 h-4" />, color: 'bg-amber-100 text-amber-800 border-amber-200' },
  { key: 'decoration', label: 'Décoration', icon: <HiOutlineColorSwatch className="w-4 h-4" />, color: 'bg-pink-100 text-pink-800 border-pink-200' },
  { key: 'materiel', label: 'Matériel', icon: <HiOutlineCube className="w-4 h-4" />, color: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { key: 'autre', label: 'Autre', icon: <HiOutlineDocumentText className="w-4 h-4" />, color: 'bg-gray-100 text-gray-800 border-gray-200' }
];

const ETAT_OPTIONS = [
  { key: 'neuf', label: 'Neuf', badgeColor: 'bg-emerald-500', bg: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  { key: 'bon', label: 'Bon état', badgeColor: 'bg-blue-500', bg: 'bg-blue-100 text-blue-800 border-blue-200' },
  { key: 'usage', label: 'Usagé', badgeColor: 'bg-amber-500', bg: 'bg-amber-100 text-amber-800 border-amber-200' },
  { key: 'abime', label: 'Abîmé', badgeColor: 'bg-orange-500', bg: 'bg-orange-100 text-orange-800 border-orange-200' },
  { key: 'reparer', label: 'À réparer', badgeColor: 'bg-red-500', bg: 'bg-red-100 text-red-800 border-red-200' }
];

const Storage = () => {
  const queryClient = useQueryClient();
  const [user, setUser] = useState(() => {
    const userData = localStorage.getItem('user');
    return userData ? JSON.parse(userData) : null;
  });

  const { data: items = [], isLoading: loadingStorage } = useQuery({
    queryKey: ['storage'],
    queryFn: fetchStorage,
  });

  const { data: membres = [] } = useQuery({
    queryKey: ['membres'],
    queryFn: () => fetchMembres(),
  });

  const { data: depenses = [] } = useQuery({
    queryKey: ['depenses'],
    queryFn: fetchDepenses,
  });

  const loading = loadingStorage;
  const [selectedType, setSelectedType] = useState('all');
  const [selectedEtat, setSelectedEtat] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');

  // Interactive Table State
  const [expandedItemId, setExpandedItemId] = useState(null);
  const [selectedItemIds, setSelectedItemIds] = useState([]);

  // Modal State for Add / Edit
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [form, setForm] = useState({
    nom_element: '',
    type_element: 'materiel',
    categorie: '',
    quantite: 1,
    quantite_disponible: 1,
    quantite_utilisee: 0,
    photo_url: '',
    photo_data: '',
    date_acquisition: new Date().toISOString().split('T')[0],
    evenement_origine: '',
    depense_id: '',
    membre_id: '',
    membre_nom: '',
    emplacement: '',
    etat: 'neuf',
    valeur_estimee: '',
    description: ''
  });

  // MUTATIONS
  const saveMutation = useMutation({
    mutationFn: (data) => editingItem ? updateStorageItem({ id: editingItem.id, ...data }) : createStorageItem(data),
    onSuccess: () => {
      toast.success(editingItem ? 'Élément mis à jour' : 'Nouvel élément ajouté au stock');
      queryClient.invalidateQueries({ queryKey: ['storage'] });
      setIsModalOpen(false);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de l\'enregistrement');
    }
  });

  const deleteMutation = useMutation({
    mutationFn: (id) => deleteStorageItem(id),
    onSuccess: () => {
      toast.success('Élément supprimé du stock');
      queryClient.invalidateQueries({ queryKey: ['storage'] });
      setDeleteTarget(null);
    },
    onError: (err) => {
      toast.error(err.message || 'Erreur lors de la suppression');
    }
  });

  const isSubmitting = saveMutation.isPending;
  const isDeleting = deleteMutation.isPending;

  const handleOpenModal = (item = null) => {
    if (item) {
      setEditingItem(item);
      setForm({
        nom_element: item.nom_element || '',
        type_element: item.type_element || 'materiel',
        categorie: item.categorie || '',
        quantite: item.quantite || 1,
        quantite_disponible: item.quantite_disponible !== undefined ? item.quantite_disponible : (item.quantite || 1),
        quantite_utilisee: item.quantite_utilisee || 0,
        photo_url: item.photo_url || '',
        photo_data: item.photo_data || '',
        date_acquisition: item.date_acquisition ? item.date_acquisition.split('T')[0] : new Date().toISOString().split('T')[0],
        evenement_origine: item.evenement_origine || '',
        depense_id: item.depense_id || '',
        membre_id: item.membre_id || '',
        membre_nom: item.membre_nom || '',
        emplacement: item.emplacement || '',
        etat: item.etat || 'neuf',
        valeur_estimee: item.valeur_estimee || '',
        description: item.description || ''
      });
    } else {
      setEditingItem(null);
      setForm({
        nom_element: '',
        type_element: 'materiel',
        categorie: '',
        quantite: 1,
        quantite_disponible: 1,
        quantite_utilisee: 0,
        photo_url: '',
        photo_data: '',
        date_acquisition: new Date().toISOString().split('T')[0],
        evenement_origine: '',
        depense_id: '',
        membre_id: '',
        membre_nom: '',
        emplacement: '',
        etat: 'neuf',
        valeur_estimee: '',
        description: ''
      });
    }
    setIsModalOpen(true);
  };

  const handlePhotoUpload = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      toast.error('La taille de l\'image ne doit pas dépasser 2MB');
      return;
    }
    const reader = new FileReader();
    reader.onloadend = () => {
      setForm(prev => ({ ...prev, photo_data: reader.result }));
    };
    reader.readAsDataURL(file);
  };

  const handleMembreChange = (e) => {
    const mid = e.target.value;
    if (!mid) {
      setForm(prev => ({ ...prev, membre_id: '', membre_nom: '' }));
      return;
    }
    const member = membres.find(m => m.id === mid);
    if (member) {
      setForm(prev => ({
        ...prev,
        membre_id: member.id,
        membre_nom: `${member.prenom} ${member.nom}`
      }));
    }
  };

  const handleQuantiteTotalChange = (val) => {
    const qty = parseInt(val) || 0;
    const inUse = parseInt(form.quantite_utilisee) || 0;
    setForm(prev => ({
      ...prev,
      quantite: qty,
      quantite_disponible: Math.max(0, qty - inUse)
    }));
  };

  const handleQuantiteUtiliseeChange = (val) => {
    const inUse = parseInt(val) || 0;
    const qty = parseInt(form.quantite) || 0;
    setForm(prev => ({
      ...prev,
      quantite_utilisee: inUse,
      quantite_disponible: Math.max(0, qty - inUse)
    }));
  };

  const handleSaveItem = (e) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!form.nom_element || !form.type_element || !form.date_acquisition) {
      toast.error('Veuillez remplir tous les champs obligatoires');
      return;
    }

    saveMutation.mutate({
      ...form,
      quantite: parseInt(form.quantite) || 0,
      quantite_disponible: parseInt(form.quantite_disponible) || 0,
      quantite_utilisee: parseInt(form.quantite_utilisee) || 0,
      valeur_estimee: form.valeur_estimee !== '' ? parseFloat(form.valeur_estimee) : null
    });
  };

  const handleDeleteItem = (id, nom) => {
    setDeleteTarget({ id, nom });
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget || isDeleting) return;
    deleteMutation.mutate(deleteTarget.id);
  };

  // Selection handlers for bulk actions
  const toggleSelectAll = () => {
    if (selectedItemIds.length === filteredItems.length) {
      setSelectedItemIds([]);
    } else {
      setSelectedItemIds(filteredItems.map(i => i.id));
    }
  };

  const toggleSelectItem = (id) => {
    setSelectedItemIds(prev =>
      prev.includes(id) ? prev.filter(i => i !== id) : [...prev, id]
    );
  };

  const handleBulkDelete = () => {
    if (selectedItemIds.length === 0) return;
    setDeleteTarget({ id: 'bulk', nom: `${selectedItemIds.length} éléments sélectionnés` });
  };

  const handleConfirmBulkDelete = async () => {
    for (const id of selectedItemIds) {
      await deleteStorageItem(id);
    }
    queryClient.invalidateQueries({ queryKey: ['storage'] });
    setSelectedItemIds([]);
    setDeleteTarget(null);
    toast.success('Éléments sélectionnés supprimés');
  };

  // Filtering
  const filteredItems = items.filter(item => {
    const matchesType = selectedType === 'all' || item.type_element === selectedType;
    const matchesEtat = selectedEtat === 'all' || item.etat === selectedEtat;
    const term = searchTerm.trim().toLowerCase();
    const matchesSearch = term === '' ||
      item.nom_element.toLowerCase().includes(term) ||
      (item.categorie && item.categorie.toLowerCase().includes(term)) ||
      (item.emplacement && item.emplacement.toLowerCase().includes(term)) ||
      (item.membre_nom && item.membre_nom.toLowerCase().includes(term)) ||
      (item.evenement_origine && item.evenement_origine.toLowerCase().includes(term));

    return matchesType && matchesEtat && matchesSearch;
  });

  const getEtatBadge = (etatKey) => {
    const etatObj = ETAT_OPTIONS.find(e => e.key === etatKey) || ETAT_OPTIONS[0];
    return (
      <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${etatObj.bg}`}>
        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${etatObj.badgeColor}`} />
        {etatObj.label}
      </span>
    );
  };

  const getTypeObj = (typeKey) => {
    return ELEMENT_TYPES.find(t => t.key === typeKey) || ELEMENT_TYPES[4];
  };

  if (!user) return null;

  return (
    <div className="min-h-screen bg-[#f8fafc] text-gray-800 pb-20 font-sans">
      <Navbar user={user} />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6">

        {/* ── TOP HEADER BAR (Matching Inventory Screenshot Layout) ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-[#1a3a5c] tracking-tight mr-2">
              Inventaire
            </h1>

            {/* Type / Catégorie Filter Pill Dropdown */}
            <select
              value={selectedType}
              onChange={e => setSelectedType(e.target.value)}
              className="px-3.5 py-2 bg-white border border-gray-200 rounded-full text-xs font-semibold text-gray-700 shadow-sm hover:border-[#87cefa] focus:outline-none focus:ring-2 focus:ring-[#87cefa]/30 transition-all cursor-pointer"
            >
              <option value="all">Type: Tous</option>
              {ELEMENT_TYPES.map(t => (
                <option key={t.key} value={t.key}>
                  {t.label}
                </option>
              ))}
            </select>

            {/* État Filter Pill Dropdown */}
            <select
              value={selectedEtat}
              onChange={e => setSelectedEtat(e.target.value)}
              className="px-3.5 py-2 bg-white border border-gray-200 rounded-full text-xs font-semibold text-gray-700 shadow-sm hover:border-[#87cefa] focus:outline-none focus:ring-2 focus:ring-[#87cefa]/30 transition-all cursor-pointer"
            >
              <option value="all">État: Tous</option>
              {ETAT_OPTIONS.map(e => (
                <option key={e.key} value={e.key}>
                  {e.label}
                </option>
              ))}
            </select>

            {/* Quick Search Pill */}
            <div className="relative">
              <HiOutlineSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                placeholder="Recherche rapide..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
                className="pl-9 pr-4 py-2 bg-white border border-gray-200 rounded-full text-xs font-medium text-gray-700 placeholder-gray-400 focus:outline-none focus:border-[#2188d4] focus:ring-2 focus:ring-[#87cefa]/30 shadow-sm transition-all w-48 sm:w-56"
              />
            </div>
          </div>

          {/* Right Action: Add Product */}
          {user.role === 'admin' && (
            <button
              onClick={() => handleOpenModal()}
              className="inline-flex items-center justify-center px-4 py-2 bg-[#2188d4] hover:bg-[#1a589b] text-white text-xs font-bold rounded-full shadow-md hover:shadow-lg transition-all duration-200 gap-1.5 self-start md:self-auto"
            >
              <HiOutlinePlus className="w-4 h-4" />
              <span>Nouveau Matériel</span>
            </button>
          )}
        </div>

        {/* ── SUB-HEADER BAR (In Stock Badge) ── */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-[#2188d4] bg-[#e6f2ff] px-3 py-1 rounded-full uppercase tracking-wider">
              En Stock ({filteredItems.length})
            </span>
          </div>
        </div>

        {/* ── MAIN INVENTORY TABLE (Matching Screenshot Design) ── */}
        <div className="bg-white rounded-3xl border border-gray-200/80 shadow-sm overflow-hidden">
          {loading ? (
            <div className="py-16 flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[#2188d4]" />
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="py-16 text-center text-gray-400">
              <HiOutlineCube className="w-12 h-12 mx-auto text-gray-300 mb-2" />
              <p className="text-sm font-semibold">Aucun équipement dans le stock</p>
            </div>
          ) : (
            <div className="divide-y divide-gray-100">
              
              {/* Table Column Headers */}
              <div className="bg-gray-50/70 px-6 py-3 flex items-center gap-4 text-[11px] font-bold text-gray-400 uppercase tracking-wider">
                <input
                  type="checkbox"
                  checked={selectedItemIds.length > 0 && selectedItemIds.length === filteredItems.length}
                  onChange={toggleSelectAll}
                  className="rounded border-gray-300 text-[#2188d4] focus:ring-[#87cefa]"
                />
                <span className="w-6 text-center">#</span>
                <span className="w-12">Photo</span>
                <span className="w-20">SKU</span>
                <span className="flex-1">Nom du produit</span>
                <span className="w-28 text-center hidden sm:inline-block">Type</span>
                <span className="w-28 text-center hidden md:inline-block">Catégorie</span>
                <span className="w-24 text-right">Valeur</span>
                <span className="w-20 text-center">Dispo</span>
                <span className="w-8" />
              </div>

              {/* Items List */}
              {filteredItems.map((item, index) => {
                const isExpanded = expandedItemId === item.id;
                const isSelected = selectedItemIds.includes(item.id);
                const typeObj = getTypeObj(item.type_element);

                return (
                  <div key={item.id} className="transition-colors">
                    
                    {/* Item Summary Row */}
                    <div
                      onClick={() => setExpandedItemId(isExpanded ? null : item.id)}
                      className={`px-6 py-4 flex items-center gap-4 cursor-pointer text-xs font-semibold transition-all ${
                        isExpanded ? 'bg-indigo-50/40' : 'hover:bg-gray-50'
                      }`}
                    >
                      {/* Checkbox */}
                      <div onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelectItem(item.id)}
                          className="rounded border-gray-300 text-[#2188d4] focus:ring-[#87cefa]"
                        />
                      </div>

                      {/* Row # */}
                      <span className="w-6 text-center text-gray-400 text-[11px]">
                        {index + 1}
                      </span>

                      {/* Photo Thumbnail */}
                      <div className="w-12 h-12 rounded-xl bg-gray-100 border border-gray-200 overflow-hidden flex items-center justify-center flex-shrink-0">
                        {item.photo_data || item.photo_url ? (
                          <img
                            src={item.photo_data || item.photo_url}
                            alt={item.nom_element}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="text-gray-400">
                            {typeObj.icon}
                          </div>
                        )}
                      </div>

                      {/* SKU / Code */}
                      <span className="w-20 font-mono text-[11px] text-gray-500 truncate">
                        STK-{String(item.id).padStart(3, '0')}
                      </span>

                      {/* Name */}
                      <div className="flex-1 font-bold text-gray-900 truncate">
                        {item.nom_element}
                      </div>

                      {/* Type Badge Pill */}
                      <div className="w-28 text-center hidden sm:block">
                        <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-[10px] font-bold border ${typeObj.color}`}>
                          {typeObj.label}
                        </span>
                      </div>

                      {/* Category Badge Pill */}
                      <div className="w-28 text-center hidden md:block">
                        <span className="px-2.5 py-1 bg-gray-100 text-gray-600 rounded-full text-[10px] font-bold">
                          {item.categorie || 'Général'}
                        </span>
                      </div>

                      {/* Price / Valeur */}
                      <div className="w-24 text-right font-extrabold text-[#1a3a5c]">
                        {item.valeur_estimee !== null && item.valeur_estimee !== undefined
                          ? `${parseFloat(item.valeur_estimee).toFixed(2)} TND`
                          : '—'}
                      </div>

                      {/* Quantite Disponibilité */}
                      <div className="w-20 text-center font-bold">
                        <span className={item.quantite_disponible > 0 ? 'text-emerald-600' : 'text-rose-600'}>
                          {item.quantite_disponible}
                        </span>
                        <span className="text-gray-400">/{item.quantite}</span>
                      </div>

                      {/* Chevron Arrow Toggle */}
                      <div className="w-8 flex justify-center text-gray-400">
                        <div className="w-7 h-7 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors">
                          {isExpanded ? <HiOutlineChevronUp className="w-4 h-4" /> : <HiOutlineChevronDown className="w-4 h-4" />}
                        </div>
                      </div>
                    </div>

                    {/* ── EXPANDED DETAIL PANEL (Matching Row 3 Card from Screenshot) ── */}
                    {isExpanded && (
                      <div className="px-6 pb-6 pt-2 bg-indigo-50/20 border-t border-b border-indigo-100/50">
                        <div className="bg-white rounded-2xl border border-gray-200/80 p-6 shadow-sm flex flex-col md:flex-row gap-6">
                          
                          {/* Left: Product Photo Box */}
                          <div className="w-full md:w-56 flex flex-col items-center flex-shrink-0">
                            <div className="w-full h-48 rounded-2xl bg-gray-50 border border-gray-200 p-4 flex items-center justify-center overflow-hidden relative group">
                              {item.photo_data || item.photo_url ? (
                                <img
                                  src={item.photo_data || item.photo_url}
                                  alt={item.nom_element}
                                  className="w-full h-full object-contain"
                                />
                              ) : (
                                <div className="text-center text-gray-400 space-y-2">
                                  <HiOutlinePhotograph className="w-12 h-12 mx-auto text-gray-300" />
                                  <p className="text-[11px]">Aucune image</p>
                                </div>
                              )}
                            </div>
                            <span className="text-[10px] text-gray-400 mt-2 font-semibold">1 sur 1</span>
                          </div>

                          {/* Right: Detailed Properties Grid */}
                          <div className="flex-1 space-y-4 text-xs">
                            
                            {/* Line 1: Title & Value */}
                            <div className="border-b border-gray-100 pb-3 flex flex-wrap items-center justify-between gap-2">
                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Nom du produit</p>
                                <h3 className="text-base font-extrabold text-[#1a3a5c]">
                                  {item.nom_element}
                                </h3>
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">Valeur estimée</p>
                                <p className="text-base font-black text-emerald-600">
                                  {item.valeur_estimee ? `${parseFloat(item.valeur_estimee).toFixed(2)} TND` : 'Non renseigné'}
                                </p>
                              </div>
                            </div>

                            {/* Line 2: Properties Grid */}
                            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400">SKU / Code</p>
                                <p className="font-mono font-bold text-gray-700">STK-{String(item.id).padStart(3, '0')}</p>
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400">État du matériel</p>
                                <div className="mt-0.5">{getEtatBadge(item.etat)}</div>
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400">Emplacement</p>
                                <p className="font-semibold text-gray-700">{item.emplacement || 'Non spécifié'}</p>
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400">Responsable / Membre</p>
                                <p className="font-semibold text-gray-700">{item.membre_nom || 'Non attribué'}</p>
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400">Événement d'origine</p>
                                <p className="font-semibold text-gray-700">{item.evenement_origine || 'Aucun'}</p>
                              </div>

                              <div>
                                <p className="text-[10px] uppercase font-bold text-gray-400">Date d'acquisition</p>
                                <p className="font-semibold text-gray-700">{item.date_acquisition || 'Non spécifiée'}</p>
                              </div>
                            </div>

                            {/* Line 3: Stock Breakdown & Description */}
                            <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-4">
                              <div className="flex items-center gap-6">
                                <div>
                                  <span className="text-[10px] uppercase font-bold text-gray-400 block">Total</span>
                                  <span className="font-extrabold text-gray-800 text-sm">{item.quantite}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] uppercase font-bold text-gray-400 block">Disponible</span>
                                  <span className="font-extrabold text-emerald-600 text-sm">{item.quantite_disponible}</span>
                                </div>
                                <div>
                                  <span className="text-[10px] uppercase font-bold text-gray-400 block">Utilisé / Réservé</span>
                                  <span className="font-extrabold text-rose-600 text-sm">{item.quantite_utilisee}</span>
                                </div>
                              </div>

                              {/* Admin Action Buttons */}
                              {user.role === 'admin' && (
                                <div className="flex items-center gap-2">
                                  <button
                                    onClick={() => handleOpenModal(item)}
                                    className="px-3 py-1.5 bg-[#e6f2ff] text-[#2188d4] hover:bg-[#87cefa]/30 font-bold rounded-lg transition-colors flex items-center gap-1"
                                  >
                                    <HiOutlinePencil className="w-3.5 h-3.5" />
                                    <span>Modifier</span>
                                  </button>
                                  <button
                                    onClick={() => handleDeleteItem(item.id, item.nom_element)}
                                    className="px-3 py-1.5 bg-rose-50 text-rose-600 hover:bg-rose-100 font-bold rounded-lg transition-colors flex items-center gap-1"
                                  >
                                    <HiOutlineTrash className="w-3.5 h-3.5" />
                                    <span>Supprimer</span>
                                  </button>
                                </div>
                              )}
                            </div>

                            {item.description && (
                              <div className="bg-gray-50 p-3 rounded-xl border border-gray-100 text-gray-600">
                                <p className="text-[10px] font-bold text-gray-400 uppercase mb-0.5">Description</p>
                                <p className="text-xs">{item.description}</p>
                              </div>
                            )}

                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* ── FLOATING BULK ACTIONS BAR (Bottom Left from Screenshot) ── */}
        {selectedItemIds.length > 0 && user.role === 'admin' && (
          <div className="fixed bottom-6 left-1/2 -translate-x-1/2 bg-[#1a3a5c] text-white rounded-full px-6 py-3 shadow-2xl border border-white/20 flex items-center gap-4 z-40 animate-in slide-in-from-bottom-4 duration-200">
            <span className="text-xs font-bold">
              {selectedItemIds.length} élément(s) sélectionné(s)
            </span>
            <button
              onClick={handleBulkDelete}
              className="px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-full text-xs font-bold transition-colors flex items-center gap-1"
            >
              <HiOutlineTrash className="w-3.5 h-3.5" />
              <span>Supprimer</span>
            </button>
            <button
              onClick={() => setSelectedItemIds([])}
              className="text-xs text-gray-300 hover:text-white underline font-medium"
            >
              Annuler
            </button>
          </div>
        )}

      </div>

      {/* ── MODAL: AJOUTER / MODIFIER MATÉRIEL ── */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white rounded-3xl shadow-2xl w-full max-w-xl max-h-[90vh] flex flex-col" onClick={e => e.stopPropagation()}>
            <div className="flex items-center justify-between p-6 border-b border-gray-100">
              <h2 className="text-lg font-bold text-[#1a3a5c]">
                {editingItem ? 'Modifier le matériel' : 'Ajouter au stock'}
              </h2>
              <button onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                <HiOutlineX className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="p-6 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Nom de l'élément *</label>
                <input
                  type="text"
                  value={form.nom_element}
                  onChange={e => setForm({ ...form, nom_element: e.target.value })}
                  required
                  placeholder="ex: Projecteur Epson, Table Pliante..."
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Type *</label>
                  <select
                    value={form.type_element}
                    onChange={e => setForm({ ...form, type_element: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  >
                    {ELEMENT_TYPES.map(t => (
                      <option key={t.key} value={t.key}>{t.label}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">État *</label>
                  <select
                    value={form.etat}
                    onChange={e => setForm({ ...form, etat: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  >
                    {ETAT_OPTIONS.map(e => (
                      <option key={e.key} value={e.key}>{e.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Quantité Totale</label>
                  <input
                    type="number"
                    min="0"
                    value={form.quantite}
                    onChange={e => handleQuantiteTotalChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Utilisée / Réservée</label>
                  <input
                    type="number"
                    min="0"
                    value={form.quantite_utilisee}
                    onChange={e => handleQuantiteUtiliseeChange(e.target.value)}
                    className="w-full px-3 py-2 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Disponible</label>
                  <input
                    type="number"
                    disabled
                    value={form.quantite_disponible}
                    className="w-full px-3 py-2 border border-gray-200 bg-gray-100 rounded-xl text-xs font-bold text-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Valeur estimée (TND)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={form.valeur_estimee}
                    onChange={e => setForm({ ...form, valeur_estimee: e.target.value })}
                    placeholder="0.00"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Emplacement</label>
                  <input
                    type="text"
                    value={form.emplacement}
                    onChange={e => setForm({ ...form, emplacement: e.target.value })}
                    placeholder="ex: Local A, Armoire 2"
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Responsable (Membre)</label>
                  <select
                    value={form.membre_id}
                    onChange={handleMembreChange}
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  >
                    <option value="">-- Aucun --</option>
                    {membres.map(m => (
                      <option key={m.id} value={m.id}>{m.prenom} {m.nom}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1">Date d'acquisition *</label>
                  <input
                    type="date"
                    value={form.date_acquisition}
                    onChange={e => setForm({ ...form, date_acquisition: e.target.value })}
                    required
                    className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Photo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="w-full text-xs text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-xs file:font-semibold file:bg-[#e6f2ff] file:text-[#2188d4] hover:file:bg-[#87cefa]/30 cursor-pointer"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Description</label>
                <textarea
                  rows="2"
                  value={form.description}
                  onChange={e => setForm({ ...form, description: e.target.value })}
                  className="w-full px-3.5 py-2 border border-gray-300 rounded-xl text-xs focus:outline-none focus:border-[#2188d4]"
                />
              </div>

              <div className="flex gap-3 pt-3">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 px-4 py-2.5 border border-gray-300 rounded-xl text-xs font-bold text-gray-700 hover:bg-gray-50"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="flex-1 px-4 py-2.5 bg-[#2188d4] hover:bg-[#1a589b] text-white rounded-xl text-xs font-bold transition-colors disabled:opacity-50"
                >
                  {isSubmitting ? 'Enregistrement...' : editingItem ? 'Mettre à jour' : 'Ajouter'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL SUPPRESSION INDIVIDUELLE OU BULK ── */}
      {deleteTarget && (
        <ConfirmDeleteModal
          isOpen={!!deleteTarget}
          onClose={() => setDeleteTarget(null)}
          onConfirm={deleteTarget.id === 'bulk' ? handleConfirmBulkDelete : handleConfirmDelete}
          title="Supprimer cet élément du stock ?"
          message={`Êtes-vous sûr de vouloir supprimer "${deleteTarget.nom}" ? Cette action est irréversible.`}
          loading={isDeleting}
        />
      )}
    </div>
  );
};

export default Storage;
